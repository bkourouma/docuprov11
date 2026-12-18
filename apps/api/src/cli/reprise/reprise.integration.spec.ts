// Test d'intégration de la reprise sur PostgreSQL JETABLE.
//
// Ne s'exécute que si MT_REPRISE_PRE_DATABASE_URL est définie : URL d'une base d'une installation
// D'ORIGINE, c'est-à-dire migrée jusqu'à 20261209120000 INCLUS et pas au-delà (avant la migration
// multi-tenant), sur un serveur jetable. Chaque scénario travaille sur une COPIE de cette base
// (CREATE DATABASE ... TEMPLATE : aucune session ne doit rester ouverte sur la base d'origine), et sur
// un dossier temporaire du système : jamais D:\ARCHIVES. SQL appliqué avec psql (MT_PSQL_PATH, défaut
// D:\Program Files\PostgreSQL\18\bin\psql.exe). À lancer en série (--runInBand).
import { createHash, randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

import {
  canonicalSealPayload,
  generateSealingKeyPair,
  keyFingerprint,
  loadSealingKey,
  signPayload,
} from '@archivage/sealing';
import { listTree } from '@archivage/storage';

import type { RepriseArgs } from './args';
import { createPrismaRepriseDb, type RepriseDb } from './catalog-sql';
import { EXIT } from './report';
import { runReprise, writeReports, type RepriseDeps } from './run';

const preUrl = process.env.MT_REPRISE_PRE_DATABASE_URL;
const suite = preUrl ? describe : describe.skip;
const title = preUrl
  ? 'Reprise vers le premier tenant — intégration PostgreSQL'
  : 'Reprise vers le premier tenant — intégration PostgreSQL (IGNORÉ : définir MT_REPRISE_PRE_DATABASE_URL vers une base d\'installation d\'origine, avant migration)';

const PSQL = process.env.MT_PSQL_PATH ?? 'D:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const MIGRATION_SQL = resolve(__dirname, '../../../../../packages/db/prisma/migrations/20261218120000_multi_tenant/migration.sql');
const SUFFIX = Date.now().toString(36);
const FILE_COUNT = 40;

interface Run {
  status: number;
  stdout: string;
  stderr: string;
}

function target(dbName?: string): URL {
  const url = new URL(preUrl as string);
  if (dbName) url.pathname = `/${dbName}`;
  return url;
}

function psql(dbName: string | undefined, sql: string, extra: string[] = []): Run {
  const url = target(dbName);
  const r = spawnSync(
    PSQL,
    ['-X', '-h', url.hostname, '-p', url.port || '5432', '-U', decodeURIComponent(url.username || 'postgres'), '-d', url.pathname.slice(1), '-tA', '-v', 'ON_ERROR_STOP=1', ...extra, '-f', '-'],
    { input: sql, encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c lc_messages=C' } },
  );
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

function scalar(dbName: string, sql: string): string {
  const r = psql(dbName, sql);
  if (r.status !== 0) throw new Error(`SQL en échec : ${r.stderr}`);
  return r.stdout.trim();
}

const sha = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

interface Installation {
  db: string;
  url: string;
  root: string;
  reports: string;
  /** Contenu d'origine de chaque fichier du coffre (identifiant -> octets), pour la comparaison à l'octet près. */
  contents: Map<number, Buffer>;
  specialFiles: Map<string, Buffer>;
  scanPaths: string[];
  keyPem: string;
  sealedDocumentId: number;
}

const created: string[] = [];
const roots: string[] = [];
let sequence = 0;
let assertionTotal = 0;
let scenarioTotal = 0;

async function newInstallation(): Promise<Installation> {
  sequence += 1;
  const db = `reprise_${SUFFIX}_${sequence}`;
  const make = psql('postgres', `CREATE DATABASE ${db} TEMPLATE ${target().pathname.slice(1)}`);
  if (make.status !== 0) throw new Error(`Copie de la base impossible : ${make.stderr}`);
  created.push(db);

  const root = await mkdtemp(join(tmpdir(), 'reprise-it-'));
  roots.push(root);
  const url = target(db).toString();

  // Utilisateurs (dont identifiants en forme d'e-mail et deux identifiants qui ne diffèrent que par la casse), référentiels, documents.
  const seed = psql(
    db,
    `
INSERT INTO app_user (username, first_name, last_name, password_hash, email, locale, must_change_pwd)
  SELECT 'user' || g, 'Prenom' || g, 'Nom' || g, '$2b$10$' || md5(g::text) || md5((g * 7)::text), CASE WHEN g % 4 = 0 THEN NULL ELSE 'user' || g || '@exemple.test' END,
         CASE WHEN g % 5 = 0 THEN 'en' ELSE 'fr' END, g % 7 = 0
    FROM generate_series(1, 30) g;
INSERT INTO app_user (username, first_name, last_name, password_hash, email) VALUES
  ('jean.dupont@exemple.test', 'Jean', 'Dupont', '$2b$10$hashjean', 'jean.dupont@exemple.test'),
  ('Marie', 'Marie', 'A', '$2b$10$hashmarie1', NULL),
  ('marie', 'Marie', 'B', '$2b$10$hashmarie2', NULL);
INSERT INTO file_type (extension, friendly_name) VALUES ('.pdf', 'PDF');
INSERT INTO dossier (label, path) SELECT 'Dossier ' || g, '/d' || g FROM generate_series(1, 5) g;
INSERT INTO document_type (label) SELECT 'Type ' || g FROM generate_series(1, 3) g;
INSERT INTO document (label) SELECT 'Document ' || g FROM generate_series(1, ${FILE_COUNT}) g;
INSERT INTO document_version (document_id) SELECT document_id FROM document;
INSERT INTO document_file (document_version_id, file_type_id, file_extension, original_name)
  SELECT dv.document_version_id, (SELECT min(file_type_id) FROM file_type), '.pdf', 'piece-' || dv.document_version_id || '.pdf' FROM document_version dv;
`,
  );
  if (seed.status !== 0) throw new Error(`Jeu de données impossible : ${seed.stderr}`);

  // Fichiers du coffre à plat (contenu propre à chaque identifiant).
  const contents = new Map<number, Buffer>();
  const ids = scalar(db, 'SELECT string_agg(file_id::text, \',\' ORDER BY file_id) FROM document_file').split(',').map(Number);
  for (const id of ids) {
    const data = Buffer.concat([Buffer.from(`%PDF-1.4 fichier ${id}\n`), randomBytes(200 + id)]);
    contents.set(id, data);
    await writeFile(join(root, `${id}.pdf`), data);
    if (id % 2 === 0) scalar(db, `UPDATE document_file SET hash = '${sha(data)}', byte_length = ${data.length} WHERE file_id = ${id}`);
  }

  // Dossiers spéciaux, dépôts d'acquisition, documents scannés.
  const specialFiles = new Map<string, Buffer>();
  const special = async (rel: string, data: Buffer): Promise<void> => {
    const full = join(root, ...rel.split('/'));
    await mkdir(dirname(full), { recursive: true });
    await writeFile(full, data);
    specialFiles.set(rel, data);
  };
  await special('collab/5.bin', randomBytes(300));
  await special('collab/5.json', Buffer.from('{"v":1}'));
  await special('collab/5.mentions.json', Buffer.from('{"ids":[1,2]}'));
  await special('_branding/logo.png', randomBytes(150));
  await special('_incoming/4/page-1.tif', randomBytes(120));
  await special('_incoming/4/page-2.tif', randomBytes(130));
  const scanPaths: string[] = [];
  for (let i = 1; i <= 3; i += 1) {
    const rel = `_courriers-scans/scan-${i}.pdf`;
    await special(rel, randomBytes(100 + i));
    const full = join(root, ...rel.split('/'));
    scanPaths.push(full);
    scalar(db, `INSERT INTO mail_scanned_document (file_name, file_path) VALUES ('scan-${i}.pdf', $q$${full}$q$)`);
  }
  scalar(db, `INSERT INTO mail_scanned_document (file_name, file_path) VALUES ('sans-fichier', NULL)`);

  // Un scellé réel sur le premier document (clé de l'installation sous ARCHIVES/.keys).
  const { privateKeyPem } = generateSealingKeyPair();
  const key = loadSealingKey(privateKeyPem);
  await mkdir(join(root, '.keys'), { recursive: true });
  await writeFile(join(root, '.keys', 'sealing-ed25519.pem'), privateKeyPem);
  const sealedDocumentId = Number(scalar(db, 'SELECT min(document_id) FROM document'));
  const sealedFileId = Number(scalar(db, `SELECT f.file_id FROM document_file f JOIN document_version v USING (document_version_id) WHERE v.document_id = ${sealedDocumentId}`));
  const payload = canonicalSealPayload({ documentId: sealedDocumentId, files: [{ fileId: sealedFileId, hash: sha(contents.get(sealedFileId) as Buffer) }], sealedAt: new Date('2026-11-01T10:00:00Z') });
  scalar(
    db,
    `INSERT INTO document_seal (document_id, algorithm, key_fingerprint, payload, signature, sealed_at)
       VALUES (${sealedDocumentId}, 'Ed25519', '${keyFingerprint(key.publicKey)}', '${payload}', '${signPayload(payload, key.privateKey)}', '2026-11-01T10:00:00Z')`,
  );

  return { db, url, root, reports: join(root, '..', `rapports-${db}`), contents, specialFiles, scanPaths, keyPem: privateKeyPem, sealedDocumentId };
}

function applyMigrationWithPsql(): RepriseDeps['applyMigration'] {
  return async ({ databaseUrl }) => {
    const url = new URL(databaseUrl);
    const r = spawnSync(
      PSQL,
      ['-X', '-h', url.hostname, '-p', url.port || '5432', '-U', decodeURIComponent(url.username || 'postgres'), '-d', url.pathname.slice(1), '-v', 'ON_ERROR_STOP=1', '-1', '-q', '-f', MIGRATION_SQL],
      { encoding: 'utf8', env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c lc_messages=C' } },
    );
    if (r.status !== 0) throw new Error(`migration en échec : ${r.stderr}`);
  };
}

function argsFor(inst: Installation, overrides: Partial<RepriseArgs> = {}): RepriseArgs {
  return {
    mode: 'confirm',
    archivesRoot: inst.root,
    databaseUrl: inst.url,
    reportDir: inst.reports,
    backupAt: new Date(Date.now() - 2 * 3_600_000).toISOString(),
    tolerateMissingFiles: false,
    contentChecksum: true,
    help: false,
    ...overrides,
  };
}

async function execute(inst: Installation, overrides: Omit<Partial<RepriseDeps>, 'args'> & { args?: Partial<RepriseArgs> } = {}) {
  const db: RepriseDb = createPrismaRepriseDb({ databaseUrl: inst.url });
  try {
    const { args: argOverrides, ...rest } = overrides;
    return await runReprise({ args: argsFor(inst, argOverrides), db, applyMigration: applyMigrationWithPsql(), ...rest });
  } finally {
    await db.close();
  }
}

const tableList = (db: string): string[] =>
  scalar(db, `SELECT string_agg(table_name, ',' ORDER BY table_name) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_mt_applied'`).split(',');

afterEach(() => {
  assertionTotal += expect.getState().assertionCalls;
  scenarioTotal += 1;
});

afterAll(async () => {
  for (const db of created) psql('postgres', `DROP DATABASE IF EXISTS ${db} WITH (FORCE)`);
  for (const root of roots) await rm(root, { recursive: true, force: true });
  for (const dir of roots) await rm(join(dir, '..', `rapports-${dir.split(/[\\/]/).pop()}`), { recursive: true, force: true });
  console.log(`[reprise-integration] scénarios : ${scenarioTotal} ; vérifications (expect) : ${assertionTotal}`);
});

suite(title, () => {
  jest.setTimeout(180_000);

  it('reprise complète : décomptes, identifiants, fichiers à l\'octet près, chemins, scellé et rapport', async () => {
    const inst = await newInstallation();
    const tablesBefore = tableList(inst.db);
    const countsBefore = new Map(tablesBefore.map((t) => [t, Number(scalar(inst.db, `SELECT count(*) FROM "${t}"`))]));
    const membershipsBefore = Number(scalar(inst.db, 'SELECT count(*) FROM app_user'));
    const passwordsBefore = scalar(inst.db, `SELECT md5(string_agg(username || ':' || coalesce(password_hash, ''), ',' ORDER BY username)) FROM app_user`);

    const report = await execute(inst);

    expect(report).toMatchObject({ status: 'ok', exitCode: EXIT.OK, nothingToDo: false });
    expect(report.anomalies.filter((a) => a.severity === 'error' || a.severity === 'warning')).toEqual([]);
    expect(report.migration).toMatchObject({ executed: true, appliedBefore: false, appliedAfter: true });
    expect(report.migration.durationMs).toBeGreaterThan(0);

    // Décomptes : chaque table d'origine garde ses lignes, toutes dans le premier tenant.
    for (const table of tablesBefore) {
      const row = report.tables.find((t) => t.table === table);
      expect(row?.verdict).toBe('identique');
      expect(row?.after).toBe(countsBefore.get(table));
      const tenantScoped = scalar(inst.db, `SELECT count(*) FROM information_schema.columns WHERE table_name = '${table}' AND column_name = 'tenant_id' AND table_schema = 'public'`) === '1';
      if (tenantScoped) {
        expect(Number(scalar(inst.db, `SELECT count(*) FROM "${table}" WHERE tenant_id = 1`))).toBe(countsBefore.get(table));
        expect(Number(scalar(inst.db, `SELECT count(*) FROM "${table}" WHERE tenant_id <> 1`))).toBe(0);
      }
      expect(row?.contentIdentical === true || row?.contentIdentical === null).toBe(true);
    }
    expect(report.tables.find((t) => t.table === 'account')).toMatchObject({ expected: membershipsBefore, after: membershipsBefore });
    expect(report.tables.find((t) => t.table === 'tenant')).toMatchObject({ expected: 1, after: 1 });
    expect(report.tables.filter((t) => t.verdict === 'ecart')).toEqual([]);

    // Comptes : identifiants et mots de passe conservés, aucune adresse prouvée.
    expect(Number(scalar(inst.db, 'SELECT count(*) FROM account'))).toBe(membershipsBefore);
    expect(scalar(inst.db, `SELECT md5(string_agg(a.login || ':' || coalesce(a.password_hash, ''), ',' ORDER BY a.login)) FROM account a`)).toBe(passwordsBefore);
    expect(Number(scalar(inst.db, 'SELECT count(*) FROM app_user u JOIN account a ON a.account_id = u.account_id AND a.login = u.username'))).toBe(membershipsBefore);
    expect(Number(scalar(inst.db, 'SELECT count(*) FROM account WHERE email IS NOT NULL'))).toBe(0);
    expect(report.accounts).toMatchObject({ membershipsBefore, accountsCreated: membershipsBefore, identityPreserved: membershipsBefore, identityMismatch: 0, loginCollisions: 0, verifiedEmails: 0, emailShapedUsernames: 1, caseCollisionGroups: 1, caseCollisionUsers: 2 });
    expect(report.accounts.withoutEmail).toBeGreaterThan(0);

    // Fichiers à l'octet près.
    for (const [id, data] of inst.contents) {
      const moved = join(inst.root, '1', `${id}.pdf`);
      expect(existsSync(join(inst.root, `${id}.pdf`))).toBe(false);
      expect((await readFile(moved)).equals(data)).toBe(true);
    }
    for (const [rel, data] of inst.specialFiles) {
      const dest = join(inst.root, '1', ...rel.split('/'));
      expect((await readFile(dest)).equals(data)).toBe(true);
      expect(existsSync(join(inst.root, ...rel.split('/')))).toBe(false);
    }
    expect(existsSync(join(inst.root, '.keys', 'sealing-ed25519.pem'))).toBe(true);
    expect(report.files).toMatchObject({ referenced: FILE_COUNT, missing: 0, conflicts: 0, openFailed: 0, legacyLeftovers: 0 });
    expect(report.files.moved).toBe(FILE_COUNT + inst.specialFiles.size);
    expect(report.files.hashChecked).toBe(FILE_COUNT);
    expect(report.files.hashDifferentFromDatabase).toBe(0);

    // Chemins des scans réécrits, ligne sans chemin intacte.
    const paths = scalar(inst.db, 'SELECT string_agg(file_path, \'|\' ORDER BY mail_scanned_document_id) FROM mail_scanned_document WHERE file_path IS NOT NULL').split('|');
    expect(paths).toEqual(inst.scanPaths.map((p) => join(inst.root, '1', '_courriers-scans', p.split(/[\\/]/).pop() as string)));
    for (const p of paths) expect(existsSync(p)).toBe(true);
    expect(Number(scalar(inst.db, 'SELECT count(*) FROM mail_scanned_document WHERE file_path IS NULL'))).toBe(1);
    expect(report.scans).toMatchObject({ rows: 4, rewritten: 3, withoutPath: 1 });

    // Scellé : signature et contenu valides avant et après.
    expect(report.seals).toMatchObject({ total: 1, signatureChecked: true, signatureValid: 1, contentValidBefore: 1, contentValidAfter: 1 });

    // Rapport JSON + Markdown horodatés, journal des déplacements.
    const written = writeReports(report, inst.reports);
    expect(written.json).toMatch(/reprise-\d{8}-\d{6}\.json$/);
    expect(JSON.parse(readFileSync(written.json, 'utf8')).tables.length).toBeGreaterThan(80);
    expect(readFileSync(written.md, 'utf8')).toContain('## Décomptes par table');
    expect(existsSync(report.journal?.file as string)).toBe(true);
  });

  it('deuxième exécution : rien à faire, code 0, aucun doublon ni perte', async () => {
    const inst = await newInstallation();
    const first = await execute(inst);
    expect(first.status).toBe('ok');
    const before = {
      accounts: scalar(inst.db, 'SELECT count(*) FROM account'),
      tenants: scalar(inst.db, 'SELECT count(*) FROM tenant'),
      docs: scalar(inst.db, 'SELECT count(*) FROM document WHERE tenant_id = 1'),
      tree: (await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`),
    };

    const second = await execute(inst);

    expect(second).toMatchObject({ status: 'rien-a-faire', exitCode: EXIT.OK, nothingToDo: true });
    expect(second.migration).toMatchObject({ appliedBefore: true, executed: false });
    expect(second.files.moved).toBe(0);
    expect(second.tables.filter((t) => t.verdict === 'ecart')).toEqual([]);
    expect(scalar(inst.db, 'SELECT count(*) FROM account')).toBe(before.accounts);
    expect(scalar(inst.db, 'SELECT count(*) FROM tenant')).toBe(before.tenants);
    expect(scalar(inst.db, 'SELECT count(*) FROM document WHERE tenant_id = 1')).toBe(before.docs);
    expect((await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`)).toEqual(before.tree);
  });

  it('essai à blanc : ni la base ni les fichiers ne sont modifiés', async () => {
    const inst = await newInstallation();
    const treeBefore = (await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`);

    const report = await execute(inst, { args: { mode: 'dry-run', backupAt: undefined } });

    expect(report).toMatchObject({ status: 'apercu', exitCode: EXIT.OK });
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');
    expect(scalar(inst.db, `SELECT count(*) FROM information_schema.columns WHERE table_name = 'document' AND column_name = 'tenant_id'`)).toBe('0');
    expect((await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`)).toEqual(treeBefore);
    expect(report.files.moved).toBe(FILE_COUNT + inst.specialFiles.size);
    expect(report.scans.rewritten).toBe(3);
    expect(report.backup.status).toBe('non-fournie');
  });

  it('refuse --confirm sans attestation valide, sans rien modifier', async () => {
    const inst = await newInstallation();
    const treeBefore = (await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`);
    for (const backupAt of [undefined, new Date(Date.now() - 40 * 3_600_000).toISOString(), new Date(Date.now() + 5 * 3_600_000).toISOString()]) {
      const report = await execute(inst, { args: { backupAt } });
      expect(report).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    }
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');
    expect((await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`)).toEqual(treeBefore);
  });

  it('simulation d\'échec en cours de déplacement : annulation, base et fichiers comme avant', async () => {
    const inst = await newInstallation();
    const treeBefore = (await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`);
    let calls = 0;

    const report = await execute(inst, { shouldStop: () => (calls += 1) > 20 });

    expect(report).toMatchObject({ status: 'echec-annule', exitCode: EXIT.FAILURE });
    expect(report.rollback).toMatchObject({ performed: true, failed: 0 });
    expect(report.rollback?.restored).toBeGreaterThanOrEqual(20);
    expect((await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`)).toEqual(treeBefore);
    for (const [id, data] of inst.contents) expect((await readFile(join(inst.root, `${id}.pdf`))).equals(data)).toBe(true);
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');
    expect(scalar(inst.db, 'SELECT count(*) FROM mail_scanned_document WHERE file_path LIKE \'%/1/%\' OR file_path LIKE \'%\\\\1\\\\%\'')).toBe('0');
  });

  it('migration en échec : rien n\'est appliqué (tout ou rien) et les fichiers reviennent à leur place', async () => {
    const inst = await newInstallation();
    const treeBefore = (await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`);
    // Une ligne qui ferait échouer la migration à mi-parcours : un identifiant vide viole ck_account_login.
    scalar(inst.db, `INSERT INTO app_user (username, first_name, last_name) VALUES (' ', 'X', 'Y')`);

    const report = await execute(inst);

    expect(report).toMatchObject({ status: 'echec-annule', exitCode: EXIT.FAILURE });
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');
    expect(scalar(inst.db, `SELECT count(*) FROM information_schema.columns WHERE table_name = 'app_user' AND column_name IN ('tenant_id', 'account_id')`)).toBe('0');
    expect((await listTree(inst.root)).map((e) => `${e.relativePath}:${e.bytes}`)).toEqual(treeBefore);
  });

  it('fichier manquant et conflit : refus avant tout changement ; tolérance explicite pour les manquants', async () => {
    const inst = await newInstallation();
    const [firstId, secondId] = [...inst.contents.keys()];
    await rm(join(inst.root, `${firstId}.pdf`));

    const dry = await execute(inst, { args: { mode: 'dry-run', backupAt: undefined } });
    expect(dry).toMatchObject({ exitCode: EXIT.ANOMALIES });
    expect(dry.files.missing).toBe(1);

    const refused = await execute(inst);
    expect(refused).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');

    await mkdir(join(inst.root, '1'), { recursive: true });
    await writeFile(join(inst.root, '1', `${secondId}.pdf`), 'contenu different');
    const conflict = await execute(inst, { args: { tolerateMissingFiles: true } });
    expect(conflict).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    expect(conflict.files.conflicts).toBe(1);
    expect(scalar(inst.db, `SELECT to_regclass('tenant') IS NULL`)).toBe('t');

    await rm(join(inst.root, '1', `${secondId}.pdf`));
    const tolerated = await execute(inst, { args: { tolerateMissingFiles: true } });
    expect(tolerated).toMatchObject({ status: 'anomalies', exitCode: EXIT.ANOMALIES });
    expect(tolerated.files.missing).toBe(1);
    expect(tolerated.tables.filter((t) => t.verdict === 'ecart')).toEqual([]);
    expect(scalar(inst.db, 'SELECT count(*) FROM document WHERE tenant_id = 1')).toBe(String(FILE_COUNT));
  });

  it('échantillon de contrôle SHA-256 : les fichiers scellés sont toujours contrôlés', async () => {
    const inst = await newInstallation();
    const report = await execute(inst, { args: { verifySample: 4 } });
    expect(report.status).toBe('ok');
    expect(report.files.hashChecked).toBeLessThan(FILE_COUNT);
    expect(report.files.hashChecked).toBeGreaterThanOrEqual(4);
    expect(report.seals).toMatchObject({ contentValidBefore: 1, contentValidAfter: 1, signatureValid: 1 });
  });
});

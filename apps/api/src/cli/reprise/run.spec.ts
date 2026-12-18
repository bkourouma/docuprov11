import { existsSync, readFileSync } from 'node:fs';
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

import { listTree } from '@archivage/storage';

import type { RepriseArgs } from './args';
import { FakeRepriseDb } from './reprise-db.fake';
import { EXIT } from './report';
import { runReprise, writeReports, type RepriseDeps } from './run';

let work: string;
let root: string;
let reports: string;
let db: FakeRepriseDb;
let migrationCalls: number;

async function put(path: string, content: string): Promise<void> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
}

async function tree(dir: string): Promise<string[]> {
  return (await listTree(dir)).map((e) => `${e.relativePath}:${e.bytes}`);
}

function args(overrides: Partial<RepriseArgs> = {}): RepriseArgs {
  return {
    mode: 'confirm',
    archivesRoot: root,
    databaseUrl: 'postgresql://user:secret@127.0.0.1:5432/test',
    reportDir: reports,
    backupAt: new Date(Date.now() - 3_600_000).toISOString(),
    tolerateMissingFiles: false,
    contentChecksum: true,
    help: false,
    ...overrides,
  };
}

function deps(overrides: Partial<RepriseDeps> = {}): RepriseDeps {
  return {
    args: args(),
    db,
    applyMigration: async () => {
      migrationCalls += 1;
      db.migrate();
    },
    ...overrides,
  };
}

beforeEach(async () => {
  work = await mkdtemp(join(tmpdir(), 'reprise-run-'));
  root = join(work, 'ARCHIVES');
  reports = join(work, 'rapports');
  migrationCalls = 0;
  await put(join(root, '10.pdf'), 'PDF-DIX');
  await put(join(root, '11.pdf'), 'PDF-ONZE');
  await put(join(root, 'collab', '10.bin'), 'YJS');
  await put(join(root, '_branding', 'logo.png'), 'LOGO');
  await put(join(root, '_courriers-scans', 's.pdf'), 'SCAN');
  await put(join(root, '_incoming', '3', 'x.tif'), 'TIF');
  await put(join(root, '99.pdf'), 'ORPHELIN');
  db = new FakeRepriseDb();
  db.tables.get('document_file')!.rows = 2;
  db.tables.get('mail_scanned_document')!.rows = 1;
  db.fileRefs = [
    { fileId: 10, extension: '.pdf', hash: null, documentVersionId: 1 },
    { fileId: 11, extension: 'pdf', hash: null, documentVersionId: 1 },
  ];
  db.scanned = [{ id: 1, filePath: join(root, '_courriers-scans', 's.pdf') }];
});

afterEach(async () => {
  await rm(work, { recursive: true, force: true });
});

describe('reprise : essai à blanc', () => {
  it('ne modifie ni la base ni les fichiers et rapporte le plan', async () => {
    const snapshot = await tree(root);
    const report = await runReprise(deps({ args: args({ mode: 'dry-run', backupAt: undefined }) }));

    expect(report).toMatchObject({ status: 'apercu', exitCode: EXIT.OK, mode: 'dry-run' });
    expect(await tree(root)).toEqual(snapshot);
    expect(db.migrated).toBe(false);
    expect(migrationCalls).toBe(0);
    expect(db.rewriteCalls).toBe(0);
    expect(existsSync(reports)).toBe(false);
    expect(report.files).toMatchObject({ referenced: 2, moved: 6, orphanFlatFiles: 1 });
    expect(report.scans.rewritten).toBe(1);
    expect(report.backup.status).toBe('non-fournie');
  });
});

describe('reprise : refus sans attestation', () => {
  it.each([
    ['absente', {}],
    ['périmée', { backupAt: new Date(Date.now() - 30 * 3_600_000).toISOString() }],
    ['future', { backupAt: new Date(Date.now() + 3 * 3_600_000).toISOString() }],
  ])('refuse --confirm avec une attestation %s, sans rien toucher', async (_name, extra) => {
    const snapshot = await tree(root);
    const report = await runReprise(deps({ args: args({ backupAt: undefined, ...extra }) }));
    expect(report).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    expect(await tree(root)).toEqual(snapshot);
    expect(migrationCalls).toBe(0);
    expect(existsSync(reports)).toBe(false);
  });

  it('refuse une racine d\'archives inexistante', async () => {
    const report = await runReprise(deps({ args: args({ archivesRoot: join(work, 'inexistant') }) }));
    expect(report.exitCode).toBe(EXIT.REFUSED);
    expect(migrationCalls).toBe(0);
  });
});

describe('reprise : exécution', () => {
  it('déplace tout, applique la migration, réécrit les chemins et vérifie les décomptes', async () => {
    const report = await runReprise(deps());

    expect(report).toMatchObject({ status: 'ok', exitCode: EXIT.OK, nothingToDo: false });
    expect(report.anomalies.filter((a) => a.severity !== 'info')).toEqual([]);
    expect(migrationCalls).toBe(1);
    expect(report.migration).toMatchObject({ executed: true, appliedBefore: false, appliedAfter: true });
    expect(report.tables.every((t) => t.verdict === 'identique' || t.verdict === 'nouvelle-table')).toBe(true);
    expect(report.tables.find((t) => t.table === 'account')).toMatchObject({ expected: 3, after: 3 });
    expect(report.accounts).toMatchObject({ accountsCreated: 3, identityPreserved: 3, emailShapedUsernames: 1 });
    expect(await tree(root)).toEqual([
      '1/10.pdf:7',
      '1/11.pdf:8',
      '1/_branding/logo.png:4',
      '1/_courriers-scans/s.pdf:4',
      '1/_incoming/3/x.tif:3',
      '1/collab/10.bin:3',
      '99.pdf:8',
    ]);
    expect(db.scanned[0]?.filePath).toBe(join(root, '1', '_courriers-scans', 's.pdf'));
    expect(report.files).toMatchObject({ moved: 6, missing: 0, conflicts: 0, openChecked: 5, openFailed: 0 });
    expect(report.journal?.entries).toBe(6);
    expect(readFileSync(report.journal!.file, 'utf8').trim().split('\n')).toHaveLength(8); // début + 6 + fin

    const written = writeReports(report, reports);
    expect(JSON.parse(readFileSync(written.json, 'utf8')).status).toBe('ok');
    expect(readFileSync(written.md, 'utf8')).toContain('Reprise réussie');
    expect((await readdir(reports)).filter((n) => /^reprise-\d{8}-\d{6}\.(json|md)$/.test(n))).toHaveLength(2);
  });

  it('relancée après succès : rien à faire, code 0, aucun doublon', async () => {
    await runReprise(deps());
    const after = await tree(root);
    const again = await runReprise(deps());

    expect(again).toMatchObject({ status: 'rien-a-faire', exitCode: EXIT.OK, nothingToDo: true });
    expect(migrationCalls).toBe(1);
    expect(await tree(root)).toEqual(after);
    expect(db.tables.get('account')?.rows).toBe(3);
    expect(db.tables.get('tenant')?.rows).toBe(1);
  });

  it('un décompte différent après la reprise donne un code de sortie non nul', async () => {
    const report = await runReprise(deps({ applyMigration: async () => db.migrate({ dropRowsOf: 'document' }) }));
    expect(report).toMatchObject({ status: 'ecart', exitCode: EXIT.FAILURE });
    expect(report.tables.find((t) => t.table === 'document')).toMatchObject({ verdict: 'ecart', before: 5, after: 4 });
  });
});

describe('reprise : annulation en cas d\'erreur', () => {
  it('une migration en échec ramène les fichiers à leur place', async () => {
    const snapshot = await tree(root);
    const report = await runReprise(deps({ applyMigration: async () => { throw new Error('échec simulé de la migration'); } }));

    expect(report).toMatchObject({ status: 'echec-annule', exitCode: EXIT.FAILURE });
    expect(report.rollback).toMatchObject({ performed: true, failed: 0 });
    expect(report.rollback?.restored).toBe(6);
    expect(await tree(root)).toEqual(snapshot);
    expect(db.migrated).toBe(false);
    expect(db.scanned[0]?.filePath).toBe(join(root, '_courriers-scans', 's.pdf'));
    expect(report.anomalies.map((a) => a.message).join(' ')).toContain('échec simulé de la migration');
  });

  it('une interruption en cours de déplacement annule les déplacements déjà faits', async () => {
    const snapshot = await tree(root);
    let calls = 0;
    const report = await runReprise(deps({ shouldStop: () => (calls += 1) > 3 }));

    expect(report).toMatchObject({ status: 'echec-annule', exitCode: EXIT.FAILURE });
    expect(await tree(root)).toEqual(snapshot);
    expect(migrationCalls).toBe(0);
    expect(db.migrated).toBe(false);
  });

  it('un échec de la réécriture des chemins (une transaction) annule aussi les déplacements', async () => {
    const snapshot = await tree(root);
    db.failRewrite = true;
    const report = await runReprise(deps());

    expect(report.status).toBe('echec-annule');
    expect(await tree(root)).toEqual(snapshot);
    expect(db.scanned[0]?.filePath).toBe(join(root, '_courriers-scans', 's.pdf'));
    expect(report.notes.join(' ')).toContain('restée migrée');
  });
});

describe('reprise : fichiers manquants et conflits', () => {
  it('un fichier manquant bloque --confirm, et donne le code 3 en essai à blanc', async () => {
    await rm(join(root, '11.pdf'));
    const dry = await runReprise(deps({ args: args({ mode: 'dry-run', backupAt: undefined }) }));
    expect(dry.exitCode).toBe(EXIT.ANOMALIES);
    expect(dry.files.missing).toBe(1);

    const snapshot = await tree(root);
    const refused = await runReprise(deps());
    expect(refused).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    expect(await tree(root)).toEqual(snapshot);
  });

  it('avec --tolerate-missing-files, la reprise va au bout et sort avec le code 3', async () => {
    await rm(join(root, '11.pdf'));
    const report = await runReprise(deps({ args: args({ tolerateMissingFiles: true }) }));
    expect(report).toMatchObject({ status: 'anomalies', exitCode: EXIT.ANOMALIES });
    expect(report.files.missing).toBe(1);
    expect(existsSync(join(root, '1', '10.pdf'))).toBe(true);
  });

  it('un conflit de contenu bloque la reprise sans rien déplacer', async () => {
    await put(join(root, '1', '10.pdf'), 'AUTRE CONTENU');
    const snapshot = await tree(root);
    const report = await runReprise(deps());
    expect(report).toMatchObject({ status: 'refuse', exitCode: EXIT.REFUSED });
    expect(report.files.conflicts).toBe(1);
    expect(await tree(root)).toEqual(snapshot);
    expect(migrationCalls).toBe(0);
  });

  it('un doublon identique est dédoublonné (original retiré, copie conservée)', async () => {
    await put(join(root, '1', '10.pdf'), 'PDF-DIX');
    const report = await runReprise(deps());
    expect(report.status).toBe('ok');
    expect(report.files.deduplicated).toBe(1);
    expect(existsSync(join(root, '10.pdf'))).toBe(false);
  });
});

// Test d'intégration des contraintes de schéma du socle multi-tenant (migrations
// 20261218160000_tenant_constraints et 20261218170000_acquisition_batch_qr_report).
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie : URL d'un serveur PostgreSQL JETABLE dont la
// base désignée est migrée (avec ou sans les deux migrations ci-dessus : l'état antérieur est
// rétabli sur chaque copie). Chaque scénario travaille sur une COPIE de cette base (CREATE DATABASE
// ... TEMPLATE, aucune session ne doit rester ouverte sur la base d'origine), supprimée en fin de
// suite. Le SQL est appliqué avec psql : variable d'environnement MT_PSQL_PATH (défaut
// D:\Program Files\PostgreSQL\18\bin\psql.exe). À lancer en série (`--runInBand`).
import { execSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Contraintes de schéma multi-tenant — intégration PostgreSQL'
  : 'Contraintes de schéma multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers un PG jetable migré)';

const PSQL = process.env.MT_PSQL_PATH ?? 'D:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe';
const DB_PKG = resolve(__dirname, '../../../../../packages/db');
const MIGRATIONS = join(DB_PKG, 'prisma', 'migrations');
const MIG_CONSTRAINTS = join(MIGRATIONS, '20261218160000_tenant_constraints', 'migration.sql');
const MIG_QR_REPORT = join(
  MIGRATIONS,
  '20261218170000_acquisition_batch_qr_report',
  'migration.sql',
);
const SUFFIX = Date.now().toString(36);

interface Run {
  status: number;
  stdout: string;
  stderr: string;
}

function connection(dbName?: string): { args: string[]; display: string } {
  const u = new URL(url as string);
  const db = dbName ?? u.pathname.replace(/^\//, '');
  return {
    args: [
      '-X',
      '-h',
      u.hostname,
      '-p',
      u.port || '5432',
      '-U',
      decodeURIComponent(u.username || 'postgres'),
      '-d',
      db,
    ],
    display: `${u.protocol}//${u.username}@${u.host}/${db}`,
  };
}

function psqlRun(db: string | undefined, sql: string, extra: string[] = []): Run {
  const r = spawnSync(
    PSQL,
    [...connection(db).args, '-tA', '-v', 'ON_ERROR_STOP=1', ...extra, '-f', '-'],
    {
      input: sql,
      encoding: 'utf8',
      env: { ...process.env, PGCLIENTENCODING: 'UTF8', PGOPTIONS: '-c lc_messages=C' },
    },
  );
  return { status: r.status ?? -1, stdout: r.stdout ?? '', stderr: r.stderr ?? '' };
}

function sql(db: string, text: string): string {
  const r = psqlRun(db, text);
  if (r.status !== 0) throw new Error(`psql a échoué : ${r.stderr}`);
  return r.stdout.trim();
}

function applyFile(db: string, file: string): Run {
  return psqlRun(db, readFileSync(file, 'utf8'), ['-1']);
}

/** Rétablit l'état antérieur aux deux migrations (pour une base d'origine déjà migrée plus loin). */
const RESET_SQL = `
DROP INDEX IF EXISTS "ux_role_name_active";
DROP INDEX IF EXISTS "ux_ged_space_label_active";
DROP INDEX IF EXISTS "ged_space_tenant_id_publication_slug_key";
DROP INDEX IF EXISTS "acquisition_batch_tenant_id_batch_guid_key";
DROP INDEX IF EXISTS "wf_timer_tenant_id_status_fire_at_idx";
DROP INDEX IF EXISTS "ux_data_change_audit_wf_event_held";
ALTER TABLE "acquisition_batch" DROP COLUMN IF EXISTS "qr_report";
CREATE UNIQUE INDEX IF NOT EXISTS "ged_space_publication_slug_key" ON "ged_space"("publication_slug");
CREATE UNIQUE INDEX IF NOT EXISTS "acquisition_batch_batch_guid_key" ON "acquisition_batch"("batch_guid");
`;

/** Données de départ : doublons voulus, dans le tenant 1 ; mêmes noms dans le tenant 2 (autorisé). */
const SEED_SQL = `
SET session_replication_role = replica;
INSERT INTO tenant (name, slug) VALUES ('Second tenant', 'second-${SUFFIX}');
INSERT INTO role (tenant_id, name, is_active) VALUES
  (1, 'Admin', true), (1, 'admin', true), (1, 'ADMIN', true), (1, 'Admin (2)', true),
  (1, 'Admin', false),
  (1, repeat('x', 200), true), (1, repeat('x', 200), true),
  ((SELECT max(tenant_id) FROM tenant), 'Admin', true), ((SELECT max(tenant_id) FROM tenant), 'admin', false);
INSERT INTO ged_space (tenant_id, label, kind, owner_user_group_id, is_active) VALUES
  (1, 'Compta', 0, 1, true), (1, 'compta', 0, 1, true), (1, 'Compta', 0, 1, false),
  ((SELECT max(tenant_id) FROM tenant), 'Compta', 0, 1, true);
`;

suite(title, () => {
  const copies: string[] = [];
  let admin: (text: string) => void;
  let tenant2 = 0;

  function createCopy(label: string, applyMigrations: boolean, seed: boolean): string {
    const name = `mt_tc_${SUFFIX}_${label}`;
    admin(
      `CREATE DATABASE "${name}" TEMPLATE "${new URL(url as string).pathname.replace(/^\//, '')}"`,
    );
    copies.push(name);
    sql(name, RESET_SQL);
    if (seed) sql(name, SEED_SQL);
    if (applyMigrations) {
      const r = applyFile(name, MIG_CONSTRAINTS);
      if (r.status !== 0) throw new Error(`migration en échec : ${r.stderr}`);
      const r2 = applyFile(name, MIG_QR_REPORT);
      if (r2.status !== 0) throw new Error(`migration qr_report en échec : ${r2.stderr}`);
    }
    return name;
  }

  function secondTenant(db: string): number {
    return Number(sql(db, `SELECT max(tenant_id) FROM tenant`));
  }

  beforeAll(() => {
    if (!existsSync(PSQL)) throw new Error(`psql introuvable : ${PSQL} (variable MT_PSQL_PATH)`);
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    admin = (text) => {
      const r = psqlRun('postgres', text);
      if (r.status !== 0) throw new Error(`psql (administration) a échoué : ${r.stderr}`);
    };
  }, 60_000);

  afterAll(() => {
    for (const name of copies) {
      try {
        admin(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
      } catch {
        // base jetable : tant pis.
      }
    }
  }, 60_000);

  describe('rattrapage des doublons existants', () => {
    let db: string;
    let migrationRun: Run;

    beforeAll(() => {
      db = createCopy('dup', false, true);
      tenant2 = secondTenant(db);
      migrationRun = applyFile(db, MIG_CONSTRAINTS);
    }, 120_000);

    it('la migration réussit malgré des doublons voulus', () => {
      expect(migrationRun.status).toBe(0);
    });

    it('renomme les rôles en doublon de façon déterministe, le plus ancien identifiant gardant son nom', () => {
      const names = sql(
        db,
        `SELECT string_agg(name, '|' ORDER BY role_id) FROM role WHERE tenant_id = 1 AND is_active AND name NOT LIKE 'xxx%'`,
      );
      expect(names).toBe('Admin|admin (3)|ADMIN (4)|Admin (2)');
      // Le rôle inactif homonyme et le tenant voisin ne sont pas touchés.
      expect(
        sql(
          db,
          `SELECT count(*) FROM role WHERE tenant_id = 1 AND NOT is_active AND name = 'Admin'`,
        ),
      ).toBe('1');
      expect(
        sql(
          db,
          `SELECT string_agg(name, '|' ORDER BY role_id) FROM role WHERE tenant_id = ${tenant2}`,
        ),
      ).toBe('Admin|admin');
    });

    it("tronque le nom d'origine pour respecter la longueur de colonne", () => {
      const lens = sql(
        db,
        `SELECT string_agg(length(name)::text || ':' || right(name, 4), '|' ORDER BY role_id) FROM role WHERE name LIKE 'xxx%'`,
      );
      expect(lens).toBe('200:xxxx|200: (2)');
    });

    it('renomme les espaces en doublon et laisse les libellés identiques de deux tenants', () => {
      expect(
        sql(
          db,
          `SELECT string_agg(label, '|' ORDER BY ged_space_id) FROM ged_space WHERE tenant_id = 1`,
        ),
      ).toBe('Compta|compta (2)|Compta');
      expect(
        sql(db, `SELECT string_agg(label, '|') FROM ged_space WHERE tenant_id = ${tenant2}`),
      ).toBe('Compta');
    });

    it('consigne chaque renommage (ancien -> nouveau)', () => {
      const notices = migrationRun.stderr
        .split('\n')
        .filter((l) => l.includes('tenant_constraints:'));
      expect(notices.some((l) => l.includes('"admin" -> "admin (3)"'))).toBe(true);
      expect(notices.some((l) => l.includes('"ADMIN" -> "ADMIN (4)"'))).toBe(true);
      expect(notices.some((l) => l.includes('"compta" -> "compta (2)"'))).toBe(true);
      expect(notices).toHaveLength(4);
    });

    it('rejouer la logique sur une autre copie identique donne le même résultat', () => {
      const other = createCopy('dup2', true, true);
      const dump = (d: string) =>
        sql(
          d,
          `SELECT (SELECT string_agg(role_id || '=' || name, '|' ORDER BY role_id) FROM role) || '#' || (SELECT string_agg(ged_space_id || '=' || label, '|' ORDER BY ged_space_id) FROM ged_space)`,
        );
      // Les identifiants sont comparés relativement : les deux copies partent du même modèle.
      expect(dump(other)).toBe(dump(db));
    }, 120_000);

    it('ré-exécuter la migration est sans effet et sans erreur', () => {
      const before = sql(db, `SELECT md5(string_agg(name, '|' ORDER BY role_id)) FROM role`);
      const again = applyFile(db, MIG_CONSTRAINTS);
      expect(again.status).toBe(0);
      expect(
        again.stderr.split('\n').filter((l) => l.includes('tenant_constraints:')),
      ).toHaveLength(0);
      expect(sql(db, `SELECT md5(string_agg(name, '|' ORDER BY role_id)) FROM role`)).toBe(before);
      expect(applyFile(db, MIG_QR_REPORT).status).toBe(0);
      expect(applyFile(db, MIG_QR_REPORT).status).toBe(0);
    });
  });

  describe('contraintes posées (base sans doublon)', () => {
    let db: string;
    let t2: number;

    beforeAll(() => {
      db = createCopy('ok', true, false);
      sql(db, `INSERT INTO tenant (name, slug) VALUES ('Tenant bis', 'bis-${SUFFIX}')`);
      t2 = secondTenant(db);
    }, 120_000);

    const insertRole = (tenantId: number, name: string, active = true) =>
      psqlRun(
        db,
        `SET session_replication_role = replica; INSERT INTO role (tenant_id, name, is_active) VALUES (${tenantId}, '${name}', ${active})`,
      );
    const insertSpace = (tenantId: number, label: string, slug: string | null = null) =>
      psqlRun(
        db,
        `SET session_replication_role = replica; INSERT INTO ged_space (tenant_id, label, kind, owner_user_group_id, publication_slug) VALUES (${tenantId}, '${label}', ${slug ? 3 : 0}, 1, ${slug ? `'${slug}'` : 'NULL'})`,
      );
    const insertBatch = (tenantId: number, guid: string) =>
      psqlRun(
        db,
        `SET session_replication_role = replica; INSERT INTO acquisition_batch (tenant_id, batch_guid) VALUES (${tenantId}, '${guid}')`,
      );

    it("refuse un nom de rôle en double dans un même tenant (sans égard à la casse), l'accepte dans un autre", () => {
      expect(insertRole(1, 'Archiviste').status).toBe(0);
      const dup = insertRole(1, 'ARCHIVISTE');
      expect(dup.status).not.toBe(0);
      expect(dup.stderr).toContain('ux_role_name_active');
      expect(insertRole(t2, 'Archiviste').status).toBe(0);
    });

    it('un rôle inactif libère son nom', () => {
      expect(insertRole(1, 'Ancien', false).status).toBe(0);
      expect(insertRole(1, 'Ancien').status).toBe(0);
      expect(insertRole(1, 'ancien', false).status).toBe(0);
    });

    it("refuse un libellé d'espace en double dans un même tenant, l'accepte dans un autre", () => {
      expect(insertSpace(1, 'Juridique').status).toBe(0);
      const dup = insertSpace(1, 'JURIDIQUE');
      expect(dup.status).not.toBe(0);
      expect(dup.stderr).toContain('ux_ged_space_label_active');
      expect(insertSpace(t2, 'Juridique').status).toBe(0);
    });

    it('le slug de publication est unique par tenant', () => {
      expect(insertSpace(1, 'Pub A', 'rapport-annuel').status).toBe(0);
      expect(insertSpace(t2, 'Pub B', 'rapport-annuel').status).toBe(0);
      const dup = insertSpace(1, 'Pub C', 'rapport-annuel');
      expect(dup.status).not.toBe(0);
      expect(dup.stderr).toContain('ged_space_tenant_id_publication_slug_key');
      // Plusieurs espaces sans slug restent possibles.
      expect(insertSpace(1, 'Sans slug 1').status).toBe(0);
      expect(insertSpace(1, 'Sans slug 2').status).toBe(0);
    });

    it('le guid de lot est unique par tenant', () => {
      const guid = '11111111-2222-3333-4444-555555555555';
      expect(insertBatch(1, guid).status).toBe(0);
      expect(insertBatch(t2, guid).status).toBe(0);
      const dup = insertBatch(1, guid);
      expect(dup.status).not.toBe(0);
      expect(dup.stderr).toContain('acquisition_batch_tenant_id_batch_guid_key');
    });

    it("l'index des minuteries par tenant existe et est valide", () => {
      expect(
        sql(
          db,
          `SELECT indexdef FROM pg_indexes WHERE indexname = 'wf_timer_tenant_id_status_fire_at_idx'`,
        ),
      ).toContain('(tenant_id, status, fire_at)');
      expect(
        sql(
          db,
          `SELECT indisvalid FROM pg_index WHERE indexrelid = 'wf_timer_tenant_id_status_fire_at_idx'::regclass`,
        ),
      ).toBe('t');
    });

    it('une seule entrée de marqueur wf_event par tenant et par objet', () => {
      const ins = (tenantId: number, ref: string, kind: string) =>
        psqlRun(
          db,
          `INSERT INTO data_change_audit (tenant_id, object_ref, old_value) VALUES (${tenantId}, '${ref}', '${kind}')`,
        );
      expect(ins(1, 'wf_event:doc.created:document:7', 'held_during_suspension').status).toBe(0);
      const dup = ins(1, 'wf_event:doc.created:document:7', 'held_during_suspension');
      expect(dup.status).not.toBe(0);
      expect(dup.stderr).toContain('ux_data_change_audit_wf_event_held');
      expect(ins(t2, 'wf_event:doc.created:document:7', 'held_during_suspension').status).toBe(0);
      // Les autres lignes d'audit (autre nature) ne sont pas concernées.
      expect(ins(1, 'wf_event:doc.created:document:7', 'autre').status).toBe(0);
      expect(ins(1, 'wf_event:doc.created:document:7', 'autre').status).toBe(0);
    });

    it('la colonne qr_report est un JSONB facultatif', () => {
      expect(
        sql(
          db,
          `SELECT data_type || '/' || is_nullable FROM information_schema.columns WHERE table_name = 'acquisition_batch' AND column_name = 'qr_report'`,
        ),
      ).toBe('jsonb/YES');
    });
  });

  describe("marqueurs d'audit déjà en double", () => {
    it("la clé n'est pas posée, la migration réussit et ne touche pas aux lignes d'audit", () => {
      const db = createCopy('aud', false, false);
      sql(
        db,
        `INSERT INTO data_change_audit (tenant_id, object_ref, old_value) VALUES
           (1, 'wf_event:x:y:1', 'held_during_suspension'), (1, 'wf_event:x:y:1', 'held_during_suspension')`,
      );
      const r = applyFile(db, MIG_CONSTRAINTS);
      expect(r.status).toBe(0);
      expect(r.stderr).toContain('NON posée');
      expect(
        sql(db, `SELECT count(*) FROM data_change_audit WHERE object_ref = 'wf_event:x:y:1'`),
      ).toBe('2');
      expect(
        sql(
          db,
          `SELECT count(*) FROM pg_indexes WHERE indexname = 'ux_data_change_audit_wf_event_held'`,
        ),
      ).toBe('0');
    }, 120_000);
  });

  describe('schéma Prisma', () => {
    it('`prisma migrate diff` ne signale aucune dérive sur les objets de ces migrations', () => {
      const db = createCopy('diff', true, false);
      const script = execSyncDiff(connection(db).display);
      // La base jetable porte d'autres écarts connus et étrangers (colonnes vector remplacées par text,
      // table de suivi du script) : seuls les objets de ces migrations sont contrôlés ici.
      expect(script).not.toMatch(
        /ged_space"|acquisition_batch|wf_timer|data_change_audit|qr_report/,
      );
      expect(script).not.toMatch(
        /ged_space_tenant_id_publication_slug_key|acquisition_batch_tenant_id_batch_guid_key|wf_timer_tenant_id_status_fire_at_idx/,
      );
    }, 180_000);
  });
});

function execSyncDiff(connectionUrl: string): string {
  return execSync(
    `pnpm exec prisma migrate diff --from-url "${connectionUrl}" --to-schema-datamodel prisma --script`,
    { cwd: DB_PKG, encoding: 'utf8', env: { ...process.env }, timeout: 150_000 },
  );
}

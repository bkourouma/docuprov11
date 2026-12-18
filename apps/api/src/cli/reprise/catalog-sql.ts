// Accès base de l'outil de reprise : TOUT le SQL brut de l'outil est ici (un seul fichier, pour
// faciliter la liste blanche tenue par la tâche H4 : contrôle des requêtes brutes sur tables tenant).
//
// Nature de ces requêtes : catalogue PostgreSQL (information_schema, pg_catalog), décomptes et
// empreintes de contenu sur TOUTES les tables, lecture des références de fichiers, réécriture des
// chemins des scans. Ce sont des opérations de PLATEFORME / de DDL exécutées une seule fois, hors
// application, sous `runAsPlatform({ unscoped: true })` : aucune n'est exposée par l'API ni par le
// worker et aucune ne reçoit de valeur venue d'un utilisateur. Les noms de tables viennent
// exclusivement du catalogue (jamais d'un argument) et sont de plus validés (`quoteIdent`).
//
// L'interface `RepriseDb` isole le reste de l'outil de Prisma : les tests unitaires utilisent un
// double en mémoire, les tests d'intégration le vrai PostgreSQL jetable.
import { createPrismaClient, runAsPlatform } from '@archivage/db';

/** Nom de la migration appliquée par la reprise. */
export const MULTI_TENANT_MIGRATION = '20261218120000_multi_tenant';

/** Premier tenant (l'installation d'origine). */
export const FIRST_TENANT_ID = 1;

const SAFE_IDENT = /^[a-z_][a-z0-9_]*$/;

/** Identifiant SQL entre guillemets ; refuse tout nom qui ne vient pas d'un catalogue sain. */
export function quoteIdent(name: string): string {
  if (!SAFE_IDENT.test(name)) throw new RangeError(`Identifiant SQL refusé : ${name}`);
  return `"${name}"`;
}

export interface TableInfo {
  name: string;
  columns: string[];
  hasTenantId: boolean;
}

export interface MigrationState {
  /** Ligne terminée dans `_prisma_migrations` (null : table absente, base non gérée par Prisma Migrate). */
  recordedByPrisma: boolean | null;
  /** Objets de la migration présents (table `tenant`, colonnes `app_user.account_id` et `tenant_id`). */
  structurePresent: boolean;
}

export interface FileRefRow {
  fileId: number;
  extension: string;
  /** Empreinte SHA-256 de référence enregistrée en base (document_file.hash), si elle existe. */
  hash: string | null;
  documentVersionId: number;
}

export interface ScannedRow {
  id: number;
  filePath: string | null;
}

export interface SealRow {
  documentId: number;
  payload: string;
  signature: string;
  keyFingerprint: string;
}

export interface AccountFacts {
  /** Utilisateurs (app_user) / appartenances. */
  memberships: number;
  /** Utilisateurs dont l'identifiant a la forme d'une adresse e-mail. */
  emailShapedUsernames: number;
  emailShapedUserIds: number[];
  /** Groupes d'identifiants qui ne diffèrent que par la casse (collisions possibles) et nombre d'utilisateurs concernés. */
  caseCollisionGroups: number;
  caseCollisionUsers: number;
  /** Utilisateurs sans adresse e-mail enregistrée. */
  withoutEmail: number;
  /** Utilisateurs sans mot de passe haché. */
  withoutPassword: number;
  /** Après migration seulement (colonnes absentes avant). */
  accounts?: number;
  /** Appartenances dont l'identifiant, le mot de passe, les noms et la langue sont repris à l'identique dans le compte. */
  identityPreserved?: number;
  identityMismatchUserIds?: number[];
  membershipsWithoutAccount?: number;
  operators?: number;
  accountsWithVerifiedEmail?: number;
  duplicateLogins?: number;
}

export interface RepriseDb {
  ping(): Promise<{ database: string; version: string }>;
  listTables(): Promise<TableInfo[]>;
  /** Nombre de lignes ; `tenantId` : seulement celles de ce tenant ; `exceptTenantId` : celles des autres tenants. */
  countRows(table: string, filter?: { tenantId?: number; exceptTenantId?: number }): Promise<number>;
  /** Empreinte MD5 du contenu (lignes triées, colonnes `excludeColumns` ignorées) : contrôle « sans modification de contenu ». */
  contentChecksum(table: string, excludeColumns: string[]): Promise<string>;
  migrationState(): Promise<MigrationState>;
  listFileRefs(): Promise<FileRefRow[]>;
  listScannedDocuments(): Promise<ScannedRow[]>;
  /** Réécrit les chemins en UNE transaction (tout ou rien) ; renvoie le nombre de lignes modifiées. */
  rewriteScanPaths(updates: Array<{ id: number; from: string; to: string }>): Promise<number>;
  accountFacts(): Promise<AccountFacts>;
  listSeals(): Promise<SealRow[]>;
  close(): Promise<void>;
}

type Row = Record<string, unknown>;

function num(value: unknown): number {
  return typeof value === 'bigint' ? Number(value) : Number(value ?? 0);
}

export interface PrismaRepriseDbOptions {
  databaseUrl: string;
  reason?: string;
}

/** Implémentation réelle : client Prisma étendu, contexte plateforme sans filtre (reprise de données). */
export function createPrismaRepriseDb(options: PrismaRepriseDbOptions): RepriseDb {
  const prisma = createPrismaClient({ datasources: { db: { url: options.databaseUrl } } });
  const reason = options.reason ?? 'reprise de l\'installation existante vers le premier tenant';
  const platform = <T>(fn: () => Promise<T>): Promise<T> => runAsPlatform(fn, { unscoped: true, reason });
  const query = <T extends Row>(sql: string, ...params: unknown[]): Promise<T[]> =>
    platform(() => prisma.$queryRawUnsafe<T[]>(sql, ...params));

  return {
    async ping() {
      const rows = await query<Row>('SELECT current_database() AS db, version() AS version');
      return { database: String(rows[0]?.db ?? ''), version: String(rows[0]?.version ?? '') };
    },

    async listTables() {
      const rows = await query<Row>(
        `SELECT t.table_name AS name, array_agg(c.column_name::text ORDER BY c.ordinal_position) AS columns
           FROM information_schema.tables t
           JOIN information_schema.columns c
             ON c.table_schema = t.table_schema AND c.table_name = t.table_name
          WHERE t.table_schema = current_schema()
            AND t.table_type = 'BASE TABLE'
            AND t.table_name <> '_prisma_migrations'
          GROUP BY t.table_name
          ORDER BY t.table_name`,
      );
      return rows.map((row) => {
        const columns = (row.columns as string[]) ?? [];
        return { name: String(row.name), columns, hasTenantId: columns.includes('tenant_id') };
      });
    },

    async countRows(table, filter) {
      const t = quoteIdent(table);
      let sql = `SELECT count(*)::text AS n FROM ${t}`;
      const params: unknown[] = [];
      if (filter?.tenantId !== undefined) {
        sql += ' WHERE "tenant_id" = $1';
        params.push(filter.tenantId);
      } else if (filter?.exceptTenantId !== undefined) {
        sql += ' WHERE "tenant_id" <> $1';
        params.push(filter.exceptTenantId);
      }
      const rows = await query<Row>(sql, ...params);
      return num(rows[0]?.n);
    },

    async contentChecksum(table, excludeColumns) {
      const t = quoteIdent(table);
      const excluded = excludeColumns.map((c) => `'${quoteIdent(c).slice(1, -1)}'`).join(', ');
      const minus = excluded.length > 0 ? ` - ARRAY[${excluded}]::text[]` : '';
      const rows = await query<Row>(
        `SELECT md5(coalesce(string_agg(r, E'\\n' ORDER BY r), '')) AS sum
           FROM (SELECT (to_jsonb(x)${minus})::text AS r FROM ${t} x) s`,
      );
      return String(rows[0]?.sum ?? '');
    },

    async migrationState() {
      const prismaTable = await query<Row>(`SELECT to_regclass('_prisma_migrations') IS NOT NULL AS present`);
      let recordedByPrisma: boolean | null = null;
      if (prismaTable[0]?.present === true) {
        const rows = await query<Row>(
          `SELECT count(*)::text AS n FROM "_prisma_migrations"
            WHERE migration_name = $1 AND finished_at IS NOT NULL AND rolled_back_at IS NULL`,
          MULTI_TENANT_MIGRATION,
        );
        recordedByPrisma = num(rows[0]?.n) > 0;
      }
      const structure = await query<Row>(
        `SELECT (to_regclass('tenant') IS NOT NULL)
            AND EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = current_schema() AND table_name = 'app_user' AND column_name = 'account_id')
            AND EXISTS (SELECT 1 FROM information_schema.columns
                         WHERE table_schema = current_schema() AND table_name = 'app_user' AND column_name = 'tenant_id')
            AS present`,
      );
      return { recordedByPrisma, structurePresent: structure[0]?.present === true };
    },

    async listFileRefs() {
      const rows = await query<Row>(
        `SELECT file_id, file_extension, hash, document_version_id FROM document_file ORDER BY file_id`,
      );
      return rows.map((row) => ({
        fileId: num(row.file_id),
        extension: String(row.file_extension ?? ''),
        hash: row.hash === null || row.hash === undefined ? null : String(row.hash),
        documentVersionId: num(row.document_version_id),
      }));
    },

    async listScannedDocuments() {
      const rows = await query<Row>(
        `SELECT mail_scanned_document_id AS id, file_path FROM mail_scanned_document ORDER BY mail_scanned_document_id`,
      );
      return rows.map((row) => ({
        id: num(row.id),
        filePath: row.file_path === null || row.file_path === undefined ? null : String(row.file_path),
      }));
    },

    async rewriteScanPaths(updates) {
      if (updates.length === 0) return 0;
      // runAsPlatform AUTOUR du $transaction (une requête Prisma est paresseuse).
      return platform(() =>
        prisma.$transaction(
          async (tx) => {
            let changed = 0;
            for (const update of updates) {
              changed += Number(
                await tx.$executeRawUnsafe(
                  `UPDATE "mail_scanned_document" SET "file_path" = $1
                    WHERE "mail_scanned_document_id" = $2 AND "file_path" = $3`,
                  update.to,
                  update.id,
                  update.from,
                ),
              );
            }
            if (changed !== updates.length) {
              throw new Error(`Réécriture des chemins : ${changed} ligne(s) modifiée(s) sur ${updates.length} attendue(s).`);
            }
            return changed;
          },
          { timeout: 10 * 60 * 1000, maxWait: 60 * 1000 },
        ),
      );
    },

    async accountFacts() {
      const state = await this.migrationState();
      const base = await query<Row>(
        `SELECT count(*)::text AS memberships,
                count(*) FILTER (WHERE username ~ '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$')::text AS email_shaped,
                count(*) FILTER (WHERE coalesce(btrim(email), '') = '')::text AS without_email,
                count(*) FILTER (WHERE coalesce(password_hash, '') = '')::text AS without_password
           FROM app_user`,
      );
      const shapedIds = await query<Row>(
        `SELECT user_id FROM app_user
          WHERE username ~ '^[^@[:space:]]+@[^@[:space:]]+\\.[^@[:space:]]+$'
          ORDER BY user_id LIMIT 200`,
      );
      const collisions = await query<Row>(
        `SELECT count(*)::text AS groups, coalesce(sum(n), 0)::text AS users
           FROM (SELECT count(*) AS n FROM app_user GROUP BY lower(username) HAVING count(*) > 1) g`,
      );
      const facts: AccountFacts = {
        memberships: num(base[0]?.memberships),
        emailShapedUsernames: num(base[0]?.email_shaped),
        emailShapedUserIds: shapedIds.map((row) => num(row.user_id)),
        caseCollisionGroups: num(collisions[0]?.groups),
        caseCollisionUsers: num(collisions[0]?.users),
        withoutEmail: num(base[0]?.without_email),
        withoutPassword: num(base[0]?.without_password),
      };
      if (!state.structurePresent) return facts;

      const accounts = await query<Row>(
        `SELECT count(*)::text AS accounts,
                count(*) FILTER (WHERE is_operator)::text AS operators,
                count(*) FILTER (WHERE email_verified_at IS NOT NULL)::text AS verified
           FROM account`,
      );
      const preserved = await query<Row>(
        `SELECT count(*) FILTER (WHERE a.account_id IS NULL)::text AS orphans,
                count(*) FILTER (
                  WHERE a.login = u.username
                    AND a.password_hash IS NOT DISTINCT FROM u.password_hash
                    AND a.first_name = u.first_name AND a.last_name = u.last_name
                    AND a.locale = u.locale AND a.must_change_pwd = u.must_change_pwd)::text AS preserved
           FROM app_user u LEFT JOIN account a ON a.account_id = u.account_id`,
      );
      const mismatches = await query<Row>(
        `SELECT u.user_id
           FROM app_user u LEFT JOIN account a ON a.account_id = u.account_id
          WHERE a.account_id IS NULL
             OR NOT (a.login = u.username
                     AND a.password_hash IS NOT DISTINCT FROM u.password_hash
                     AND a.first_name = u.first_name AND a.last_name = u.last_name
                     AND a.locale = u.locale AND a.must_change_pwd = u.must_change_pwd)
          ORDER BY u.user_id LIMIT 200`,
      );
      const duplicates = await query<Row>(
        `SELECT count(*)::text AS n FROM (SELECT login FROM account GROUP BY login HAVING count(*) > 1) d`,
      );
      return {
        ...facts,
        accounts: num(accounts[0]?.accounts),
        operators: num(accounts[0]?.operators),
        accountsWithVerifiedEmail: num(accounts[0]?.verified),
        identityPreserved: num(preserved[0]?.preserved),
        membershipsWithoutAccount: num(preserved[0]?.orphans),
        identityMismatchUserIds: mismatches.map((row) => num(row.user_id)),
        duplicateLogins: num(duplicates[0]?.n),
      };
    },

    async listSeals() {
      const present = await query<Row>(`SELECT to_regclass('document_seal') IS NOT NULL AS present`);
      if (present[0]?.present !== true) return [];
      const rows = await query<Row>(
        `SELECT document_id, payload, signature, key_fingerprint FROM document_seal ORDER BY document_id`,
      );
      return rows.map((row) => ({
        documentId: num(row.document_id),
        payload: String(row.payload),
        signature: String(row.signature),
        keyFingerprint: String(row.key_fingerprint),
      }));
    },

    async close() {
      await prisma.$disconnect();
    },
  };
}

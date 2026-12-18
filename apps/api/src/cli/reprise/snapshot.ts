// Instantanés de la base (avant / après) et comparaison table par table (FR-046, SC-003).
import {
  FIRST_TENANT_ID,
  type RepriseDb,
  type TableInfo,
} from './catalog-sql';
import type { Anomaly, TableComparison } from './report';

export interface TableSnapshot extends TableInfo {
  total: number;
  /** Lignes du premier tenant (seulement si la table porte `tenant_id`). */
  tenant1: number | null;
  checksum: string | null;
}

export type DbSnapshot = Map<string, TableSnapshot>;

/**
 * Colonnes ignorées par l'empreinte de contenu, EN PLUS des colonnes ajoutées par la migration :
 * `mail_scanned_document.file_path` est réécrit volontairement par la reprise (contrôlé à part).
 */
export const CHECKSUM_EXTRA_EXCLUDED: Readonly<Record<string, readonly string[]>> = {
  mail_scanned_document: ['file_path'],
};

export interface SnapshotOptions {
  contentChecksum: boolean;
  /** Pour l'instantané « après » : colonnes ajoutées par la migration (par table), à ignorer. */
  addedColumns?: ReadonlyMap<string, readonly string[]>;
}

export async function takeSnapshot(db: RepriseDb, options: SnapshotOptions): Promise<DbSnapshot> {
  const snapshot: DbSnapshot = new Map();
  for (const table of await db.listTables()) {
    const total = await db.countRows(table.name);
    const tenant1 = table.hasTenantId ? await db.countRows(table.name, { tenantId: FIRST_TENANT_ID }) : null;
    let checksum: string | null = null;
    if (options.contentChecksum) {
      const excluded = [...(CHECKSUM_EXTRA_EXCLUDED[table.name] ?? []), ...(options.addedColumns?.get(table.name) ?? [])];
      checksum = await db.contentChecksum(table.name, excluded);
    }
    snapshot.set(table.name, { ...table, total, tenant1, checksum });
  }
  return snapshot;
}

/** Colonnes présentes après et absentes avant, par table. */
export function addedColumnsBetween(before: ReadonlyMap<string, TableInfo>, after: ReadonlyMap<string, TableInfo>): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const [name, table] of after) {
    const prior = before.get(name);
    if (!prior) continue;
    const added = table.columns.filter((column) => !prior.columns.includes(column));
    if (added.length > 0) out.set(name, added);
  }
  return out;
}

/**
 * Écarts ATTENDUS : tables créées par la migration et leur contenu initial (justification en clair
 * pour le rapport). `account` : un compte par appartenance reprise.
 */
export const EXPECTED_NEW_TABLES: Readonly<Record<string, { rows: number | 'one-per-membership'; why: string }>> = {
  tenant: { rows: 1, why: 'premier tenant créé par la migration' },
  account: { rows: 'one-per-membership', why: 'un compte par utilisateur existant, identifiant conservé' },
  tenant_suspension: { rows: 0, why: 'table neuve, vide' },
  account_token: { rows: 0, why: 'table neuve, vide' },
  tenant_invitation: { rows: 0, why: 'table neuve, vide' },
  platform_audit: { rows: 0, why: 'table neuve, vide (journal de l\'exploitant)' },
  scan_agent_key: { rows: 0, why: 'table tenant neuve, vide' },
  connector_root: { rows: 0, why: 'table tenant neuve, vide' },
};

export interface CompareOptions {
  /** La migration n'était PAS appliquée avant la reprise (comparaison complète) ; sinon contrôle de cohérence seul. */
  fresh: boolean;
  tenantId: number;
}

export function compareSnapshots(
  before: DbSnapshot,
  after: DbSnapshot,
  options: CompareOptions,
): { tables: TableComparison[]; anomalies: Anomaly[]; mismatches: number } {
  const tables: TableComparison[] = [];
  const anomalies: Anomaly[] = [];
  let mismatches = 0;
  const names = [...new Set([...before.keys(), ...after.keys()])].sort();
  const membershipsBefore = before.get('app_user')?.total ?? 0;

  for (const name of names) {
    const b = before.get(name);
    const a = after.get(name);
    if (b && !a) {
      mismatches += 1;
      tables.push({ table: name, before: b.total, expected: b.total, after: null, otherTenants: null, verdict: 'absente-apres', contentIdentical: null, note: 'table disparue' });
      continue;
    }
    if (!a) continue;
    const afterCount = a.hasTenantId ? (a.tenant1 ?? 0) : a.total;
    const other = a.hasTenantId ? a.total - (a.tenant1 ?? 0) : null;
    if (!b) {
      const expectation = EXPECTED_NEW_TABLES[name];
      const expected = expectation === undefined ? null : expectation.rows === 'one-per-membership' ? membershipsBefore : expectation.rows;
      let verdict: TableComparison['verdict'] = 'nouvelle-table';
      let note = expectation?.why ?? 'table non prévue par la reprise';
      if (options.fresh && expected !== null && a.total !== expected) {
        verdict = 'ecart';
        mismatches += 1;
        note = `${note} ; attendu ${expected}, constaté ${a.total}`;
      } else if (!options.fresh && name === 'account' && a.total < membershipsBefore) {
        verdict = 'ecart';
        mismatches += 1;
      }
      if (expectation === undefined) {
        anomalies.push({ severity: 'info', code: 'unexpected-new-table', message: `Table ${name} apparue après la reprise sans être prévue : non comparée.` });
      }
      tables.push({ table: name, before: null, expected, after: a.total, otherTenants: null, verdict, contentIdentical: null, note });
      continue;
    }
    // Table présente avant et après.
    const beforeCount = options.fresh ? b.total : b.hasTenantId ? (b.tenant1 ?? 0) : b.total;
    let verdict: TableComparison['verdict'] = 'identique';
    let note: string | undefined;
    if (afterCount !== beforeCount) {
      verdict = 'ecart';
      note = `${beforeCount} avant, ${afterCount} après`;
    } else if (options.fresh && other !== null && other !== 0) {
      verdict = 'ecart';
      note = `${other} ligne(s) hors du premier tenant`;
    }
    let contentIdentical: boolean | null = null;
    if (options.fresh && b.checksum !== null && a.checksum !== null) {
      contentIdentical = b.checksum === a.checksum;
      if (!contentIdentical) {
        verdict = 'ecart';
        note = note ? `${note} ; contenu différent` : 'contenu des lignes différent';
      }
    }
    if (verdict === 'ecart') mismatches += 1;
    tables.push({ table: name, before: beforeCount, expected: beforeCount, after: afterCount, otherTenants: other, verdict, contentIdentical, note });
  }
  return { tables, anomalies, mismatches };
}

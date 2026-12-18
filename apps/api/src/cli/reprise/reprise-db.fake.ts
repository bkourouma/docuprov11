// Double en mémoire de `RepriseDb` pour les tests unitaires de l'orchestration (aucune base).
import {
  type AccountFacts,
  type FileRefRow,
  type MigrationState,
  type RepriseDb,
  type ScannedRow,
  type SealRow,
  type TableInfo,
} from './catalog-sql';

export interface FakeTable {
  columns: string[];
  rows: number;
  /** Lignes du premier tenant (après migration) ; défaut : toutes. */
  tenant1?: number;
  checksum?: string;
}

export class FakeRepriseDb implements RepriseDb {
  migrated = false;
  tables = new Map<string, FakeTable>();
  fileRefs: FileRefRow[] = [];
  scanned: ScannedRow[] = [];
  seals: SealRow[] = [];
  memberships = 3;
  failRewrite = false;
  rewriteCalls = 0;
  closed = false;

  constructor() {
    this.tables.set('app_user', { columns: ['user_id', 'username'], rows: 3 });
    this.tables.set('document', { columns: ['document_id', 'label'], rows: 5, checksum: 'doc' });
    this.tables.set('document_file', { columns: ['file_id', 'file_extension'], rows: 0 });
    this.tables.set('mail_scanned_document', { columns: ['mail_scanned_document_id', 'file_path'], rows: 0 });
    this.tables.set('permission_level', { columns: ['permission_level_id'], rows: 5 });
  }

  /** Effet de la migration simulée : colonne tenant_id partout, tables neuves, compte par membre. */
  migrate(options: { dropRowsOf?: string } = {}): void {
    this.migrated = true;
    for (const [name, table] of this.tables) {
      if (name === 'permission_level') continue;
      table.columns = [...table.columns, 'tenant_id'];
      table.tenant1 = table.rows;
      if (name === options.dropRowsOf) {
        table.rows -= 1;
        table.tenant1 = table.rows;
      }
    }
    this.tables.set('tenant', { columns: ['tenant_id'], rows: 1 });
    this.tables.set('account', { columns: ['account_id'], rows: this.memberships });
    for (const name of ['tenant_suspension', 'account_token', 'tenant_invitation', 'platform_audit']) {
      this.tables.set(name, { columns: ['id'], rows: 0 });
    }
    for (const name of ['scan_agent_key', 'connector_root']) {
      this.tables.set(name, { columns: ['id', 'tenant_id'], rows: 0, tenant1: 0 });
    }
  }

  async ping() {
    return { database: 'fake', version: 'PostgreSQL 18.0 fake' };
  }
  async listTables(): Promise<TableInfo[]> {
    return [...this.tables].map(([name, t]) => ({ name, columns: t.columns, hasTenantId: t.columns.includes('tenant_id') }));
  }
  async countRows(table: string, filter?: { tenantId?: number; exceptTenantId?: number }) {
    const t = this.tables.get(table) as FakeTable;
    if (filter?.tenantId !== undefined) return t.tenant1 ?? t.rows;
    if (filter?.exceptTenantId !== undefined) return t.rows - (t.tenant1 ?? t.rows);
    return t.rows;
  }
  async contentChecksum(table: string) {
    return this.tables.get(table)?.checksum ?? `sum-${this.tables.get(table)?.rows}`;
  }
  async migrationState(): Promise<MigrationState> {
    return { recordedByPrisma: null, structurePresent: this.migrated };
  }
  async listFileRefs() {
    return this.fileRefs;
  }
  async listScannedDocuments() {
    return this.scanned.map((row) => ({ ...row }));
  }
  async rewriteScanPaths(updates: Array<{ id: number; from: string; to: string }>) {
    this.rewriteCalls += 1;
    if (this.failRewrite) throw new Error('échec simulé de la transaction');
    for (const update of updates) {
      const row = this.scanned.find((r) => r.id === update.id);
      if (row) row.filePath = update.to;
    }
    return updates.length;
  }
  async accountFacts(): Promise<AccountFacts> {
    const base: AccountFacts = {
      memberships: this.memberships,
      emailShapedUsernames: 1,
      emailShapedUserIds: [2],
      caseCollisionGroups: 0,
      caseCollisionUsers: 0,
      withoutEmail: 1,
      withoutPassword: 0,
    };
    if (!this.migrated) return base;
    return { ...base, accounts: this.memberships, identityPreserved: this.memberships, identityMismatchUserIds: [], membershipsWithoutAccount: 0, operators: 0, accountsWithVerifiedEmail: 0, duplicateLogins: 0 };
  }
  async listSeals() {
    return this.seals;
  }
  async close() {
    this.closed = true;
  }
}

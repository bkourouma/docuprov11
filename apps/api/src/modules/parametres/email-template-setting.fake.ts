// Faux Prisma pour les tests du paramétrage e-mail : une ligne par tenant, clé = tenantId, comme
// la table `email_template_setting`. Réservé aux tests (aucun import depuis le code applicatif).
import { currentTenantId } from '@archivage/db';

export interface FakeSettingRow {
  tenantId: number;
  orgName: string | null;
  logoFileName: string | null;
  logoOriginalName: string | null;
  contactEmail: string | null;
  websiteUrl: string | null;
  updatedAt: Date | null;
}

const EMPTY = {
  orgName: null,
  logoFileName: null,
  logoOriginalName: null,
  contactEmail: null,
  websiteUrl: null,
  updatedAt: null,
};

export interface FakeTenantRow {
  tenantId: number;
  slug: string;
  status: string;
}

/**
 * `where.tenantId` est obligatoire : comme l'extension du socle, le faux refuse une lecture ou une
 * écriture sans contexte tenant, et impose le tenant courant sur la clé fournie.
 */
export function createTenantAwarePrisma(tenants: FakeTenantRow[] = []) {
  const rows = new Map<number, FakeSettingRow>();
  const calls: Array<{ op: string; where: unknown }> = [];

  const assertScope = (op: string, where: { tenantId?: number } | undefined) => {
    calls.push({ op, where });
    const current = currentTenantId();
    if (where?.tenantId !== current) {
      throw new Error(`Requête ${op} hors du tenant courant`);
    }
    return current;
  };

  const project = (row: FakeSettingRow | undefined, select?: Record<string, boolean>) => {
    if (!row) return null;
    if (!select) return { ...row };
    return Object.fromEntries(
      Object.keys(select).map((k) => [k, (row as unknown as Record<string, unknown>)[k] ?? null]),
    );
  };

  return {
    calls,
    rows,
    emailTemplateSetting: {
      findFirst: jest.fn(
        async ({ where, select }: { where: { tenantId: number }; select?: Record<string, boolean> }) => {
          const id = assertScope('findFirst', where);
          return project(rows.get(id), select);
        },
      ),
      upsert: jest.fn(
        async ({
          where,
          create,
          update,
        }: {
          where: { tenantId: number };
          create: Record<string, unknown>;
          update: Record<string, unknown>;
        }) => {
          const id = assertScope('upsert', where);
          const existing = rows.get(id);
          const next = existing
            ? { ...existing, ...update, updatedAt: new Date('2026-12-18T10:00:00Z') }
            : { ...EMPTY, ...create, tenantId: id, updatedAt: new Date('2026-12-18T10:00:00Z') };
          rows.set(id, next as FakeSettingRow);
          return next;
        },
      ),
      update: jest.fn(async ({ where, data }: { where: { tenantId: number }; data: Record<string, unknown> }) => {
        const id = assertScope('update', where);
        const existing = rows.get(id);
        if (!existing) throw new Error('Ligne introuvable');
        const next = { ...existing, ...data } as FakeSettingRow;
        rows.set(id, next);
        return next;
      }),
    },
    tenant: {
      findFirst: jest.fn(async ({ where }: { where: { slug: string } }) => {
        const t = tenants.find((x) => x.slug === where.slug);
        return t ? { ...t } : null;
      }),
    },
    seed(tenantId: number, partial: Partial<FakeSettingRow>) {
      rows.set(tenantId, { ...EMPTY, tenantId, ...partial });
    },
  };
}

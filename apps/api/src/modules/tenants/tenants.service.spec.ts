import { ConflictException, NotFoundException } from '@nestjs/common';
import { getTenantScope } from '@archivage/db';
import { TenantsService } from './tenants.service';
import { updateTenantSchema, listTenantsQuerySchema, tenantTransitionSchema } from './tenants.dto';
import type { OperatorActor } from '../platform/platform-actor';

const actor: OperatorActor = { accountId: 99, label: 'Exploitant' };
const NOW = new Date('2026-12-18T10:00:00Z');

interface TenantRow {
  tenantId: number;
  name: string;
  slug: string;
  legalName: string | null;
  logoFileName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  country: string | null;
  locale: string;
  timeZone: string;
  status: string;
  createdAt: Date;
  lastActivityAt: Date | null;
}

const tenant = (tenantId: number, name: string, extra: Partial<TenantRow> = {}): TenantRow => ({
  tenantId,
  name,
  slug: name.toLowerCase().replace(/\s+/g, '-'),
  legalName: null,
  logoFileName: null,
  contactEmail: null,
  contactPhone: null,
  address: null,
  country: null,
  locale: 'fr',
  timeZone: 'UTC',
  status: 'active',
  createdAt: new Date('2026-01-01T00:00:00Z'),
  lastActivityAt: null,
  ...extra,
});

/** Modèles lisibles par la console : ceux de la plateforme. Toute autre lecture fait échouer le test. */
const PLATFORM_MODELS = new Set([
  'tenant',
  'tenantInvitation',
  'tenantSuspension',
  'platformAudit',
  '$queryRaw',
  '$transaction',
]);

function setup(init?: { tenants?: TenantRow[]; admins?: Record<number, unknown[]>; counters?: Record<number, Record<string, number>> }) {
  const tenants = init?.tenants ?? [];
  const audits: Record<string, unknown>[] = [];
  const invitations: Record<string, unknown>[] = [];
  const suspensions: Record<string, unknown>[] = [];
  const inbound: Record<string, unknown>[] = [];
  const scopes: (string | undefined)[] = [];

  const requirePlatform = () => scopes.push(getTenantScope()?.kind);
  const matchName = (row: TenantRow, where: Record<string, unknown>) => {
    const n = where.name as { contains?: string; equals?: string } | undefined;
    if (!n) return true;
    if (n.contains) return row.name.toLowerCase().includes(n.contains.toLowerCase());
    if (n.equals) return row.name.toLowerCase() === n.equals.toLowerCase();
    return true;
  };
  const filterRows = (where: Record<string, unknown> = {}) =>
    tenants.filter((r) => {
      const id = where.tenantId as { not?: number } | number | undefined;
      if (typeof id === 'number' && r.tenantId !== id) return false;
      if (id && typeof id === 'object' && id.not === r.tenantId) return false;
      if (where.status && r.status !== where.status) return false;
      return matchName(r, where);
    });

  const guardedRef: { current: unknown } = { current: null };
  const db = {
    tenant: {
      findMany: jest.fn((args: { where?: Record<string, unknown>; skip?: number; take?: number }) => {
        requirePlatform();
        const sorted = [...filterRows(args.where)].sort((a, b) => a.name.localeCompare(b.name));
        return Promise.resolve(sorted.slice(args.skip ?? 0, (args.skip ?? 0) + (args.take ?? 1000)));
      }),
      count: jest.fn((args: { where?: Record<string, unknown> }) => {
        requirePlatform();
        return Promise.resolve(filterRows(args.where).length);
      }),
      findUnique: jest.fn((args: { where: { tenantId: number } }) => {
        requirePlatform();
        return Promise.resolve(tenants.find((r) => r.tenantId === args.where.tenantId) ?? null);
      }),
      findFirst: jest.fn((args: { where: Record<string, unknown> }) => {
        requirePlatform();
        return Promise.resolve(filterRows(args.where)[0] ?? null);
      }),
      update: jest.fn((args: { where: { tenantId: number }; data: Partial<TenantRow> }) => {
        requirePlatform();
        const row = tenants.find((r) => r.tenantId === args.where.tenantId)!;
        Object.assign(row, args.data);
        return Promise.resolve(row);
      }),
    },
    tenantInvitation: {
      findMany: jest.fn((args: { where: { tenantId: number } }) => {
        requirePlatform();
        return Promise.resolve(invitations.filter((i) => i.tenantId === args.where.tenantId && i.status === 'pending').map(({ tokenHash: _t, tenantId: _i, status: _s, ...rest }) => rest));
      }),
    },
    tenantSuspension: {
      findMany: jest.fn((args: { where: { tenantId: number } }) => {
        requirePlatform();
        return Promise.resolve(suspensions.filter((s) => s.tenantId === args.where.tenantId));
      }),
    },
    platformAudit: {
      findMany: jest.fn((args: { where: { tenantId: number } }) => {
        requirePlatform();
        return Promise.resolve(inbound.filter((n) => n.tenantId === args.where.tenantId));
      }),
    },
    $queryRaw: jest.fn((query: { sql: string; values: unknown[] }) => {
      requirePlatform();
      if (query.sql.includes('"activeMembers"')) {
        const ids = (query.values.find(Array.isArray) as number[] | undefined) ?? tenants.map((r) => r.tenantId);
        return Promise.resolve(
          ids.map((id) => ({ tenantId: id, activeMembers: 0, totalMembers: 0, documents: 0, files: 0, fileBytes: 0, ...init?.counters?.[id] })),
        );
      }
      return Promise.resolve(init?.admins?.[query.values[0] as number] ?? []);
    }),
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(guardedRef.current)),
  };
  // Tout modèle hors plateforme est refusé : l'exploitant ne lit aucun contenu de tenant (FR-040).
  const guarded = new Proxy(db, {
    get(target, prop: string) {
      if (!(prop in target) && typeof prop === 'string' && !PLATFORM_MODELS.has(prop)) {
        throw new Error(`Lecture d'un modèle hors plateforme : ${prop}`);
      }
      return (target as Record<string, unknown>)[prop];
    },
  });
  guardedRef.current = guarded;
  const audit = {
    record: jest.fn((entry: Record<string, unknown>) => {
      audits.push(entry);
      return Promise.resolve();
    }),
  };
  const service = new TenantsService(guarded as never, audit as never);
  return { service, db, audit, audits, invitations, suspensions, inbound, scopes };
}

describe('TenantsService.list', () => {
  it('trie par nom, pagine et indique les compteurs sans contenu', async () => {
    const { service } = setup({
      tenants: [tenant(1, 'Zeta'), tenant(2, 'Alpha'), tenant(3, 'Beta')],
      counters: { 2: { activeMembers: 4, totalMembers: 5 }, 3: { totalMembers: 0 } },
    });
    const res = await service.list({ page: 1, pageSize: 2 });
    expect(res.total).toBe(3);
    expect(res.items.map((i) => i.name)).toEqual(['Alpha', 'Beta']);
    expect(res.items[0]).toMatchObject({ activeMembers: 4, neverUsed: false });
    expect(res.items[1]).toMatchObject({ neverUsed: true });
    const page2 = await service.list({ page: 2, pageSize: 2 });
    expect(page2.items.map((i) => i.name)).toEqual(['Zeta']);
  });

  it('filtre par statut et recherche le nom sans tenir compte de la casse', async () => {
    const { service } = setup({
      tenants: [tenant(1, 'Mairie Nord'), tenant(2, 'Mairie Sud', { status: 'suspended' }), tenant(3, 'Clinique')],
    });
    expect((await service.list({ search: 'mAIrie', page: 1, pageSize: 25 })).items).toHaveLength(2);
    const suspended = await service.list({ status: 'suspended', page: 1, pageSize: 25 });
    expect(suspended.items.map((i) => i.tenantId)).toEqual([2]);
  });

  it('lit tout en contexte plateforme, sans modèle tenant', async () => {
    const { service, scopes } = setup({ tenants: [tenant(1, 'A')] });
    await service.list({ page: 1, pageSize: 25 });
    expect(scopes.length).toBeGreaterThan(0);
    expect(new Set(scopes)).toEqual(new Set(['platform']));
  });
});

describe('TenantsService.get', () => {
  it('assemble identité, compteurs, administrateurs, invitations, historique et notes', async () => {
    const t1 = tenant(1, 'Alpha', { contactEmail: 'contact@alpha.test' });
    const ctx = setup({
      tenants: [t1, tenant(2, 'Beta')],
      counters: { 1: { activeMembers: 2, totalMembers: 3, documents: 10, files: 12, fileBytes: 4096 } },
      admins: {
        1: [{ userId: 5, accountId: 7, login: 'a', fullName: 'A', membershipDisabled: false, accountDisabled: false, addressProven: true, lastLoginAt: null, createdAt: NOW }],
      },
    });
    ctx.invitations.push(
      { tenantInvitationId: 1, tenantId: 1, status: 'pending', email: 'x@alpha.test', kind: 'member', isAdmin: false, expiresAt: new Date(Date.now() + 86_400_000), createdAt: NOW, tokenHash: 'SECRET-HASH' },
      { tenantInvitationId: 2, tenantId: 1, status: 'pending', email: 'old@alpha.test', kind: 'member', isAdmin: true, expiresAt: new Date('2020-01-01T00:00:00Z'), createdAt: NOW, tokenHash: 'SECRET-HASH-2' },
      { tenantInvitationId: 3, tenantId: 2, status: 'pending', email: 'autre@beta.test', kind: 'member', isAdmin: false, expiresAt: new Date(Date.now() + 86_400_000), createdAt: NOW, tokenHash: 'H3' },
    );
    ctx.suspensions.push({ tenantId: 1, action: 'suspend', reason: 'impayé', actorAccountId: 99, createdAt: NOW });
    ctx.inbound.push({ tenantId: 1, auditId: 12n, action: 'tenant.inbound_lost', reason: null, details: { channel: 'mail' }, createdAt: NOW });

    const res = await ctx.service.get(1);
    expect(res).toMatchObject({ tenantId: 1, name: 'Alpha', contactEmail: 'contact@alpha.test' });
    expect(res.counters).toEqual({ activeMembers: 2, totalMembers: 3, documents: 10, files: 12, fileBytes: 4096 });
    expect(res.admins).toHaveLength(1);
    expect(res.pendingInvitations.map((i) => [i.invitationId, i.expired])).toEqual([[1, false], [2, true]]);
    expect(res.suspensions).toHaveLength(1);
    expect(res.notes).toEqual([expect.objectContaining({ auditId: '12', action: 'tenant.inbound_lost' })]);
    expect(res.attention).toEqual({ noLoginableAdmin: false, neverUsed: false });
    expect(JSON.stringify(res)).not.toMatch(/SECRET-HASH|tokenHash|autre@beta/);
  });

  it('signale un tenant sans administrateur en état de se connecter et jamais utilisé', async () => {
    const { service } = setup({
      tenants: [tenant(1, 'Alpha')],
      admins: { 1: [{ userId: 5, accountId: 7, login: 'a', fullName: null, membershipDisabled: true, accountDisabled: false, addressProven: false, lastLoginAt: null, createdAt: NOW }] },
    });
    expect((await service.get(1)).attention).toEqual({ noLoginableAdmin: true, neverUsed: true });
  });

  it('répond 404 pour un tenant inconnu', async () => {
    const { service } = setup({ tenants: [tenant(1, 'Alpha')] });
    await expect(service.get(404)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('TenantsService.update', () => {
  it('modifie l’identité et trace les seuls champs changés (ancienne et nouvelle valeur)', async () => {
    const { service, audits, scopes } = setup({ tenants: [tenant(1, 'Alpha', { country: 'FR' })] });
    const res = await service.update(1, { name: '  Alpha   Plus ', country: 'FR', locale: 'en' }, actor);
    expect(res).toMatchObject({ name: 'Alpha Plus', locale: 'en', slug: 'alpha', status: 'active' });
    expect(audits).toHaveLength(1);
    expect(audits[0]).toMatchObject({
      actorAccountId: 99,
      action: 'tenant.update',
      tenantId: 1,
      details: { changes: { name: { from: 'Alpha', to: 'Alpha Plus' }, locale: { from: 'fr', to: 'en' } } },
    });
    expect(Object.keys((audits[0]!.details as { changes: object }).changes)).not.toContain('country');
    expect(new Set(scopes)).toEqual(new Set(['platform']));
  });

  it('refuse un nom déjà pris (casse et espaces ignorés) avec la cause exacte', async () => {
    const { service, audits } = setup({ tenants: [tenant(1, 'Alpha'), tenant(2, 'Beta Corp')] });
    const error = await service.update(1, { name: ' beta  CORP ' }, actor).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({
      code: 'TENANT_NAME_TAKEN',
      issues: [{ field: 'name', code: 'TENANT_NAME_TAKEN' }],
    });
    expect(audits).toHaveLength(0);
  });

  it('traduit une violation d’unicité concurrente en conflit de nom', async () => {
    const { service, db } = setup({ tenants: [tenant(1, 'Alpha')] });
    db.tenant.update.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
    await expect(service.update(1, { name: 'Autre' }, actor)).rejects.toBeInstanceOf(ConflictException);
  });

  it('ne trace rien quand rien ne change', async () => {
    const { service, audits, db } = setup({ tenants: [tenant(1, 'Alpha')] });
    await service.update(1, { name: 'Alpha', locale: 'fr' }, actor);
    expect(audits).toHaveLength(0);
    expect(db.tenant.update).not.toHaveBeenCalled();
  });

  it('répond 404 pour un tenant inconnu', async () => {
    const { service } = setup({ tenants: [tenant(1, 'Alpha')] });
    await expect(service.update(5, { name: 'Zed' }, actor)).rejects.toBeInstanceOf(NotFoundException);
  });

  it('ne modifie jamais le slug ni le statut, même sous une forme détournée', async () => {
    const { service, db } = setup({ tenants: [tenant(1, 'Alpha')] });
    await service.update(1, { name: 'Alpha 2', slug: 'pirate', status: 'suspended' } as never, actor);
    const data = db.tenant.update.mock.calls[0]![0].data as Record<string, unknown>;
    expect(Object.keys(data)).toEqual(['name']);
  });
});

describe('schémas zod', () => {
  it('update : rejette slug, statut et corps vide ; un champ absent reste absent', () => {
    expect(updateTenantSchema.safeParse({ slug: 'x', name: 'Nom' }).success).toBe(false);
    expect(updateTenantSchema.safeParse({ status: 'suspended' }).success).toBe(false);
    expect(updateTenantSchema.safeParse({}).success).toBe(false);
    const ok = updateTenantSchema.parse({ legalName: null, country: ' fr ' });
    expect(ok).toEqual({ legalName: null, country: 'FR' });
    expect('contactEmail' in ok).toBe(false);
    expect(updateTenantSchema.safeParse({ timeZone: 'Pas/Un_Fuseau' }).success).toBe(false);
  });

  it('liste : valeurs par défaut et bornes', () => {
    expect(listTenantsQuerySchema.parse({})).toEqual({ page: 1, pageSize: 25 });
    expect(listTenantsQuerySchema.safeParse({ pageSize: '101' }).success).toBe(false);
    expect(listTenantsQuerySchema.safeParse({ status: 'deleted' }).success).toBe(false);
  });

  it('transition : motif de 3 à 1000 caractères', () => {
    expect(tenantTransitionSchema.safeParse({ reason: 'ab' }).success).toBe(false);
    expect(tenantTransitionSchema.safeParse({ reason: 'x'.repeat(1001) }).success).toBe(false);
    expect(tenantTransitionSchema.safeParse({ reason: 'Impayé' }).success).toBe(true);
    expect(tenantTransitionSchema.safeParse({ reason: 'Impayé', extra: 1 }).success).toBe(false);
  });
});

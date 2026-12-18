import { ConflictException, NotFoundException } from '@nestjs/common';
import { getTenantScope } from '@archivage/db';
import { TenantProfileService, type ProfileActor } from './tenant-profile.service';
import { updateTenantProfileSchema } from './tenant-profile.dto';

const actor: ProfileActor = { userGroupId: 7, actorFullName: 'Admin A' };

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
  creationKey: string | null;
}

const tenant = (tenantId: number, name: string, extra: Partial<TenantRow> = {}): TenantRow => ({
  tenantId,
  name,
  slug: `slug-${tenantId}`,
  legalName: null,
  logoFileName: 'logo.png',
  contactEmail: null,
  contactPhone: null,
  address: null,
  country: null,
  locale: 'fr',
  timeZone: 'UTC',
  status: 'active',
  creationKey: 'cle-secrete-interne',
  ...extra,
});

function setup(tenants: TenantRow[], opts: { p2002?: boolean } = {}) {
  const scopes: (string | undefined)[] = [];
  const pick = (row: TenantRow, select: Record<string, boolean>) =>
    Object.fromEntries(Object.entries(select).filter(([, v]) => v).map(([k]) => [k, row[k as keyof TenantRow]]));
  const db = {
    tenant: {
      findUnique: jest.fn((args: { where: { tenantId: number }; select: Record<string, boolean> }) => {
        scopes.push(getTenantScope()?.kind);
        const row = tenants.find((r) => r.tenantId === args.where.tenantId);
        return Promise.resolve(row ? pick(row, args.select) : null);
      }),
      findFirst: jest.fn((args: { where: { tenantId: { not: number }; name: { equals: string } } }) => {
        scopes.push(getTenantScope()?.kind);
        const row = tenants.find(
          (r) => r.tenantId !== args.where.tenantId.not && r.name.toLowerCase() === args.where.name.equals.toLowerCase(),
        );
        return Promise.resolve(row ? { tenantId: row.tenantId } : null);
      }),
      update: jest.fn((args: { where: { tenantId: number }; data: Partial<TenantRow>; select: Record<string, boolean> }) => {
        scopes.push(getTenantScope()?.kind);
        if (opts.p2002) return Promise.reject(Object.assign(new Error('unique'), { code: 'P2002' }));
        const row = tenants.find((r) => r.tenantId === args.where.tenantId)!;
        Object.assign(row, args.data);
        return Promise.resolve(pick(row, args.select));
      }),
    },
    $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => fn(db)),
  };
  const audit = { dataChange: jest.fn().mockResolvedValue(undefined) };
  const service = new TenantProfileService(db as never, audit as never);
  return { service, tenants, audit, db, scopes };
}

describe('TenantProfileService', () => {
  describe('get', () => {
    it('renvoie le profil du tenant demandé, sans identifiant interne ni clé de création', async () => {
      const { service, scopes } = setup([tenant(1, 'Alpha'), tenant(2, 'Beta')]);
      const profile = await service.get(1);
      expect(Object.keys(profile).sort()).toEqual(
        ['address', 'contactEmail', 'contactPhone', 'country', 'legalName', 'locale', 'logoFileName', 'name', 'slug', 'status', 'timeZone'],
      );
      expect(profile.name).toBe('Alpha');
      expect(JSON.stringify(profile)).not.toMatch(/cle-secrete-interne|tenantId/);
      expect(scopes.every((s) => s === 'platform')).toBe(true);
    });

    it('répond 404 pour un tenant inexistant', async () => {
      const { service } = setup([tenant(1, 'Alpha')]);
      await expect(service.get(9)).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('update', () => {
    it('modifie les champs autorisés, normalise le nom et inscrit une trace du tenant', async () => {
      const { service, tenants, audit } = setup([tenant(1, 'Alpha')]);
      const out = await service.update(1, { name: '  Alpha   Plus ', contactPhone: '+224 000', country: 'GN' }, actor);
      expect(out).toMatchObject({ name: 'Alpha Plus', contactPhone: '+224 000', country: 'GN', slug: 'slug-1', status: 'active' });
      expect(tenants[0]).toMatchObject({ name: 'Alpha Plus' });
      expect(audit.dataChange).toHaveBeenCalledWith({
        userGroupId: 7,
        actorFullName: 'Admin A',
        objectRef: 'tenant:1',
        newValue: 'profil modifié',
      });
    });

    it('ne touche pas aux champs absents et efface un champ facultatif avec null', async () => {
      const { service, tenants } = setup([tenant(1, 'Alpha', { address: 'Rue 1', legalName: 'Alpha SARL' })]);
      await service.update(1, { address: null }, actor);
      expect(tenants[0]).toMatchObject({ address: null, legalName: 'Alpha SARL', name: 'Alpha' });
    });

    it('autorise de changer la seule casse de son propre nom', async () => {
      const { service, tenants } = setup([tenant(1, 'Alpha')]);
      await service.update(1, { name: 'ALPHA' }, actor);
      expect(tenants[0]!.name).toBe('ALPHA');
    });

    it("n'écrit ni ne trace rien quand rien ne change", async () => {
      const { service, db, audit } = setup([tenant(1, 'Alpha')]);
      await service.update(1, { name: 'Alpha' }, actor);
      expect(db.tenant.update).not.toHaveBeenCalled();
      expect(audit.dataChange).not.toHaveBeenCalled();
    });

    it("n'agit jamais que sur le tenant de l'identité : l'autre tenant reste intact", async () => {
      const { service, tenants } = setup([tenant(1, 'Alpha'), tenant(2, 'Beta')]);
      await service.update(1, { name: 'Alpha 2', address: 'Ici' }, actor);
      expect(tenants[1]).toEqual(tenant(2, 'Beta'));
    });

    it('répond 404 pour un tenant inexistant, sans trace', async () => {
      const { service, audit } = setup([tenant(1, 'Alpha')]);
      await expect(service.update(9, { name: 'Nouveau' }, actor)).rejects.toBeInstanceOf(NotFoundException);
      expect(audit.dataChange).not.toHaveBeenCalled();
    });

    it('lit et écrit en contexte plateforme', async () => {
      const { service, scopes } = setup([tenant(1, 'Alpha')]);
      await service.update(1, { name: 'Alpha 2' }, actor);
      expect(scopes.length).toBeGreaterThan(0);
      expect(scopes.every((s) => s === 'platform')).toBe(true);
    });

    describe('nom indisponible', () => {
      const responseOf = async (fn: () => Promise<unknown>) => {
        const error = await fn().catch((e: unknown) => e);
        expect(error).toBeInstanceOf(ConflictException);
        return { status: (error as ConflictException).getStatus(), body: (error as ConflictException).getResponse() };
      };

      it('refuse un nom pris par un autre tenant (casse et espaces de bord ignorés), sans trace', async () => {
        const { service, tenants, audit } = setup([tenant(1, 'Alpha'), tenant(2, 'Beta Corp')]);
        const { body } = await responseOf(() => service.update(1, { name: '  beta corp ' }, actor));
        expect(body).toMatchObject({ code: 'NAME_UNAVAILABLE' });
        expect(tenants[0]!.name).toBe('Alpha');
        expect(audit.dataChange).not.toHaveBeenCalled();
      });

      it("donne la même réponse que la violation d'unicité Prisma, sans champ, sans issues ni nom de tenant", async () => {
        const taken = setup([tenant(1, 'Alpha'), tenant(2, 'Beta Corp')]);
        const byClash = await responseOf(() => taken.service.update(1, { name: 'beta corp' }, actor));
        const raced = setup([tenant(1, 'Alpha')], { p2002: true });
        const byRace = await responseOf(() => raced.service.update(1, { name: 'Gamma' }, actor));
        expect(byClash).toEqual(byRace);
        expect(Object.keys(byClash.body as object).sort()).toEqual(['code', 'message']);
        expect(JSON.stringify(byClash)).not.toMatch(/issues|field|Beta/);
        expect(raced.audit.dataChange).not.toHaveBeenCalled();
      });
    });
  });
});

describe('updateTenantProfileSchema', () => {
  it('accepte les champs autorisés', () => {
    expect(updateTenantProfileSchema.safeParse({ name: 'Alpha', country: 'gn', contactEmail: 'A@B.com' }).success).toBe(true);
  });
  it.each([
    ['slug', { slug: 'autre' }],
    ['statut', { status: 'suspended' }],
    ['langue', { locale: 'en' }],
    ['fuseau', { timeZone: 'UTC' }],
    ['logo', { logoFileName: 'x.png' }],
    ['identifiant de tenant', { tenantId: 2 }],
  ])('refuse le champ : %s', (_label, extra) => {
    expect(updateTenantProfileSchema.safeParse({ name: 'Alpha', ...extra }).success).toBe(false);
  });
  it('refuse un corps vide et un nom trop court', () => {
    expect(updateTenantProfileSchema.safeParse({}).success).toBe(false);
    expect(updateTenantProfileSchema.safeParse({ name: 'A' }).success).toBe(false);
  });
});

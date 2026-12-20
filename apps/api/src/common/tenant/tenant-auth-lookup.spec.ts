// Contexte interne « recherche d'authentification » : seul chemin d'accès à `AppUser` hors
// contexte tenant. Les règles sont vérifiées par l'extension elle-même (crochet réel, DMMF du
// client généré), pas seulement par les helpers.
//
// Le contexte et sa validation sont INTERNES au paquet (non exportés par `@archivage/db`) : ce
// test les importe par leur chemin de source, ce qu'aucun code applicatif ne doit faire.
import {
  createTenantExtension,
  createTenantQueryHandler,
  MEMBERSHIP_AUTH_SELECT,
  PrismaClient,
  readMembershipForAuth,
  readMembershipsForAuth,
  runAsPlatform,
  runAsTenant,
  syncIdentityToMemberships,
  TenantContextMissingError,
  TenantViolationError,
  type MembershipAuthClient,
} from '@archivage/db';
import * as publicApi from '@archivage/db';
import { scopeAuthLookupArgs } from '@archivage/db/src/tenant/auth-lookup';
import {
  getTenantScope,
  isPlatformContext,
  runInAuthLookupScope,
} from '@archivage/db/src/tenant/context';

const ACCOUNT = 5;
const OTHER = 6;
const select = MEMBERSHIP_AUTH_SELECT as unknown as Record<string, unknown>;

const check = (operation: string, args: unknown, model: string | undefined = 'AppUser') =>
  scopeAuthLookupArgs(model, operation, args, ACCOUNT);

describe('recherche d’authentification : règles de l’extension', () => {
  describe('cas admis (arguments rendus inchangés)', () => {
    it.each([
      ['findMany', { where: { accountId: ACCOUNT }, select, orderBy: { userId: 'asc' } }],
      ['findMany', { where: { accountId: ACCOUNT, isDisabled: false }, select }],
      ['findFirst', { where: { accountId: ACCOUNT, userId: 9 }, select }],
      ['findUnique', { where: { accountId: ACCOUNT, userId: 9 }, select: { userId: true } }],
      ['count', { where: { accountId: ACCOUNT } }],
      ['updateMany', { where: { accountId: ACCOUNT }, data: { locale: 'en' } }],
      [
        'updateMany',
        { where: { accountId: ACCOUNT }, data: { passwordHash: null, mustChangePwd: true } },
      ],
    ])('%s %j', (operation, args) => {
      expect(check(operation, args)).toBe(args);
    });
  });

  describe('refus', () => {
    it.each<[string, string, unknown]>([
      ['where absent', 'findMany', { select }],
      ['where sans accountId', 'findMany', { where: { userId: 1 }, select }],
      ['accountId d’un autre compte', 'findMany', { where: { accountId: OTHER }, select }],
      [
        'accountId en filtre',
        'findMany',
        { where: { accountId: { in: [ACCOUNT, OTHER] } }, select },
      ],
      [
        'OR dans where',
        'findMany',
        { where: { accountId: ACCOUNT, OR: [{ accountId: OTHER }] }, select },
      ],
      [
        'filtre relationnel',
        'findMany',
        { where: { accountId: ACCOUNT, tenant: { status: 'active' } }, select },
      ],
      ['include', 'findMany', { where: { accountId: ACCOUNT }, include: { tenant: true } }],
      [
        'include en plus du select',
        'findFirst',
        { where: { accountId: ACCOUNT }, select, include: {} },
      ],
      ['select absent', 'findMany', { where: { accountId: ACCOUNT } }],
      ['select vide', 'findMany', { where: { accountId: ACCOUNT }, select: {} }],
      [
        'champ hors liste (mot de passe)',
        'findMany',
        { where: { accountId: ACCOUNT }, select: { passwordHash: true } },
      ],
      [
        'champ hors liste (identifiant)',
        'findFirst',
        { where: { accountId: ACCOUNT }, select: { username: true } },
      ],
      [
        'relation hors liste',
        'findMany',
        { where: { accountId: ACCOUNT }, select: { role: { select: { roleId: true } } } },
      ],
      [
        'relation sans sous-sélection',
        'findMany',
        { where: { accountId: ACCOUNT }, select: { tenant: true } },
      ],
      [
        'champ de tenant hors liste',
        'findMany',
        { where: { accountId: ACCOUNT }, select: { tenant: { select: { contactEmail: true } } } },
      ],
      [
        'sous-sélection imbriquée',
        'findMany',
        {
          where: { accountId: ACCOUNT },
          select: { userGroups: { select: { group: { select: { name: true } } } } },
        },
      ],
      [
        'tri hors liste',
        'findMany',
        { where: { accountId: ACCOUNT }, select, orderBy: { username: 'asc' } },
      ],
      ['pagination', 'findMany', { where: { accountId: ACCOUNT }, select, take: 1 }],
      [
        'autre opération (update)',
        'update',
        { where: { accountId: ACCOUNT }, data: { locale: 'en' } },
      ],
      ['autre opération (create)', 'create', { data: { accountId: ACCOUNT } }],
      ['autre opération (deleteMany)', 'deleteMany', { where: { accountId: ACCOUNT } }],
      [
        'autre opération (findUniqueOrThrow)',
        'findUniqueOrThrow',
        { where: { accountId: ACCOUNT }, select },
      ],
      [
        'écriture hors des 3 champs',
        'updateMany',
        { where: { accountId: ACCOUNT }, data: { isAdmin: true } },
      ],
      [
        'écriture du tenant',
        'updateMany',
        { where: { accountId: ACCOUNT }, data: { tenantId: 2 } },
      ],
      [
        'écriture sous forme { set }',
        'updateMany',
        { where: { accountId: ACCOUNT }, data: { locale: { set: 'en' } } },
      ],
      ['écriture vide', 'updateMany', { where: { accountId: ACCOUNT }, data: {} }],
      [
        'écriture d’un autre compte',
        'updateMany',
        { where: { accountId: OTHER }, data: { locale: 'en' } },
      ],
      ['écriture sans where', 'updateMany', { data: { locale: 'en' } }],
    ])('%s', (_label, operation, args) => {
      expect(() => check(operation, args)).toThrow(TenantViolationError);
    });

    it('autre modèle et SQL brut', () => {
      expect(() => check('findMany', { where: { accountId: ACCOUNT }, select }, 'Account')).toThrow(
        TenantViolationError,
      );
      expect(() =>
        check(
          'findMany',
          { where: { accountId: ACCOUNT }, select: { documentId: true } },
          'Document',
        ),
      ).toThrow(TenantViolationError);
      expect(() => check('$queryRaw', {}, undefined)).toThrow(TenantViolationError);
    });
  });
});

describe('recherche d’authentification : crochet réel de l’extension', () => {
  const handler = createTenantQueryHandler();
  const run = (model: string | undefined, operation: string, args: unknown) =>
    handler({ model, operation, args, query: (a: never) => Promise.resolve(a) });

  it('dans le contexte : admis pour le compte, refusé pour un autre', async () => {
    const args = { where: { accountId: ACCOUNT }, select };
    await expect(
      runInAuthLookupScope(ACCOUNT, () => run('AppUser', 'findMany', args)),
    ).resolves.toBe(args);
    await expect(
      runInAuthLookupScope(OTHER, () => run('AppUser', 'findMany', args)),
    ).rejects.toBeInstanceOf(TenantViolationError);
    await expect(
      runInAuthLookupScope(ACCOUNT, () => run('Document', 'findMany', {})),
    ).rejects.toBeInstanceOf(TenantViolationError);
  });

  it('le contexte n’est ni tenant ni plateforme, et le plus interne l’emporte', async () => {
    runInAuthLookupScope(ACCOUNT, () => {
      expect(getTenantScope()).toBeUndefined();
      expect(isPlatformContext()).toBe(false);
    });
    // Un runAsPlatform imbriqué retrouve les règles plateforme : AppUser refusé.
    await expect(
      runInAuthLookupScope(ACCOUNT, () =>
        runAsPlatform(() => run('AppUser', 'findMany', { where: { accountId: ACCOUNT }, select })),
      ),
    ).rejects.toBeInstanceOf(TenantViolationError);
  });

  it('hors du contexte : AppUser refusé en plateforme, filtré en tenant, sans contexte refusé', async () => {
    await expect(runAsPlatform(() => run('AppUser', 'findMany', {}))).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    await expect(
      runAsPlatform(() => run('AppUser', 'findMany', {}), { unscoped: true }),
    ).resolves.toEqual({});
    await expect(runAsTenant(3, () => run('AppUser', 'findMany', {}))).resolves.toEqual({
      where: { tenantId: 3 },
    });
    await expect(run('AppUser', 'findMany', {})).rejects.toBeInstanceOf(TenantContextMissingError);
  });

  it('le contexte interne n’est pas exporté par @archivage/db', () => {
    const exported = Object.keys(publicApi);
    for (const name of [
      'runInAuthLookupScope',
      'getInternalScope',
      'scopeAuthLookupArgs',
      'scopeArgsInternal',
    ]) {
      expect(exported).not.toContain(name);
    }
  });
});

describe('helpers d’authentification sur le client généré (sans base)', () => {
  class Captured extends Error {
    constructor(
      readonly operation: string,
      readonly args: unknown,
    ) {
      super('capturé');
    }
  }
  const base = new PrismaClient({ datasourceUrl: 'postgresql://nobody@127.0.0.1:1/none' });
  const client = base.$extends(createTenantExtension()).$extends({
    query: {
      $allOperations({ operation, args }) {
        throw new Captured(operation, args);
      },
    },
  });
  const authClient = client as unknown as MembershipAuthClient;
  afterAll(() => base.$disconnect());

  async function captured(run: () => PromiseLike<unknown>): Promise<Captured> {
    try {
      await run();
    } catch (error) {
      if (error instanceof Captured) return error;
      throw error;
    }
    throw new Error('requête non interceptée');
  }

  it('readMembershipsForAuth : actives par défaut, ordre stable, sélection fixe', async () => {
    const c = await captured(() => readMembershipsForAuth(authClient, ACCOUNT));
    expect(c.operation).toBe('findMany');
    expect(c.args).toEqual({
      where: { accountId: ACCOUNT, isDisabled: false },
      select: MEMBERSHIP_AUTH_SELECT,
      orderBy: { userId: 'asc' },
    });
    const all = await captured(() =>
      readMembershipsForAuth(authClient, ACCOUNT, { includeDisabled: true }),
    );
    expect((all.args as { where: unknown }).where).toEqual({ accountId: ACCOUNT });
  });

  it('readMembershipForAuth : findFirst sur le compte ET le userId', async () => {
    const c = await captured(() => readMembershipForAuth(authClient, ACCOUNT, 9));
    expect(c).toMatchObject({
      operation: 'findFirst',
      args: { where: { accountId: ACCOUNT, userId: 9 }, select: MEMBERSHIP_AUTH_SELECT },
    });
  });

  it('syncIdentityToMemberships : seulement les 3 champs fournis ; rien à écrire = aucune requête', async () => {
    const c = await captured(() =>
      syncIdentityToMemberships(authClient, ACCOUNT, {
        locale: 'en',
        mustChangePwd: false,
        // Champ étranger glissé à l'exécution : ignoré par le helper.
        ...({ isAdmin: true } as object),
      }),
    );
    expect(c).toMatchObject({
      operation: 'updateMany',
      args: { where: { accountId: ACCOUNT }, data: { locale: 'en', mustChangePwd: false } },
    });
    await expect(syncIdentityToMemberships(authClient, ACCOUNT, {})).resolves.toEqual({ count: 0 });
  });

  it('accès direct à AppUser hors des helpers : refusé', async () => {
    await expect(runAsPlatform(() => client.appUser.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    await expect(client.appUser.findMany()).rejects.toBeInstanceOf(TenantContextMissingError);
  });

  it('identifiant de compte invalide : refusé avant toute requête', () => {
    expect(() => readMembershipsForAuth(authClient, 0)).toThrow(TypeError);
  });
});

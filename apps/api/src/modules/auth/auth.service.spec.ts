/* eslint-disable @typescript-eslint/no-explicit-any */
import 'reflect-metadata';
import { getTenantContext, getTenantScope } from '@archivage/db';
import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import type { PrismaService } from '../prisma/prisma.service';
import { invalidateAuthCache } from './auth-cache';
import { AuthService } from './auth.service';
import type { AuthUser } from './auth.types';

// Secret, mot de passe et empreinte générés à l'exécution (coût 4 : seul le test le fabrique).
const jwt = new JwtService({ secret: randomBytes(32).toString('hex'), signOptions: { expiresIn: '1d' } });
const PASSWORD = randomBytes(12).toString('hex');
const HASH = bcrypt.hashSync(PASSWORD, 4);

interface TenantRow {
  tenantId: number;
  name: string;
  slug: string;
  logoFileName: string | null;
  status: string;
  sessionEpoch: number;
}
interface MembershipRow {
  userId: number;
  accountId: number;
  isDisabled: boolean;
  tenantId: number;
  isAdmin: boolean;
  sessionEpoch: number;
  lastLoginAt: Date | null;
  userGroups: { userGroupId: number; isDefault: boolean }[];
  tenant: TenantRow;
}

const tenant = (tenantId: number, name: string, status = 'active'): TenantRow => ({
  tenantId,
  name,
  slug: name.toLowerCase(),
  logoFileName: null,
  status,
  sessionEpoch: 4,
});
const membership = (t: TenantRow, extra: Partial<MembershipRow> = {}): MembershipRow => ({
  userId: 100 + t.tenantId,
  accountId: 5,
  isDisabled: false,
  tenantId: t.tenantId,
  isAdmin: false,
  sessionEpoch: 1,
  lastLoginAt: null,
  userGroups: [
    { userGroupId: 7, isDefault: false },
    { userGroupId: 8, isDefault: true },
  ],
  tenant: t,
  ...extra,
});

function accountFixture(memberships: MembershipRow[], extra: Record<string, unknown> = {}) {
  // `memberships` n'est pas lu sur le compte : le mock d'`appUser` les rend (helpers d'authentification).
  return {
    accountId: 5,
    login: 'jdoe',
    firstName: 'Jeanne',
    lastName: 'Doe',
    fullName: 'Jeanne Doe',
    passwordHash: HASH,
    mustChangePwd: false,
    isOperator: false,
    isDisabled: false,
    sessionEpoch: 2,
    memberships,
    ...extra,
  };
}

function setup(account: ReturnType<typeof accountFixture> | null) {
  const scopes: Record<string, unknown[]> = {};
  const note = (name: string) => {
    (scopes[name] ??= []).push(getTenantScope());
  };
  const { memberships = [], ...accountRow } = account ?? { memberships: [] as MembershipRow[] };
  const prisma: Record<string, any> = {
    // Recherche paramétrée de l'identifiant (jamais de comparaison à jokers).
    $queryRaw: jest.fn(async () => {
      note('$queryRaw');
      return account ? [{ account_id: 5 }] : [];
    }),
    account: {
      findUnique: jest.fn(async () => {
        note('account.findUnique');
        return account ? structuredClone(accountRow) : null;
      }),
      update: jest.fn(async (args: unknown) => ({ op: 'account.update', args })),
    },
    appUser: {
      findMany: jest.fn(async (args: { where: { isDisabled?: boolean } }) => {
        note('appUser.findMany');
        return structuredClone(
          memberships.filter((m) => args.where.isDisabled === undefined || m.isDisabled === args.where.isDisabled),
        );
      }),
      update: jest.fn(async () => {
        note('appUser.update');
        return { userId: 1, accountId: 5, locale: 'en' };
      }),
      updateMany: jest.fn(async (args: unknown) => ({ op: 'appUser.updateMany', args, count: 1 })),
      findUnique: jest.fn(),
    },
    tenant: {
      update: jest.fn(async () => {
        note('tenant.update');
        return {};
      }),
    },
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
      note('$transaction');
      return fn(prisma);
    }),
  };
  const service = new AuthService(prisma as unknown as PrismaService, jwt);
  return { service, prisma, scopes };
}

const decode = (token: string) => jwt.decode(token) as Record<string, unknown>;

async function rejection(promise: Promise<unknown>) {
  try {
    await promise;
  } catch (e) {
    return e as { getStatus(): number; getResponse(): unknown };
  }
  throw new Error('aucune erreur levée');
}

beforeEach(() => invalidateAuthCache());

describe('AuthService.login', () => {
  it('un seul tenant actif : réponse compatible + tenant, jeton de tenant, connexion enregistrée', async () => {
    const t = tenant(3, 'Alpha');
    const { service, prisma, scopes } = setup(accountFixture([membership(t, { isAdmin: true })]));

    const out = await service.login('jdoe', PASSWORD);

    expect(out).toMatchObject({
      mustChangePwd: false,
      isAdmin: true,
      tenant: { tenantId: 3, name: 'Alpha', slug: 'alpha' },
    });
    expect(out).not.toHaveProperty('suspendedTenants');
    expect(out).not.toHaveProperty('canOpenPlatform');
    const payload = decode((out as { accessToken: string }).accessToken);
    expect(payload).toMatchObject({
      typ: 'tenant',
      sub: 103,
      userId: 103,
      accountId: 5,
      tenantId: 3,
      isOperator: false,
      username: 'jdoe',
      isAdmin: true,
      userGroupId: 8, // groupe par défaut
      fullName: 'Jeanne Doe',
      ep: 1,
      tep: 4,
      aep: 2,
    });

    // Lecture du compte en contexte plateforme ; dernière connexion de l'appartenance en contexte tenant.
    expect(scopes['account.findUnique']![0]).toMatchObject({ kind: 'platform' });
    expect(scopes['appUser.update']![0]).toMatchObject({
      kind: 'tenant',
      ctx: { tenantId: 3, userId: 103, accountId: 5, isOperator: false },
    });
    expect(scopes['tenant.update']![0]).toMatchObject({ kind: 'platform' });
    expect(prisma.appUser.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 103 }, data: { lastLoginAt: expect.any(Date) } }),
    );
    expect(prisma.tenant.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenantId: 3 }, data: { lastActivityAt: expect.any(Date) } }),
    );
  });

  it('plusieurs tenants actifs : choix demandé, triés du plus récemment utilisé au jamais utilisé', async () => {
    const { service, prisma } = setup(
      accountFixture([
        membership(tenant(1, 'Zeta'), { lastLoginAt: new Date('2026-12-01T10:00:00Z') }),
        membership(tenant(2, 'Beta'), { lastLoginAt: null }),
        membership(tenant(3, 'Alpha'), { lastLoginAt: new Date('2026-12-10T10:00:00Z') }),
        membership(tenant(4, 'Acme'), { lastLoginAt: null }),
      ]),
    );

    const out = (await service.login('jdoe', PASSWORD)) as unknown as Record<string, unknown> & {
      tenants: { tenantId: number }[];
    };

    expect(out.selectionRequired).toBe(true);
    expect(out).not.toHaveProperty('accessToken');
    expect(out.tenants.map((x) => x.tenantId)).toEqual([3, 1, 4, 2]);
    expect(out.tenants[0]).toEqual({
      tenantId: 3,
      name: 'Alpha',
      slug: 'alpha',
      logoFileName: null,
      lastUsedAt: new Date('2026-12-10T10:00:00Z'),
    });
    const sel = decode(out.selectionToken as string);
    // Le jeton de sélection ne porte que le compte et son époque, et vit 5 minutes.
    expect(Object.keys(sel).sort()).toEqual(['accountId', 'aep', 'exp', 'iat', 'sub', 'typ']);
    expect(sel).toMatchObject({ typ: 'select', accountId: 5, aep: 2, sub: 0 });
    expect((sel.exp as number) - (sel.iat as number)).toBe(300);
    // Aucune connexion de tenant enregistrée tant que rien n'est choisi.
    expect(prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('tous les tenants suspendus : 403 TENANT_SUSPENDED avec le message dédié', async () => {
    const { service } = setup(
      accountFixture([membership(tenant(1, 'Alpha', 'suspended')), membership(tenant(2, 'Beta', 'suspended'))]),
    );
    const e = await rejection(service.login('jdoe', PASSWORD));
    expect(e).toBeInstanceOf(ForbiddenException);
    expect(e.getResponse()).toMatchObject({
      code: 'TENANT_SUSPENDED',
      message: "L'accès de votre organisation est suspendu.",
    });
  });

  it('un tenant actif + un suspendu : entre dans l’actif et signale le suspendu (FR-064)', async () => {
    const { service } = setup(
      accountFixture([membership(tenant(1, 'Alpha')), membership(tenant(2, 'Beta', 'suspended'))]),
    );
    const out = await service.login('jdoe', PASSWORD);
    expect(out).toMatchObject({
      tenant: { tenantId: 1 },
      suspendedTenants: [{ tenantId: 2, name: 'Beta' }],
    });
    expect(out).toHaveProperty('accessToken');
  });

  it('plusieurs actifs + un suspendu : le choix signale aussi le suspendu', async () => {
    const { service } = setup(
      accountFixture([
        membership(tenant(1, 'Alpha')),
        membership(tenant(2, 'Beta')),
        membership(tenant(3, 'Gamma', 'suspended')),
      ]),
    );
    const out = (await service.login('jdoe', PASSWORD)) as unknown as { tenants: unknown[]; suspendedTenants: unknown[] };
    expect(out.tenants).toHaveLength(2);
    expect(out.suspendedTenants).toEqual([{ tenantId: 3, name: 'Gamma' }]);
  });

  it('aucune appartenance active et pas exploitant : 403 NO_TENANT_ACCESS', async () => {
    const { service } = setup(accountFixture([]));
    const e = await rejection(service.login('jdoe', PASSWORD));
    expect(e.getStatus()).toBe(403);
    expect(e.getResponse()).toMatchObject({ code: 'NO_TENANT_ACCESS' });
  });

  it('exploitant sans appartenance : jeton de plateforme, sans tenant', async () => {
    const { service, prisma } = setup(accountFixture([], { isOperator: true }));
    const out = await service.login('jdoe', PASSWORD);
    expect(out).toMatchObject({ platform: true, isOperator: true, isAdmin: false });
    expect(decode((out as { accessToken: string }).accessToken)).toMatchObject({
      typ: 'platform',
      tenantId: null,
      userId: null,
      sub: 0,
      accountId: 5,
      isOperator: true,
      aep: 2,
    });
    expect(prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('exploitant avec appartenances : entre dans son tenant et reçoit canOpenPlatform', async () => {
    const { service } = setup(accountFixture([membership(tenant(1, 'Alpha'))], { isOperator: true }));
    const out = await service.login('jdoe', PASSWORD);
    expect(out).toMatchObject({ tenant: { tenantId: 1 }, canOpenPlatform: true });
    // isOperator ne donne aucun droit dans le tenant : l'administration vient de l'appartenance.
    expect(decode((out as { accessToken: string }).accessToken)).toMatchObject({ isOperator: true, isAdmin: false });
  });

  it('une appartenance désactivée n’ouvre pas le tenant (exclue de la lecture des appartenances)', async () => {
    const { service, prisma } = setup(
      accountFixture([membership(tenant(1, 'Alpha')), membership(tenant(2, 'Beta'), { isDisabled: true })]),
    );
    const out = await service.login('jdoe', PASSWORD);
    expect(out).toMatchObject({ tenant: { tenantId: 1 } }); // un seul tenant accessible
    expect(prisma.appUser.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId: 5, isDisabled: false } }),
    );
  });

  describe('identifiants invalides indiscernables', () => {
    it('compte inconnu, mot de passe faux, compte désactivé : même refus, même calcul bcrypt', async () => {
      const compare = jest.spyOn(bcrypt, 'compare');
      try {
        const cases: [string, ReturnType<typeof accountFixture> | null, string][] = [
          ['inconnu', null, PASSWORD],
          ['mot de passe faux', accountFixture([membership(tenant(1, 'Alpha'))]), `${PASSWORD}x`],
          ['désactivé', accountFixture([membership(tenant(1, 'Alpha'))], { isDisabled: true }), PASSWORD],
          ['sans mot de passe', accountFixture([membership(tenant(1, 'Alpha'))], { passwordHash: null }), PASSWORD],
        ];
        const seen: { status: number; response: unknown }[] = [];
        for (const [, account, password] of cases) {
          compare.mockClear();
          const { service } = setup(account);
          const e = await rejection(service.login('jdoe', password));
          expect(e).toBeInstanceOf(UnauthorizedException);
          seen.push({ status: e.getStatus(), response: e.getResponse() });
          expect(compare).toHaveBeenCalledTimes(1); // le calcul a toujours lieu
        }
        expect(new Set(seen.map((s) => JSON.stringify(s))).size).toBe(1);
        expect(seen[0]!.response).toMatchObject({ message: 'Identifiants invalides' });
      } finally {
        compare.mockRestore();
      }
    });
  });

  describe('recherche du compte (paramétrée, sans joker)', () => {
    const sqlOf = (prisma: Record<string, any>) =>
      (prisma.$queryRaw as jest.Mock).mock.calls[0]![0] as { strings: string[]; values: unknown[]; sql: string };

    it('identifiant libre : égalité exacte, valeur passée en paramètre', async () => {
      const { service, prisma, scopes } = setup(accountFixture([membership(tenant(1, 'Alpha'))]));
      await service.login('  jdoe  ', PASSWORD);
      const q = sqlOf(prisma);
      expect(q.values).toEqual(['jdoe']);
      expect(q.sql).toContain('WHERE login = ?');
      expect(q.sql).not.toMatch(/lower|like/i);
      expect(q.sql).toContain('ORDER BY account_id ASC');
      expect(scopes['$queryRaw']![0]).toMatchObject({ kind: 'platform' });
    });

    it('identifiant en forme d’adresse : lower(login) = lower(?), valeur en paramètre', async () => {
      const { service, prisma } = setup(accountFixture([membership(tenant(1, 'Alpha'))], { login: 'jeanne@exemple.test' }));
      await service.login('Jeanne@Exemple.TEST', PASSWORD);
      const q = sqlOf(prisma);
      expect(q.values).toEqual(['Jeanne@Exemple.TEST']);
      expect(q.sql).toContain('lower(login) = lower(?)');
      expect(q.sql).not.toMatch(/like/i);
    });

    it.each(['a_c', '%', '%@%', 'a_@x.com', "x' OR '1'='1"])(
      'les jokers et les guillemets de « %s » restent de simples valeurs paramétrées',
      async (typed) => {
        const { service, prisma } = setup(null);
        await expect(service.login(typed, PASSWORD)).rejects.toBeInstanceOf(UnauthorizedException);
        const q = sqlOf(prisma);
        expect(q.values).toEqual([typed]);
        expect(q.sql).not.toContain(typed);
      },
    );
  });
});

describe('AuthService.switchTenant', () => {
  const selectUser: AuthUser = {
    userId: 0,
    username: '',
    isAdmin: false,
    userGroupId: null,
    accountId: 5,
    tokenType: 'select',
  };

  it('membre d’un tenant actif : jeton de tenant, sans mot de passe, connexion enregistrée', async () => {
    const { service, prisma } = setup(
      accountFixture([membership(tenant(1, 'Alpha')), membership(tenant(2, 'Beta'), { isAdmin: true })]),
    );
    const out = await service.switchTenant(selectUser, 2);
    expect(out).toMatchObject({ isAdmin: true, mustChangePwd: false, tenant: { tenantId: 2, name: 'Beta' } });
    expect(decode(out.accessToken)).toMatchObject({ typ: 'tenant', tenantId: 2, userId: 102, aep: 2 });
    expect(prisma.appUser.update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 102 } }));
  });

  it('non membre, appartenance désactivée et tenant inconnu : même réponse 404', async () => {
    // Une appartenance désactivée n'est pas lue du tout : elle est indiscernable d'une absence.
    const { service } = setup(accountFixture([membership(tenant(1, 'Alpha'))]));
    const responses = [];
    for (const tenantId of [2, 999]) {
      const e = await rejection(service.switchTenant(selectUser, tenantId));
      expect(e).toBeInstanceOf(NotFoundException);
      responses.push(JSON.stringify([e.getStatus(), e.getResponse()]));
    }
    expect(new Set(responses).size).toBe(1);
    expect(responses[0]).toContain('TENANT_NOT_FOUND');
    expect(responses[0]).not.toMatch(/\b(2|999)\b.*introuvable|Beta|Alpha/);
  });

  it('tenant suspendu dont on est membre : 403 TENANT_SUSPENDED', async () => {
    const { service } = setup(accountFixture([membership(tenant(1, 'Alpha')), membership(tenant(2, 'Beta', 'suspended'))]));
    const e = await rejection(service.switchTenant(selectUser, 2));
    expect(e.getStatus()).toBe(403);
    expect(e.getResponse()).toMatchObject({ code: 'TENANT_SUSPENDED' });
  });

  it('compte désactivé ou introuvable : 401 session révoquée', async () => {
    const a = setup(accountFixture([membership(tenant(1, 'Alpha'))], { isDisabled: true }));
    expect((await rejection(a.service.switchTenant(selectUser, 1))).getStatus()).toBe(401);
    const b = setup(null);
    expect((await rejection(b.service.switchTenant(selectUser, 1))).getStatus()).toBe(401);
  });

  it('identité sans compte : 401', async () => {
    const { service } = setup(accountFixture([]));
    const { accountId: _ignored, ...noAccount } = selectUser;
    expect((await rejection(service.switchTenant(noAccount, 1))).getStatus()).toBe(401);
  });
});

describe('AuthService.listTenants / openPlatform', () => {
  const user: AuthUser = { userId: 101, username: 'jdoe', isAdmin: false, userGroupId: null, accountId: 5, tenantId: 1 };

  it('tenants accessibles du compte seulement, courant signalé, multiTenant à partir de deux', async () => {
    const { service } = setup(
      accountFixture([
        membership(tenant(1, 'Alpha'), { lastLoginAt: new Date('2026-12-01T00:00:00Z') }),
        membership(tenant(2, 'Beta'), { lastLoginAt: new Date('2026-12-05T00:00:00Z') }),
        membership(tenant(3, 'Gamma', 'suspended')),
      ]),
    );
    const out = await service.listTenants(user);
    expect(out.multiTenant).toBe(true);
    expect(out.tenants.map((t) => [t.tenantId, t.current])).toEqual([
      [2, false],
      [1, true],
    ]);
    expect(out.suspendedTenants).toEqual([{ tenantId: 3, name: 'Gamma' }]);
  });

  it('un seul tenant : multiTenant faux (le sélecteur reste masqué)', async () => {
    const { service } = setup(accountFixture([membership(tenant(1, 'Alpha'))]));
    expect((await service.listTenants(user)).multiTenant).toBe(false);
  });

  it('openPlatform : réservé aux comptes exploitants', async () => {
    const op = setup(accountFixture([membership(tenant(1, 'Alpha'))], { isOperator: true }));
    const out = await op.service.openPlatform(user);
    expect(decode(out.accessToken)).toMatchObject({ typ: 'platform', tenantId: null });

    const plain = setup(accountFixture([membership(tenant(1, 'Alpha'))]));
    const e = await rejection(plain.service.openPlatform(user));
    expect(e.getStatus()).toBe(403);
  });
});

describe('AuthService — mot de passe et langue sur le compte', () => {
  const user: AuthUser = { userId: 101, username: 'jdoe', isAdmin: false, userGroupId: null, accountId: 5, tenantId: 1 };

  it('changePassword : mot de passe actuel vérifié sur le compte, écrit sur le compte ET recopié sur les appartenances', async () => {
    const { service, prisma, scopes } = setup(accountFixture([]));
    // Le mock du compte rend le mot de passe de test.
    const next = randomBytes(12).toString('hex');
    await service.changePassword(user, PASSWORD, next);

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(scopes['$transaction']![0]).toMatchObject({ kind: 'platform', unscoped: false });
    const accountUpdate = prisma.account.update.mock.calls[0]![0] as { where: unknown; data: Record<string, unknown> };
    const copies = prisma.appUser.updateMany.mock.calls[0]![0] as { where: unknown; data: Record<string, unknown> };
    expect(accountUpdate.where).toEqual({ accountId: 5 });
    expect(copies.where).toEqual({ accountId: 5 });
    for (const data of [accountUpdate.data, copies.data]) {
      expect(data.mustChangePwd).toBe(false);
      expect(await bcrypt.compare(next, data.passwordHash as string)).toBe(true);
    }
    expect(JSON.stringify(prisma.account.update.mock.calls)).not.toContain(next);
  });

  it('changePassword : mot de passe actuel faux -> 400, rien n’est écrit', async () => {
    const { service, prisma } = setup(accountFixture([]));
    const e = await rejection(service.changePassword(user, `${PASSWORD}x`, 'nouveau-mdp'));
    expect(e.getStatus()).toBe(400);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('changePassword : identité sans compte -> 401', async () => {
    const { service } = setup(accountFixture([]));
    const e = await rejection(service.changePassword({}, PASSWORD, 'nouveau-mdp'));
    expect(e.getStatus()).toBe(401);
  });

  it('updateLocale : appartenance, compte et copies sur toutes les appartenances', async () => {
    const { service, prisma, scopes } = setup(accountFixture([]));
    await expect(service.updateLocale(101, 'en')).resolves.toEqual({ locale: 'en' });
    expect(prisma.appUser.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 101 }, data: { locale: 'en' } }),
    );
    expect(prisma.account.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { accountId: 5 }, data: { locale: 'en' } }),
    );
    expect(prisma.appUser.updateMany).toHaveBeenCalledWith({ where: { accountId: 5 }, data: { locale: 'en' } });
    expect(scopes['$transaction']![0]).toMatchObject({ kind: 'platform', unscoped: false });
    // L'écriture sur l'appartenance du tenant courant ne sort pas du contexte de la requête.
    expect(getTenantContext()).toBeUndefined();
  });
});

describe('AuthService — profil', () => {
  const profileRow = {
    userId: 101,
    accountId: 5,
    username: 'copie',
    firstName: 'C',
    lastName: 'Opie',
    fullName: 'C Opie',
    email: null,
    phone: null,
    matricule: null,
    isAdmin: false,
    isDisabled: false,
    mustChangePwd: true,
    locale: 'fr',
    createdAt: new Date(0),
    account: { login: 'jdoe', firstName: 'Jeanne', lastName: 'Doe', fullName: 'Jeanne Doe', mustChangePwd: false, locale: 'es' },
    tenant: { tenantId: 1, name: 'Alpha', slug: 'alpha' },
    role: null,
    confidentialite: null,
    userGroups: [],
  };

  it('getProfile : identité du compte (source de vérité), tenant courant et multiTenant', async () => {
    const { service, prisma } = setup(
      accountFixture([membership(tenant(1, 'Alpha')), membership(tenant(2, 'Beta'))]),
    );
    prisma.appUser.findUnique.mockResolvedValue(profileRow);
    const out = await service.getProfile(101);
    expect(out).toMatchObject({
      username: 'jdoe',
      firstName: 'Jeanne',
      mustChangePwd: false,
      locale: 'es',
      tenant: { tenantId: 1, name: 'Alpha', slug: 'alpha' },
      multiTenant: true,
    });
    expect(out).not.toHaveProperty('account');
    expect(out).not.toHaveProperty('accountId');
  });

  it('me : tenant et multiTenant ajoutés ; un seul tenant -> multiTenant faux', async () => {
    const { service, prisma } = setup(accountFixture([membership(tenant(1, 'Alpha'))]));
    prisma.appUser.findUnique.mockResolvedValue({ ...profileRow, role: null });
    const out = (await service.me({ userId: 101, userGroupId: 3 } as AuthUser)) as Record<string, unknown>;
    expect(out).toMatchObject({ multiTenant: false, tenant: { slug: 'alpha' }, userGroupId: 3, username: 'jdoe' });
    expect(out).not.toHaveProperty('account');
  });
});

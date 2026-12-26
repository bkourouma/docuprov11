import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { invalidateAuthCache } from '../auth/auth-cache';
import { USERS_ERROR, UsersService, type UsersActor } from './users.service';

// Le contexte plateforme n'a pas de sens sans base : on exécute directement la fonction.
jest.mock('@archivage/db', () => ({
  runAsPlatform: <T>(fn: () => T) => fn(),
  currentTenantId: () => 1,
}));
jest.mock('../auth/auth-cache', () => ({ invalidateAuthCache: jest.fn() }));

const uniqueError = () => Object.assign(new Error('unique'), { code: 'P2002' });
const fkError = () => Object.assign(new Error('fk'), { code: 'P2003' });
const lastAdminTriggerError = () =>
  new Error('ConnectorError { code: "23514", message: "app_user_last_admin : le tenant 1 ..." }');

type MockModel = Record<string, jest.Mock>;
interface Mocks {
  appUser: MockModel;
  account: MockModel;
  appUserGroup: MockModel;
  appGroup: MockModel;
  role: MockModel;
  confidentialite: MockModel;
  tenant: MockModel;
  $transaction: jest.Mock;
  $executeRaw: jest.Mock;
}

const ADMIN: UsersActor = { userId: 1, username: 'chef', isAdmin: true, userGroupId: 10, fullName: 'Chef' };
const MANAGER: UsersActor = { userId: 2, username: 'gest', isAdmin: false, userGroupId: 20, fullName: 'Gest' };

/** Appartenance visée (relue dans le tenant). */
const member = (over: Record<string, unknown> = {}) => ({
  userId: 7,
  accountId: 42,
  username: 'ancien',
  firstName: 'A',
  lastName: 'B',
  email: null,
  isAdmin: false,
  isDisabled: false,
  roleId: null,
  confidentialiteId: null,
  ...over,
});
/** Compte à identifiant libre, propre à un seul tenant. */
const freeAccount = (over: Record<string, unknown> = {}) => ({
  isOperator: false,
  email: null,
  locale: 'fr',
  _count: { memberships: 1 },
  ...over,
});

function build() {
  const prisma: Mocks = {
    appUser: {
      findFirst: jest.fn().mockResolvedValue(null),
      findUnique: jest.fn().mockResolvedValue(null),
      findMany: jest.fn().mockResolvedValue([]),
      create: jest.fn().mockResolvedValue({ userId: 7, username: 'jean' }),
      update: jest.fn().mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ ...member(), ...data }),
      ),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      delete: jest.fn().mockResolvedValue({ userId: 7 }),
      count: jest.fn().mockResolvedValue(1),
    },
    account: {
      create: jest.fn().mockResolvedValue({ accountId: 42 }),
      findUnique: jest.fn().mockResolvedValue(freeAccount()),
      update: jest.fn().mockResolvedValue({ accountId: 42 }),
      deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    appUserGroup: {
      create: jest.fn().mockResolvedValue({}),
      findMany: jest.fn().mockResolvedValue([]),
      upsert: jest.fn().mockResolvedValue({}),
    },
    appGroup: {
      findFirst: jest.fn().mockResolvedValue({ groupId: 3 }),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    role: { findFirst: jest.fn().mockResolvedValue({ roleId: 5 }) },
    confidentialite: { findFirst: jest.fn().mockResolvedValue({ confidentialiteId: 4 }) },
    tenant: { findUnique: jest.fn().mockResolvedValue({ name: 'Org A', locale: 'en' }) },
    $transaction: jest.fn(),
    $executeRaw: jest.fn().mockResolvedValue(1),
  };
  prisma.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(prisma));
  const passwordReset = { sendLink: jest.fn().mockResolvedValue({ sent: true }) };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new UsersService(prisma as never, passwordReset as never, audit as never);
  return { service, prisma, passwordReset, audit };
}

/** Texte SQL d'un appel `$executeRaw` (gabarit étiqueté). */
const rawSql = (call: unknown[]) => (call[0] as string[]).join('?');
const adminLockCalls = (prisma: Mocks) =>
  prisma.$executeRaw.mock.calls.filter((c) => rawSql(c).includes('pg_advisory_xact_lock'));
const accountLockCalls = (prisma: Mocks) =>
  prisma.$executeRaw.mock.calls.filter((c) => rawSql(c).includes('FOR UPDATE'));

const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);
const errorCode = (e: unknown) => ((e as HttpException).getResponse() as { code?: string }).code;

const createInput = {
  username: 'jean',
  firstName: 'Jean',
  lastName: 'Dupont',
  email: 'jean@exemple.test',
  password: 'un-mot-de-passe-long-1',
};

beforeEach(() => jest.clearAllMocks());

describe('UsersService — liste (FR-039)', () => {
  it('rend état, rôle, dernière connexion, nature de l’identifiant ; identité lue sur le compte ; jamais accountId', async () => {
    const { service, prisma } = build();
    const lastLoginAt = new Date('2026-12-01T10:00:00Z');
    prisma.appUser.findMany.mockResolvedValue([
      {
        userId: 7,
        username: 'copie',
        firstName: 'x',
        lastName: 'y',
        fullName: 'x y',
        email: 'contact@exemple.test',
        isAdmin: false,
        isDisabled: true,
        mustChangePwd: false,
        createdAt: new Date(),
        lastLoginAt,
        roleId: 5,
        role: { roleId: 5, name: 'Archiviste' },
        confidentialiteId: null,
        confidentialite: null,
        account: {
          login: 'awa@exemple.test',
          email: 'awa@exemple.test',
          firstName: 'Awa',
          lastName: 'Diallo',
          fullName: 'Awa Diallo',
          mustChangePwd: true,
        },
      },
    ]);
    const [row] = await service.listUsers();
    expect(row).toMatchObject({
      userId: 7,
      username: 'awa@exemple.test',
      fullName: 'Awa Diallo',
      email: 'awa@exemple.test',
      state: 'disabled',
      identifierKind: 'address',
      lastLoginAt,
      mustChangePwd: true,
      role: { roleId: 5, name: 'Archiviste' },
    });
    expect(row).not.toHaveProperty('accountId');
    expect(row).not.toHaveProperty('account');
    expect(row).not.toHaveProperty('passwordHash');
    // La sélection ne demande ni empreinte ni identifiant de compte.
    const select = prisma.appUser.findMany.mock.calls[0][0].select;
    expect(select).not.toHaveProperty('passwordHash');
    expect(select).not.toHaveProperty('accountId');
    expect(select.account.select).not.toHaveProperty('passwordHash');
    // L'écran de confidentialité reconnaît les porteurs du rôle système sur la liste elle-même.
    expect(select.role.select).toEqual({ roleId: true, name: true, isSystem: true, isActive: true });
  });

  it('compte sans adresse prouvée : identifiant libre, état actif', async () => {
    const { service, prisma } = build();
    prisma.appUser.findMany.mockResolvedValue([
      {
        ...member(),
        isDisabled: false,
        account: { login: 'jean', email: null, firstName: 'J', lastName: 'D', fullName: 'J D', mustChangePwd: false },
      },
    ]);
    const [row] = await service.listUsers();
    expect(row).toMatchObject({ username: 'jean', identifierKind: 'identifier', state: 'active' });
  });

  it('renvoie les groupes de l’appartenance (groupIds), vide sans groupe', async () => {
    const { service, prisma } = build();
    const base = {
      ...member(),
      isDisabled: false,
      account: { login: 'jean', email: null, firstName: 'J', lastName: 'D', fullName: 'J D', mustChangePwd: false },
    };
    prisma.appUser.findMany.mockResolvedValue([
      { ...base, userGroups: [{ groupId: 2 }, { groupId: 9 }] },
      { ...base, userId: 8, userGroups: [] },
    ]);
    const rows = await service.listUsers();
    expect(rows[0].groupIds).toEqual([2, 9]);
    expect(rows[1].groupIds).toEqual([]);
    expect(rows[0]).not.toHaveProperty('userGroups');
  });
});

describe('UsersService — création directe (FR-033, FR-054, FR-056)', () => {
  it('refuse un identifiant de la forme d’une adresse, sans rien écrire', async () => {
    const { service, prisma } = build();
    const error = await outcome(service.createUser(ADMIN, { ...createInput, username: 'jean@exemple.test' }));
    expect(error).toBeInstanceOf(BadRequestException);
    expect(errorCode(error)).toBe(USERS_ERROR.IDENTIFIER_ADDRESS_FORM);
    expect(prisma.account.create).not.toHaveBeenCalled();
    expect(prisma.appUser.create).not.toHaveBeenCalled();
  });

  it('conflit local et conflit ailleurs sur la plateforme : exactement la même réponse 409', async () => {
    const local = build();
    local.prisma.appUser.findFirst.mockResolvedValue({ userId: 1 });
    const localError = await outcome(local.service.createUser(ADMIN, createInput));

    const ailleurs = build();
    ailleurs.prisma.account.create.mockRejectedValue(uniqueError());
    const remoteError = await outcome(ailleurs.service.createUser(ADMIN, createInput));

    expect(localError).toBeInstanceOf(ConflictException);
    expect(remoteError).toBeInstanceOf(ConflictException);
    expect((remoteError as ConflictException).getResponse()).toEqual(
      (localError as ConflictException).getResponse(),
    );
    expect(errorCode(localError)).toBe(USERS_ERROR.IDENTIFIER_UNAVAILABLE);
  });

  it('l’empreinte du mot de passe est calculée avant le contrôle de disponibilité', async () => {
    const { service, prisma } = build();
    const hash = jest.spyOn(bcrypt, 'hash');
    prisma.appUser.findFirst.mockResolvedValue({ userId: 1 });
    await outcome(service.createUser(ADMIN, createInput));
    expect(hash).toHaveBeenCalledTimes(1);
    expect(hash.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.appUser.findFirst.mock.invocationCallOrder[0]!,
    );
    hash.mockRestore();
  });

  it('crée le compte (adresse de CONTACT, mot de passe provisoire) et l’appartenance dans une transaction', async () => {
    const { service, prisma, audit } = build();
    await expect(service.createUser(ADMIN, { ...createInput, groupId: 3 })).resolves.toEqual({
      userId: 7,
      username: 'jean',
    });
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    const accountData = prisma.account.create.mock.calls[0][0].data;
    expect(accountData).toMatchObject({
      login: 'jean',
      contactEmail: 'jean@exemple.test',
      mustChangePwd: true,
    });
    // L'adresse saisie n'est jamais une adresse prouvée.
    expect(accountData).not.toHaveProperty('email');
    expect(accountData).not.toHaveProperty('emailVerifiedAt');
    const memberData = prisma.appUser.create.mock.calls[0][0].data;
    expect(memberData).toMatchObject({ accountId: 42, username: 'jean', mustChangePwd: true, isAdmin: false });
    expect(memberData.passwordHash).toBe(accountData.passwordHash);
    expect(prisma.appUserGroup.create).toHaveBeenCalledWith({
      data: { userId: 7, groupId: 3, isDefault: true },
    });
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'created' });
  });

  it('adresse facultative (personne sans adresse e-mail)', async () => {
    const { service, prisma } = build();
    await service.createUser(ADMIN, { ...createInput, email: undefined });
    expect(prisma.account.create.mock.calls[0][0].data.contactEmail).toBeNull();
  });

  it('rôle, habilitation ou profil absents de ce tenant : introuvable, rien n’est créé', async () => {
    for (const [model, field, value] of [
      ['role', 'roleId', 99],
      ['confidentialite', 'confidentialiteId', 99],
      ['appGroup', 'groupId', 99],
    ] as const) {
      const { service, prisma } = build();
      prisma[model].findFirst.mockResolvedValue(null);
      const error = await outcome(service.createUser(ADMIN, { ...createInput, [field]: value }));
      expect(error).toBeInstanceOf(NotFoundException);
      expect(prisma.account.create).not.toHaveBeenCalled();
    }
  });

  it('seul un administrateur crée un administrateur', async () => {
    const { service, prisma } = build();
    const error = await outcome(service.createUser(MANAGER, { ...createInput, isAdmin: true }));
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(errorCode(error)).toBe(USERS_ERROR.ADMIN_REQUIRED);
    expect(prisma.account.create).not.toHaveBeenCalled();
  });

  it('une autre erreur de base n’est pas transformée en conflit', async () => {
    const { service, prisma } = build();
    prisma.appUser.create.mockRejectedValue(new Error('panne'));
    await expect(service.createUser(ADMIN, createInput)).rejects.toThrow('panne');
  });

  it('un échec du journal ne défait pas la création', async () => {
    const { service, audit } = build();
    audit.record.mockRejectedValue(new Error('journal indisponible'));
    await expect(service.createUser(ADMIN, createInput)).resolves.toEqual({ userId: 7, username: 'jean' });
  });
});

describe('UsersService — mise à jour de l’identité (FR-053, FR-054)', () => {
  it('renommage : verrou du compte, contrôle et écriture du login dans la même transaction', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());

    await service.updateUser(ADMIN, 7, { username: 'nouveau' });

    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(accountLockCalls(prisma)).toHaveLength(1);
    expect(prisma.appUser.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ username: 'nouveau' }) }),
    );
    expect(prisma.account.update).toHaveBeenCalledWith({
      where: { accountId: 42 },
      data: { login: 'nouveau' },
      select: { accountId: true },
    });
  });

  it.each([
    ['compte rattaché à plusieurs tenants', freeAccount({ _count: { memberships: 2 } })],
    ['compte à adresse prouvée', freeAccount({ email: 'awa@exemple.test' })],
    ['compte exploitant', freeAccount({ isOperator: true })],
    ['compte introuvable', null],
  ])('refus (%s) : même réponse 403, rien n’est écrit', async (_cas, account) => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.account.findUnique.mockResolvedValue(account);

    const error = await outcome(service.updateUser(ADMIN, 7, { username: 'nouveau' }));
    expect(error).toBeInstanceOf(ForbiddenException);
    expect(errorCode(error)).toBe(USERS_ERROR.IDENTITY_NOT_EDITABLE);
    expect(prisma.appUser.update).not.toHaveBeenCalled();
    expect(prisma.account.update).not.toHaveBeenCalled();
  });

  it('nom ou mot de passe d’un compte partagé : refusés aussi', async () => {
    for (const input of [{ firstName: 'Z' }, { password: 'nouveau-mdp-1' }, { email: 'autre@exemple.test' }]) {
      const { service, prisma } = build();
      prisma.appUser.findUnique.mockResolvedValue(member());
      prisma.account.findUnique.mockResolvedValue(freeAccount({ _count: { memberships: 2 } }));
      expect(await outcome(service.updateUser(ADMIN, 7, input))).toBeInstanceOf(ForbiddenException);
      expect(prisma.appUser.update).not.toHaveBeenCalled();
    }
  });

  it('le nouvel identifiant libre n’a pas la forme d’une adresse', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    const error = await outcome(service.updateUser(ADMIN, 7, { username: 'x@y.test' }));
    expect(errorCode(error)).toBe(USERS_ERROR.IDENTIFIER_ADDRESS_FORM);
    expect(prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('conflit local et conflit sur le login du compte : même réponse 409', async () => {
    const local = build();
    local.prisma.appUser.findUnique.mockResolvedValue(member());
    local.prisma.appUser.findFirst.mockResolvedValue({ userId: 3 });
    const localError = await outcome(local.service.updateUser(ADMIN, 7, { username: 'pris' }));

    const ailleurs = build();
    ailleurs.prisma.appUser.findUnique.mockResolvedValue(member());
    ailleurs.prisma.account.update.mockRejectedValue(uniqueError());
    const remoteError = await outcome(ailleurs.service.updateUser(ADMIN, 7, { username: 'pris' }));

    expect(localError).toBeInstanceOf(ConflictException);
    expect((remoteError as ConflictException).getResponse()).toEqual(
      (localError as ConflictException).getResponse(),
    );
  });

  it('valeurs inchangées (formulaire complet renvoyé) : ni lecture du compte ni écriture d’identité', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ email: 'c@exemple.test' }));

    await service.updateUser(ADMIN, 7, {
      username: 'ancien',
      firstName: 'A',
      lastName: 'B',
      email: 'c@exemple.test',
      isAdmin: false,
      isDisabled: false,
      roleId: 5,
    });

    expect(prisma.account.findUnique).not.toHaveBeenCalled();
    expect(prisma.account.update).not.toHaveBeenCalled();
    expect(prisma.appUser.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { roleId: 5 } }),
    );
  });

  it('mot de passe dans PATCH : provisoire (à changer) sur le compte ET sur l’appartenance', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());

    await service.updateUser(ADMIN, 7, { password: 'provisoire-123' });

    const memberData = prisma.appUser.update.mock.calls[0][0].data;
    const accountData = prisma.account.update.mock.calls[0][0].data;
    expect(memberData).toMatchObject({ mustChangePwd: true });
    expect(accountData).toMatchObject({ mustChangePwd: true, passwordHash: memberData.passwordHash });
    expect(await bcrypt.compare('provisoire-123', memberData.passwordHash)).toBe(true);
  });

  it('nom changé : recomposition du nom complet, écrit aussi sur le compte', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    await service.updateUser(ADMIN, 7, { firstName: 'Z' });
    expect(prisma.appUser.update.mock.calls[0][0].data).toEqual({ firstName: 'Z', fullName: 'Z B' });
    expect(prisma.account.update.mock.calls[0][0].data).toEqual({ firstName: 'Z' });
  });
});

describe('UsersService — qualité d’administrateur et dernier administrateur (FR-038)', () => {
  it('retrait de la qualité du dernier administrateur actif : 409, verrou pris avant la lecture', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    prisma.appUser.count.mockResolvedValue(0);

    const error = await outcome(service.updateUser(ADMIN, 7, { isAdmin: false }));
    expect(error).toBeInstanceOf(ConflictException);
    expect(errorCode(error)).toBe(USERS_ERROR.LAST_ADMIN);
    expect(prisma.appUser.update).not.toHaveBeenCalled();
    const [lock] = adminLockCalls(prisma);
    expect(lock).toBeDefined();
    expect(lock!.slice(1)).toEqual(['app_user_admin', 1]);
    expect(prisma.$executeRaw.mock.invocationCallOrder[0]).toBeLessThan(
      prisma.appUser.findUnique.mock.invocationCallOrder[0]!,
    );
    expect(prisma.appUser.count).toHaveBeenCalledWith({
      where: { isAdmin: true, isDisabled: false, userId: { not: 7 } },
    });
  });

  it('retrait avec un autre administrateur actif : accepté, sessions de CETTE appartenance fermées', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    prisma.appUser.count.mockResolvedValue(1);

    await service.updateUser(ADMIN, 7, { isAdmin: false });
    expect(prisma.appUser.update.mock.calls[0][0].data).toEqual({
      isAdmin: false,
      sessionEpoch: { increment: 1 },
    });
    expect(prisma.account.update).not.toHaveBeenCalled();
    expect(invalidateAuthCache).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'admin:revoked' });
  });

  it('nul ne retire sa propre qualité ni ne se désactive par PATCH', async () => {
    for (const input of [{ isAdmin: false }, { isDisabled: true }]) {
      const { service, prisma } = build();
      prisma.appUser.findUnique.mockResolvedValue(member({ userId: ADMIN.userId, isAdmin: true }));
      const error = await outcome(service.updateUser(ADMIN, ADMIN.userId, input));
      expect(errorCode(error)).toBe(USERS_ERROR.SELF_ACTION_FORBIDDEN);
      expect(prisma.appUser.update).not.toHaveBeenCalled();
    }
  });

  it('un non-administrateur ne change pas la qualité et n’agit pas sur un administrateur', async () => {
    const grant = build();
    grant.prisma.appUser.findUnique.mockResolvedValue(member());
    expect(errorCode(await outcome(grant.service.updateUser(MANAGER, 7, { isAdmin: true })))).toBe(
      USERS_ERROR.ADMIN_REQUIRED,
    );

    const onAdmin = build();
    onAdmin.prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    expect(errorCode(await outcome(onAdmin.service.updateUser(MANAGER, 7, { roleId: 5 })))).toBe(
      USERS_ERROR.ADMIN_REQUIRED,
    );
    expect(onAdmin.prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('changement de rôle : sans fermeture de session, cache vidé, journal avec l’ancienne valeur', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ roleId: 2 }));
    await service.updateUser(MANAGER, 7, { roleId: 5 });
    expect(prisma.appUser.update.mock.calls[0][0].data).toEqual({ roleId: 5 });
    expect(invalidateAuthCache).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(MANAGER, {
      objectRef: 'app_user:7',
      newValue: 'role:5',
      oldValue: 'role:2',
    });
  });

  it('refus du déclencheur de base : même réponse que le contrôle du service', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    prisma.appUser.update.mockRejectedValue(lastAdminTriggerError());
    const error = await outcome(service.updateUser(ADMIN, 7, { isAdmin: false }));
    expect(errorCode(error)).toBe(USERS_ERROR.LAST_ADMIN);
  });
});

describe('UsersService — désactivation, réactivation, sessions (FR-034, FR-035, FR-053)', () => {
  it('désactive : époque de l’APPARTENANCE seulement, cache vidé, journal', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    await expect(service.disableUser(ADMIN, 7)).resolves.toEqual({ userId: 7, isDisabled: true });
    expect(prisma.appUser.update).toHaveBeenCalledWith({
      where: { userId: 7 },
      data: { isDisabled: true, sessionEpoch: { increment: 1 } },
      select: { userId: true },
    });
    expect(prisma.account.update).not.toHaveBeenCalled();
    expect(invalidateAuthCache).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'disabled' });
  });

  it('dernier administrateur actif : 409 ; soi-même : 403 ; administrateur par un non-administrateur : 403', async () => {
    const last = build();
    last.prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    last.prisma.appUser.count.mockResolvedValue(0);
    expect(errorCode(await outcome(last.service.disableUser(ADMIN, 7)))).toBe(USERS_ERROR.LAST_ADMIN);
    expect(adminLockCalls(last.prisma)).toHaveLength(1);

    const self = build();
    self.prisma.appUser.findUnique.mockResolvedValue(member({ userId: 1, isAdmin: true }));
    expect(errorCode(await outcome(self.service.disableUser(ADMIN, 1)))).toBe(
      USERS_ERROR.SELF_ACTION_FORBIDDEN,
    );

    const escalate = build();
    escalate.prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    escalate.prisma.appUser.count.mockResolvedValue(3);
    expect(errorCode(await outcome(escalate.service.disableUser(MANAGER, 7)))).toBe(
      USERS_ERROR.ADMIN_REQUIRED,
    );
    for (const ctx of [last, self, escalate]) expect(ctx.prisma.appUser.update).not.toHaveBeenCalled();
  });

  it('déjà désactivé : rien n’est écrit, même réponse', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isDisabled: true }));
    await expect(service.disableUser(ADMIN, 7)).resolves.toEqual({ userId: 7, isDisabled: true });
    expect(prisma.appUser.update).not.toHaveBeenCalled();
    expect(audit.record).not.toHaveBeenCalled();
  });

  it('refus du déclencheur pendant la désactivation : 409 LAST_ADMIN', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    prisma.appUser.update.mockRejectedValue(lastAdminTriggerError());
    expect(errorCode(await outcome(service.disableUser(ADMIN, 7)))).toBe(USERS_ERROR.LAST_ADMIN);
  });

  it('réactive : mêmes droits, cache vidé ; administrateur réactivé seulement par un administrateur', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isDisabled: true }));
    await expect(service.enableUser(MANAGER, 7)).resolves.toEqual({ userId: 7, isDisabled: false });
    expect(prisma.appUser.update.mock.calls[0][0].data).toEqual({ isDisabled: false });
    expect(invalidateAuthCache).toHaveBeenCalled();

    const onAdmin = build();
    onAdmin.prisma.appUser.findUnique.mockResolvedValue(member({ isDisabled: true, isAdmin: true }));
    expect(errorCode(await outcome(onAdmin.service.enableUser(MANAGER, 7)))).toBe(USERS_ERROR.ADMIN_REQUIRED);
  });

  it('fermeture des sessions : époque de l’appartenance seulement', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    await expect(service.closeSessions(ADMIN, 7)).resolves.toEqual({ userId: 7, sessionsClosed: true });
    expect(prisma.appUser.update.mock.calls[0][0].data).toEqual({ sessionEpoch: { increment: 1 } });
    expect(prisma.account.update).not.toHaveBeenCalled();
    expect(invalidateAuthCache).toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'sessions:closed' });
  });
});

describe('UsersService — réinitialisation du mot de passe (FR-036, FR-053)', () => {
  it('compte à adresse prouvée : un lien part, l’administrateur ne fixe rien', async () => {
    const { service, prisma, passwordReset, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.account.findUnique.mockResolvedValue(freeAccount({ email: 'awa@exemple.test' }));

    await expect(service.resetPassword(ADMIN, 7, 'ignore-moi-123')).resolves.toEqual({
      reset: true,
      method: 'link',
      sent: true,
    });
    expect(passwordReset.sendLink).toHaveBeenCalledWith({ accountId: 42, tenantName: 'Org A', locale: 'en' });
    expect(prisma.appUser.update).not.toHaveBeenCalled();
    expect(prisma.account.update).not.toHaveBeenCalled();
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'password_reset:link' });
  });

  it('identifiant libre sans mot de passe provisoire : 400', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    const error = await outcome(service.resetPassword(ADMIN, 7));
    expect(error).toBeInstanceOf(BadRequestException);
    expect(errorCode(error)).toBe(USERS_ERROR.TEMPORARY_PASSWORD_REQUIRED);
  });

  it('identifiant libre : mot de passe provisoire sur le compte ET l’appartenance, sous verrou, sans toucher aux sessions', async () => {
    const { service, prisma, passwordReset, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());

    await expect(service.resetPassword(ADMIN, 7, 'provisoire-123')).resolves.toEqual({
      reset: true,
      method: 'temporary',
    });
    expect(passwordReset.sendLink).not.toHaveBeenCalled();
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(accountLockCalls(prisma)).toHaveLength(1);
    const memberData = prisma.appUser.update.mock.calls[0][0].data;
    const accountData = prisma.account.update.mock.calls[0][0].data;
    expect(memberData).toEqual({ passwordHash: expect.any(String), mustChangePwd: true });
    expect(accountData).toEqual({ passwordHash: memberData.passwordHash, mustChangePwd: true });
    expect(await bcrypt.compare('provisoire-123', memberData.passwordHash)).toBe(true);
    // Ni époque du compte ni époque de l'appartenance.
    expect(JSON.stringify([memberData, accountData])).not.toContain('sessionEpoch');
    // Le journal ne reçoit jamais de secret.
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain('provisoire-123');
    expect(JSON.stringify(audit.record.mock.calls)).not.toContain(memberData.passwordHash);
  });

  it('compte exploitant, ou compte devenu partagé sous verrou : 403, rien n’est écrit', async () => {
    const op = build();
    op.prisma.appUser.findUnique.mockResolvedValue(member());
    op.prisma.account.findUnique.mockResolvedValue(freeAccount({ isOperator: true }));
    expect(errorCode(await outcome(op.service.resetPassword(ADMIN, 7, 'provisoire-123')))).toBe(
      USERS_ERROR.IDENTITY_NOT_EDITABLE,
    );

    const shared = build();
    shared.prisma.appUser.findUnique.mockResolvedValue(member());
    shared.prisma.account.findUnique
      .mockResolvedValueOnce(freeAccount())
      .mockResolvedValueOnce(freeAccount({ _count: { memberships: 2 } }));
    expect(errorCode(await outcome(shared.service.resetPassword(ADMIN, 7, 'provisoire-123')))).toBe(
      USERS_ERROR.IDENTITY_NOT_EDITABLE,
    );
    for (const ctx of [op, shared]) {
      expect(ctx.prisma.appUser.update).not.toHaveBeenCalled();
      expect(ctx.prisma.account.update).not.toHaveBeenCalled();
    }
  });

  it('administrateur visé par un non-administrateur : 403', async () => {
    const { service, prisma, passwordReset } = build();
    prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    prisma.account.findUnique.mockResolvedValue(freeAccount({ email: 'chef@exemple.test' }));
    expect(errorCode(await outcome(service.resetPassword(MANAGER, 7)))).toBe(USERS_ERROR.ADMIN_REQUIRED);
    expect(passwordReset.sendLink).not.toHaveBeenCalled();
  });
});

describe('UsersService — suppression', () => {
  it('supprime le compte devenu orphelin, jamais un compte exploitant', async () => {
    const { service, prisma, audit } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());

    await expect(service.deleteUser(ADMIN, 7)).resolves.toEqual({ deleted: true });
    expect(prisma.account.deleteMany).toHaveBeenCalledWith({
      where: { accountId: 42, isOperator: false },
    });
    expect(audit.record).toHaveBeenCalledWith(ADMIN, { objectRef: 'app_user:7', newValue: 'deleted' });
  });

  it('soi-même : 403 ; dernier administrateur actif : 409 ; rien n’est supprimé', async () => {
    const self = build();
    self.prisma.appUser.findUnique.mockResolvedValue(member({ userId: 1 }));
    expect(errorCode(await outcome(self.service.deleteUser(ADMIN, 1)))).toBe(USERS_ERROR.SELF_ACTION_FORBIDDEN);

    const last = build();
    last.prisma.appUser.findUnique.mockResolvedValue(member({ isAdmin: true }));
    last.prisma.appUser.count.mockResolvedValue(0);
    expect(errorCode(await outcome(last.service.deleteUser(ADMIN, 7)))).toBe(USERS_ERROR.LAST_ADMIN);
    expect(adminLockCalls(last.prisma)).toHaveLength(1);
    for (const ctx of [self, last]) expect(ctx.prisma.appUser.delete).not.toHaveBeenCalled();
  });

  it('données liées : 400 explicite', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.appUser.delete.mockRejectedValue(fkError());
    await expect(service.deleteUser(ADMIN, 7)).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.account.deleteMany).not.toHaveBeenCalled();
  });

  it('ignore la violation de clé étrangère du nettoyage (appartenance restante ailleurs)', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.account.deleteMany.mockRejectedValue(fkError());
    await expect(service.deleteUser(ADMIN, 7)).resolves.toEqual({ deleted: true });
  });

  it('ignore aussi la violation restrict_violation (23001) remontée en erreur inconnue', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.account.deleteMany.mockRejectedValue(
      new Error('ConnectorError { PostgresError { code: "23001", message: "restrict" } }'),
    );
    await expect(service.deleteUser(ADMIN, 7)).resolves.toEqual({ deleted: true });
  });

  it('remonte une autre erreur du nettoyage du compte', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue(member());
    prisma.account.deleteMany.mockRejectedValue(new Error('panne'));
    await expect(service.deleteUser(ADMIN, 7)).rejects.toThrow('panne');
  });
});

describe('UsersService — confidentialité en masse et profils', () => {
  it('niveau absent de ce tenant : introuvable ; aucune exclusion par identifiant codé en dur', async () => {
    const missing = build();
    missing.prisma.confidentialite.findFirst.mockResolvedValue(null);
    expect(await outcome(missing.service.setConfidentialite(ADMIN, [7], 99))).toBeInstanceOf(NotFoundException);
    expect(missing.prisma.appUser.updateMany).not.toHaveBeenCalled();

    const { service, prisma } = build();
    await expect(service.setConfidentialite(ADMIN, [7, 8], 4)).resolves.toEqual({ updated: 1 });
    expect(prisma.appUser.updateMany).toHaveBeenCalledWith({
      where: { userId: { in: [7, 8] } },
      data: { confidentialiteId: 4 },
    });
  });

  it('profil absent de ce tenant : introuvable, rien n’est écrit', async () => {
    const { service, prisma } = build();
    prisma.appUser.findUnique.mockResolvedValue({ userId: 7 });
    prisma.appGroup.findFirst.mockResolvedValue(null);
    expect(await outcome(service.assignGroup(ADMIN, 7, 99, true))).toBeInstanceOf(NotFoundException);
    expect(prisma.appUserGroup.upsert).not.toHaveBeenCalled();
  });

  it('le groupe effectif change : sessions de l’appartenance fermées ; sinon non', async () => {
    const changed = build();
    changed.prisma.appUser.findUnique.mockResolvedValue({ userId: 7 });
    changed.prisma.appUserGroup.findMany
      .mockResolvedValueOnce([{ userGroupId: 1, isDefault: true }])
      .mockResolvedValueOnce([
        { userGroupId: 1, isDefault: false },
        { userGroupId: 2, isDefault: true },
      ]);
    await changed.service.assignGroup(ADMIN, 7, 3, true);
    expect(changed.prisma.appUser.update).toHaveBeenCalledWith({
      where: { userId: 7 },
      data: { sessionEpoch: { increment: 1 } },
      select: { userId: true },
    });

    const same = build();
    same.prisma.appUser.findUnique.mockResolvedValue({ userId: 7 });
    same.prisma.appUserGroup.findMany.mockResolvedValue([{ userGroupId: 1, isDefault: true }]);
    await same.service.assignGroup(ADMIN, 7, 3, false);
    expect(same.prisma.appUser.update).not.toHaveBeenCalled();
  });
});

describe('UsersService — appartenance hors du tenant courant : « introuvable », sans écriture', () => {
  // L'extension de cloisonnement rend `null` pour une appartenance d'un autre tenant : chaque
  // méthode doit alors répondre exactement comme pour un identifiant inexistant.
  const calls: [string, (s: UsersService) => Promise<unknown>][] = [
    ['updateUser', (s) => s.updateUser(ADMIN, 99, { roleId: null })],
    ['disableUser', (s) => s.disableUser(ADMIN, 99)],
    ['enableUser', (s) => s.enableUser(ADMIN, 99)],
    ['closeSessions', (s) => s.closeSessions(ADMIN, 99)],
    ['resetPassword', (s) => s.resetPassword(ADMIN, 99, 'provisoire-123')],
    ['deleteUser', (s) => s.deleteUser(ADMIN, 99)],
    ['assignGroup', (s) => s.assignGroup(ADMIN, 99, 3, true)],
  ];
  it.each(calls)('%s', async (_name, call) => {
    const { service, prisma } = build();
    const error = await outcome(call(service));
    expect(error).toBeInstanceOf(NotFoundException);
    expect((error as NotFoundException).getResponse()).toEqual(new NotFoundException('Utilisateur introuvable').getResponse());
    for (const model of [prisma.appUser, prisma.account, prisma.appUserGroup]) {
      for (const op of ['update', 'updateMany', 'delete', 'upsert', 'create', 'deleteMany']) {
        if (model[op]) expect(model[op]).not.toHaveBeenCalled();
      }
    }
  });
});

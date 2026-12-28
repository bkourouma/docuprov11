import request from 'supertest';
import { AuditService } from '../audit/audit.service';
import { PasswordResetService } from '../account/password-reset.service';
import { translateKey } from '../../i18n';
import type { AuthUser } from '../auth/auth.types';
import { createGuardedHttp, type GuardedHttp, roleWithMenus } from '../auth/guarded-http.fake';
import { PrismaService } from '../prisma/prisma.service';
import { UsersController } from './users.controller';
import { USERS_ERROR, UsersService } from './users.service';

const SYSTEM_ROLE = 1;
const ORDINARY_ROLE = 5;
const WIDER_ROLE = 6;
const RETIRED_SYSTEM_ROLE = 8;
const ROLES: Record<number, { roleId: number; isActive: boolean; isSystem: boolean }> = {
  [SYSTEM_ROLE]: { roleId: SYSTEM_ROLE, isActive: true, isSystem: true },
  [ORDINARY_ROLE]: { roleId: ORDINARY_ROLE, isActive: true, isSystem: false },
  [WIDER_ROLE]: { roleId: WIDER_ROLE, isActive: true, isSystem: false },
  [RETIRED_SYSTEM_ROLE]: { roleId: RETIRED_SYSTEM_ROLE, isActive: false, isSystem: true },
};

const ADMIN: AuthUser = { userId: 1, username: 'chef', isAdmin: true, userGroupId: 10 };
/** Gestionnaire : menu « Utilisateurs », sans la qualité d'administrateur. */
const MANAGER: AuthUser = { userId: 2, username: 'gest', isAdmin: false, userGroupId: 20 };

const TARGET_ADMIN = 7;
const TARGET_SYSTEM = 8;
const TARGET_AGENT = 9;
const TARGET_RETIRED = 10;
const UNKNOWN = 99;

const member = (userId: number, over: Record<string, unknown> = {}) => ({
  userId,
  accountId: 100 + userId,
  username: `u${userId}`,
  firstName: 'A',
  lastName: 'B',
  email: null,
  isAdmin: false,
  isDisabled: false,
  roleId: ORDINARY_ROLE as number | null,
  confidentialiteId: null as number | null,
  ...over,
});
type Member = ReturnType<typeof member>;

const prismaError = (code: string) => Object.assign(new Error(code), { code });

function fakePrisma() {
  const members = new Map<number, Member>(
    [
      member(1, { isAdmin: true, roleId: null }),
      member(2),
      member(TARGET_ADMIN, { isAdmin: true, roleId: null }),
      member(TARGET_SYSTEM, { roleId: SYSTEM_ROLE }),
      member(TARGET_AGENT),
      member(TARGET_RETIRED, { roleId: RETIRED_SYSTEM_ROLE }),
    ].map((m) => [m.userId, m]),
  );
  const withRole = (m: Member) => ({ ...m, role: m.roleId === null ? null : ROLES[m.roleId] });
  const writes = {
    memberCreate: jest.fn().mockResolvedValue({ userId: 50, username: 'nouveau' }),
    memberUpdate: jest.fn(({ where, data }) => Promise.resolve({ ...members.get(where.userId), ...data })),
    memberUpdateMany: jest.fn(({ where }) => Promise.resolve({ count: where.userId.in.length })),
    memberDelete: jest.fn().mockResolvedValue({}),
    accountCreate: jest.fn().mockResolvedValue({ accountId: 150 }),
    accountUpdate: jest.fn().mockResolvedValue({}),
    accountDelete: jest.fn().mockResolvedValue({ count: 1 }),
    groupLinkCreate: jest.fn().mockResolvedValue({}),
    groupLinkUpsert: jest.fn().mockResolvedValue({}),
    groupCreate: jest.fn().mockResolvedValue({ groupId: 4 }),
  };
  const client = {
    appUser: {
      findUnique: jest.fn(async ({ where, select }) => {
        // Lecture du garde de menus : le gestionnaire porte le menu « Utilisateurs ».
        if (select?.role?.select?.menus) return roleWithMenus(['/admin/users']);
        const m = members.get(where.userId);
        return m ? withRole(m) : null;
      }),
      findFirst: jest.fn().mockResolvedValue(null),
      findMany: jest.fn(async ({ where }) =>
        [...members.values()].filter((m) => where.userId.in.includes(m.userId)).map(withRole),
      ),
      count: jest.fn().mockResolvedValue(3),
      create: writes.memberCreate,
      update: writes.memberUpdate,
      updateMany: writes.memberUpdateMany,
      delete: writes.memberDelete,
    },
    account: {
      findUnique: jest
        .fn()
        .mockResolvedValue({ isOperator: false, email: null, locale: 'fr', _count: { memberships: 1 } }),
      create: writes.accountCreate,
      update: writes.accountUpdate,
      deleteMany: writes.accountDelete,
    },
    role: { findFirst: jest.fn(async ({ where }) => ROLES[where.roleId] ?? null) },
    confidentialite: {
      findFirst: jest.fn(async ({ where }) => (where.confidentialiteId === 4 ? { confidentialiteId: 4 } : null)),
    },
    appGroup: {
      findFirst: jest.fn(async ({ where }) => (where.groupId === 3 ? { groupId: 3 } : null)),
      create: writes.groupCreate,
    },
    appUserGroup: {
      create: writes.groupLinkCreate,
      upsert: writes.groupLinkUpsert,
      findMany: jest.fn().mockResolvedValue([]),
    },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $transaction: jest.fn(),
  };
  client.$transaction.mockImplementation((fn: (tx: unknown) => unknown) => fn(client));
  return { client, writes, members };
}

const NEW_USER = { username: 'nouveau', firstName: 'N', lastName: 'V', password: 'provisoire-123' };

type Call = [name: string, method: 'post' | 'patch' | 'delete', path: (id: number) => string, body: object];
const ACTIONS: Call[] = [
  ['modification de l’identité', 'patch', (id) => `/users/${id}`, { firstName: 'Z' }],
  ['mot de passe par la fiche', 'patch', (id) => `/users/${id}`, { password: 'provisoire-123' }],
  ['changement de rôle', 'patch', (id) => `/users/${id}`, { roleId: WIDER_ROLE }],
  ['désactivation par la fiche', 'patch', (id) => `/users/${id}`, { isDisabled: true }],
  ['réinitialisation du mot de passe', 'post', (id) => `/users/${id}/reset-password`, { newPassword: 'provisoire-123' }],
  ['désactivation', 'post', (id) => `/users/${id}/disable`, {}],
  ['réactivation', 'post', (id) => `/users/${id}/enable`, {}],
  ['fermeture des sessions', 'post', (id) => `/users/${id}/close-sessions`, {}],
  ['affectation d’un profil', 'post', (id) => `/users/${id}/groups`, { groupId: 3, isDefault: true }],
  ['suppression', 'delete', (id) => `/users/${id}`, {}],
];

describe('UsersController (HTTP) — règles de gestion des comptes', () => {
  let http: GuardedHttp;
  let db: ReturnType<typeof fakePrisma>;

  beforeEach(async () => {
    db = fakePrisma();
    http = await createGuardedHttp(UsersController, [
      UsersService,
      { provide: PrismaService, useValue: db.client },
      { provide: PasswordResetService, useValue: { sendLink: jest.fn() } },
      { provide: AuditService, useValue: { record: jest.fn().mockResolvedValue(undefined) } },
    ]);
    http.signInAs(MANAGER);
  });
  afterEach(() => http.app.close());

  const send = (method: 'post' | 'patch' | 'delete', path: string, body: object) =>
    request(http.app.getHttpServer())[method](path).send(body);
  const expectNoWrite = () => Object.values(db.writes).forEach((w) => expect(w).not.toHaveBeenCalled());
  const expectAdminRequired = (res: request.Response) => {
    expect({ status: res.status, errorCode: res.body.errorCode }).toEqual({
      status: 403,
      errorCode: USERS_ERROR.ADMIN_REQUIRED,
    });
    expectNoWrite();
  };

  it('les refus sont traduits dans les langues de l’application', async () => {
    const refusals = [
      await send('post', '/users', { ...NEW_USER, roleId: SYSTEM_ROLE }),
      await send('post', `/users/${TARGET_ADMIN}/disable`, {}),
    ];
    for (const { body } of refusals) {
      for (const locale of ['en', 'es', 'ar'] as const) {
        expect(translateKey(locale, body.message)).toEqual(expect.any(String));
        expect(translateKey(locale, body.message)).not.toBe(body.message);
      }
    }
  });

  describe('rôle système : attribution réservée à un administrateur', () => {
    it('à la création', async () => {
      expectAdminRequired(await send('post', '/users', { ...NEW_USER, roleId: SYSTEM_ROLE }));
      expectAdminRequired(await send('post', '/users', { ...NEW_USER, roleId: RETIRED_SYSTEM_ROLE }));
      http.signInAs(ADMIN);
      expect((await send('post', '/users', { ...NEW_USER, roleId: SYSTEM_ROLE })).status).toBe(201);
    });

    it('à la mise à jour, pour un collaborateur comme pour soi-même', async () => {
      expectAdminRequired(await send('patch', `/users/${TARGET_AGENT}`, { roleId: SYSTEM_ROLE }));
      expectAdminRequired(await send('patch', `/users/${MANAGER.userId}`, { roleId: SYSTEM_ROLE }));
      http.signInAs(ADMIN);
      expect((await send('patch', `/users/${TARGET_AGENT}`, { roleId: SYSTEM_ROLE })).status).toBe(200);
    });

    it('seul un changement de rôle est vérifié : le rôle actuel renvoyé par l’écran est accepté', async () => {
      const res = await send('patch', `/users/${TARGET_RETIRED}`, { roleId: RETIRED_SYSTEM_ROLE, firstName: 'Z' });
      expect(res.status).toBe(200);
    });

    it('un rôle non système reste attribuable par un gestionnaire, y compris à soi-même', async () => {
      expect((await send('post', '/users', { ...NEW_USER, roleId: WIDER_ROLE })).status).toBe(201);
      expect((await send('patch', `/users/${TARGET_AGENT}`, { roleId: WIDER_ROLE })).status).toBe(200);
      expect((await send('patch', `/users/${MANAGER.userId}`, { roleId: WIDER_ROLE })).status).toBe(200);
    });
  });

  describe.each([
    ['un administrateur', TARGET_ADMIN],
    ['un titulaire du rôle système', TARGET_SYSTEM],
  ])('agir sur %s : réservé à un administrateur', (_who, id) => {
    it.each(ACTIONS)('%s', async (_name, method, path, body) => {
      expectAdminRequired(await send(method, path(id), body));
      http.signInAs(ADMIN);
      expect((await send(method, path(id), body)).status).toBeLessThan(300);
    });

    it('niveau de confidentialité en masse : refus d’ensemble, sans écriture partielle', async () => {
      const body = { userIds: [TARGET_AGENT, id], confidentialiteId: 4 };
      expectAdminRequired(await send('patch', '/users/confidentialite', body));
      http.signInAs(ADMIN);
      expect((await send('patch', '/users/confidentialite', body)).body).toEqual({ updated: 2 });
    });

    it('niveau de confidentialité en masse : un niveau inchangé n’est pas une action', async () => {
      const res = await send('patch', '/users/confidentialite', { userIds: [TARGET_AGENT, id], confidentialiteId: null });
      expect(res.status).toBe(200);
    });
  });

  it.each(ACTIONS)('un gestionnaire agit sur un collaborateur : %s', async (_name, method, path, body) => {
    expect((await send(method, path(TARGET_AGENT), body)).status).toBeLessThan(300);
  });

  describe('réponses 4xx aux entrées impossibles', () => {
    it.each(ACTIONS)('collaborateur inconnu : 404 (%s)', async (_name, method, path, body) => {
      http.signInAs(ADMIN);
      const res = await send(method, path(UNKNOWN), body);
      expect(res.status).toBe(404);
      expectNoWrite();
    });

    it.each([
      ['rôle', { roleId: UNKNOWN }],
      ['niveau de confidentialité', { confidentialiteId: UNKNOWN }],
      ['profil', { groupId: UNKNOWN }],
    ])('%s inconnu à la création : 404', async (_name, over) => {
      expect((await send('post', '/users', { ...NEW_USER, ...over })).status).toBe(404);
      expectNoWrite();
    });

    it('rôle, niveau ou profil inconnu sur un compte existant : 404', async () => {
      expect((await send('patch', `/users/${TARGET_AGENT}`, { roleId: UNKNOWN })).status).toBe(404);
      expect((await send('patch', `/users/${TARGET_AGENT}`, { confidentialiteId: UNKNOWN })).status).toBe(404);
      expect((await send('post', `/users/${TARGET_AGENT}/groups`, { groupId: UNKNOWN })).status).toBe(404);
      const bulk = { userIds: [TARGET_AGENT], confidentialiteId: UNKNOWN };
      expect((await send('patch', '/users/confidentialite', bulk)).status).toBe(404);
      expectNoWrite();
    });

    it('référence supprimée pendant l’écriture : 404', async () => {
      db.writes.memberCreate.mockRejectedValue(prismaError('P2003'));
      db.writes.memberUpdate.mockRejectedValue(prismaError('P2003'));
      db.writes.memberUpdateMany.mockRejectedValue(prismaError('P2003'));
      db.writes.groupLinkUpsert.mockRejectedValue(prismaError('P2003'));
      const bulk = { userIds: [TARGET_AGENT], confidentialiteId: 4 };
      expect((await send('post', '/users', { ...NEW_USER, roleId: ORDINARY_ROLE })).status).toBe(404);
      expect((await send('patch', `/users/${TARGET_AGENT}`, { roleId: WIDER_ROLE })).status).toBe(404);
      expect((await send('patch', '/users/confidentialite', bulk)).status).toBe(404);
      expect((await send('post', `/users/${TARGET_AGENT}/groups`, { groupId: 3 })).status).toBe(404);
    });

    it('collaborateur supprimé pendant l’écriture : 404', async () => {
      db.members.set(TARGET_AGENT, member(TARGET_AGENT, { isDisabled: true }));
      db.writes.memberUpdate.mockRejectedValue(prismaError('P2025'));
      db.writes.memberDelete.mockRejectedValue(prismaError('P2025'));
      for (const [method, path, body] of [
        ['patch', `/users/${TARGET_AGENT}`, { roleId: WIDER_ROLE }],
        ['post', `/users/${TARGET_AGENT}/enable`, {}],
        ['post', `/users/${TARGET_AGENT}/close-sessions`, {}],
        ['post', `/users/${TARGET_AGENT}/reset-password`, { newPassword: 'provisoire-123' }],
        ['delete', `/users/${TARGET_AGENT}`, {}],
      ] as const) {
        expect({ path, status: (await send(method, path, body)).status }).toEqual({ path, status: 404 });
      }
    });

    it('nom de profil vide ou plus long que la colonne : 400', async () => {
      expect((await send('post', '/users/groups/all', { name: '   ' })).status).toBe(400);
      expect((await send('post', '/users/groups/all', { name: 'x'.repeat(201) })).status).toBe(400);
      expectNoWrite();
      expect((await send('post', '/users/groups/all', { name: 'x'.repeat(200) })).status).toBe(201);
    });

    it('mot de passe bordé d’espaces : 400 (l’écran de connexion les retire)', async () => {
      const password = ' provisoire-123 ';
      expect((await send('post', '/users', { ...NEW_USER, password })).status).toBe(400);
      expect((await send('patch', `/users/${TARGET_AGENT}`, { password })).status).toBe(400);
      const reset = await send('post', `/users/${TARGET_AGENT}/reset-password`, { newPassword: password });
      expect(reset.status).toBe(400);
      expectNoWrite();
    });
  });
});

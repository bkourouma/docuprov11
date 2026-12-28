import { GoneException, Logger } from '@nestjs/common';
import { generateSecureToken } from '../account/secure-token';
import type { AuthUser } from '../auth/auth.types';
import { InvitationAcceptanceService } from './invitation-acceptance.service';

const ISSUER = 10;
const OPERATOR = 90;

interface Trace {
  action: string;
  objectType: string;
  objectId: string;
  tenantId: number;
  actorAccountId: number;
}

interface SetupOptions {
  isAdmin: boolean;
  group?: { groupId: number } | null;
  existingAccount?: boolean;
  /** Appartenance de l'émetteur dans le tenant (`null` : aucune) ; par défaut un administrateur actif. */
  issuer?: { isAdmin?: boolean; isDisabled?: boolean; accountDisabled?: boolean } | null;
  invitation?: { kind?: string; invitedByAccountId?: number | null; roleId?: number | null };
  role?: { isSystem: boolean } | null;
  /** Journal de la plateforme. */
  traces?: Trace[];
  /** Première invitation du tenant. */
  firstInvitationId?: number;
}

/** Acceptation d'une invitation sans base : l'émetteur est, par défaut, un administrateur actif. */
function setup(opts: SetupOptions) {
  const member = (issuer: NonNullable<SetupOptions['issuer']>) => ({
    isAdmin: issuer.isAdmin ?? false,
    isDisabled: issuer.isDisabled ?? false,
    account: { isDisabled: issuer.accountDisabled ?? false },
  });
  const issuer = { current: opts.issuer === null ? null : member(opts.issuer ?? { isAdmin: true }) };
  const invitation = {
    tenantInvitationId: 4,
    tenantId: 7,
    email: 'awa@exemple.test',
    roleId: null,
    isAdmin: opts.isAdmin,
    kind: 'member',
    invitedByAccountId: ISSUER,
    status: 'pending',
    expiresAt: new Date(Date.now() + 60_000),
    ...opts.invitation,
  };
  const account = opts.existingAccount
    ? { login: invitation.email, email: invitation.email, firstName: 'Awa', lastName: 'Test', passwordHash: 'h', locale: 'fr' }
    : null;
  const prisma = {
    tenantInvitation: {
      findUnique: jest.fn().mockResolvedValue(invitation),
      findFirst: jest.fn().mockResolvedValue({ tenantInvitationId: opts.firstInvitationId ?? 1 }),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      update: jest.fn().mockResolvedValue({}),
    },
    tenant: { findUnique: jest.fn().mockResolvedValue({ name: 'Acme', slug: 'acme', locale: 'fr', status: 'active' }) },
    account: {
      findUnique: jest.fn().mockResolvedValue(account),
      create: jest.fn().mockResolvedValue({ accountId: 12 }),
    },
    platformAudit: {
      findFirst: jest.fn(({ where }: { where: Record<string, unknown> & { OR: Record<string, unknown>[] } }) => {
        const { OR, ...common } = where;
        const matches = (t: Trace, w: Record<string, unknown>) =>
          Object.entries(w).every(([k, v]) => t[k as keyof Trace] === v);
        const found = (opts.traces ?? []).find((t) => matches(t, common) && OR.some((w) => matches(t, w)));
        return Promise.resolve(found ? { auditId: 1n } : null);
      }),
    },
    role: { findFirst: jest.fn().mockResolvedValue(opts.role === undefined ? null : opts.role && { roleId: 3, ...opts.role }) },
    appUser: {
      findFirst: jest.fn(({ where }: { where: { accountId: number } }) =>
        Promise.resolve(where.accountId === ISSUER ? issuer.current : null),
      ),
      create: jest.fn().mockResolvedValue({ userId: 31 }),
    },
    appGroup: { findFirst: jest.fn().mockResolvedValue(opts.group === undefined ? { groupId: 5 } : opts.group) },
    appUserGroup: { create: jest.fn().mockResolvedValue({ userGroupId: 1 }) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown): unknown => fn(prisma)),
  };
  const auth = { login: jest.fn().mockResolvedValue({ accessToken: 'jeton' }) };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new InvitationAcceptanceService(prisma as never, auth as never, audit as never);
  const token = generateSecureToken().token;
  const accept = () =>
    opts.existingAccount
      ? service.acceptAuthenticated({ accountId: 12, tokenType: 'tenant' } as AuthUser, { token })
      : service.acceptNewAccount({ token, firstName: 'Awa', lastName: 'Test', password: 'secret-long' });
  const inspect = () => service.inspect({ token });
  return { prisma, accept, inspect, issuer };
}

describe.each([
  ['compte nouveau', false],
  ['compte existant', true],
])('acceptation d’une invitation, %s : profil par défaut', (_label, existingAccount) => {
  it('administrateur : rattaché au groupe d’administration, par défaut', async () => {
    const { prisma, accept } = setup({ isAdmin: true, existingAccount });
    await accept();
    expect(prisma.appGroup.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: { name: 'Administrateurs' } }));
    expect(prisma.appUserGroup.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: { userId: 31, groupId: 5, isDefault: true } }),
    );
  });

  it('membre non administrateur : inchangé', async () => {
    const { prisma, accept } = setup({ isAdmin: false, existingAccount });
    await accept();
    expect(prisma.appUserGroup.create).not.toHaveBeenCalled();
  });

  it('groupe introuvable : l’acceptation aboutit sans profil', async () => {
    const { prisma, accept } = setup({ isAdmin: true, existingAccount, group: null });
    await expect(accept()).resolves.toBeDefined();
    expect(prisma.appUser.create).toHaveBeenCalled();
    expect(prisma.appUserGroup.create).not.toHaveBeenCalled();
  });
});

describe.each([
  ['compte nouveau', false],
  ['compte existant', true],
])('acceptation d’une invitation, %s : émetteur habilité', (_label, existingAccount) => {
  const SYSTEM = { isSystem: true };
  const ORDINARY = { isSystem: false };
  const adminInvite = (actorAccountId: number, over: Partial<Trace> = {}): Trace => ({
    action: 'tenant.admin_invite',
    objectType: 'tenant_invitation',
    objectId: '4',
    tenantId: 7,
    actorAccountId,
    ...over,
  });
  const tenantCreate = (actorAccountId: number): Trace => ({
    action: 'tenant.create',
    objectType: 'tenant',
    objectId: '7',
    tenantId: 7,
    actorAccountId,
  });

  let warn: jest.SpyInstance;
  beforeEach(() => {
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it.each<[string, Omit<SetupOptions, 'existingAccount'>]>([
    ['ordinaire, émetteur membre actif', { isAdmin: false, issuer: {} }],
    ['à rôle ordinaire, émetteur membre actif', { isAdmin: false, issuer: {}, invitation: { roleId: 3 }, role: ORDINARY }],
    ['dont le rôle a disparu, émetteur membre actif', { isAdmin: false, issuer: {}, invitation: { roleId: 3 }, role: null }],
    ['à rôle système, émetteur administrateur', { isAdmin: false, issuer: { isAdmin: true }, invitation: { roleId: 3 }, role: SYSTEM }],
    ['d’administrateur, émetteur administrateur', { isAdmin: true, issuer: { isAdmin: true } }],
    [
      'de dépannage, sans émetteur membre',
      { isAdmin: true, issuer: null, invitation: { kind: 'support_admin', invitedByAccountId: OPERATOR, roleId: 3 }, role: SYSTEM },
    ],
    [
      'd’administrateur émise par la console',
      { isAdmin: true, issuer: null, invitation: { invitedByAccountId: OPERATOR, roleId: 3 }, role: SYSTEM, traces: [adminInvite(OPERATOR)] },
    ],
    [
      'du premier administrateur, émise à la création du tenant',
      {
        isAdmin: true,
        issuer: null,
        invitation: { invitedByAccountId: OPERATOR, roleId: 3 },
        role: SYSTEM,
        traces: [tenantCreate(OPERATOR)],
        firstInvitationId: 4,
      },
    ],
  ])('acceptée : invitation %s', async (_case, opts) => {
    const { prisma, accept, inspect } = setup({ ...opts, existingAccount });
    await expect(inspect()).resolves.toMatchObject({ tenantName: 'Acme' });
    await expect(accept()).resolves.toBeDefined();
    expect(prisma.appUser.create).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each<[string, Omit<SetupOptions, 'existingAccount'>]>([
    ['ordinaire, émetteur sans appartenance', { isAdmin: false, issuer: null }],
    ['ordinaire, appartenance de l’émetteur désactivée', { isAdmin: false, issuer: { isDisabled: true } }],
    ['ordinaire, compte de l’émetteur désactivé', { isAdmin: false, issuer: { accountDisabled: true } }],
    ['ordinaire, émetteur inconnu', { isAdmin: false, invitation: { invitedByAccountId: null } }],
    ['à rôle système, émetteur non administrateur', { isAdmin: false, issuer: {}, invitation: { roleId: 3 }, role: SYSTEM }],
    ['d’administrateur, émetteur non administrateur', { isAdmin: true, issuer: {} }],
    ['d’administrateur, émetteur administrateur désactivé', { isAdmin: true, issuer: { isAdmin: true, isDisabled: true } }],
    ['d’administrateur, émetteur sans appartenance ni trace', { isAdmin: true, issuer: null, invitation: { invitedByAccountId: OPERATOR } }],
    [
      'd’administrateur, trace d’une autre invitation',
      { isAdmin: true, issuer: null, invitation: { invitedByAccountId: OPERATOR }, traces: [adminInvite(OPERATOR, { objectId: '5' })] },
    ],
    // Le dernier émetteur compte : renvoyée depuis le tenant, l'invitation ne relève plus de la console.
    ['d’administrateur, trace d’un autre émetteur', { isAdmin: true, issuer: {}, traces: [adminInvite(OPERATOR)] }],
    [
      'd’administrateur postérieure à celle de la création du tenant',
      { isAdmin: true, issuer: null, invitation: { invitedByAccountId: OPERATOR }, traces: [tenantCreate(OPERATOR)], firstInvitationId: 2 },
    ],
  ])('refusée (410), rien n’est écrit : invitation %s', async (_case, opts) => {
    const { prisma, accept, inspect } = setup({ ...opts, existingAccount });
    for (const attempt of [inspect, accept]) {
      const error = await attempt().catch((e: unknown) => e);
      expect(error).toBeInstanceOf(GoneException);
      expect((error as GoneException).getResponse()).toMatchObject({ code: 'INVITATION_INVALID' });
    }
    expect(prisma.tenantInvitation.updateMany).not.toHaveBeenCalled();
    expect(prisma.account.create).not.toHaveBeenCalled();
    expect(prisma.appUser.create).not.toHaveBeenCalled();
    // Motif réservé aux journaux du serveur, sans l'adresse invitée.
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Invitation 4 (tenant 7)'));
    expect(JSON.stringify(warn.mock.calls)).not.toContain('awa@exemple.test');
  });

  it('émetteur relu dans la transaction : un changement après la lecture du lien donne 410', async () => {
    const { prisma, accept, issuer } = setup({ isAdmin: true, issuer: { isAdmin: true }, existingAccount });
    prisma.tenantInvitation.updateMany.mockImplementation(() => {
      issuer.current = { ...issuer.current!, isAdmin: false };
      return Promise.resolve({ count: 1 });
    });
    await expect(accept()).rejects.toBeInstanceOf(GoneException);
    expect(prisma.account.create).not.toHaveBeenCalled();
    expect(prisma.appUser.create).not.toHaveBeenCalled();
    expect(prisma.tenantInvitation.update).not.toHaveBeenCalled();
  });
});

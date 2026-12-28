import { runAsTenant } from '@archivage/db';
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { InvitationsService } from './invitations.service';

/** Droits d'émission, de renvoi et de révocation d'une invitation (sans base). */

const SYSTEM_ROLE = 1;
const ORDINARY_ROLE = 2;
const ADMIN: AuthUser = {
  userId: 1,
  username: 'admin',
  isAdmin: true,
  userGroupId: null,
  accountId: 10,
  tenantId: 7,
  tokenType: 'tenant',
};
/** Détenteur du menu « Utilisateurs », sans être administrateur. */
const MANAGER: AuthUser = { ...ADMIN, userId: 2, username: 'gestionnaire', isAdmin: false, accountId: 11 };

function setup(row: { roleId?: number | null; isAdmin?: boolean } = {}) {
  const invitation = {
    tenantInvitationId: 4,
    email: 'awa@exemple.test',
    roleId: null as number | null,
    isAdmin: false,
    kind: 'member',
    status: 'pending',
    expiresAt: new Date(Date.now() + 60_000),
    createdAt: new Date(),
    acceptedAt: null,
    ...row,
  };
  type Write = { where: Record<string, unknown>; data: Record<string, unknown> };
  const prisma = {
    role: {
      findFirst: jest.fn(({ where }: { where: { roleId: number } }) =>
        Promise.resolve([SYSTEM_ROLE, ORDINARY_ROLE].includes(where.roleId) ? { isSystem: where.roleId === SYSTEM_ROLE } : null),
      ),
      findMany: jest.fn().mockResolvedValue([]),
    },
    tenant: { findUnique: jest.fn().mockResolvedValue({ name: 'Acme', locale: 'fr', timeZone: 'UTC' }) },
    tenantInvitation: {
      findFirst: jest.fn(() => Promise.resolve({ ...invitation })),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ ...invitation, ...data })),
      updateMany: jest.fn(({ data }: Write) => {
        Object.assign(invitation, data);
        return Promise.resolve({ count: 1 });
      }),
    },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $transaction: jest.fn((fn: (tx: unknown) => unknown): unknown => fn(prisma)),
  };
  const email = { send: jest.fn().mockResolvedValue(true) };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const service = new InvitationsService(prisma as never, email as never, audit as never);
  const run = <T>(fn: (s: InvitationsService) => Promise<T>) => runAsTenant(7, () => fn(service));
  return { prisma, email, audit, run };
}

const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);
const expectAdminRequired = (error: unknown) => {
  expect(error).toBeInstanceOf(ForbiddenException);
  expect((error as ForbiddenException).getResponse()).toMatchObject({ code: 'ADMIN_REQUIRED' });
};

describe('émission', () => {
  it.each([
    ['sans rôle', {}],
    ['avec un rôle ordinaire', { roleId: ORDINARY_ROLE }],
  ])('non-administrateur %s : invitation créée', async (_label, over) => {
    const { prisma, email, run } = setup();
    await expect(run((s) => s.invite(MANAGER, { email: 'awa@exemple.test', ...over }))).resolves.toMatchObject({
      status: 'pending',
      emailSent: true,
    });
    expect(prisma.tenantInvitation.create).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ invitedByAccountId: 11, isAdmin: false }) }),
    );
    expect(email.send).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['avec le rôle système', { roleId: SYSTEM_ROLE }],
    ['d’un administrateur', { isAdmin: true }],
  ])('%s : réservée à un administrateur', async (_label, over) => {
    const refused = setup();
    expectAdminRequired(await outcome(refused.run((s) => s.invite(MANAGER, { email: 'awa@exemple.test', ...over }))));
    expect(refused.prisma.tenantInvitation.create).not.toHaveBeenCalled();
    expect(refused.email.send).not.toHaveBeenCalled();
    expect(refused.audit.record).not.toHaveBeenCalled();

    const allowed = setup();
    await expect(allowed.run((s) => s.invite(ADMIN, { email: 'awa@exemple.test', ...over }))).resolves.toMatchObject(over);
  });

  it('rôle introuvable : 404 pour tous', async () => {
    for (const actor of [ADMIN, MANAGER]) {
      const { run } = setup();
      expect(await outcome(run((s) => s.invite(actor, { email: 'awa@exemple.test', roleId: 99 })))).toBeInstanceOf(NotFoundException);
    }
  });
});

describe.each(['resend', 'revoke'] as const)('%s', (action) => {
  it.each([
    ['sans rôle', {}],
    ['à rôle ordinaire', { roleId: ORDINARY_ROLE }],
    ['dont le rôle a disparu', { roleId: 99 }],
  ])('invitation %s : permise à un non-administrateur', async (_label, row) => {
    const { prisma, run } = setup(row);
    await expect(run((s) => s[action](MANAGER, 4))).resolves.toMatchObject({ id: 4 });
    expect(prisma.tenantInvitation.updateMany).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['à rôle système', { roleId: SYSTEM_ROLE }],
    ['d’administrateur', { isAdmin: true }],
  ])('invitation %s : réservée à un administrateur', async (_label, row) => {
    const refused = setup(row);
    expectAdminRequired(await outcome(refused.run((s) => s[action](MANAGER, 4))));
    expect(refused.prisma.tenantInvitation.updateMany).not.toHaveBeenCalled();
    expect(refused.email.send).not.toHaveBeenCalled();
    expect(refused.audit.record).not.toHaveBeenCalled();

    const allowed = setup(row);
    await expect(allowed.run((s) => s[action](ADMIN, 4))).resolves.toMatchObject({ id: 4 });
  });

  it('l’écriture ne vise que la ligne dont les droits ont été contrôlés', async () => {
    const { prisma, run } = setup({ roleId: ORDINARY_ROLE });
    await run((s) => s[action](MANAGER, 4));
    expect(prisma.tenantInvitation.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ tenantInvitationId: 4, tenantId: 7, isAdmin: false, roleId: ORDINARY_ROLE }),
      }),
    );
  });
});

it('renvoi : la personne qui renvoie devient l’émetteur ; la révocation ne le change pas', async () => {
  const resent = setup();
  await resent.run((s) => s.resend(MANAGER, 4));
  expect(resent.prisma.tenantInvitation.updateMany.mock.calls[0]![0].data).toMatchObject({ invitedByAccountId: 11 });
  const revoked = setup();
  await revoked.run((s) => s.revoke(MANAGER, 4));
  expect(revoked.prisma.tenantInvitation.updateMany.mock.calls[0]![0].data).toEqual({ status: 'revoked' });
});

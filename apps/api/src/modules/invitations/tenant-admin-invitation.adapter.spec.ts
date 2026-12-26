import { ConflictException } from '@nestjs/common';
import { TenantAdminInvitationAdapter } from './tenant-admin-invitation.adapter';

/** Renvoi depuis la console : l'émetteur enregistré doit être encore habilité à inviter. */
function setup(issuer: { isAdmin: boolean; isDisabled: boolean; account: { isDisabled: boolean } } | null) {
  const row = {
    tenantInvitationId: 7,
    tenantId: 1,
    roleId: null,
    isAdmin: false,
    kind: 'member',
    invitedByAccountId: 11,
    email: 'invitee@example.org',
    status: 'pending',
  };
  const prisma = {
    tenantInvitation: {
      findFirst: jest.fn().mockResolvedValue(row),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    appUser: { findFirst: jest.fn().mockResolvedValue(issuer) },
  };
  const email = { send: jest.fn() };
  const adapter = new TenantAdminInvitationAdapter(prisma as never, email as never);
  return { adapter, prisma, email };
}

describe('TenantAdminInvitationAdapter.resend', () => {
  it('émetteur habilité : nouveau jeton, l’émetteur enregistré ne change pas', async () => {
    const { adapter, prisma } = setup({ isAdmin: true, isDisabled: false, account: { isDisabled: false } });
    await expect(adapter.resend(1, 7, 99)).resolves.toMatchObject({ invitationId: 7 });
    const [{ data }] = prisma.tenantInvitation.updateMany.mock.calls[0]!;
    expect(Object.keys(data).sort()).toEqual(['expiresAt', 'status', 'tokenHash']);
  });

  it.each([
    ['appartenance désactivée', { isAdmin: true, isDisabled: true, account: { isDisabled: false } }],
    ['compte désactivé', { isAdmin: true, isDisabled: false, account: { isDisabled: true } }],
    ['plus membre', null],
  ])('émetteur %s : 409 avant tout changement, sans e-mail', async (_label, issuer) => {
    const { adapter, prisma, email } = setup(issuer);
    const error = await adapter.resend(1, 7, 99).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConflictException);
    expect((error as ConflictException).getResponse()).toMatchObject({ code: 'INVITATION_REISSUE_REQUIRED' });
    expect(prisma.tenantInvitation.updateMany).not.toHaveBeenCalled();
    expect(email.send).not.toHaveBeenCalled();
  });
});

import { getTenantScope } from '@archivage/db';
import { EmailTenantInvitationMailer, INVITATION_LINK_PATH } from './tenant-invitation-mailer';

const exp = new Date('2026-12-25T10:00:00Z');

function setup(send: jest.Mock) {
  return new EmailTenantInvitationMailer({ send } as never);
}

describe('EmailTenantInvitationMailer', () => {
  it("envoie le lien d'invitation dans le contexte du tenant", async () => {
    let scope: unknown;
    const send = jest.fn((i: unknown) => {
      scope = getTenantScope();
      return Promise.resolve(i !== null);
    });
    const ok = await setup(send).sendInvitation({
      tenantId: 7, tenantName: 'Acme', locale: 'fr', to: 'a@b.org', token: 'TOK', expiresAt: exp, kind: 'member',
    });
    expect(ok).toBe(true);
    expect(scope).toMatchObject({ kind: 'tenant', ctx: { tenantId: 7 } });
    expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: 'a@b.org', link: `${INVITATION_LINK_PATH}/TOK` }));
  });

  it('ne rejette jamais : false si le canal échoue ou est désactivé', async () => {
    const m = setup(jest.fn().mockRejectedValue(new Error('smtp')));
    await expect(
      m.sendInvitation({ tenantId: 7, tenantName: 'A', locale: 'fr', to: 'a@b.org', token: 'T', expiresAt: exp, kind: 'member' }),
    ).resolves.toBe(false);
    await expect(
      m.notifyContact({ tenantId: 7, tenantName: 'A', locale: 'fr', to: 'c@b.org', invitedEmail: 'a@b.org', kind: 'support_admin' }),
    ).resolves.toBe(false);
    const off = setup(jest.fn().mockResolvedValue(false));
    await expect(
      off.sendInvitation({ tenantId: 7, tenantName: 'A', locale: 'fr', to: 'a@b.org', token: 'T', expiresAt: exp, kind: 'member' }),
    ).resolves.toBe(false);
  });

  it("l'information du contact ne contient aucun lien ni jeton", async () => {
    const send = jest.fn().mockResolvedValue(true);
    await setup(send).notifyContact({
      tenantId: 7, tenantName: 'Acme', locale: 'fr', to: 'c@b.org', invitedEmail: 'a@b.org', kind: 'support_admin',
    });
    const arg = send.mock.calls[0]![0] as Record<string, unknown>;
    expect(arg.link).toBeUndefined();
    expect(arg.body).toContain('a@b.org');
  });
});

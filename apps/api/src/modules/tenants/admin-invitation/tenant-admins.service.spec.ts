import { BadRequestException, ConflictException, NotFoundException, UnprocessableEntityException } from '@nestjs/common';
import type { TenantAdminSummary } from '@archivage/db';
import { sanitizeAuditDetails } from '../../platform/platform-audit.service';
import { createDirectTenantAdminSchema, inviteTenantAdminSchema } from './tenant-admins.dto';
import { TenantAdminsService } from './tenant-admins.service';

const mockCounters = jest.fn();
const mockAdmins = jest.fn();
jest.mock('@archivage/db', () => ({
  ...jest.requireActual('@archivage/db'),
  readTenantUsageCounters: (...a: unknown[]) => mockCounters(...a),
  readTenantAdmins: (...a: unknown[]) => mockAdmins(...a),
}));

const actor = { accountId: 99, label: 'Opé' };
const CONSENT = 'TICKET-2026-0042 / accord écrit du 12/12';

const admin = (over: Partial<TenantAdminSummary> = {}): TenantAdminSummary => ({
  userId: 1, accountId: 11, login: 'adm', fullName: 'Adm', membershipDisabled: false, accountDisabled: false,
  addressProven: true, lastLoginAt: null, createdAt: new Date(), ...over,
});

function setup(opts: { totalMembers?: number; admins?: TenantAdminSummary[]; contactEmail?: string | null; role?: number | null; group?: number | null } = {}) {
  const tenants: Record<number, { tenantId: number; name: string; locale: string; contactEmail: string | null }> = {
    1: { tenantId: 1, name: 'Acme', locale: 'fr', contactEmail: opts.contactEmail === undefined ? 'contact@acme.org' : opts.contactEmail },
  };
  mockCounters.mockResolvedValue(new Map([[1, { tenantId: 1, totalMembers: opts.totalMembers ?? 0 }]]));
  mockAdmins.mockResolvedValue(opts.admins ?? []);
  const invRows = [
    { tenantInvitationId: 5, email: 'x@y.org', kind: 'member', isAdmin: true, expiresAt: new Date(Date.now() - 1000), createdAt: new Date(1), invitedByAccountId: 9 },
    { tenantInvitationId: 6, email: 'z@y.org', kind: 'member', isAdmin: true, expiresAt: new Date(Date.now() + 99999), createdAt: new Date(2), invitedByAccountId: 9 },
  ];
  const prisma = {
    tenant: { findUnique: jest.fn(({ where }: { where: { tenantId: number } }) => Promise.resolve(tenants[where.tenantId] ?? null)) },
    tenantInvitation: { findMany: jest.fn(() => Promise.resolve(invRows)) },
    role: { findFirst: jest.fn(() => Promise.resolve(opts.role === null ? null : { roleId: opts.role ?? 3 })) },
    appGroup: { findFirst: jest.fn(() => Promise.resolve(opts.group === null ? null : { groupId: opts.group ?? 4 })) },
    $transaction: jest.fn((fn: (tx: unknown) => unknown) => fn({ tx: true })),
  };
  const audit = { record: jest.fn().mockResolvedValue(undefined) };
  const prepared = { invitationId: 21, expiresAt: new Date('2026-12-25T00:00:00Z'), deliver: jest.fn().mockResolvedValue(true) };
  const port = {
    prepare: jest.fn().mockResolvedValue(prepared),
    resend: jest.fn().mockResolvedValue(prepared),
    revoke: jest.fn().mockResolvedValue(undefined),
    createDirectAdmin: jest.fn().mockResolvedValue({ accountId: 30, userId: 31, login: 'jean', provisionalPassword: 'PROVISOIRE-SECRET' }),
  };
  const mailer = { sendInvitation: jest.fn(), notifyContact: jest.fn().mockResolvedValue(true) };
  const service = new TenantAdminsService(prisma as never, audit as never, port, mailer);
  return { service, prisma, audit, port, mailer, prepared };
}

describe('TenantAdminsService', () => {
  describe('lectures', () => {
    it('404 pour un tenant inconnu', async () => {
      const { service } = setup();
      await expect(service.listAdmins(404)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.listPendingInvitations(404)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.inviteAdmin(404, { email: 'a@b.org' }, actor)).rejects.toBeInstanceOf(NotFoundException);
      await expect(service.createDirectAdmin(404, { login: 'abc', firstName: 'a', lastName: 'b' }, actor)).rejects.toBeInstanceOf(NotFoundException);
    });

    it("liste les invitations en attente sans l'empreinte et marque l'échue", async () => {
      const { service, prisma } = setup();
      const list = await service.listPendingInvitations(1);
      const select = (prisma.tenantInvitation.findMany.mock.calls as unknown as Array<[{ select: Record<string, boolean>; where: unknown }]>)[0]![0];
      expect(select.select.tokenHash).toBeUndefined();
      expect(select.where).toEqual({ tenantId: 1, status: 'pending' });
      expect(list.map((i) => i.expired)).toEqual([true, false]);
      expect(JSON.stringify(list)).not.toContain('tokenHash');
    });

    it('listAdmins lit les administrateurs par la voie étroite', async () => {
      const { service } = setup({ admins: [admin()] });
      await expect(service.listAdmins(1)).resolves.toHaveLength(1);
    });
  });

  describe('inviteAdmin', () => {
    it("tenant jamais utilisé : invitation `member` sans accord requis, trace sans jeton", async () => {
      const { service, port, audit, mailer } = setup({ totalMembers: 0 });
      const r = await service.inviteAdmin(1, { email: 'New@Acme.org' }, actor);
      expect(r).toEqual({ invitationId: 21, expiresAt: expect.any(Date), kind: 'member', deliveryStatus: 'sent' });
      expect(port.prepare).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 1, email: 'new@acme.org', kind: 'member', roleId: 3, supportConsentRef: null, invitedByAccountId: 99 }),
        { tx: true },
      );
      expect(mailer.notifyContact).not.toHaveBeenCalled();
      const entry = audit.record.mock.calls[0]![0];
      expect(entry).toMatchObject({ action: 'tenant.admin_invite', tenantId: 1, actorAccountId: 99 });
      expect(audit.record.mock.calls[0]![1]).toEqual({ tx: true });
    });

    it("refuse (409) s'il reste un administrateur joignable", async () => {
      const { service, port } = setup({ totalMembers: 3, admins: [admin({ membershipDisabled: true }), admin({ userId: 2 })] });
      await expect(service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: CONSENT }, actor)).rejects.toBeInstanceOf(ConflictException);
      expect(port.prepare).not.toHaveBeenCalled();
    });

    it("dépannage : refusé sans accord écrit (400)", async () => {
      const { service, port } = setup({ totalMembers: 3, admins: [admin({ accountDisabled: true })] });
      await expect(service.inviteAdmin(1, { email: 'a@b.org' }, actor)).rejects.toBeInstanceOf(BadRequestException);
      await expect(service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: 'court' }, actor)).rejects.toBeInstanceOf(BadRequestException);
      expect(port.prepare).not.toHaveBeenCalled();
    });

    it("dépannage : refusé sans adresse de contact (422)", async () => {
      const { service } = setup({ totalMembers: 3, admins: [], contactEmail: null });
      await expect(service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: CONSENT }, actor)).rejects.toBeInstanceOf(
        UnprocessableEntityException,
      );
    });

    it("dépannage : aucun administrateur joignable, accord fourni → `support_admin`, contact prévenu", async () => {
      const { service, port, audit, mailer } = setup({ totalMembers: 3, admins: [] });
      const r = await service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: CONSENT }, actor);
      expect(r.kind).toBe('support_admin');
      expect(port.prepare).toHaveBeenCalledWith(expect.objectContaining({ kind: 'support_admin', supportConsentRef: CONSENT }), { tx: true });
      expect(mailer.notifyContact).toHaveBeenCalledWith(expect.objectContaining({ to: 'contact@acme.org', invitedEmail: 'a@b.org' }));
      const delivery = audit.record.mock.calls.find((c) => (c[0] as { action: string }).action === 'tenant.admin_invite_delivery')![0] as {
        details: Record<string, unknown>;
      };
      expect(delivery.details).toMatchObject({ deliveryStatus: 'sent', contactNotified: true });
    });

    it("un échec d'envoi ou d'information du contact est toléré et consigné", async () => {
      const { service, prepared, mailer, audit } = setup({ totalMembers: 3, admins: [] });
      prepared.deliver.mockRejectedValueOnce(new Error('smtp'));
      mailer.notifyContact.mockRejectedValueOnce(new Error('smtp'));
      const r = await service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: CONSENT }, actor);
      expect(r.deliveryStatus).toBe('not_sent');
      const delivery = audit.record.mock.calls.at(-1)![0] as { details: Record<string, unknown> };
      expect(delivery.details).toMatchObject({ deliveryStatus: 'not_sent', contactNotified: false });
    });

    it('aucune trace ne contient de jeton ni de mot de passe', async () => {
      const { service, audit } = setup({ totalMembers: 3, admins: [] });
      await service.inviteAdmin(1, { email: 'a@b.org', supportConsentRef: CONSENT }, actor);
      for (const [entry] of audit.record.mock.calls) {
        expect(JSON.stringify(sanitizeAuditDetails((entry as { details: unknown }).details))).not.toMatch(/token|password|hash/i);
      }
    });
  });

  describe('double envoi', () => {
    it('unicité violée par un envoi simultané : 409 explicite, aucun e-mail', async () => {
      const { service, port, prepared } = setup({ totalMembers: 0 });
      port.prepare.mockRejectedValueOnce(Object.assign(new Error('unique'), { code: 'P2002' }));
      const error = await service.inviteAdmin(1, { email: 'new@acme.org' }, actor).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ConflictException);
      expect((error as ConflictException).getResponse()).toMatchObject({ code: 'INVITATION_PENDING' });
      expect(prepared.deliver).not.toHaveBeenCalled();
    });
  });

  describe('renvoi et révocation', () => {
    it('renvoie le message et trace', async () => {
      const { service, port, prepared, audit } = setup();
      const r = await service.resendInvitation(1, 21, actor);
      expect(port.resend).toHaveBeenCalledWith(1, 21, 99);
      expect(prepared.deliver).toHaveBeenCalled();
      expect(r.deliveryStatus).toBe('sent');
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'tenant.admin_invite_resend', tenantId: 1 }));
    });

    it('renvoi refusé par le port : le refus est rendu tel quel, sans envoi ni trace', async () => {
      const { service, port, prepared, audit } = setup();
      port.resend.mockRejectedValueOnce(new ConflictException({ code: 'INVITATION_REISSUE_REQUIRED' }));
      await expect(service.resendInvitation(1, 21, actor)).rejects.toBeInstanceOf(ConflictException);
      expect(prepared.deliver).not.toHaveBeenCalled();
      expect(audit.record).not.toHaveBeenCalled();
    });
    it('révoque et trace ; le 404 du port est propagé', async () => {
      const { service, port, audit } = setup();
      await service.revokeInvitation(1, 21, actor);
      expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'tenant.admin_invite_revoke', objectId: 21 }));
      port.revoke.mockRejectedValueOnce(new NotFoundException());
      audit.record.mockClear();
      await expect(service.revokeInvitation(1, 22, actor)).rejects.toBeInstanceOf(NotFoundException);
      expect(audit.record).not.toHaveBeenCalled();
    });
  });

  describe('createDirectAdmin', () => {
    const dto = { login: 'jean', firstName: 'Jean', lastName: 'Dupont' };

    it("crée l'administrateur d'un tenant neuf, trace sans mot de passe", async () => {
      const { service, port, audit } = setup({ totalMembers: 0 });
      const r = await service.createDirectAdmin(1, dto, actor);
      expect(r.provisionalPassword).toBe('PROVISOIRE-SECRET');
      expect(port.createDirectAdmin).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 1, login: 'jean', roleId: 3, groupId: 4, createdByAccountId: 99 }),
        { tx: true },
      );
      const entry = audit.record.mock.calls[0]![0];
      expect(entry).toMatchObject({ action: 'tenant.admin_create_direct' });
      expect(JSON.stringify(entry)).not.toContain('PROVISOIRE-SECRET');
    });

    it('refuse (409) si le tenant a déjà un membre', async () => {
      const { service, port } = setup({ totalMembers: 1 });
      await expect(service.createDirectAdmin(1, dto, actor)).rejects.toBeInstanceOf(ConflictException);
      expect(port.createDirectAdmin).not.toHaveBeenCalled();
    });

    it('refuse (409) si le rôle système ou le groupe est absent', async () => {
      await expect(setup({ role: null }).service.createDirectAdmin(1, dto, actor)).rejects.toBeInstanceOf(ConflictException);
      await expect(setup({ group: null }).service.createDirectAdmin(1, dto, actor)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('schémas', () => {
    it("l'invitation exige une adresse, rejette les champs inconnus et un accord trop court", () => {
      expect(inviteTenantAdminSchema.safeParse({ email: 'pas-une-adresse' }).success).toBe(false);
      expect(inviteTenantAdminSchema.safeParse({ email: 'a@b.org', password: 'x' }).success).toBe(false);
      expect(inviteTenantAdminSchema.safeParse({ email: 'a@b.org', supportConsentRef: 'court' }).success).toBe(false);
      expect(inviteTenantAdminSchema.safeParse({ email: 'A@B.org', supportConsentRef: CONSENT }).success).toBe(true);
    });

    it("le login direct n'a ni espace ni forme d'adresse", () => {
      const ok = { firstName: 'a', lastName: 'b' };
      expect(createDirectTenantAdminSchema.safeParse({ ...ok, login: 'a@b.org' }).success).toBe(false);
      expect(createDirectTenantAdminSchema.safeParse({ ...ok, login: 'a b c' }).success).toBe(false);
      expect(createDirectTenantAdminSchema.safeParse({ ...ok, login: 'jean.admin' }).success).toBe(true);
    });
  });
});

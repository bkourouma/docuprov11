import { BadRequestException, ConflictException, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, getTenantScope } from '@archivage/db';
import bcrypt from 'bcrypt';
import { INVITATION_VALIDITY_DAYS } from '../tenants.contracts';
import {
  hashInvitationToken,
  ProvisionalTenantAdminInvitationAdapter,
} from './provisional-tenant-admin-invitation.adapter';
import type { SendInvitationInput } from './tenant-invitation-mailer';

interface Inv {
  tenantInvitationId: number;
  tenantId: number;
  email: string;
  roleId: number | null;
  isAdmin: boolean;
  kind: string;
  tokenHash: string;
  status: string;
  expiresAt: Date;
  supportConsentRef: string | null;
  invitedByAccountId: number | null;
}

const DAY = 24 * 60 * 60 * 1000;

function setup() {
  const invitations: Inv[] = [];
  const accounts: Array<Record<string, unknown>> = [];
  const users: Array<Record<string, unknown>> = [];
  const userGroups: Array<Record<string, unknown>> = [];
  const calls: unknown[] = []; // tout ce que Prisma reçoit
  const scopes: Array<string | undefined> = [];
  let seq = 0;
  const match = (r: Inv, where: Record<string, unknown>) =>
    Object.entries(where).every(([k, v]) => {
      if (k === 'email') return r.email.toLowerCase() === String((v as { equals: string }).equals).toLowerCase();
      return (r as unknown as Record<string, unknown>)[k] === v;
    });
  const prisma = {
    tenantInvitation: {
      findFirst: jest.fn((a: { where: Record<string, unknown> }) => {
        calls.push(a);
        return Promise.resolve(invitations.find((r) => match(r, a.where)) ?? null);
      }),
      create: jest.fn((a: { data: Omit<Inv, 'tenantInvitationId'> }) => {
        calls.push(a);
        const row = { tenantInvitationId: ++seq, ...a.data } as Inv;
        invitations.push(row);
        return Promise.resolve(row);
      }),
      update: jest.fn((a: { where: { tenantInvitationId: number }; data: Partial<Inv> }) => {
        calls.push(a);
        const row = invitations.find((r) => r.tenantInvitationId === a.where.tenantInvitationId)!;
        Object.assign(row, a.data);
        return Promise.resolve(row);
      }),
      updateMany: jest.fn((a: { where: Record<string, unknown>; data: Partial<Inv> }) => {
        calls.push(a);
        const rows = invitations.filter((r) => match(r, a.where));
        rows.forEach((r) => Object.assign(r, a.data));
        return Promise.resolve({ count: rows.length });
      }),
    },
    tenant: {
      findUnique: jest.fn(() => Promise.resolve({ name: 'Acme', locale: 'fr' })),
    },
    account: {
      create: jest.fn((a: { data: Record<string, unknown> }) => {
        calls.push(a);
        scopes.push(getTenantScope()?.kind);
        if (accounts.some((x) => x.login === a.data.login)) {
          throw new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' });
        }
        const row = { accountId: accounts.length + 10, ...a.data };
        accounts.push(row);
        return Promise.resolve(row);
      }),
    },
    appUser: {
      create: jest.fn((a: { data: Record<string, unknown> }) => {
        calls.push(a);
        scopes.push(getTenantScope()?.kind);
        const row = { userId: users.length + 50, ...a.data };
        users.push(row);
        return Promise.resolve(row);
      }),
    },
    appUserGroup: {
      create: jest.fn((a: { data: Record<string, unknown> }) => {
        calls.push(a);
        userGroups.push(a.data);
        return Promise.resolve({ userGroupId: 1 });
      }),
    },
  };
  const sent: SendInvitationInput[] = [];
  const mailer = {
    sendInvitation: jest.fn((i: SendInvitationInput) => {
      sent.push(i);
      return Promise.resolve(true);
    }),
    notifyContact: jest.fn(() => Promise.resolve(true)),
  };
  const adapter = new ProvisionalTenantAdminInvitationAdapter(prisma as never, mailer);
  return { adapter, invitations, accounts, users, userGroups, calls, sent, mailer, scopes };
}

const base = {
  tenantId: 1,
  email: 'Admin@Example.org',
  roleId: 3,
  kind: 'member' as const,
  invitedByAccountId: 9,
};

describe('ProvisionalTenantAdminInvitationAdapter', () => {
  afterEach(() => jest.restoreAllMocks());

  describe('prepare', () => {
    it("ne conserve que l'empreinte du jeton, jamais le jeton", async () => {
      const { adapter, invitations, calls, sent } = setup();
      const p = await adapter.prepare(base);
      await p.deliver();
      const token = sent[0]!.token;
      expect(token.length).toBeGreaterThanOrEqual(43);
      expect(invitations[0]!.tokenHash).toBe(hashInvitationToken(token));
      expect(invitations[0]!.tokenHash).toMatch(/^[0-9a-f]{64}$/);
      expect(JSON.stringify(calls)).not.toContain(token);
      expect(Object.keys(p).sort()).toEqual(['deliver', 'expiresAt', 'invitationId']);
    });

    it('enregistre en minuscules, administrateur, en attente, valable 7 jours', async () => {
      const { adapter, invitations } = setup();
      const before = Date.now();
      const p = await adapter.prepare(base);
      expect(invitations[0]).toMatchObject({ email: 'admin@example.org', isAdmin: true, status: 'pending', kind: 'member', roleId: 3 });
      const delta = p.expiresAt.getTime() - before;
      expect(Math.abs(delta - INVITATION_VALIDITY_DAYS * DAY)).toBeLessThan(5000);
    });

    it('réutilise une invitation en attente (rotation du jeton, nouvelle échéance)', async () => {
      const { adapter, invitations } = setup();
      const first = await adapter.prepare(base);
      const oldHash = invitations[0]!.tokenHash;
      invitations[0]!.expiresAt = new Date(Date.now() + DAY);
      const second = await adapter.prepare({ ...base, email: 'admin@example.org' });
      expect(invitations).toHaveLength(1);
      expect(second.invitationId).toBe(first.invitationId);
      expect(invitations[0]!.tokenHash).not.toBe(oldHash);
      expect(invitations[0]!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
    });

    it('exige une référence de consentement pour un administrateur de dépannage', async () => {
      const { adapter, invitations } = setup();
      await expect(adapter.prepare({ ...base, kind: 'support_admin', supportConsentRef: '   ' })).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(invitations).toHaveLength(0);
      await adapter.prepare({ ...base, kind: 'support_admin', supportConsentRef: 'TICKET-2026-0042' });
      expect(invitations[0]).toMatchObject({ kind: 'support_admin', supportConsentRef: 'TICKET-2026-0042' });
    });

    it("n'envoie que par le message, avec le jeton en mémoire", async () => {
      const { adapter, mailer } = setup();
      const p = await adapter.prepare(base);
      expect(mailer.sendInvitation).not.toHaveBeenCalled();
      await expect(p.deliver()).resolves.toBe(true);
      expect(mailer.sendInvitation).toHaveBeenCalledWith(
        expect.objectContaining({ tenantId: 1, tenantName: 'Acme', to: 'admin@example.org', kind: 'member', locale: 'fr' }),
      );
    });

    it("deliver ne rejette jamais, même si l'envoi échoue", async () => {
      const { adapter, mailer } = setup();
      mailer.sendInvitation.mockRejectedValueOnce(new Error('smtp'));
      const p = await adapter.prepare(base);
      await expect(p.deliver()).resolves.toBe(false);
    });
  });

  describe('resend', () => {
    it("fait tourner le jeton sur la même ligne et prolonge l'échéance", async () => {
      const { adapter, invitations, sent } = setup();
      const first = await adapter.prepare(base);
      const oldHash = invitations[0]!.tokenHash;
      invitations[0]!.expiresAt = new Date(Date.now() - DAY); // échue : toujours renvoyable
      const again = await adapter.resend(1, first.invitationId, 9);
      await again.deliver();
      expect(invitations).toHaveLength(1);
      expect(again.invitationId).toBe(first.invitationId);
      expect(invitations[0]!.tokenHash).not.toBe(oldHash);
      expect(invitations[0]!.tokenHash).toBe(hashInvitationToken(sent[0]!.token));
      expect(invitations[0]!.expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);
    });

    it('répond 404 identique pour une invitation inexistante ou d’un autre tenant', async () => {
      const { adapter } = setup();
      const p = await adapter.prepare(base); // tenant 1
      const other = await adapter.resend(2, p.invitationId, 9).catch((e: unknown) => e);
      const missing = await adapter.resend(1, 999, 9).catch((e: unknown) => e);
      expect(other).toBeInstanceOf(NotFoundException);
      expect(missing).toBeInstanceOf(NotFoundException);
      expect((other as NotFoundException).getResponse()).toEqual((missing as NotFoundException).getResponse());
    });

    it('répond 409 pour une invitation déjà révoquée ou acceptée', async () => {
      const { adapter, invitations } = setup();
      const p = await adapter.prepare(base);
      invitations[0]!.status = 'accepted';
      await expect(adapter.resend(1, p.invitationId, 9)).rejects.toBeInstanceOf(ConflictException);
      invitations[0]!.status = 'revoked';
      await expect(adapter.resend(1, p.invitationId, 9)).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('revoke', () => {
    it('passe le statut à revoked', async () => {
      const { adapter, invitations } = setup();
      const p = await adapter.prepare(base);
      await adapter.revoke(1, p.invitationId, 9);
      expect(invitations[0]!.status).toBe('revoked');
      await expect(adapter.revoke(1, p.invitationId, 9)).rejects.toBeInstanceOf(ConflictException);
    });

    it("ne touche pas l'invitation d'un autre tenant (404)", async () => {
      const { adapter, invitations } = setup();
      const p = await adapter.prepare(base);
      await expect(adapter.revoke(2, p.invitationId, 9)).rejects.toBeInstanceOf(NotFoundException);
      expect(invitations[0]!.status).toBe('pending');
    });
  });

  describe('createDirectAdmin', () => {
    const input = { tenantId: 4, login: 'jean.admin', firstName: 'Jean', lastName: 'Dupont', roleId: 2, groupId: 5, createdByAccountId: 9 };

    it("crée le compte (plateforme) puis l'appartenance (tenant) et le groupe", async () => {
      const { adapter, accounts, users, userGroups, scopes } = setup();
      const r = await adapter.createDirectAdmin(input);
      expect(r.provisionalPassword).toHaveLength(16);
      expect(r.provisionalPassword).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789]+$/);
      expect(accounts[0]).toMatchObject({ login: 'jean.admin', mustChangePwd: true });
      await expect(bcrypt.compare(r.provisionalPassword, accounts[0]!.passwordHash as string)).resolves.toBe(true);
      expect(users[0]).toMatchObject({
        tenantId: 4,
        username: 'jean.admin',
        fullName: 'Jean Dupont',
        isAdmin: true,
        mustChangePwd: true,
        roleId: 2,
        accountId: r.accountId,
      });
      expect(userGroups[0]).toMatchObject({ groupId: 5, userId: r.userId });
      expect(scopes).toEqual(['platform', 'tenant']);
    });

    it('refuse un identifiant déjà pris (ADMIN_LOGIN_TAKEN)', async () => {
      const { adapter } = setup();
      await adapter.createDirectAdmin(input);
      const err = await adapter.createDirectAdmin(input).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ConflictException);
      expect((err as ConflictException).getResponse()).toMatchObject({
        code: 'ADMIN_LOGIN_TAKEN',
        issues: [{ field: 'login', code: 'ADMIN_LOGIN_TAKEN' }],
      });
    });
  });

  it('ne journalise ni jeton ni mot de passe', async () => {
    const spies = (['log', 'warn', 'error', 'debug', 'verbose'] as const).map((m) => jest.spyOn(Logger.prototype, m).mockImplementation());
    const { adapter, sent } = setup();
    const p = await adapter.prepare(base);
    await p.deliver();
    await adapter.resend(1, p.invitationId, 9).then((r) => r.deliver());
    const created = await adapter.createDirectAdmin({ tenantId: 4, login: 'zed', firstName: 'Z', lastName: 'E', roleId: null, createdByAccountId: 9 });
    const logged = JSON.stringify(spies.flatMap((s) => s.mock.calls));
    for (const secret of [...sent.map((s) => s.token), created.provisionalPassword]) expect(logged).not.toContain(secret);
  });
});

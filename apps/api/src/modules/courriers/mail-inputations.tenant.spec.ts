import { NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
import { MailInputationsService } from './mail-inputations.service';
import type { AuthUser } from '../auth/auth.types';
import { fakeSystemTypes } from './system-inputation-types.fake';

// Isolation des tenants : les identifiants fournis par le client sont relus dans le tenant courant.
const A = 1;
const B = 2;
const now = new Date('2026-07-15T10:00:00.000Z');
const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };

type Row = Record<string, unknown> & { tenantId: number };

describe('MailInputationsService — isolation des tenants', () => {
  /** Tenants vus par chaque relecture : tout ce qui n'est pas le tenant courant est un défaut. */
  let seen: number[];
  let rows: Record<string, Row[]>;
  let prisma: Record<string, Record<string, jest.Mock>> & { $transaction: jest.Mock };
  let notifications: { create: jest.Mock; createMany: jest.Mock };
  let mails: { autoValiderOnImputation: jest.Mock };
  let service: MailInputationsService;

  /** `findFirst` simulé : ne renvoie que les lignes du tenant courant (rôle de l'extension). */
  const finder = (table: string) =>
    jest.fn(({ where }: { where: Record<string, unknown> }) => {
      const tenant = currentTenantId();
      seen.push(tenant);
      const row = rows[table].find(
        (r) => r.tenantId === tenant && Object.entries(where).every(([k, v]) => r[k] === v),
      );
      return Promise.resolve(row ?? null);
    });

  beforeEach(() => {
    seen = [];
    rows = {
      mail: [
        { tenantId: A, mailId: 10, title: 'Courrier A', isDeleted: false },
        { tenantId: B, mailId: 20, title: 'Courrier B', isDeleted: false },
      ],
      appUserGroup: [
        { tenantId: A, userGroupId: 7 },
        { tenantId: B, userGroupId: 70 },
      ],
      mailInputationType: [
        { tenantId: A, mailInputationTypeId: 3, label: 'Pour avis' },
        { tenantId: B, mailInputationTypeId: 30, label: 'Pour avis B' },
      ],
    };
    const mutation = () => jest.fn().mockResolvedValue({ count: 0 });
    prisma = {
      mail: { findFirst: finder('mail'), update: jest.fn() },
      appUserGroup: {
        findFirst: finder('appUserGroup'),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      mailInputationType: { findFirst: finder('mailInputationType') },
      mailInputation: {
        create: jest.fn().mockResolvedValue({}),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: mutation(),
      },
      $transaction: jest.fn(),
    } as never;
    notifications = {
      create: jest.fn().mockResolvedValue({}),
      createMany: jest.fn().mockResolvedValue({}),
    };
    mails = { autoValiderOnImputation: jest.fn().mockResolvedValue(false) };
    service = new MailInputationsService(
      prisma as never,
      notifications as never,
      mails as never,
      fakeSystemTypes(),
    );
  });

  const inputation = (
    over: Partial<{ mailId: number; userGroupId: number; type: number }> = {},
  ) => ({
    mailId: over.mailId ?? 10,
    userGroupId: over.userGroupId ?? 7,
    mailInputationTypeId: over.type ?? 3,
  });

  it('crée l’imputation quand courrier, imputé et type appartiennent au tenant courant', async () => {
    await runAsTenant(A, () => service.create(inputation(), user));
    expect(prisma.mailInputation.create).toHaveBeenCalledTimes(1);
    expect(notifications.create).toHaveBeenCalledWith(
      expect.objectContaining({ recipientUserGroupId: 7, targetId: 10 }),
    );
    // Aucune relecture n'a été exécutée dans un autre tenant.
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => t === A)).toBe(true);
  });

  it.each([
    ['le courrier', { mailId: 20 }, 'Courrier introuvable'],
    ['l’imputé', { userGroupId: 70 }, 'Destinataire introuvable'],
    ['le type d’imputation', { type: 30 }, "Type d'imputation introuvable"],
  ])('refuse %s d’un autre tenant comme un identifiant inconnu', async (_label, over, message) => {
    await expect(runAsTenant(A, () => service.create(inputation(over), user))).rejects.toThrow(
      new NotFoundException(message),
    );
    expect(prisma.mailInputation.create).not.toHaveBeenCalled();
    expect(notifications.create).not.toHaveBeenCalled();
    expect(mails.autoValiderOnImputation).not.toHaveBeenCalled();
  });

  it('même réponse pour un identifiant d’un autre tenant et pour un identifiant inexistant', async () => {
    const autre = await runAsTenant(A, () =>
      service.create(inputation({ mailId: 20 }), user),
    ).catch((e: unknown) => e);
    const inconnu = await runAsTenant(A, () =>
      service.create(inputation({ mailId: 9999 }), user),
    ).catch((e: unknown) => e);
    expect(autre).toBeInstanceOf(NotFoundException);
    expect((autre as Error).message).toBe((inconnu as Error).message);
  });

  it('createValidation relit le valideur dans le tenant courant', async () => {
    await expect(
      runAsTenant(A, () => service.createValidation(10, 70, true, user, now)),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.mailInputation.create).not.toHaveBeenCalled();
    expect(notifications.create).not.toHaveBeenCalled();
  });

  it.each([
    ['treatOnRead', (s: MailInputationsService) => s.treatOnRead(20, now)],
    ['markTreated', (s: MailInputationsService) => s.markTreated(20, now)],
    ['markRecipientTreated', (s: MailInputationsService) => s.markRecipientTreated(20, 7, now)],
  ])('%s : un courrier d’un autre tenant est introuvable et rien n’est écrit', async (_n, call) => {
    await expect(runAsTenant(A, () => call(service))).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.mailInputation.updateMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(notifications.createMany).not.toHaveBeenCalled();
  });

  it('exécuté dans le tenant B, ne lit que les lignes de B', async () => {
    await runAsTenant(B, () =>
      service.create(inputation({ mailId: 20, userGroupId: 70, type: 30 }), user),
    );
    expect(seen.every((t) => t === B)).toBe(true);
    await expect(runAsTenant(B, () => service.create(inputation(), user))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });
});

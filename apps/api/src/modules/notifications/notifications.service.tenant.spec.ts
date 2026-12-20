import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { NotificationsService } from './notifications.service';

/** Acteurs par tenant : {tenantId -> userGroupIds}. Le faux filtre comme l'extension du socle. */
const ACTORS: Record<number, Array<{ id: number; email: string }>> = {
  1: [
    { id: 10, email: 'a10@a.ci' },
    { id: 11, email: 'a11@a.ci' },
  ],
  2: [{ id: 20, email: 'b20@b.ci' }],
};

describe('NotificationsService : cloisonnement par tenant', () => {
  let prisma: {
    notification: Record<'create' | 'createMany' | 'count' | 'findMany' | 'updateMany', jest.Mock>;
    appUserGroup: { findMany: jest.Mock };
    mail: { findFirst: jest.Mock };
  };
  let email: { enabled: boolean; send: jest.Mock };
  let service: NotificationsService;
  let warn: jest.SpyInstance;
  const flush = () => new Promise((r) => setImmediate(r));
  const now = new Date('2026-12-18T10:00:00Z');

  beforeEach(() => {
    prisma = {
      notification: {
        create: jest.fn(async ({ data }) => ({ notificationId: 1, ...data })),
        createMany: jest.fn(async ({ data }) => ({ count: data.length })),
        count: jest.fn().mockResolvedValue(0),
        findMany: jest.fn().mockResolvedValue([]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      appUserGroup: {
        findMany: jest.fn(
          async (args: {
            where: { tenantId: number; userGroupId: { in: number[] } };
            select: Record<string, unknown>;
          }) => {
            const own = ACTORS[args.where.tenantId] ?? [];
            const rows = own.filter((a) => args.where.userGroupId.in.includes(a.id));
            return 'userGroupId' in args.select
              ? rows.map((a) => ({ userGroupId: a.id, user: { locale: 'fr' } }))
              : rows.map((a) => ({
                  user: { email: a.email, fullName: null, username: `u${a.id}`, locale: 'fr' },
                }));
          },
        ),
      },
      mail: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    email = { enabled: false, send: jest.fn().mockResolvedValue(true) };
    service = new NotificationsService(prisma as never, email as never);
    warn = jest
      .spyOn((service as unknown as { logger: { warn: () => void } }).logger, 'warn')
      .mockImplementation(() => undefined);
  });

  describe('destinataire relu dans le tenant', () => {
    it('create : un destinataire d’un autre tenant est ignoré, sans écriture ni exception', async () => {
      const res = await runAsTenant(1, () =>
        service.create({ recipientUserGroupId: 20, message: 'msg' }),
      );
      expect(res).toBeNull();
      expect(prisma.notification.create).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('create : un destinataire inexistant se comporte comme un destinataire étranger', async () => {
      const res = await runAsTenant(1, () =>
        service.create({ recipientUserGroupId: 9999, message: 'msg' }),
      );
      expect(res).toBeNull();
      expect(prisma.notification.create).not.toHaveBeenCalled();
    });

    it('create : un destinataire du tenant est notifié', async () => {
      const res = await runAsTenant(1, () =>
        service.create({ recipientUserGroupId: 10, message: 'msg' }),
      );
      expect(res).toMatchObject({ recipientUserGroupId: 10 });
    });

    it('createMany : seuls les destinataires du tenant reçoivent une ligne', async () => {
      const res = await runAsTenant(1, () => service.createMany([10, 20, 11, 9999], 'msg'));
      expect(res).toEqual({ count: 2 });
      const data = prisma.notification.createMany.mock.calls[0][0].data;
      expect(data.map((d: { recipientUserGroupId: number }) => d.recipientUserGroupId)).toEqual([10, 11]);
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('createMany : aucun destinataire du tenant, aucune écriture', async () => {
      await expect(runAsTenant(1, () => service.createMany([20], 'msg'))).resolves.toEqual({ count: 0 });
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });

    it('sans contexte tenant : rien n’est écrit et l’appelant ne reçoit aucune exception', async () => {
      await expect(service.create({ recipientUserGroupId: 10, message: 'msg' })).resolves.toBeNull();
      await expect(service.createMany([10], 'msg')).resolves.toEqual({ count: 0 });
      expect(prisma.notification.create).not.toHaveBeenCalled();
      expect(prisma.notification.createMany).not.toHaveBeenCalled();
    });
  });

  describe('deux tenants : A=1, B=2', () => {
    it('une exécution dans le tenant A n’émet aucune requête portant le tenant B', async () => {
      email.enabled = true;
      await runAsTenant(1, async () => {
        await service.create({ recipientUserGroupId: 10, message: 'm', targetType: 'mail', targetId: 5 });
        await service.createMany([10, 11], 'm', { type: 'mail', id: 5 });
        await service.unreadCount(10);
        await service.list(10);
        await service.markRead(3, 10, now);
        await service.markAllRead(10, now);
      });
      await flush();

      const requests = [
        ...prisma.appUserGroup.findMany.mock.calls,
        ...prisma.notification.count.mock.calls,
        ...prisma.notification.findMany.mock.calls,
        ...prisma.notification.updateMany.mock.calls,
        ...prisma.mail.findFirst.mock.calls,
      ];
      expect(requests.length).toBeGreaterThan(0);
      for (const [args] of requests) expect(args.where.tenantId).toBe(1);
      expect(JSON.stringify(requests)).not.toContain('"tenantId":2');
    });

    it('lectures et marquage lu : limités à l’utilisateur courant dans le tenant courant', async () => {
      await runAsTenant(2, async () => {
        await service.list(20, { unreadOnly: true });
        await service.markRead(7, 20, now);
        await service.markAllRead(20, now);
      });
      for (const [args] of prisma.notification.findMany.mock.calls) {
        expect(args.where).toMatchObject({ tenantId: 2, recipientUserGroupId: 20, isRead: false });
      }
      expect(prisma.notification.updateMany.mock.calls[0][0].where).toEqual({
        tenantId: 2,
        notificationId: 7,
        recipientUserGroupId: 20,
        isRead: false,
      });
    });

    it('lectures sans contexte tenant : refus', async () => {
      await expect(service.unreadCount(10)).rejects.toBeInstanceOf(TenantContextMissingError);
      await expect(service.list(10)).rejects.toBeInstanceOf(TenantContextMissingError);
      await expect(service.markRead(1, 10, now)).rejects.toBeInstanceOf(TenantContextMissingError);
    });
  });

  describe('e-mail', () => {
    it('n’est adressé qu’aux destinataires du tenant', async () => {
      email.enabled = true;
      await runAsTenant(1, () => service.createMany([10, 20], 'msg'));
      await flush();
      expect(email.send.mock.calls.map((c) => c[0].to)).toEqual(['a10@a.ci']);
    });

    it('les détails du courrier sont lus dans le tenant', async () => {
      email.enabled = true;
      await runAsTenant(1, () => service.createMany([10], 'msg', { type: 'mail', id: 42 }));
      await flush();
      expect(prisma.mail.findFirst).toHaveBeenCalledWith(
        expect.objectContaining({ where: { mailId: 42, tenantId: 1 } }),
      );
    });
  });
});

// Test d'intégration du cloisonnement multi-tenant des notifications sur une base PostgreSQL
// JETABLE et MIGRÉE : vrai NotificationsService, deux tenants aux libellés identiques.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont
// supprimées en fin de suite. À lancer en série (`--runInBand`). Seul l'envoi d'e-mail est
// remplacé (désactivé).
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';
import type { EmailService } from './email.service';
import { NotificationsService } from './notifications.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Notifications — cloisonnement multi-tenant (intégration PostgreSQL)'
  : 'Notifications — cloisonnement multi-tenant (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-ntf-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration du cloisonnement' } as const;
const MISSING_ID = 2_000_000_000;

jest.setTimeout(60_000);

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let service: NotificationsService;
  let A: number;
  let B: number;
  let accountIds: number[] = [];
  let groupA: number; // acteur du tenant A
  let groupB: number; // acteur du tenant B

  /** Acteur (app_user_group) d'un tenant : mêmes libellés dans les deux tenants. */
  const seedActor = (tenantId: number, accountId: number): Promise<number> =>
    runAsTenant(tenantId, async () => {
      const group = await prisma.appGroup.create({ data: { name: 'Groupe' } });
      const user = await prisma.appUser.create({
        data: { accountId, username: 'agent', firstName: 'Agent', lastName: 'Test' },
      });
      const actor = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId, isDefault: true },
      });
      return actor.userGroupId;
    });

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    const created = await runAsPlatform(async () => {
      const a = await prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } });
      const b = await prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } });
      const accA = await prisma.account.create({
        data: { login: `${TAG}-a`, firstName: 'Agent', lastName: 'Test' },
      });
      const accB = await prisma.account.create({
        data: { login: `${TAG}-b`, firstName: 'Agent', lastName: 'Test' },
      });
      return { a, b, accA, accB };
    }, unscoped);
    A = created.a.tenantId;
    B = created.b.tenantId;
    accountIds = [created.accA.accountId, created.accB.accountId];
    groupA = await seedActor(A, created.accA.accountId);
    groupB = await seedActor(B, created.accB.accountId);

    const email = { enabled: false, send: jest.fn() } as unknown as EmailService;
    service = new NotificationsService(prisma as unknown as PrismaService, email);
  });

  afterAll(async () => {
    if (!prisma) return;
    const ids = [A, B].filter((id): id is number => typeof id === 'number');
    if (ids.length > 0) {
      await runAsPlatform(async () => {
        const w = { tenantId: { in: ids } };
        await prisma.notification.deleteMany({ where: w });
        await prisma.appUserGroup.deleteMany({ where: w });
        await prisma.appUser.deleteMany({ where: w });
        await prisma.appGroup.deleteMany({ where: w });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.account.deleteMany({ where: { accountId: { in: accountIds } } });
      }, unscoped);
    }
    await prisma.$disconnect();
  });

  const rowsOf = (tenantId: number, recipientUserGroupId: number) =>
    runAsTenant(tenantId, () => prisma.notification.findMany({ where: { recipientUserGroupId } }));

  it('create : destinataire du même tenant, ligne écrite dans ce tenant', async () => {
    const row = await runAsTenant(A, () =>
      service.create({ recipientUserGroupId: groupA, message: 'Message identique' }),
    );
    expect(row?.tenantId).toBe(A);
    expect(row?.recipientUserGroupId).toBe(groupA);
    await runAsTenant(B, () =>
      service.create({ recipientUserGroupId: groupB, message: 'Message identique' }),
    );
  });

  it('create : destinataire d’un autre tenant ignoré (null), comme un inexistant, rien n’est écrit', async () => {
    const crossed = await runAsTenant(A, () =>
      service.create({ recipientUserGroupId: groupB, message: 'Intrus' }),
    );
    const absent = await runAsTenant(A, () =>
      service.create({ recipientUserGroupId: MISSING_ID, message: 'Intrus' }),
    );
    expect(crossed).toBeNull();
    expect(absent).toBeNull();
    const leftovers = await runAsPlatform(
      () => prisma.notification.count({ where: { message: 'Intrus' } }),
      unscoped,
    );
    expect(leftovers).toBe(0);
  });

  it('createMany : seuls les destinataires du tenant courant reçoivent une ligne', async () => {
    const res = await runAsTenant(A, () =>
      service.createMany([groupA, groupB, MISSING_ID, null], 'Message groupé'),
    );
    expect(res.count).toBe(1);
    expect((await rowsOf(A, groupA)).filter((r) => r.message === 'Message groupé')).toHaveLength(1);
    expect((await rowsOf(B, groupB)).filter((r) => r.message === 'Message groupé')).toHaveLength(0);
    // Tous les destinataires hors tenant : aucune écriture.
    const none = await runAsTenant(A, () => service.createMany([groupB], 'Aucun'));
    expect(none.count).toBe(0);
  });

  it('list et unreadCount : isolés par tenant, y compris pour un même identifiant d’acteur', async () => {
    const a = await runAsTenant(A, () => service.list(groupA));
    expect(a.total).toBe(2);
    expect(a.unread).toBe(2);
    expect(await runAsTenant(A, () => service.unreadCount(groupA))).toBe(2);
    const b = await runAsTenant(B, () => service.list(groupB));
    expect(b.total).toBe(1);
    expect(b.unread).toBe(1);
    // L'acteur de A vu depuis B : rien.
    const crossed = await runAsTenant(B, () => service.list(groupA));
    expect(crossed.total).toBe(0);
    expect(crossed.rows).toEqual([]);
    expect(await runAsTenant(B, () => service.unreadCount(groupA))).toBe(0);
  });

  it('markRead / markAllRead : sans effet sur les lignes d’un autre tenant', async () => {
    const [first] = (await rowsOf(A, groupA)).filter((r) => !r.isRead);
    expect(first).toBeDefined();
    const now = new Date();
    // Depuis B : l'identifiant de la notification de A n'est pas trouvé.
    expect(
      await runAsTenant(B, () => service.markRead(first!.notificationId, groupA, now)),
    ).toEqual({ updated: 0 });
    expect(await runAsTenant(B, () => service.markAllRead(groupA, now))).toEqual({ updated: 0 });
    expect((await rowsOf(A, groupA)).every((r) => !r.isRead)).toBe(true);
    // Depuis A : marque bien la ligne.
    expect(
      await runAsTenant(A, () => service.markRead(first!.notificationId, groupA, now)),
    ).toEqual({ updated: 1 });
    expect(await runAsTenant(A, () => service.markAllRead(groupA, now))).toEqual({ updated: 1 });
    // Les notifications de B restent non lues.
    expect(await runAsTenant(B, () => service.unreadCount(groupB))).toBe(1);
  });

  it('sans contexte tenant : refusé', async () => {
    await expect(service.list(groupA)).rejects.toBeDefined();
    await expect(service.unreadCount(groupA)).rejects.toBeDefined();
  });
});

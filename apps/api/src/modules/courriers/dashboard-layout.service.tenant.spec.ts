import { runAsTenant } from '@archivage/db';
import { DashboardLayoutService } from './dashboard-layout.service';
import { CLE_AGENCEMENT } from './dashboard-widgets';
import { AgencementService } from '../../common/agencement.service';
import type { AuthUser } from '../auth/auth.types';

// Isolation des tenants de l'agencement du tableau de bord : le service n'émet aucun SQL brut ;
// toutes ses lectures/écritures passent par le client Prisma étendu (tenant injecté et imposé) et
// ne portent que l'identifiant de l'utilisateur authentifié, jamais un identifiant externe.

const userA: AuthUser = { userId: 3, username: 'a.courrier', isAdmin: false, userGroupId: 9 };
const userB: AuthUser = { userId: 4, username: 'b.courrier', isAdmin: false, userGroupId: 10 };
const menus = [
  { menuKey: '/courriers/tableau-de-bord' },
  { menuKey: '/courriers/suivi' },
];

describe('DashboardLayoutService : isolation des tenants', () => {
  let prisma: {
    appUser: { findUnique: jest.Mock };
    userSetting: { findUnique: jest.Mock; upsert: jest.Mock; deleteMany: jest.Mock };
  };
  let service: DashboardLayoutService;

  beforeEach(() => {
    prisma = {
      appUser: {
        findUnique: jest.fn().mockResolvedValue({
          isAdmin: false,
          role: { isActive: true, isSystem: false, menus },
        }),
      },
      userSetting: {
        findUnique: jest.fn().mockResolvedValue(null),
        upsert: jest.fn().mockResolvedValue({}),
        deleteMany: jest.fn().mockResolvedValue({ count: 0 }),
      },
    };
    service = new DashboardLayoutService(
      new AgencementService(
        prisma as unknown as ConstructorParameters<typeof AgencementService>[0],
      ),
    );
  });

  it('ne lit et n’écrit que pour l’utilisateur authentifié, dans chaque tenant', async () => {
    await runAsTenant(1, () => service.getForUser(userA));
    await runAsTenant(2, () => service.getForUser(userB));
    await runAsTenant(1, () => service.reset(userA));
    await runAsTenant(2, () => service.reset(userB));

    const lus = prisma.appUser.findUnique.mock.calls.map((c) => c[0].where.userId);
    // Une lecture par getForUser, deux fois chacun (lecture puis reset).
    expect(lus).toEqual([userA.userId, userB.userId, userA.userId, userB.userId]);
    const reglages = prisma.userSetting.findUnique.mock.calls.map((c) => c[0].where);
    expect(reglages).toHaveLength(4);
    expect(reglages.map((w) => w.userId_settingKey.userId)).toEqual([
      userA.userId,
      userB.userId,
      userA.userId,
      userB.userId,
    ]);
    const suppr = prisma.userSetting.deleteMany.mock.calls.map((c) => c[0].where);
    expect(suppr).toEqual([
      { userId: userA.userId, settingKey: CLE_AGENCEMENT },
      { userId: userB.userId, settingKey: CLE_AGENCEMENT },
    ]);
  });

  it('save : l’écriture est adressée à l’utilisateur authentifié uniquement', async () => {
    await runAsTenant(2, () =>
      service.save(userB, [{ id: 'alertes', x: 0, y: 0, w: 6, h: 4 }]),
    );
    const appel = prisma.userSetting.upsert.mock.calls[0]?.[0];
    expect(appel.where).toEqual({
      userId_settingKey: { userId: userB.userId, settingKey: CLE_AGENCEMENT },
    });
    expect(appel.create.userId).toBe(userB.userId);
  });
});

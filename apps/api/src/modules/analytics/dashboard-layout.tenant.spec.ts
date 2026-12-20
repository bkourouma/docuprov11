import { Prisma } from '@prisma/client';
import { runAsTenant, TenantContextMissingError, type DmmfDatamodelLike } from '@archivage/db';
import { AgencementService } from '../../common/agencement.service';
import { createFakeClient, InMemoryDb } from '../../common/tenant/in-memory-prisma.fake';
import type { FakeField } from '../../common/tenant/tenant-dmmf.fake';
import type { AuthUser } from '../auth/auth.types';
import { DashboardLayoutService } from './dashboard-layout.service';
import { CLE_AGENCEMENT } from './dashboard-widgets';

/**
 * Cloisonnement par tenant de l'agencement du tableau de bord. Le faux client en mémoire passe
 * chaque appel Prisma par le VRAI crochet de l'extension (DMMF réel) : un agencement enregistré
 * dans un tenant n'est ni lu, ni modifié, ni supprimé depuis un autre.
 */

const A = 1;
const B = 2;
const DATAMODEL = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike & {
  models: { name: string; fields: FakeField[] }[];
};

type Row = Record<string, unknown>;

describe('DashboardLayoutService — cloisonnement par tenant', () => {
  let db: InMemoryDb;
  let service: DashboardLayoutService;
  // Même identifiant d'utilisateur présenté dans les deux tenants.
  const user: AuthUser = { userId: 7, username: 'archiviste', isAdmin: true, userGroupId: 2 };
  const settings = (): Row[] => db.rows('UserSetting');

  beforeEach(() => {
    db = new InMemoryDb(DATAMODEL);
    db.rows('Tenant').push({ tenantId: A }, { tenantId: B });
    // Le même identifiant d'utilisateur existe dans les deux tenants (clé étrangère du réglage).
    db.rows('AppUser').push({ userId: 7, tenantId: A, isAdmin: true }, { userId: 7, tenantId: B, isAdmin: true });
    const client = createFakeClient(db, DATAMODEL);
    service = new DashboardLayoutService(new AgencementService(client as never));
  });

  const placementsKpisSeul = [{ id: 'kpis', x: 0, y: 0, w: 12, h: 5 }];

  it('un agencement enregistré dans A est relu dans A, pas dans B', async () => {
    const saved = await runAsTenant(A, () => service.save(user, placementsKpisSeul));
    expect(saved.parDefaut).toBe(false);
    expect(saved.widgets.map((w) => w.id)).toEqual(['kpis']);
    expect(settings()).toHaveLength(1);
    expect(settings()[0]).toMatchObject({ tenantId: A, userId: 7, settingKey: CLE_AGENCEMENT });

    const inB = await runAsTenant(B, () => service.getForUser(user));
    expect(inB.parDefaut).toBe(true);
    expect(inB.widgets.length).toBeGreaterThan(1);
  });

  it('enregistrer ou réinitialiser dans B ne touche pas l’agencement de A', async () => {
    await runAsTenant(A, () => service.save(user, placementsKpisSeul));
    const before = JSON.stringify(settings()[0]);

    await runAsTenant(B, () =>
      service.save(user, [{ id: 'type', x: 0, y: 0, w: 6, h: 9 }]),
    );
    expect(settings()).toHaveLength(2);
    expect(JSON.stringify(settings().find((r) => r.tenantId === A))).toBe(before);
    expect(settings().find((r) => r.tenantId === B)).toMatchObject({ userId: 7 });

    await runAsTenant(B, () => service.reset(user));
    expect(settings().map((r) => r.tenantId)).toEqual([A]);
    expect(JSON.stringify(settings()[0])).toBe(before);

    const stillInA = await runAsTenant(A, () => service.getForUser(user));
    expect(stillInA.widgets.map((w) => w.id)).toEqual(['kpis']);
  });

  it('hors contexte tenant : TenantContextMissingError', async () => {
    await expect(service.getForUser(user)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(service.save(user, placementsKpisSeul)).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(settings()).toHaveLength(0);
  });
});

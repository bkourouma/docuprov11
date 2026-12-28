// Test d'intégration du cloisonnement des rôles et des demandes d'accès sur une base PostgreSQL
// JETABLE et MIGRÉE, avec DEUX tenants A et B.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont supprimées
// en fin de suite. À lancer en série (`--runInBand`).
import {
  createPrismaClient,
  runAsPlatform,
  TenantForeignKeyError,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import { NotFoundException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { AccessInquiriesService } from '../access-inquiries/access-inquiries.service';
import { DocumentTabsService } from '../documents/document-tabs.service';
import type { PrismaService } from '../prisma/prisma.service';
import { RolesService } from './roles.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Rôles et demandes d’accès multi-tenant — intégration PostgreSQL'
  : 'Rôles et demandes d’accès multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-rai-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des rôles et demandes d’accès' } as const;

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let roles: RolesService;
  let inquiries: AccessInquiriesService;
  let A: number;
  let B: number;
  // Éléments de B (créés une fois) et d'A.
  let roleB: number;
  let roleA: number;
  let docA: number;
  let docB: number;
  let ugA: number;
  let ugB: number;
  let inquiryB: number;
  let levelId: number;
  let createdLevel = false;

  const outcome = (p: Promise<unknown>) =>
    p.then(
      () => null,
      (e: unknown) => e,
    );
  const asUser = (userGroupId: number) => ({ userGroupId, isAdmin: true }) as unknown as AuthUser;

  async function seedTenant(tenantId: number, tag: string) {
    return runAsTenant(tenantId, async () => {
      const group = await prisma.appGroup.create({ data: { name: `${TAG}-${tag}-grp` } });
      const user = await prisma.appUser.create({
        data: { username: `${TAG}-${tag}-u`, firstName: 'Test', lastName: tag },
      });
      const ug = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId },
      });
      const doc = await prisma.document.create({ data: { label: `${TAG}-${tag}-doc` } });
      return { userId: user.userId, userGroupId: ug.userGroupId, documentId: doc.documentId };
    });
  }

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    const db = prisma as unknown as PrismaService;
    roles = new RolesService(db);
    // `grantPermission` n'utilise que la base : les autres dépendances sont inutiles ici.
    const tabs = new DocumentTabsService(db, {} as never, {} as never);
    inquiries = new AccessInquiriesService(db, tabs);

    await runAsPlatform(async () => {
      A = (await prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } })).tenantId;
      B = (await prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } })).tenantId;
    }, unscoped);
    const sa = await seedTenant(A, 'a');
    const sb = await seedTenant(B, 'b');
    ugA = sa.userGroupId;
    docA = sa.documentId;
    ugB = sb.userGroupId;
    docB = sb.documentId;
    // Niveau de permission (table commune, non semée par les migrations) : créé s'il manque.
    const existing = await runAsPlatform(
      () => prisma.permissionLevel.findUnique({ where: { permissionLevelId: 2 } }),
      unscoped,
    );
    if (!existing) {
      await runAsPlatform(
        () => prisma.permissionLevel.create({ data: { permissionLevelId: 2, name: `${TAG}` } }),
        unscoped,
      );
      createdLevel = true;
    }
    levelId = 2;

    roleB = (await runAsTenant(B, () => roles.createRole({ name: `${TAG}-commun`, menuKeys: [] })))
      .roleId;
    roleA = (await runAsTenant(A, () => roles.createRole({ name: `${TAG}-commun`, menuKeys: [] })))
      .roleId;
    inquiryB = (
      await runAsTenant(B, () =>
        inquiries.create(
          { documentId: docB, permissionLevelId: levelId, motive: `${TAG} motif` },
          asUser(ugB),
        ),
      )
    ).documentAccessInquiryId;
  });

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      const ids = [A, B].filter((id): id is number => typeof id === 'number');
      if (ids.length > 0) {
        await prisma.documentPermission.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.documentAccessInquiry.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.document.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.appUserGroup.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.appUser.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.appGroup.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.roleMenuPermission.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.role.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }
      await prisma.account.deleteMany({ where: { login: { startsWith: TAG } } });
      if (createdLevel) await prisma.permissionLevel.deleteMany({ where: { name: TAG } });
    }, unscoped);
    await prisma.$disconnect();
  });

  describe('rôles', () => {
    it('liste : chaque tenant ne voit que ses rôles', async () => {
      const listA = await runAsTenant(A, () => roles.listRoles());
      const listB = await runAsTenant(B, () => roles.listRoles());
      expect(listA.map((r) => r.roleId)).toContain(roleA);
      expect(listA.map((r) => r.roleId)).not.toContain(roleB);
      expect(listB.map((r) => r.roleId)).toContain(roleB);
      expect(listB.map((r) => r.roleId)).not.toContain(roleA);
    });

    it('les mêmes noms de rôle sont acceptés dans les deux tenants', () => {
      expect(roleA).not.toBe(roleB);
    });

    it('lecture, mise à jour, suppression d’un rôle de B depuis A : introuvable, comme un rôle inexistant', async () => {
      const missing = 2_147_000_000;
      const reference = await outcome(runAsTenant(A, () => roles.getRole(missing)));
      expect(reference).toBeInstanceOf(NotFoundException);

      const attempts = [
        () => runAsTenant(A, () => roles.getRole(roleB)),
        () => runAsTenant(A, () => roles.updateRole(roleB, { name: `${TAG}-renomme` })),
        () => runAsTenant(A, () => roles.deleteRole(roleB)),
      ];
      for (const attempt of attempts) {
        const err = await outcome(attempt());
        expect(err).toBeInstanceOf(NotFoundException);
        expect((err as NotFoundException).getResponse()).toEqual(
          (reference as NotFoundException).getResponse(),
        );
      }
      // Rien n'a bougé côté B.
      const still = await runAsTenant(B, () => roles.getRole(roleB));
      expect(still.name).toBe(`${TAG}-commun`);
    });

    it('userCount ne compte que les membres du tenant', async () => {
      // Par l'API, un membre de B ne peut pas recevoir le rôle d'A : l'écriture est refusée.
      const refused = await runAsTenant(B, () =>
        prisma.appUser
          .create({
            data: { username: `${TAG}-b-refused`, firstName: 'Test', lastName: 'B', roleId: roleA },
          })
          .catch((e: unknown) => e),
      );
      expect(refused).toBeInstanceOf(TenantForeignKeyError);
      // Donnée incohérente posée hors API (reprise) : le membre de B n'est pas compté côté A.
      const foreign = await runAsPlatform(
        () =>
          prisma.appUser.create({
            data: {
              tenantId: B,
              username: `${TAG}-b-foreign`,
              firstName: 'Test',
              lastName: 'B',
              roleId: roleA,
            },
          }),
        unscoped,
      );
      const own = await runAsTenant(A, () =>
        prisma.appUser.create({
          data: { username: `${TAG}-a-own`, firstName: 'Test', lastName: 'A', roleId: roleA },
        }),
      );
      const dto = await runAsTenant(A, () => roles.getRole(roleA));
      expect(dto.userCount).toBe(1);
      const list = await runAsTenant(A, () => roles.listRoles());
      expect(list.find((r) => r.roleId === roleA)?.userCount).toBe(1);
      expect(own.userId).not.toBe(foreign.userId);
    });
  });

  describe('demandes d’accès', () => {
    it('la liste d’A ne contient pas les demandes de B', async () => {
      const listA = await runAsTenant(A, () => inquiries.list());
      const listB = await runAsTenant(B, () => inquiries.list());
      expect(listA.map((r) => r.documentAccessInquiryId)).not.toContain(inquiryB);
      expect(listB.map((r) => r.documentAccessInquiryId)).toContain(inquiryB);
    });

    it('une demande de B n’est pas décidable depuis A (même réponse qu’une demande inexistante)', async () => {
      const reference = await outcome(
        runAsTenant(A, () => inquiries.decide(2_147_000_000, true, asUser(ugA))),
      );
      const err = await outcome(runAsTenant(A, () => inquiries.decide(inquiryB, true, asUser(ugA))));
      expect(reference).toBeInstanceOf(NotFoundException);
      expect(err).toBeInstanceOf(NotFoundException);
      expect((err as NotFoundException).getResponse()).toEqual(
        (reference as NotFoundException).getResponse(),
      );
      const still = await runAsTenant(B, () =>
        prisma.documentAccessInquiry.findUnique({ where: { documentAccessInquiryId: inquiryB } }),
      );
      expect(still?.status).toBe(0);
    });

    it('création : un document de B est introuvable depuis A ; un groupe d’un autre tenant est refusé', async () => {
      const docErr = await outcome(
        runAsTenant(A, () =>
          inquiries.create(
            { documentId: docB, permissionLevelId: levelId, motive: `${TAG} x` },
            asUser(ugA),
          ),
        ),
      );
      expect(docErr).toBeInstanceOf(NotFoundException);

      const groupErr = await outcome(
        runAsTenant(A, () =>
          inquiries.create(
            { documentId: docA, permissionLevelId: levelId, motive: `${TAG} y` },
            asUser(ugB),
          ),
        ),
      );
      expect(groupErr).not.toBeNull();
      const created = await runAsTenant(A, () =>
        prisma.documentAccessInquiry.findMany({ where: { motive: `${TAG} y` } }),
      );
      expect(created).toHaveLength(0);
    });

    it('acceptation dans le bon tenant : droit accordé dans ce tenant uniquement', async () => {
      const own = await runAsTenant(A, () =>
        inquiries.create(
          { documentId: docA, permissionLevelId: levelId, motive: `${TAG} ok` },
          asUser(ugA),
        ),
      );
      const decided = await runAsTenant(A, () =>
        inquiries.decide(own.documentAccessInquiryId, true, asUser(ugA)),
      );
      expect(decided.status).toBe(1);
      const perms = await runAsPlatform(
        () =>
          prisma.documentPermission.findMany({
            where: { documentId: docA, userGroupId: ugA },
            select: { tenantId: true },
          }),
        unscoped,
      );
      expect(perms).toEqual([{ tenantId: A }]);
    });
  });
});

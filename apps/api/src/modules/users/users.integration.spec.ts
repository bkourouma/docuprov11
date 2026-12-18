// Test d'intégration de la gestion des utilisateurs sur une base PostgreSQL JETABLE et MIGRÉE, avec
// DEUX tenants : identifiant unique sur la plateforme (FR-056), renommage propagé au compte,
// compte partagé non modifiable (FR-053), suppression du compte devenu orphelin.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont supprimées
// en fin de suite. À lancer en série (`--runInBand`).
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import { ConflictException, ForbiddenException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { UsersService } from './users.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Utilisateurs multi-tenant — intégration PostgreSQL'
  : 'Utilisateurs multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-usr-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des utilisateurs' } as const;

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let service: UsersService;
  let A: number;
  let B: number;

  const input = (username: string) => ({
    username,
    firstName: 'Test',
    lastName: 'Utilisateur',
    email: `${username}@exemple.test`,
    password: 'un-mot-de-passe-long-1',
  });
  const createIn = (tenantId: number, username: string) =>
    runAsTenant(tenantId, () => service.createUser(input(username)));
  const accountOf = (login: string) =>
    runAsPlatform(
      () => prisma.account.findUnique({ where: { login }, select: { accountId: true, login: true } }),
      unscoped,
    );
  const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    service = new UsersService(prisma as unknown as PrismaService);
    await runAsPlatform(async () => {
      A = (await prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } })).tenantId;
      B = (await prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } })).tenantId;
    }, unscoped);
  });

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      const ids = [A, B].filter((id): id is number => typeof id === 'number');
      if (ids.length > 0) {
        await prisma.appUser.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }
      await prisma.account.deleteMany({ where: { login: { startsWith: TAG } } });
    }, unscoped);
    await prisma.$disconnect();
  });

  it('création : conflit local et conflit dans l’autre tenant donnent la même réponse 409', async () => {
    await createIn(A, `${TAG}-c`);
    const local = await outcome(createIn(A, `${TAG}-c`));
    const ailleurs = await outcome(createIn(B, `${TAG}-c`));
    expect(local).toBeInstanceOf(ConflictException);
    expect(ailleurs).toBeInstanceOf(ConflictException);
    expect((ailleurs as ConflictException).getResponse()).toEqual(
      (local as ConflictException).getResponse(),
    );
    // Rien n'a été créé dans l'autre tenant.
    const inB = await runAsTenant(B, () =>
      prisma.appUser.findFirst({ where: { username: `${TAG}-c` } }),
    );
    expect(inB).toBeNull();
  });

  it('renommage : le login du compte suit ; conflit local et ailleurs → même 409', async () => {
    const u1 = await createIn(A, `${TAG}-r1`);
    const u2 = await createIn(A, `${TAG}-r2`);
    await createIn(B, `${TAG}-rb`);

    await runAsTenant(A, () => service.updateUser(u1.userId, { username: `${TAG}-r1x` }));
    expect(await accountOf(`${TAG}-r1`)).toBeNull();
    const renamed = await accountOf(`${TAG}-r1x`);
    expect(renamed).not.toBeNull();
    const row = await runAsTenant(A, () =>
      prisma.appUser.findUnique({ where: { userId: u1.userId }, select: { username: true, accountId: true } }),
    );
    expect(row).toEqual({ username: `${TAG}-r1x`, accountId: renamed!.accountId });

    const local = await outcome(
      runAsTenant(A, () => service.updateUser(u2.userId, { username: `${TAG}-r1x` })),
    );
    const ailleurs = await outcome(
      runAsTenant(A, () => service.updateUser(u2.userId, { username: `${TAG}-rb` })),
    );
    expect(local).toBeInstanceOf(ConflictException);
    expect(ailleurs).toBeInstanceOf(ConflictException);
    expect((ailleurs as ConflictException).getResponse()).toEqual(
      (local as ConflictException).getResponse(),
    );
    // Échec : ni la copie ni le compte n'ont bougé.
    const after = await runAsTenant(A, () =>
      prisma.appUser.findUnique({ where: { userId: u2.userId }, select: { username: true } }),
    );
    expect(after?.username).toBe(`${TAG}-r2`);
    expect(await accountOf(`${TAG}-r2`)).not.toBeNull();
  });

  describe('compte rattaché à deux tenants', () => {
    const SHARED_LOGIN = `${TAG}-shared@exemple.test`;
    let accountId: number;
    let inA: number;
    let inB: number;

    beforeAll(async () => {
      // Un compte à adresse prouvée peut avoir plusieurs appartenances.
      accountId = await runAsPlatform(
        async () =>
          (
            await prisma.account.create({
              data: {
                // Contrainte de la base : pour un compte à adresse prouvée, login = adresse.
                login: SHARED_LOGIN,
                email: SHARED_LOGIN,
                emailVerifiedAt: new Date(),
                firstName: 'Test',
                lastName: 'Partage',
              },
            })
          ).accountId,
        unscoped,
      );
      const member = (tenantId: number) =>
        runAsTenant(tenantId, () =>
          prisma.appUser.create({
            data: { accountId, username: SHARED_LOGIN, firstName: 'Test', lastName: 'Partage' },
            select: { userId: true },
          }),
        ).then((r) => r.userId);
      inA = await member(A);
      inB = await member(B);
    });

    it('renommage refusé depuis un tenant, rien n’est modifié', async () => {
      const error = await outcome(
        runAsTenant(A, () => service.updateUser(inA, { username: `${TAG}-shared2` })),
      );
      expect(error).toBeInstanceOf(ForbiddenException);
      expect(await accountOf(SHARED_LOGIN)).not.toBeNull();
      const row = await runAsTenant(A, () =>
        prisma.appUser.findUnique({ where: { userId: inA }, select: { username: true } }),
      );
      expect(row?.username).toBe(SHARED_LOGIN);
    });

    it('la suppression d’une appartenance conserve le compte tant qu’il en reste une', async () => {
      await runAsTenant(A, () => service.deleteUser(inA));
      expect(await accountOf(SHARED_LOGIN)).not.toBeNull();
      // La dernière appartenance supprimée, le compte disparaît.
      await runAsTenant(B, () => service.deleteUser(inB));
      expect(await accountOf(SHARED_LOGIN)).toBeNull();
    });
  });

  it('suppression : le compte orphelin disparaît et le même identifiant se recrée', async () => {
    const u = await createIn(A, `${TAG}-d`);
    expect(await accountOf(`${TAG}-d`)).not.toBeNull();

    await runAsTenant(A, () => service.deleteUser(u.userId));
    expect(await accountOf(`${TAG}-d`)).toBeNull();

    const again = await createIn(A, `${TAG}-d`);
    expect(again.username).toBe(`${TAG}-d`);
    // Et l'identifiant est de nouveau indisponible pour l'autre tenant.
    expect(await outcome(createIn(B, `${TAG}-d`))).toBeInstanceOf(ConflictException);
  });

  it('un compte exploitant n’est jamais supprimé avec son appartenance', async () => {
    const u = await createIn(A, `${TAG}-op`);
    await runAsPlatform(
      () => prisma.account.update({ where: { login: `${TAG}-op` }, data: { isOperator: true } }),
      unscoped,
    );
    expect(
      await outcome(runAsTenant(A, () => service.updateUser(u.userId, { username: `${TAG}-op2` }))),
    ).toBeInstanceOf(ForbiddenException);
    await runAsTenant(A, () => service.deleteUser(u.userId));
    expect(await accountOf(`${TAG}-op`)).not.toBeNull();
  });
});

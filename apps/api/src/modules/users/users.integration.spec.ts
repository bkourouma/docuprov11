// Test d'intégration de la gestion des collaborateurs sur une base PostgreSQL JETABLE et MIGRÉE
// (migration 20261218130000_membership_admin_guard comprise), avec plusieurs tenants : identifiant
// unique sur la plateforme (FR-056), renommage propagé au compte, identité d'un compte partagé non
// modifiable (FR-053), dernier administrateur (FR-038, SC-011) y compris sous retraits simultanés,
// désactivation / sessions limitées à l'appartenance, isolation de chaque méthode entre tenants,
// déclencheurs de compatibilité et de dernier administrateur.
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
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  type HttpException,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { PasswordResetService } from '../account/password-reset.service';
import { AuditService } from '../audit/audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { USERS_ERROR, UsersService, type UsersActor } from './users.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Collaborateurs multi-tenant — intégration PostgreSQL'
  : 'Collaborateurs multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-usr-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des collaborateurs' } as const;

/** Administrateur fictif (aucune appartenance réelle : jamais « soi-même »). */
const BOSS: UsersActor = { userId: -1, username: 'boss', isAdmin: true, userGroupId: null, fullName: 'Boss' };

const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);
const errorCode = (e: unknown) => ((e as HttpException).getResponse() as { code?: string }).code;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

suite(title, () => {
  // bcrypt (coût 12) à chaque création : les scénarios à plusieurs comptes dépassent 5 s.
  jest.setTimeout(60_000);
  let prisma: ExtendedPrismaClient;
  let service: UsersService;
  const sendLink = jest.fn().mockResolvedValue({ sent: true });
  const tenants: number[] = [];
  let A: number;
  let B: number;

  const mkTenant = async (suffix: string) =>
    runAsPlatform(async () => {
      const id = (
        await prisma.tenant.create({ data: { name: `${TAG} ${suffix}`, slug: `${TAG}-${suffix}` } })
      ).tenantId;
      tenants.push(id);
      return id;
    }, unscoped);

  const input = (username: string, over: Record<string, unknown> = {}) => ({
    username,
    firstName: 'Test',
    lastName: 'Utilisateur',
    email: `${username}@exemple.test`,
    password: 'un-mot-de-passe-long-1',
    ...over,
  });
  const createIn = (tenantId: number, username: string, over: Record<string, unknown> = {}) =>
    runAsTenant(tenantId, () => service.createUser(BOSS, input(username, over)));
  const accountOf = (login: string) =>
    runAsPlatform(
      () =>
        prisma.account.findUnique({
          where: { login },
          select: {
            accountId: true,
            login: true,
            passwordHash: true,
            mustChangePwd: true,
            firstName: true,
            locale: true,
            sessionEpoch: true,
          },
        }),
      unscoped,
    );
  const memberRow = (tenantId: number, userId: number) =>
    runAsTenant(tenantId, () =>
      prisma.appUser.findUnique({
        where: { userId },
        select: {
          userId: true,
          username: true,
          firstName: true,
          isAdmin: true,
          isDisabled: true,
          sessionEpoch: true,
          roleId: true,
          confidentialiteId: true,
          passwordHash: true,
          mustChangePwd: true,
        },
      }),
    );
  const activeAdmins = (tenantId: number) =>
    runAsTenant(tenantId, () => prisma.appUser.count({ where: { isAdmin: true, isDisabled: false } }));
  /** Acteur réel : une appartenance administratrice du tenant. */
  const actorOf = (userId: number): UsersActor => ({
    userId,
    username: `u${userId}`,
    isAdmin: true,
    userGroupId: null,
    fullName: null,
  });

  /** Compte à adresse PROUVÉE rattaché à plusieurs tenants. */
  const mkShared = async (local: string, tenantIds: number[]) => {
    const login = `${TAG}-${local}@exemple.test`;
    const accountId = await runAsPlatform(
      async () =>
        (
          await prisma.account.create({
            data: {
              login,
              email: login,
              emailVerifiedAt: new Date(),
              firstName: 'Test',
              lastName: 'Partage',
              passwordHash: 'empreinte-initiale',
            },
          })
        ).accountId,
      unscoped,
    );
    const ids: number[] = [];
    for (const tenantId of tenantIds) {
      ids.push(
        await runAsTenant(tenantId, () =>
          prisma.appUser.create({
            data: { accountId, username: login, firstName: 'Test', lastName: 'Partage' },
            select: { userId: true },
          }),
        ).then((r) => r.userId),
      );
    }
    return { login, accountId, ids };
  };

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    service = new UsersService(
      prisma as unknown as PrismaService,
      { sendLink } as unknown as PasswordResetService,
      new AuditService(prisma as unknown as PrismaService),
    );
    A = await mkTenant('a');
    B = await mkTenant('b');
  });

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      if (tenants.length > 0) {
        const where = { where: { tenantId: { in: tenants } } };
        await prisma.dataChangeAudit.deleteMany(where);
        await prisma.appUserGroup.deleteMany(where);
        await prisma.appUser.deleteMany(where);
        await prisma.appGroup.deleteMany(where);
        await prisma.role.deleteMany(where);
        await prisma.confidentialite.deleteMany(where);
        await prisma.tenant.deleteMany({ where: { tenantId: { in: tenants } } });
      }
      await prisma.account.deleteMany({ where: { login: { startsWith: TAG } } });
    }, unscoped);
    await prisma.$disconnect();
  });

  // ── Création, renommage, suppression ─────────────────────────────────────────────────────

  it('création : conflit local et conflit dans l’autre tenant donnent la même réponse 409', async () => {
    await createIn(A, `${TAG}-c`);
    const local = await outcome(createIn(A, `${TAG}-c`));
    const ailleurs = await outcome(createIn(B, `${TAG}-c`));
    expect(local).toBeInstanceOf(ConflictException);
    expect(ailleurs).toBeInstanceOf(ConflictException);
    expect((ailleurs as ConflictException).getResponse()).toEqual(
      (local as ConflictException).getResponse(),
    );
    const inB = await runAsTenant(B, () =>
      prisma.appUser.findFirst({ where: { username: `${TAG}-c` } }),
    );
    expect(inB).toBeNull();
  });

  it('création : compte à identifiant libre, adresse de contact NON prouvée, mot de passe provisoire', async () => {
    const created = await createIn(A, `${TAG}-cc`);
    const account = await runAsPlatform(
      () =>
        prisma.account.findUnique({
          where: { login: `${TAG}-cc` },
          select: { accountId: true, email: true, contactEmail: true, mustChangePwd: true, passwordHash: true },
        }),
      unscoped,
    );
    expect(account).toMatchObject({ email: null, contactEmail: `${TAG}-cc@exemple.test`, mustChangePwd: true });
    expect(await bcrypt.compare('un-mot-de-passe-long-1', account!.passwordHash!)).toBe(true);
    const row = await runAsTenant(A, () =>
      prisma.appUser.findUnique({ where: { userId: created.userId }, select: { accountId: true } }),
    );
    expect(row?.accountId).toBe(account!.accountId);
    // Identifiant de la forme d'une adresse : refusé.
    const error = await outcome(createIn(A, `${TAG}-x@exemple.test`));
    expect(error).toBeInstanceOf(BadRequestException);
    expect(errorCode(error)).toBe(USERS_ERROR.IDENTIFIER_ADDRESS_FORM);
  });

  it('renommage : le login du compte suit ; conflit local et ailleurs → même 409', async () => {
    const u1 = await createIn(A, `${TAG}-r1`);
    const u2 = await createIn(A, `${TAG}-r2`);
    await createIn(B, `${TAG}-rb`);

    await runAsTenant(A, () => service.updateUser(BOSS, u1.userId, { username: `${TAG}-r1x` }));
    expect(await accountOf(`${TAG}-r1`)).toBeNull();
    const renamed = await accountOf(`${TAG}-r1x`);
    expect(renamed).not.toBeNull();
    expect((await memberRow(A, u1.userId))?.username).toBe(`${TAG}-r1x`);

    const local = await outcome(
      runAsTenant(A, () => service.updateUser(BOSS, u2.userId, { username: `${TAG}-r1x` })),
    );
    const ailleurs = await outcome(
      runAsTenant(A, () => service.updateUser(BOSS, u2.userId, { username: `${TAG}-rb` })),
    );
    expect(local).toBeInstanceOf(ConflictException);
    expect(ailleurs).toBeInstanceOf(ConflictException);
    expect((ailleurs as ConflictException).getResponse()).toEqual(
      (local as ConflictException).getResponse(),
    );
    expect((await memberRow(A, u2.userId))?.username).toBe(`${TAG}-r2`);
    expect(await accountOf(`${TAG}-r2`)).not.toBeNull();
  });

  it('suppression : le compte orphelin disparaît et le même identifiant se recrée', async () => {
    const u = await createIn(A, `${TAG}-d`);
    await runAsTenant(A, () => service.deleteUser(BOSS, u.userId));
    expect(await accountOf(`${TAG}-d`)).toBeNull();
    const again = await createIn(A, `${TAG}-d`);
    expect(again.username).toBe(`${TAG}-d`);
    expect(await outcome(createIn(B, `${TAG}-d`))).toBeInstanceOf(ConflictException);
  });

  it('un compte exploitant n’est ni renommé ni supprimé avec son appartenance', async () => {
    const u = await createIn(A, `${TAG}-op`);
    await runAsPlatform(
      () => prisma.account.update({ where: { login: `${TAG}-op` }, data: { isOperator: true } }),
      unscoped,
    );
    expect(
      await outcome(runAsTenant(A, () => service.updateUser(BOSS, u.userId, { username: `${TAG}-op2` }))),
    ).toBeInstanceOf(ForbiddenException);
    await runAsTenant(A, () => service.deleteUser(BOSS, u.userId));
    expect(await accountOf(`${TAG}-op`)).not.toBeNull();
  });

  // ── Compte partagé entre tenants (FR-053) ───────────────────────────────────────────────

  describe('compte à adresse prouvée rattaché à deux tenants', () => {
    let shared: { login: string; accountId: number; ids: number[] };

    beforeAll(async () => {
      shared = await mkShared('shared', [A, B]);
    });

    it('identité non modifiable depuis un tenant (renommage, nom, mot de passe), rien ne bouge', async () => {
      const [inA] = shared.ids;
      for (const change of [
        { username: `${TAG}-shared2` },
        { firstName: 'Autre' },
        { password: 'provisoire-123' },
      ]) {
        const error = await outcome(runAsTenant(A, () => service.updateUser(BOSS, inA!, change)));
        expect(error).toBeInstanceOf(ForbiddenException);
        expect(errorCode(error)).toBe(USERS_ERROR.IDENTITY_NOT_EDITABLE);
      }
      const account = await accountOf(shared.login);
      expect(account).toMatchObject({ firstName: 'Test', passwordHash: 'empreinte-initiale' });
      expect((await memberRow(A, inA!))?.username).toBe(shared.login);
    });

    it('réinitialisation : lien seulement, aucun mot de passe fixé', async () => {
      sendLink.mockClear();
      const out = await runAsTenant(A, () => service.resetPassword(BOSS, shared.ids[0]!, 'provisoire-123'));
      expect(out).toEqual({ reset: true, method: 'link', sent: true });
      expect(sendLink).toHaveBeenCalledWith({
        accountId: shared.accountId,
        tenantName: `${TAG} a`,
        locale: 'fr',
      });
      expect((await accountOf(shared.login))?.passwordHash).toBe('empreinte-initiale');
    });

    it('fermeture des sessions et désactivation : seulement l’appartenance de CE tenant', async () => {
      const [inA, inB] = shared.ids as [number, number];
      const accountBefore = (await accountOf(shared.login))!.sessionEpoch;
      const bBefore = (await memberRow(B, inB))!;

      await runAsTenant(A, () => service.closeSessions(BOSS, inA));
      expect((await memberRow(A, inA))?.sessionEpoch).toBe(1);
      await runAsTenant(A, () => service.disableUser(BOSS, inA));
      expect(await memberRow(A, inA)).toMatchObject({ isDisabled: true, sessionEpoch: 2 });

      expect((await accountOf(shared.login))!.sessionEpoch).toBe(accountBefore);
      expect(await memberRow(B, inB)).toEqual(bBefore);

      await runAsTenant(A, () => service.enableUser(BOSS, inA));
      expect(await memberRow(A, inA)).toMatchObject({ isDisabled: false, sessionEpoch: 2 });
    });

    it('déclencheur de compatibilité : écrire une appartenance ne modifie pas un compte partagé', async () => {
      const [inA] = shared.ids;
      const before = await accountOf(shared.login);
      await runAsTenant(A, () =>
        prisma.appUser.update({
          where: { userId: inA! },
          data: { passwordHash: 'autre-empreinte', firstName: 'Change', locale: 'en', mustChangePwd: true },
        }),
      );
      const after = await accountOf(shared.login);
      expect(after).toMatchObject({
        passwordHash: before!.passwordHash,
        firstName: before!.firstName,
        locale: before!.locale,
        mustChangePwd: before!.mustChangePwd,
      });
    });

    it('la suppression d’une appartenance conserve le compte tant qu’il en reste une', async () => {
      const [inA, inB] = shared.ids as [number, number];
      await runAsTenant(A, () => service.deleteUser(BOSS, inA));
      expect(await accountOf(shared.login)).not.toBeNull();
      await runAsTenant(B, () => service.deleteUser(BOSS, inB));
      expect(await accountOf(shared.login)).toBeNull();
    });
  });

  it('déclencheur de compatibilité : compte à une seule appartenance, la copie est recopiée', async () => {
    const u = await createIn(A, `${TAG}-sync`);
    await runAsTenant(A, () =>
      prisma.appUser.update({ where: { userId: u.userId }, data: { firstName: 'Recopie', locale: 'es' } }),
    );
    expect(await accountOf(`${TAG}-sync`)).toMatchObject({ firstName: 'Recopie', locale: 'es' });
  });

  // ── Identifiant libre : identité, réinitialisation ───────────────────────────────────────

  it('identifiant libre : mot de passe provisoire sur le compte et l’appartenance, sessions intactes', async () => {
    const u = await createIn(A, `${TAG}-tmp`);
    await runAsPlatform(
      () => prisma.account.update({ where: { login: `${TAG}-tmp` }, data: { mustChangePwd: false } }),
      unscoped,
    );
    const before = (await accountOf(`${TAG}-tmp`))!;

    expect(await outcome(runAsTenant(A, () => service.resetPassword(BOSS, u.userId)))).toBeInstanceOf(
      BadRequestException,
    );
    const out = await runAsTenant(A, () => service.resetPassword(BOSS, u.userId, 'provisoire-123'));
    expect(out).toEqual({ reset: true, method: 'temporary' });

    const account = (await accountOf(`${TAG}-tmp`))!;
    const row = (await memberRow(A, u.userId))!;
    expect(account.mustChangePwd).toBe(true);
    expect(await bcrypt.compare('provisoire-123', account.passwordHash!)).toBe(true);
    expect(row.passwordHash).toBe(account.passwordHash);
    expect(row.mustChangePwd).toBe(true);
    expect(account.sessionEpoch).toBe(before.sessionEpoch);
    expect(row.sessionEpoch).toBe(0);
  });

  it('identifiant libre : nom et adresse de contact modifiables, écrits sur le compte', async () => {
    const u = await createIn(A, `${TAG}-id`);
    await runAsTenant(A, () =>
      service.updateUser(BOSS, u.userId, { firstName: 'Nouveau', email: `${TAG}-c2@exemple.test` }),
    );
    const account = await runAsPlatform(
      () =>
        prisma.account.findUnique({
          where: { login: `${TAG}-id` },
          select: { firstName: true, contactEmail: true, email: true },
        }),
      unscoped,
    );
    expect(account).toEqual({ firstName: 'Nouveau', contactEmail: `${TAG}-c2@exemple.test`, email: null });
  });

  // ── Liste (FR-039) ──────────────────────────────────────────────────────────────────────

  it('liste : uniquement ce tenant, état, dernière connexion, nature de l’identifiant, sans compte', async () => {
    const mine = await createIn(A, `${TAG}-l1`);
    const theirs = await createIn(B, `${TAG}-l2`);
    const when = new Date('2026-12-01T08:00:00Z');
    await runAsTenant(A, () =>
      prisma.appUser.update({ where: { userId: mine.userId }, data: { lastLoginAt: when } }),
    );
    const list = await runAsTenant(A, () => service.listUsers());
    const ids = list.map((r) => r.userId);
    expect(ids).toContain(mine.userId);
    expect(ids).not.toContain(theirs.userId);
    const row = list.find((r) => r.userId === mine.userId)!;
    expect(row).toMatchObject({
      username: `${TAG}-l1`,
      state: 'active',
      identifierKind: 'identifier',
      lastLoginAt: when,
      mustChangePwd: true,
    });
    expect(row).not.toHaveProperty('accountId');
    expect(row).not.toHaveProperty('passwordHash');
  });

  // ── Isolation : chaque méthode depuis A sur une appartenance de B ─────────────────────────

  describe('isolation : A n’agit jamais sur une appartenance de B (réponse « introuvable »)', () => {
    let victim: number;
    let snapshot: Awaited<ReturnType<typeof memberRow>>;
    let roleB: number;
    let confB: number;
    let groupB: number;

    beforeAll(async () => {
      victim = (await createIn(B, `${TAG}-victim`)).userId;
      snapshot = await memberRow(B, victim);
      await runAsTenant(B, async () => {
        roleB = (await prisma.role.create({ data: { name: `${TAG} role` } })).roleId;
        confB = (await prisma.confidentialite.create({ data: { label: `${TAG} conf`, rank: 1 } })).confidentialiteId;
        groupB = (await prisma.appGroup.create({ data: { name: `${TAG} group` } })).groupId;
      });
    });

    const notFoundResponse = new NotFoundException('Utilisateur introuvable').getResponse();
    const cases: [string, (s: UsersService) => Promise<unknown>][] = [
      ['updateUser', (s) => s.updateUser(BOSS, victim, { firstName: 'Pirate', isAdmin: true })],
      ['disableUser', (s) => s.disableUser(BOSS, victim)],
      ['enableUser', (s) => s.enableUser(BOSS, victim)],
      ['closeSessions', (s) => s.closeSessions(BOSS, victim)],
      ['resetPassword', (s) => s.resetPassword(BOSS, victim, 'provisoire-123')],
      ['deleteUser', (s) => s.deleteUser(BOSS, victim)],
      ['assignGroup', (s) => s.assignGroup(BOSS, victim, groupB, true)],
    ];

    it.each(cases)('%s', async (_name, call) => {
      // Même réponse que pour un identifiant inexistant.
      const missing = await outcome(runAsTenant(A, () => call(service)));
      expect(missing).toBeInstanceOf(NotFoundException);
      expect((missing as NotFoundException).getResponse()).toEqual(notFoundResponse);
      expect(await memberRow(B, victim)).toEqual(snapshot);
    });

    it('setConfidentialite : l’appartenance de B est ignorée', async () => {
      const out = await runAsTenant(A, () => service.setConfidentialite(BOSS, [victim], null));
      expect(out).toEqual({ updated: 0 });
      expect(await memberRow(B, victim)).toEqual(snapshot);
    });

    it('références de B (rôle, habilitation, profil) refusées depuis A', async () => {
      for (const over of [{ roleId: roleB }, { confidentialiteId: confB }, { groupId: groupB }]) {
        expect(await outcome(createIn(A, `${TAG}-r1-${Object.keys(over)[0]}`, over))).toBeInstanceOf(
          NotFoundException,
        );
      }
      const own = await createIn(A, `${TAG}-own`);
      for (const over of [{ roleId: roleB }, { confidentialiteId: confB }]) {
        expect(await outcome(runAsTenant(A, () => service.updateUser(BOSS, own.userId, over)))).toBeInstanceOf(
          NotFoundException,
        );
      }
      expect(await outcome(runAsTenant(A, () => service.assignGroup(BOSS, own.userId, groupB, true)))).toBeInstanceOf(
        NotFoundException,
      );
      expect(await outcome(runAsTenant(A, () => service.setConfidentialite(BOSS, [own.userId], confB)))).toBeInstanceOf(
        NotFoundException,
      );
    });

    it('liste de A : ni l’appartenance ni les références de B', async () => {
      const list = await runAsTenant(A, () => service.listUsers());
      expect(list.map((r) => r.userId)).not.toContain(victim);
    });
  });

  // ── Dernier administrateur (FR-038, SC-011) ──────────────────────────────────────────────

  describe('dernier administrateur actif', () => {
    it('retrait refusé pour le dernier, sous toutes les formes ; soi-même refusé', async () => {
      const C = await mkTenant('c');
      const x = (await createIn(C, `${TAG}-cx`, { isAdmin: true })).userId;
      const calls: (() => Promise<unknown>)[] = [
        () => service.disableUser(BOSS, x),
        () => service.updateUser(BOSS, x, { isAdmin: false }),
        () => service.updateUser(BOSS, x, { isDisabled: true }),
        () => service.deleteUser(BOSS, x),
      ];
      for (const call of calls) {
        const error = await outcome(runAsTenant(C, call));
        expect(error).toBeInstanceOf(ConflictException);
        expect(errorCode(error)).toBe(USERS_ERROR.LAST_ADMIN);
      }
      const self = await outcome(runAsTenant(C, () => service.disableUser(actorOf(x), x)));
      expect(errorCode(self)).toBe(USERS_ERROR.SELF_ACTION_FORBIDDEN);
      expect(await activeAdmins(C)).toBe(1);
    });

    it('déclencheur : une écriture directe ne retire pas le dernier administrateur', async () => {
      const C = await mkTenant('d');
      const x = (await createIn(C, `${TAG}-dx`, { isAdmin: true })).userId;
      for (const data of [{ isAdmin: false }, { isDisabled: true }]) {
        const error = await outcome(
          runAsTenant(C, () => prisma.appUser.update({ where: { userId: x }, data })),
        );
        expect((error as Error).message).toMatch(/app_user_last_admin/);
      }
      // Une écriture qui ne retire rien n'est pas concernée.
      await runAsTenant(C, () => prisma.appUser.update({ where: { userId: x }, data: { isAdmin: true } }));
      // Un autre administrateur actif dans un AUTRE tenant ne compte pas.
      await createIn(A, `${TAG}-dother`, { isAdmin: true });
      expect(
        await outcome(runAsTenant(C, () => prisma.appUser.update({ where: { userId: x }, data: { isAdmin: false } }))),
      ).toBeInstanceOf(Error);
      expect(await activeAdmins(C)).toBe(1);
    });

    it('deux retraits SIMULTANÉS par le service sur un tenant à deux administrateurs : un seul réussit', async () => {
      for (let round = 0; round < 3; round += 1) {
        const C = await mkTenant(`s${round}`);
        const x = (await createIn(C, `${TAG}-s${round}x`, { isAdmin: true })).userId;
        const y = (await createIn(C, `${TAG}-s${round}y`, { isAdmin: true })).userId;
        // X désactive Y pendant que Y retire la qualité de X.
        const results = await Promise.allSettled([
          runAsTenant(C, () => service.disableUser(actorOf(x), y)),
          runAsTenant(C, () => service.updateUser(actorOf(y), x, { isAdmin: false })),
        ]);
        const ok = results.filter((r) => r.status === 'fulfilled');
        const ko = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
        expect(ok).toHaveLength(1);
        expect(ko).toHaveLength(1);
        expect(ko[0]!.reason).toBeInstanceOf(ConflictException);
        expect(errorCode(ko[0]!.reason)).toBe(USERS_ERROR.LAST_ADMIN);
        expect(await activeAdmins(C)).toBe(1);
      }
    });

    it('deux désactivations SIMULTANÉES par le service, même acteur tiers : un seul réussit', async () => {
      const C = await mkTenant('t');
      const x = (await createIn(C, `${TAG}-tx`, { isAdmin: true })).userId;
      const y = (await createIn(C, `${TAG}-ty`, { isAdmin: true })).userId;
      const results = await Promise.allSettled([
        runAsTenant(C, () => service.disableUser(BOSS, x)),
        runAsTenant(C, () => service.disableUser(BOSS, y)),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect(await activeAdmins(C)).toBe(1);
    });

    it('déclencheur seul : deux transactions directes simultanées, une seule aboutit', async () => {
      const C = await mkTenant('u');
      const x = (await createIn(C, `${TAG}-ux`, { isAdmin: true })).userId;
      const y = (await createIn(C, `${TAG}-uy`, { isAdmin: true })).userId;
      const retire = (userId: number, pause: number) =>
        runAsTenant(C, () =>
          prisma.$transaction(async (tx) => {
            await tx.appUser.update({ where: { userId }, data: { isDisabled: true } });
            await sleep(pause); // garde la transaction ouverte : l'autre attend le verrou
          }),
        );
      const results = await Promise.allSettled([retire(x, 300), retire(y, 300)]);
      const ko = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected');
      expect(ko).toHaveLength(1);
      expect((ko[0]!.reason as Error).message).toMatch(/app_user_last_admin/);
      expect(await activeAdmins(C)).toBe(1);
    });

    it('le service et le déclencheur prennent le MÊME verrou (même clé, même tenant)', async () => {
      const C = await mkTenant('w');
      const x = (await createIn(C, `${TAG}-wx`, { isAdmin: true })).userId;
      await createIn(C, `${TAG}-wy`, { isAdmin: true });
      const lockAsService = (tx: unknown) =>
        (service as unknown as { lockTenantAdmins(t: unknown): Promise<void> }).lockTenantAdmins(tx);
      let released = 0;
      const holder = runAsTenant(C, () =>
        prisma.$transaction(async (tx) => {
          await lockAsService(tx);
          await sleep(600);
          released = Date.now();
        }),
      );
      await sleep(150); // le verrou du service est pris
      await runAsTenant(C, () => prisma.appUser.update({ where: { userId: x }, data: { isDisabled: true } }));
      const doneAt = Date.now();
      await holder;
      // L'écriture directe a attendu la fin de la transaction qui tenait le verrou du service.
      expect(released).toBeGreaterThan(0);
      expect(doneAt).toBeGreaterThanOrEqual(released);
    });

    it('retrait accepté quand un autre administrateur reste actif ; époque de l’appartenance incrémentée', async () => {
      const C = await mkTenant('v');
      const x = (await createIn(C, `${TAG}-vx`, { isAdmin: true })).userId;
      const y = (await createIn(C, `${TAG}-vy`, { isAdmin: true })).userId;
      await runAsTenant(C, () => service.updateUser(actorOf(x), y, { isAdmin: false }));
      expect(await memberRow(C, y)).toMatchObject({ isAdmin: false, sessionEpoch: 1 });
      expect(await activeAdmins(C)).toBe(1);
      // Le journal du tenant porte l'événement.
      const journal = await runAsTenant(C, () =>
        prisma.dataChangeAudit.findMany({ where: { objectRef: `app_user:${y}` }, select: { newValue: true } }),
      );
      expect(journal.map((j) => j.newValue)).toContain('admin:revoked');
    });
  });
});

// Test d'intégration du module des comptes sur une base PostgreSQL JETABLE et MIGRÉE, avec DEUX
// tenants : réinitialisation du mot de passe par lien, conversion d'identifiant (preuve d'adresse),
// modification du nom. Ne s'exécute que si MT_TEST_DATABASE_URL est définie (refus si elle est
// égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont supprimées en fin de
// suite. À lancer en série (`--runInBand`).
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import { BadRequestException, ConflictException, GoneException, HttpException } from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { PrismaService } from '../prisma/prisma.service';
import { FakeEmailService } from './account-integration.helpers';
import { EmailProofService } from './email-proof.service';
import { IdentityService } from './identity.service';
import { PasswordResetService } from './password-reset.service';
import { generateSecureToken } from './secure-token';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Comptes multi-tenant — intégration PostgreSQL'
  : 'Comptes multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-acc-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des comptes' } as const;
const PASSWORD = 'mot-de-passe-actuel-1';
const NEW_PASSWORD = 'nouveau-mot-de-passe-2';

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let mail: FakeEmailService;
  let reset: PasswordResetService;
  let proof: EmailProofService;
  let identity: IdentityService;
  let A: number;
  let B: number;
  let seq = 0;
  let passwordHash: string;

  const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);
  const platform = <T>(fn: () => Promise<T>) => runAsPlatform(fn, unscoped);

  /** Compte + une appartenance par tenant demandé. */
  async function makeAccount(opts: {
    login: string;
    email?: boolean;
    tenants: number[];
    first?: string;
    last?: string;
  }): Promise<{ accountId: number; userIds: number[] }> {
    const { accountId } = await platform(() =>
      prisma.account.create({
        data: {
          login: opts.login,
          email: opts.email ? opts.login : null,
          emailVerifiedAt: opts.email ? new Date() : null,
          passwordHash,
          firstName: opts.first ?? 'Prénom',
          lastName: opts.last ?? 'Nom',
        },
        select: { accountId: true },
      }),
    );
    const userIds: number[] = [];
    for (const tenantId of opts.tenants) {
      const row = await runAsTenant(tenantId, () =>
        prisma.appUser.create({
          data: {
            accountId,
            username: opts.login,
            firstName: opts.first ?? 'Prénom',
            lastName: opts.last ?? 'Nom',
            passwordHash,
          },
          select: { userId: true },
        }),
      );
      userIds.push(row.userId);
    }
    return { accountId, userIds };
  }
  const id = (label: string) => `${TAG}-${label}-${++seq}`;
  const addr = (label: string) => `${id(label)}@exemple.test`;
  const accountRow = (accountId: number) =>
    platform(() => prisma.account.findUniqueOrThrow({ where: { accountId } }));
  const copy = (tenantId: number, userId: number) =>
    runAsTenant(tenantId, () => prisma.appUser.findUniqueOrThrow({ where: { userId } }));
  const tokenRows = (accountId: number, purpose: string) =>
    platform(() => prisma.accountToken.findMany({ where: { accountId, purpose }, orderBy: { accountTokenId: 'asc' } }));
  const sendReset = (accountId: number, to: string) =>
    reset.sendLink({ accountId, tenantName: `${TAG} A`, locale: 'fr' }).then(() => mail.lastTokenFor(to)!);

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    mail = new FakeEmailService();
    const service = prisma as unknown as PrismaService;
    reset = new PasswordResetService(service, mail.asService());
    proof = new EmailProofService(service, mail.asService());
    identity = new IdentityService(service);
    passwordHash = await bcrypt.hash(PASSWORD, 4);
    await platform(async () => {
      A = (await prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } })).tenantId;
      B = (await prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } })).tenantId;
    });
  });

  afterAll(async () => {
    if (!prisma) return;
    await proof?.whenIdle();
    await platform(async () => {
      const ids = [A, B].filter((v): v is number => typeof v === 'number');
      if (ids.length > 0) {
        await prisma.appUser.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }
      await prisma.account.deleteMany({ where: { login: { startsWith: TAG, mode: 'insensitive' } } });
    });
    await prisma.$disconnect();
  });

  describe('réinitialisation du mot de passe', () => {
    it('refuse un compte sans adresse prouvée et n’envoie rien', async () => {
      const { accountId } = await makeAccount({ login: id('libre'), tenants: [A] });
      const error = await outcome(reset.sendLink({ accountId, tenantName: 'X', locale: 'fr' }));
      expect(error).toBeInstanceOf(BadRequestException);
      expect(await tokenRows(accountId, 'password_reset')).toHaveLength(0);
    });

    it('parcours complet sur un compte partagé : jeton à usage unique, mot de passe et sessions', async () => {
      const email = addr('partage');
      const { accountId, userIds } = await makeAccount({ login: email, email: true, tenants: [A, B] });
      const before = await accountRow(accountId);

      const token = await sendReset(accountId, email);
      expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
      // L'envoi n'altère ni le mot de passe ni les sessions.
      const afterSend = await accountRow(accountId);
      expect(afterSend.passwordHash).toBe(before.passwordHash);
      expect(afterSend.sessionEpoch).toBe(before.sessionEpoch);
      // En base : l'empreinte seule, jamais le jeton.
      const rows = await tokenRows(accountId, 'password_reset');
      expect(rows).toHaveLength(1);
      expect(rows[0].tokenHash).not.toContain(token);
      expect(rows[0].targetEmail).toBe(email);

      expect(await reset.inspect(token)).toEqual({ valid: true });
      await reset.confirm(token, NEW_PASSWORD);

      const after = await accountRow(accountId);
      expect(await bcrypt.compare(NEW_PASSWORD, after.passwordHash!)).toBe(true);
      expect(after.mustChangePwd).toBe(false);
      expect(after.sessionEpoch).toBe(before.sessionEpoch + 1);
      // Les deux appartenances restent cohérentes avec le compte.
      for (const [tenantId, userId] of [[A, userIds[0]], [B, userIds[1]]] as const) {
        const m = await copy(tenantId, userId);
        expect(m.passwordHash).toBe(after.passwordHash);
        expect(m.mustChangePwd).toBe(false);
        expect(m.isDisabled).toBe(false);
      }

      // Usage unique.
      expect(await reset.inspect(token)).toEqual({ valid: false });
      expect(await outcome(reset.confirm(token, 'autre-mot-de-passe-3'))).toBeInstanceOf(GoneException);
      expect(await bcrypt.compare(NEW_PASSWORD, (await accountRow(accountId)).passwordHash!)).toBe(true);
    });

    it('un jeton expiré est refusé comme un jeton inconnu', async () => {
      const email = addr('expire');
      const { accountId } = await makeAccount({ login: email, email: true, tenants: [A] });
      const token = await sendReset(accountId, email);
      const day = 24 * 60 * 60 * 1000;
      await platform(() =>
        prisma.accountToken.updateMany({
          where: { accountId },
          data: { createdAt: new Date(Date.now() - 2 * day), expiresAt: new Date(Date.now() - day) },
        }),
      );
      expect(await reset.inspect(token)).toEqual({ valid: false });
      const expired = await outcome(reset.confirm(token, NEW_PASSWORD));
      const unknown = await outcome(reset.confirm(generateSecureToken().token, NEW_PASSWORD));
      expect(expired).toBeInstanceOf(GoneException);
      expect((expired as GoneException).getResponse()).toEqual((unknown as GoneException).getResponse());
      expect(await bcrypt.compare(PASSWORD, (await accountRow(accountId)).passwordHash!)).toBe(true);
    });

    it('un nouveau lien invalide le précédent', async () => {
      const email = addr('relance');
      const { accountId } = await makeAccount({ login: email, email: true, tenants: [A] });
      const first = await sendReset(accountId, email);
      const second = await sendReset(accountId, email);
      expect(await reset.inspect(first)).toEqual({ valid: false });
      expect(await outcome(reset.confirm(first, NEW_PASSWORD))).toBeInstanceOf(GoneException);
      await reset.confirm(second, NEW_PASSWORD);
      expect(await bcrypt.compare(NEW_PASSWORD, (await accountRow(accountId)).passwordHash!)).toBe(true);
    });

    it('un compte désactivé reçoit la même réponse uniforme', async () => {
      const email = addr('desactive');
      const { accountId } = await makeAccount({ login: email, email: true, tenants: [A] });
      const token = await sendReset(accountId, email);
      await platform(() => prisma.account.update({ where: { accountId }, data: { isDisabled: true } }));
      expect(await reset.inspect(token)).toEqual({ valid: false });
      expect(await outcome(reset.confirm(token, NEW_PASSWORD))).toBeInstanceOf(GoneException);
      expect(await bcrypt.compare(PASSWORD, (await accountRow(accountId)).passwordHash!)).toBe(true);
    });

    it('deux confirmations simultanées du même jeton : une seule réussit', async () => {
      const email = addr('course-reset');
      const { accountId } = await makeAccount({ login: email, email: true, tenants: [A] });
      const token = await sendReset(accountId, email);
      const results = await Promise.allSettled([
        reset.confirm(token, NEW_PASSWORD),
        reset.confirm(token, 'second-mot-de-passe-4'),
      ]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const failed = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
      expect(failed.reason).toBeInstanceOf(GoneException);
      // Une seule incrémentation de l'époque de session.
      expect((await accountRow(accountId)).sessionEpoch).toBe(1);
    });
  });

  describe('conversion d’un identifiant libre en adresse prouvée', () => {
    const request = (accountId: number, email: string, currentPassword = PASSWORD) =>
      proof.request(accountId, { email, currentPassword });

    it('succès : l’adresse devient l’identifiant du compte et de ses appartenances', async () => {
      const { accountId, userIds } = await makeAccount({ login: id('conv'), tenants: [A] });
      const target = addr('conv-cible');
      expect(await request(accountId, target)).toEqual({ requested: true });
      await proof.whenIdle();
      expect(mail.countFor(target)).toBe(1);
      const token = mail.lastTokenFor(target)!;
      expect(mail.sent.at(-1)?.link).toMatch(/^\/confirm-email\?token=/);

      // Rien n'a encore changé avant l'ouverture du lien.
      expect((await accountRow(accountId)).email).toBeNull();
      expect(await proof.confirm(token)).toEqual({ confirmed: true });

      const account = await accountRow(accountId);
      expect(account.login).toBe(target);
      expect(account.email).toBe(target);
      expect(account.emailVerifiedAt).not.toBeNull();
      expect((await copy(A, userIds[0])).username).toBe(target);
      // Usage unique.
      expect(await outcome(proof.confirm(token))).toBeInstanceOf(GoneException);
    });

    it('adresse déjà prise : réponse identique, aucun e-mail, aucune fusion', async () => {
      const taken = addr('prise');
      const mixed = `${TAG}-Mixte-${++seq}@Exemple.test`;
      const owner = await makeAccount({ login: taken, email: true, tenants: [B] });
      const ownerFree = await makeAccount({ login: mixed, tenants: [B] });
      const { accountId } = await makeAccount({ login: id('demandeur'), tenants: [A] });
      const free = addr('libre-demande');

      const okAnswer = await request(accountId, free);
      const takenAnswer = await request(accountId, taken);
      const mixedAnswer = await request(accountId, mixed.toLowerCase());
      expect(takenAnswer).toEqual(okAnswer);
      expect(mixedAnswer).toEqual(okAnswer);
      await proof.whenIdle();
      expect(mail.countFor(taken)).toBe(0);
      expect(mail.countFor(mixed.toLowerCase())).toBe(0);
      expect(mail.countFor(free)).toBe(1);
      expect((await accountRow(owner.accountId)).login).toBe(taken);
      expect((await accountRow(ownerFree.accountId)).email).toBeNull();
    });

    it('adresse prise entre la demande et le lien : refus générique, jeton consommé, compte intact', async () => {
      const { accountId, userIds } = await makeAccount({ login: id('tardif'), tenants: [A] });
      const target = addr('tardive');
      await request(accountId, target);
      await proof.whenIdle();
      const token = mail.lastTokenFor(target)!;
      await makeAccount({ login: target, email: true, tenants: [B] });

      const error = await outcome(proof.confirm(token));
      expect(error).toBeInstanceOf(ConflictException);
      const rows = await tokenRows(accountId, 'email_proof');
      expect(rows.every((r) => r.usedAt !== null)).toBe(true);
      const account = await accountRow(accountId);
      expect(account.email).toBeNull();
      expect(account.login).not.toBe(target);
      expect((await copy(A, userIds[0])).username).toBe(account.login);
      // Le lien ne peut plus servir.
      expect(await outcome(proof.confirm(token))).toBeInstanceOf(GoneException);
    });

    it('compte repris dont le login a déjà la forme de l’adresse', async () => {
      const login = addr('repris');
      const { accountId, userIds } = await makeAccount({ login, tenants: [A] });
      await request(accountId, login);
      await proof.whenIdle();
      expect(mail.countFor(login)).toBe(1);
      await proof.confirm(mail.lastTokenFor(login)!);
      const account = await accountRow(accountId);
      expect(account).toMatchObject({ login, email: login });
      expect(account.emailVerifiedAt).not.toBeNull();
      expect((await copy(A, userIds[0])).username).toBe(login);
    });

    it('mot de passe actuel erroné : refus, aucun jeton, aucun e-mail ; blocage après plusieurs échecs', async () => {
      const { accountId } = await makeAccount({ login: id('mdp'), tenants: [A] });
      const target = addr('mdp-cible');
      const error = await outcome(request(accountId, target, 'mauvais-mot-de-passe'));
      expect(error).toBeInstanceOf(BadRequestException);
      await proof.whenIdle();
      expect(mail.countFor(target)).toBe(0);
      expect(await tokenRows(accountId, 'email_proof')).toHaveLength(0);

      for (let i = 0; i < 4; i += 1) await outcome(request(accountId, target, 'mauvais-mot-de-passe'));
      const blocked = await outcome(request(accountId, target));
      expect(blocked).toBeInstanceOf(HttpException);
      expect((blocked as HttpException).getStatus()).toBe(429);
    });

    it('un compte à adresse déjà prouvée ne peut pas relancer la conversion', async () => {
      const email = addr('deja');
      const { accountId } = await makeAccount({ login: email, email: true, tenants: [A] });
      expect(await outcome(request(accountId, addr('autre')))).toBeInstanceOf(BadRequestException);
    });

    it('une nouvelle demande invalide l’ancien lien', async () => {
      const { accountId } = await makeAccount({ login: id('relance-preuve'), tenants: [A] });
      const first = addr('premiere');
      const second = addr('seconde');
      await request(accountId, first);
      await proof.whenIdle();
      await request(accountId, second);
      await proof.whenIdle();
      expect(await outcome(proof.confirm(mail.lastTokenFor(first)!))).toBeInstanceOf(GoneException);
      await proof.confirm(mail.lastTokenFor(second)!);
      expect((await accountRow(accountId)).email).toBe(second);
    });

    it('deux confirmations simultanées du même jeton : une seule réussit', async () => {
      const { accountId } = await makeAccount({ login: id('course-preuve'), tenants: [A] });
      const target = addr('course-cible');
      await request(accountId, target);
      await proof.whenIdle();
      const token = mail.lastTokenFor(target)!;
      const results = await Promise.allSettled([proof.confirm(token), proof.confirm(token)]);
      expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      expect((await accountRow(accountId)).email).toBe(target);
    });
  });

  describe('identité de la personne', () => {
    it('le nom d’un compte à deux appartenances est recopié sur les deux, sans toucher les autres', async () => {
      const email = addr('nom');
      const shared = await makeAccount({ login: email, email: true, tenants: [A, B] });
      const other = await makeAccount({ login: id('autre-nom'), tenants: [A], first: 'Autre', last: 'Personne' });
      // Une appartenance désactivée est recopiée aussi.
      await runAsTenant(B, () =>
        prisma.appUser.update({ where: { userId: shared.userIds[1] }, data: { isDisabled: true } }),
      );

      const result = await identity.updateName(shared.accountId, { firstName: 'Awa', lastName: 'Diallo' });
      expect(result).toEqual({ firstName: 'Awa', lastName: 'Diallo', fullName: 'Awa Diallo' });

      const account = await accountRow(shared.accountId);
      expect(account).toMatchObject({ firstName: 'Awa', lastName: 'Diallo', fullName: 'Awa Diallo' });
      for (const [tenantId, userId] of [[A, shared.userIds[0]], [B, shared.userIds[1]]] as const) {
        expect(await copy(tenantId, userId)).toMatchObject({
          firstName: 'Awa',
          lastName: 'Diallo',
          fullName: 'Awa Diallo',
        });
      }
      expect(await accountRow(other.accountId)).toMatchObject({ firstName: 'Autre', lastName: 'Personne' });
      expect(await copy(A, other.userIds[0])).toMatchObject({ firstName: 'Autre', lastName: 'Personne' });
    });
  });
});

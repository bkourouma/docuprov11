// Test d'intégration des invitations sur une base PostgreSQL JETABLE et MIGRÉE, avec DEUX tenants :
// cycle complet, compte existant rattaché, renvoi, révocation, expiration, usage unique en
// concurrence, isolation entre tenants, réponses indiscernables selon l'existence d'un compte.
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
import type { SendMailInput } from '@archivage/mailer';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  HttpException,
  NotFoundException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { generateSecureToken, hashSecureToken } from '../account/secure-token';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { AuthService, type LoginResult } from '../auth/auth.service';
import type { EmailService } from '../notifications/email.service';
import { PlatformAuditService } from '../platform/platform-audit.service';
import type { PrismaService } from '../prisma/prisma.service';
import { TenantAdminsService } from '../tenants/admin-invitation/tenant-admins.service';
import { createTenantSchema } from '../tenants/provisioning/create-tenant.dto';
import { TenantProvisioningService } from '../tenants/provisioning/tenant-provisioning.service';
import { InvitationAcceptanceService } from './invitation-acceptance.service';
import { InvitationsService } from './invitations.service';
import { TenantAdminInvitationAdapter } from './tenant-admin-invitation.adapter';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Invitations multi-tenant — intégration PostgreSQL'
  : 'Invitations multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-inv-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des invitations' } as const;
const DAY = 24 * 60 * 60 * 1000;
const PASSWORD = 'un-mot-de-passe-long-1';

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let A: number;
  let B: number;
  let adminA: AuthUser;
  let adminB: AuthUser;
  let sent: SendMailInput[];
  let service: InvitationsService;
  let acceptance: InvitationAcceptanceService;
  let adapter: TenantAdminInvitationAdapter;
  let auth: AuthService;
  let seq = 0;

  const addr = (label: string) => `${TAG}-${label}-${++seq}@exemple.test`;
  const asService = (client: unknown) => client as PrismaService;
  const outcome = (p: Promise<unknown>) => p.then(() => null, (e: unknown) => e);
  const body = (e: unknown) => (e as HttpException).getResponse();

  const inTenant = <T>(tenantId: number, admin: AuthUser, fn: () => T) =>
    runAsTenant({ tenantId, userId: admin.userId, accountId: admin.accountId!, isOperator: false }, fn);
  const inA = <T>(fn: () => T) => inTenant(A, adminA, fn);
  const inB = <T>(fn: () => T) => inTenant(B, adminB, fn);

  const tokensSentTo = (to: string): string[] =>
    sent
      .filter((m) => m.to === to)
      .map((m) => /token=([A-Za-z0-9_-]+)/.exec(m.link ?? '')?.[1])
      .filter((t): t is string => t !== undefined);
  /** Dernier jeton envoyé par e-mail (le jeton n'existe nulle part ailleurs). */
  const lastToken = (to: string): string => {
    const token = tokensSentTo(to).at(-1);
    if (!token) throw new Error(`aucun lien envoyé à ${to}`);
    return token;
  };
  const rowOf = (id: number) =>
    runAsPlatform(
      () => prisma.tenantInvitation.findUniqueOrThrow({ where: { tenantInvitationId: id } }),
      unscoped,
    );
  const accountsOf = (email: string) =>
    runAsPlatform(() => prisma.account.findMany({ where: { email } }), unscoped);
  const membership = (tenantId: number, accountId: number) =>
    runAsTenant(tenantId, () => prisma.appUser.findFirst({ where: { accountId } }));
  const expire = (id: number) =>
    runAsPlatform(
      () =>
        prisma.tenantInvitation.update({
          where: { tenantInvitationId: id },
          data: { createdAt: new Date(Date.now() - 3 * DAY), expiresAt: new Date(Date.now() - DAY) },
        }),
      unscoped,
    );
  /** Compte à adresse prouvée, membre de `tenantId` (ou sans appartenance). */
  const provenAccount = async (email: string, tenantId?: number): Promise<number> => {
    const account = await runAsPlatform(
      () =>
        prisma.account.create({
          data: {
            login: email,
            email,
            emailVerifiedAt: new Date(),
            firstName: 'Test',
            lastName: 'Existant',
            passwordHash: 'x',
          },
          select: { accountId: true },
        }),
      unscoped,
    );
    if (tenantId !== undefined) {
      await runAsTenant(tenantId, () =>
        prisma.appUser.create({
          data: { accountId: account.accountId, username: email, firstName: 'Test', lastName: 'Existant' },
        }),
      );
    }
    return account.accountId;
  };
  const asUser = (accountId: number, tokenType: 'tenant' | 'select' | 'platform' = 'select'): AuthUser => ({
    userId: 0,
    username: '',
    isAdmin: false,
    userGroupId: null,
    accountId,
    tokenType,
  });

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    sent = [];
    const email = {
      send: async (input: SendMailInput) => {
        sent.push(input);
        return true;
      },
    } as unknown as EmailService;
    const audit = new AuditService(asService(prisma));
    service = new InvitationsService(asService(prisma), email, audit);
    auth = new AuthService(asService(prisma), new JwtService({ secret: 'secret-de-test' }));
    acceptance = new InvitationAcceptanceService(asService(prisma), auth, audit);
    adapter = new TenantAdminInvitationAdapter(asService(prisma), email);

    await runAsPlatform(async () => {
      A = (await prisma.tenant.create({ data: { name: `${TAG} Alpha`, slug: `${TAG}-a`, locale: 'en' } })).tenantId;
      B = (await prisma.tenant.create({ data: { name: `${TAG} Beta`, slug: `${TAG}-b`, locale: 'fr' } })).tenantId;
    }, unscoped);
    const admin = async (tenantId: number, tag: string): Promise<AuthUser> => {
      const row = await runAsTenant(tenantId, () =>
        prisma.appUser.create({
          data: { username: `${TAG}-adm-${tag}`, firstName: 'Admin', lastName: tag, isAdmin: true },
          select: { userId: true, accountId: true },
        }),
      );
      return {
        userId: row.userId,
        username: `${TAG}-adm-${tag}`,
        fullName: `Admin ${tag}`,
        isAdmin: true,
        userGroupId: null,
        accountId: row.accountId,
        tenantId,
        tokenType: 'tenant',
      };
    };
    adminA = await admin(A, 'a');
    adminB = await admin(B, 'b');
  });

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      const ids = [A, B].filter((id): id is number => typeof id === 'number');
      if (ids.length > 0) {
        await prisma.dataChangeAudit.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.tenantInvitation.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.appUser.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.role.deleteMany({ where: { tenantId: { in: ids } } });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }
      await prisma.account.deleteMany({ where: { login: { startsWith: TAG, mode: 'insensitive' } } });
    }, unscoped);
    await prisma.$disconnect();
  });

  it('cycle complet : invitation, e-mail, consultation, acceptation, connexion, journal', async () => {
    const role = await inA(() => prisma.role.create({ data: { name: `${TAG} lecteur` }, select: { roleId: true } }));
    const email = addr('cycle');
    const res = await inA(() => service.invite(adminA, { email, roleId: role.roleId }));

    // Réponse : ni jeton ni empreinte ; e-mail parti au nom du tenant, dans sa langue (en).
    expect(res).toMatchObject({ email, status: 'pending', roleId: role.roleId, isAdmin: false, emailSent: true });
    const token = lastToken(email);
    expect(JSON.stringify(res)).not.toContain(token);
    expect(Object.keys(res)).not.toContain('tokenHash');
    const mail = sent.at(-1)!;
    expect(mail.title).toContain(`${TAG} Alpha`);
    expect(mail.locale).toBe('en');
    expect(mail.link).toBe(`/accept-invitation?token=${token}`);

    // En base : empreinte seule, 7 jours.
    const row = await rowOf(res.id);
    expect(row.tokenHash).toBe(hashSecureToken(token));
    expect(row.tokenHash).not.toBe(token);
    expect(Math.abs(row.expiresAt.getTime() - (Date.now() + 7 * DAY))).toBeLessThan(60_000);

    // Liste : en attente, sans secret.
    const list = await inA(() => service.list());
    expect(list.find((i) => i.id === res.id)).toMatchObject({ status: 'pending', roleName: `${TAG} lecteur` });
    expect(JSON.stringify(list)).not.toContain(row.tokenHash);

    // Consultation publique.
    expect(await acceptance.inspect({ token })).toMatchObject({
      tenantName: `${TAG} Alpha`,
      email,
      accountExists: false,
    });

    // Acceptation : compte créé, appartenance avec le rôle prévu, session ouverte.
    const session = (await acceptance.acceptNewAccount({
      token,
      firstName: 'Awa',
      lastName: 'Traoré',
      password: PASSWORD,
    })) as Extract<LoginResult, { accessToken: string; tenant: unknown }>;
    expect(session.tenant.tenantId).toBe(A);
    const [account] = await accountsOf(email);
    expect(account).toMatchObject({ login: email, firstName: 'Awa', mustChangePwd: false, locale: 'en' });
    expect(account!.emailVerifiedAt).not.toBeNull();
    expect(await membership(A, account!.accountId)).toMatchObject({
      roleId: role.roleId,
      isAdmin: false,
      username: email,
      isDisabled: false,
    });
    expect(await rowOf(res.id)).toMatchObject({ status: 'accepted', acceptedAccountId: account!.accountId });

    // Le jeton est consommé : même réponse qu'un jeton inconnu.
    const reuse = await outcome(acceptance.inspect({ token }));
    const unknown = await outcome(acceptance.inspect({ token: generateSecureToken().token }));
    expect(reuse).toBeInstanceOf(GoneException);
    expect(body(reuse)).toEqual(body(unknown));

    // Connexion ultérieure par l'adresse.
    expect(await auth.login(email, PASSWORD)).toMatchObject({ tenant: { tenantId: A } });

    // Journal du tenant : émission puis acceptation, sans secret.
    const events = await inA(() =>
      prisma.dataChangeAudit.findMany({
        where: { objectRef: `tenant_invitation:${res.id}` },
        select: { newValue: true },
      }),
    );
    expect(events.map((e) => e.newValue).sort()).toEqual(['accepted', 'invited']);
  });

  it('un lien invalide, quelle qu’en soit la raison, donne la même réponse 410', async () => {
    const make = async () => {
      const email = addr('inval');
      const inv = await inA(() => service.invite(adminA, { email }));
      return { id: inv.id, token: lastToken(email) };
    };
    const expired = await make();
    await expire(expired.id);
    const revoked = await make();
    await inA(() => service.revoke(adminA, revoked.id));
    const tokens = ['', 'pas-un-jeton', 'x'.repeat(43), generateSecureToken().token, expired.token, revoked.token];
    const responses: string[] = [];
    for (const token of tokens) {
      const inspected = await outcome(acceptance.inspect({ token }));
      const accepted = await outcome(
        acceptance.acceptNewAccount({ token, firstName: 'A', lastName: 'B', password: PASSWORD }),
      );
      const joined = await outcome(acceptance.acceptAuthenticated(asUser(adminA.accountId!), { token }));
      for (const e of [inspected, accepted, joined]) {
        expect(e).toBeInstanceOf(GoneException);
        responses.push(JSON.stringify(body(e)));
      }
    }
    expect(new Set(responses).size).toBe(1);
  });

  it('expiration : l’invitation échue s’affiche « expired » et n’est plus acceptable ; elle ne bloque pas une nouvelle', async () => {
    const email = addr('exp');
    const inv = await inA(() => service.invite(adminA, { email }));
    const token = lastToken(email);
    await expire(inv.id);
    expect((await inA(() => service.list())).find((i) => i.id === inv.id)?.status).toBe('expired');
    expect(await outcome(acceptance.inspect({ token }))).toBeInstanceOf(GoneException);

    const again = await inA(() => service.invite(adminA, { email }));
    expect(again.id).not.toBe(inv.id);
    expect((await rowOf(inv.id)).status).toBe('expired');
    expect((await rowOf(again.id)).status).toBe('pending');
  });

  it('invitation déjà en attente : refus clair ; adresse déjà membre : refus « déjà membre »', async () => {
    const email = addr('dup');
    await inA(() => service.invite(adminA, { email }));
    const pending = await outcome(inA(() => service.invite(adminA, { email })));
    expect(pending).toBeInstanceOf(ConflictException);
    expect(body(pending)).toMatchObject({ code: 'INVITATION_PENDING' });

    // Membre de A par adresse PROUVÉE, même désactivé.
    const memberEmail = addr('member');
    const accountId = await provenAccount(memberEmail, A);
    const member = await outcome(inA(() => service.invite(adminA, { email: memberEmail })));
    expect(body(member)).toMatchObject({ code: 'ALREADY_MEMBER' });
    await runAsTenant(A, () => prisma.appUser.updateMany({ where: { accountId }, data: { isDisabled: true } }));
    const disabled = await outcome(inA(() => service.invite(adminA, { email: memberEmail })));
    expect(body(disabled)).toMatchObject({ code: 'ALREADY_MEMBER' });

    // Une adresse de CONTACT non prouvée ne compte pas (FR-054).
    const contact = addr('contact');
    await runAsTenant(A, () =>
      prisma.appUser.create({
        data: { username: addr('legacy'), firstName: 'Ancien', lastName: 'Compte', email: contact },
      }),
    );
    expect(await inA(() => service.invite(adminA, { email: contact }))).toMatchObject({ status: 'pending' });
  });

  it('inviter un administrateur exige d’être administrateur ; un rôle d’un autre tenant est introuvable', async () => {
    const notAdmin = { ...adminA, isAdmin: false };
    const refused = await outcome(inA(() => service.invite(notAdmin, { email: addr('adm'), isAdmin: true })));
    expect(refused).toBeInstanceOf(ForbiddenException);

    const roleB = await inB(() => prisma.role.create({ data: { name: `${TAG} role-b` }, select: { roleId: true } }));
    const wrongRole = await outcome(inA(() => service.invite(adminA, { email: addr('rb'), roleId: roleB.roleId })));
    const noRole = await outcome(inA(() => service.invite(adminA, { email: addr('rn'), roleId: 987654321 })));
    expect(wrongRole).toBeInstanceOf(NotFoundException);
    expect(body(wrongRole)).toEqual(body(noRole));
  });

  it('renvoi : même ligne, nouveau jeton, nouvelle échéance, ancien lien mort aussitôt', async () => {
    const email = addr('resend');
    const inv = await inA(() => service.invite(adminA, { email }));
    const oldToken = lastToken(email);
    const before = await rowOf(inv.id);

    const res = await inA(() => service.resend(adminA, inv.id));
    const newToken = lastToken(email);
    expect(res).toMatchObject({ id: inv.id, status: 'pending', emailSent: true });
    expect(newToken).not.toBe(oldToken);
    const after = await rowOf(inv.id);
    expect(after.tokenHash).toBe(hashSecureToken(newToken));
    expect(after.expiresAt.getTime()).toBeGreaterThanOrEqual(before.expiresAt.getTime());
    expect(await outcome(acceptance.inspect({ token: oldToken }))).toBeInstanceOf(GoneException);
    expect(await acceptance.inspect({ token: newToken })).toMatchObject({ email });

    // Renvoi d'une invitation échue : elle redevient valable.
    await expire(inv.id);
    await inA(() => service.resend(adminA, inv.id));
    expect(await acceptance.inspect({ token: lastToken(email) })).toMatchObject({ email });
  });

  it('révocation : lien invalidé aussitôt, idempotente, renvoi refusé ensuite', async () => {
    const email = addr('revoke');
    const inv = await inA(() => service.invite(adminA, { email }));
    const token = lastToken(email);
    expect(await inA(() => service.revoke(adminA, inv.id))).toMatchObject({ status: 'revoked' });
    expect(await outcome(acceptance.inspect({ token }))).toBeInstanceOf(GoneException);
    expect(await inA(() => service.revoke(adminA, inv.id))).toMatchObject({ status: 'revoked' });
    const resend = await outcome(inA(() => service.resend(adminA, inv.id)));
    expect(body(resend)).toMatchObject({ code: 'INVITATION_CLOSED' });
    // Une adresse dont l'invitation a été révoquée peut être réinvitée.
    expect(await inA(() => service.invite(adminA, { email }))).toMatchObject({ status: 'pending' });
  });

  it('deux acceptations simultanées du même lien : une seule aboutit', async () => {
    const email = addr('race');
    await inA(() => service.invite(adminA, { email }));
    const token = lastToken(email);
    const attempt = (password: string) =>
      acceptance.acceptNewAccount({ token, firstName: 'Course', lastName: 'Test', password });
    const results = await Promise.allSettled([attempt(`${PASSWORD}-1`), attempt(`${PASSWORD}-2`)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const failure = results.find((r) => r.status === 'rejected') as PromiseRejectedResult;
    expect(failure.reason).toBeInstanceOf(GoneException);
    const accounts = await accountsOf(email);
    expect(accounts).toHaveLength(1);
    expect(await membership(A, accounts[0]!.accountId)).not.toBeNull();
  });

  describe('compte existant', () => {
    it('est rattaché sans second compte ; une autre adresse ou une adresse non prouvée est refusée', async () => {
      const email = addr('exist');
      const accountId = await provenAccount(email, B);
      const inv = await inA(() => service.invite(adminA, { email }));
      const token = lastToken(email);

      expect(await acceptance.inspect({ token })).toMatchObject({ accountExists: true });
      // Création d'un nouveau compte refusée, jeton intact.
      const create = await outcome(
        acceptance.acceptNewAccount({ token, firstName: 'A', lastName: 'B', password: PASSWORD }),
      );
      expect(body(create)).toMatchObject({ code: 'ACCOUNT_EXISTS' });
      expect((await rowOf(inv.id)).status).toBe('pending');

      // Compte connecté sous une AUTRE adresse prouvée.
      const other = await provenAccount(addr('other'));
      const mismatch = await outcome(acceptance.acceptAuthenticated(asUser(other), { token }));
      expect(mismatch).toBeInstanceOf(ForbiddenException);
      // Compte dont l'adresse n'est qu'un contact non prouvé.
      const loose = await runAsTenant(B, () =>
        prisma.appUser.create({
          data: { username: addr('loose'), firstName: 'Contact', lastName: 'Seul', email },
          select: { accountId: true },
        }),
      );
      const unproven = await outcome(acceptance.acceptAuthenticated(asUser(loose.accountId), { token }));
      expect(unproven).toBeInstanceOf(ForbiddenException);
      expect(body(unproven)).toEqual(body(mismatch));
      expect((await rowOf(inv.id)).status).toBe('pending');

      // Un jeton de plateforme n'accepte jamais.
      const platform = await outcome(acceptance.acceptAuthenticated(asUser(accountId, 'platform'), { token }));
      expect(platform).not.toBeNull();
      expect((await rowOf(inv.id)).status).toBe('pending');

      // Le bon compte rejoint le tenant.
      const joined = await acceptance.acceptAuthenticated(asUser(accountId), { token });
      expect(joined).toMatchObject({ joined: true, tenant: { tenantId: A } });
      expect(await accountsOf(email)).toHaveLength(1);
      expect(await membership(A, accountId)).toMatchObject({ isDisabled: false, username: email });
      expect(await membership(B, accountId)).not.toBeNull();
      expect(await rowOf(inv.id)).toMatchObject({ status: 'accepted', acceptedAccountId: accountId });
    });

    it('déjà membre (même désactivé) : 409 et le lien reste valable', async () => {
      const email = addr('already');
      const accountId = await provenAccount(email, A);
      await runAsTenant(A, () => prisma.appUser.updateMany({ where: { accountId }, data: { isDisabled: true } }));
      const { token, tokenHash } = generateSecureToken();
      const inv = await runAsPlatform(
        () =>
          prisma.tenantInvitation.create({
            data: {
              tenantId: A,
              email,
              tokenHash,
              invitedByAccountId: adminA.accountId,
              expiresAt: new Date(Date.now() + DAY),
            },
          }),
        unscoped,
      );
      const res = await outcome(acceptance.acceptAuthenticated(asUser(accountId), { token }));
      expect(res).toBeInstanceOf(ConflictException);
      expect(body(res)).toMatchObject({ code: 'ALREADY_MEMBER' });
      expect((await rowOf(inv.tenantInvitationId)).status).toBe('pending');
    });
  });

  it('même adresse invitée par deux tenants : deux invitations, un seul compte', async () => {
    const email = addr('both');
    const ia = await inA(() => service.invite(adminA, { email }));
    const ib = await inB(() => service.invite(adminB, { email }));
    expect(ia.id).not.toBe(ib.id);
    const [tokenA, tokenB] = tokensSentTo(email) as [string, string];

    await acceptance.acceptNewAccount({ token: tokenA, firstName: 'Duo', lastName: 'Tenant', password: PASSWORD });
    const second = await outcome(
      acceptance.acceptNewAccount({ token: tokenB, firstName: 'Duo', lastName: 'Tenant', password: PASSWORD }),
    );
    expect(body(second)).toMatchObject({ code: 'ACCOUNT_EXISTS' });
    const [account] = await accountsOf(email);
    await acceptance.acceptAuthenticated(asUser(account!.accountId), { token: tokenB });

    expect(await accountsOf(email)).toHaveLength(1);
    expect(await membership(A, account!.accountId)).not.toBeNull();
    expect(await membership(B, account!.accountId)).not.toBeNull();
    // Avec deux tenants accessibles, la connexion demande le choix.
    expect(await auth.login(email, PASSWORD)).toMatchObject({ selectionRequired: true });
  });

  it('isolation : un tenant ne liste, ne renvoie ni ne révoque l’invitation d’un autre (404 identique)', async () => {
    const email = addr('iso');
    const invB = await inB(() => service.invite(adminB, { email }));
    const before = await rowOf(invB.id);

    expect((await inA(() => service.list({ scope: 'all' }))).map((i) => i.id)).not.toContain(invB.id);
    const missing = await outcome(inA(() => service.resend(adminA, 987654321)));
    const resend = await outcome(inA(() => service.resend(adminA, invB.id)));
    const revoke = await outcome(inA(() => service.revoke(adminA, invB.id)));
    for (const e of [resend, revoke]) {
      expect(e).toBeInstanceOf(NotFoundException);
      expect(body(e)).toEqual(body(missing));
    }
    const after = await rowOf(invB.id);
    expect(after.status).toBe('pending');
    expect(after.tokenHash).toBe(before.tokenHash);
    expect((await inB(() => service.list())).map((i) => i.id)).toContain(invB.id);
  });

  it('inviter une adresse qui a un compte ailleurs donne la même réponse et les mêmes requêtes qu’une adresse inconnue', async () => {
    const known = addr('known');
    await provenAccount(known, B);
    const unknown = addr('unknown');

    /** Service dont le client journalise chaque appel de modèle (la suite d'appels doit être identique). */
    const spied = (): { service: InvitationsService; log: string[] } => {
      const log: string[] = [];
      const proxy = new Proxy(prisma as object, {
        get(target, prop, receiver) {
          const value = Reflect.get(target, prop, receiver) as unknown;
          if (typeof prop !== 'string') return value;
          if (prop === '$queryRaw' || prop === '$transaction') {
            return (...args: unknown[]) => {
              log.push(prop);
              return (value as (...a: unknown[]) => unknown).apply(target, args);
            };
          }
          if (!prop.startsWith('$') && value && typeof value === 'object') {
            return new Proxy(value, {
              get(model, method) {
                const fn = Reflect.get(model, method) as unknown;
                if (typeof fn !== 'function') return fn;
                return (...args: unknown[]) => {
                  log.push(`${prop}.${String(method)}`);
                  return (fn as (...a: unknown[]) => unknown).apply(model, args);
                };
              },
            });
          }
          return value;
        },
      });
      const emailStub = {
        send: async (m: SendMailInput) => {
          sent.push(m);
          return true;
        },
      } as unknown as EmailService;
      return {
        service: new InvitationsService(asService(proxy), emailStub, new AuditService(asService(proxy))),
        log,
      };
    };

    const shapes: unknown[] = [];
    const logs: string[][] = [];
    for (const email of [known, unknown]) {
      const { service: s, log } = spied();
      const res = await inA(() => s.invite(adminA, { email }));
      logs.push(log);
      const { id: _id, email: _email, expiresAt: _exp, createdAt: _created, ...shape } = res;
      shapes.push(shape);
    }
    expect(shapes[0]).toEqual(shapes[1]);
    expect(logs[0]).toEqual(logs[1]);
    expect(logs[0]!.length).toBeGreaterThan(3);
    // Les e-mails sont les mêmes au jeton et à l'adresse près.
    const strip = (to: string) => {
      const mail = sent.filter((m) => m.to === to).at(-1)!;
      const { to: _to, link: _link, ...rest } = mail;
      return rest;
    };
    expect(strip(known)).toEqual(strip(unknown));
  });

  it('invitation de dépannage (support_admin) : acceptée par les mêmes routes, non renvoyée par l’administrateur du tenant', async () => {
    const email = addr('support');
    const { token, tokenHash } = generateSecureToken();
    const inv = await runAsPlatform(
      () =>
        prisma.tenantInvitation.create({
          data: {
            tenantId: A,
            email,
            tokenHash,
            kind: 'support_admin',
            isAdmin: true,
            supportConsentRef: `${TAG}-accord`,
            expiresAt: new Date(Date.now() + DAY),
          },
        }),
      unscoped,
    );
    const resend = await outcome(inA(() => service.resend(adminA, inv.tenantInvitationId)));
    expect(resend).toBeInstanceOf(ConflictException);

    await acceptance.acceptNewAccount({ token, firstName: 'Aide', lastName: 'Support', password: PASSWORD });
    const [account] = await accountsOf(email);
    expect(await membership(A, account!.accountId)).toMatchObject({ isAdmin: true });
  });

  it('tenant suspendu : 410 uniforme tant qu’il l’est', async () => {
    const email = addr('susp');
    const inv = await inB(() => service.invite(adminB, { email }));
    const token = lastToken(email);
    await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: B }, data: { status: 'suspended' } }), unscoped);
    try {
      const reasons = await Promise.all([
        outcome(acceptance.inspect({ token })),
        outcome(acceptance.acceptNewAccount({ token, firstName: 'A', lastName: 'B', password: PASSWORD })),
      ]);
      for (const e of reasons) expect(e).toBeInstanceOf(GoneException);
      expect((await rowOf(inv.id)).status).toBe('pending');
    } finally {
      await runAsPlatform(() => prisma.tenant.update({ where: { tenantId: B }, data: { status: 'active' } }), unscoped);
    }
    expect(await acceptance.inspect({ token })).toMatchObject({ email });
  });

  it('rôle disparu avant l’acceptation : appartenance sans rôle, administrateur selon l’invitation', async () => {
    const role = await inA(() => prisma.role.create({ data: { name: `${TAG} ephemere` }, select: { roleId: true } }));
    const email = addr('norole');
    await inA(() => service.invite(adminA, { email, roleId: role.roleId, isAdmin: true }));
    await inA(() => prisma.role.delete({ where: { roleId: role.roleId } }));
    await acceptance.acceptNewAccount({
      token: lastToken(email),
      firstName: 'Sans',
      lastName: 'Rôle',
      password: PASSWORD,
    });
    const [account] = await accountsOf(email);
    expect(await membership(A, account!.accountId)).toMatchObject({ roleId: null, isAdmin: true });
  });

  it('identifiant déjà pris par un ancien compte (même casse ou non) : 409 générique, lien intact', async () => {
    const email = addr('legacy');
    // Compte repris : identifiant libre de la forme de l'adresse, sans preuve, dans l'autre tenant.
    await runAsTenant(B, () =>
      prisma.appUser.create({ data: { username: email.toUpperCase(), firstName: 'Ancien', lastName: 'Compte' } }),
    );
    const inv = await inA(() => service.invite(adminA, { email }));
    const res = await outcome(
      acceptance.acceptNewAccount({
        token: lastToken(email),
        firstName: 'Nouveau',
        lastName: 'Venu',
        password: PASSWORD,
      }),
    );
    expect(res).toBeInstanceOf(ConflictException);
    expect(body(res)).toMatchObject({ code: 'IDENTIFIER_UNAVAILABLE' });
    expect((await rowOf(inv.id)).status).toBe('pending');
    expect(await accountsOf(email)).toHaveLength(0);
  });

  it('le jeton n’apparaît ni dans la réponse du renvoi ni dans la liste', async () => {
    const email = addr('secret');
    const inv = await inA(() => service.invite(adminA, { email }));
    const resent = await inA(() => service.resend(adminA, inv.id));
    const token = lastToken(email);
    const serialized = JSON.stringify([resent, await inA(() => service.list({ scope: 'all' }))]);
    expect(serialized).not.toContain(token);
    expect(serialized).not.toContain(hashSecureToken(token));
  });

  it('renvoyer ou révoquer une invitation d’administrateur exige d’être administrateur', async () => {
    const notAdmin = { ...adminA, isAdmin: false };
    const adminInvite = await inA(() => service.invite(adminA, { email: addr('radm'), isAdmin: true }));
    const plainInvite = await inA(() => service.invite(adminA, { email: addr('rplain') }));

    expect(await outcome(inA(() => service.resend(notAdmin, adminInvite.id)))).toBeInstanceOf(ForbiddenException);
    expect(await outcome(inA(() => service.revoke(notAdmin, adminInvite.id)))).toBeInstanceOf(ForbiddenException);
    expect((await rowOf(adminInvite.id)).status).toBe('pending');

    // Une invitation ordinaire reste gérable par un détenteur du menu.
    expect(await outcome(inA(() => service.resend(notAdmin, plainInvite.id)))).toBeNull();
    expect(await outcome(inA(() => service.revoke(notAdmin, plainInvite.id)))).toBeNull();
    // L'administrateur peut gérer l'invitation d'administrateur.
    expect(await outcome(inA(() => service.revoke(adminA, adminInvite.id)))).toBeNull();
    expect((await rowOf(adminInvite.id)).status).toBe('revoked');
  });

  it('rôle système : émission, renvoi et révocation réservés à un administrateur', async () => {
    const role = await inA(() =>
      prisma.role.create({ data: { name: `${TAG} systeme`, isSystem: true }, select: { roleId: true } }),
    );
    const notAdmin = { ...adminA, isAdmin: false };
    const refused = await outcome(inA(() => service.invite(notAdmin, { email: addr('sys'), roleId: role.roleId })));
    expect(refused).toBeInstanceOf(ForbiddenException);
    expect(body(refused)).toMatchObject({ code: 'ADMIN_REQUIRED' });

    const inv = await inA(() => service.invite(adminA, { email: addr('sys'), roleId: role.roleId }));
    const before = await rowOf(inv.id);
    for (const attempt of [() => service.resend(notAdmin, inv.id), () => service.revoke(notAdmin, inv.id)]) {
      expect(body(await outcome(inA(attempt)))).toMatchObject({ code: 'ADMIN_REQUIRED' });
    }
    expect(await rowOf(inv.id)).toEqual(before);
    expect(await inA(() => service.resend(adminA, inv.id))).toMatchObject({ status: 'pending' });
  });

  it('acceptation : l’émetteur est toujours habilité, sinon 410 et l’invitation reste en attente ; un renvoi la rétablit', async () => {
    const role = await inA(() =>
      prisma.role.create({ data: { name: `${TAG} systeme 2`, isSystem: true }, select: { roleId: true } }),
    );
    const issuerRow = await inA(() =>
      prisma.appUser.create({
        data: { username: `${TAG}-emetteur`, firstName: 'Ancien', lastName: 'Admin', isAdmin: true },
        select: { userId: true, accountId: true },
      }),
    );
    const issuer: AuthUser = { ...adminA, userId: issuerRow.userId, accountId: issuerRow.accountId, username: `${TAG}-emetteur` };
    const setIssuer = (data: { isAdmin?: boolean; isDisabled?: boolean }) =>
      inA(() => prisma.appUser.update({ where: { userId: issuer.userId }, data, select: { userId: true } }));

    const plainEmail = addr('leg-plain');
    const systemEmail = addr('leg-system');
    const plain = await inA(() => service.invite(issuer, { email: plainEmail }));
    const system = await inA(() => service.invite(issuer, { email: systemEmail, roleId: role.roleId }));
    const accountId = await provenAccount(systemEmail);
    const unknown = await outcome(acceptance.inspect({ token: generateSecureToken().token }));
    const acceptNew = (email: string) =>
      acceptance.acceptNewAccount({ token: lastToken(email), firstName: 'Awa', lastName: 'Test', password: PASSWORD });

    // Plus administrateur : l'invitation ordinaire vaut toujours, pas celle à rôle système.
    await setIssuer({ isAdmin: false });
    expect(await acceptance.inspect({ token: lastToken(plainEmail) })).toMatchObject({ email: plainEmail });
    const joined = await outcome(acceptance.acceptAuthenticated(asUser(accountId), { token: lastToken(systemEmail) }));
    expect(joined).toBeInstanceOf(GoneException);
    expect(body(joined)).toEqual(body(unknown));
    expect((await rowOf(system.id)).status).toBe('pending');
    expect(await membership(A, accountId)).toBeNull();

    // Appartenance désactivée : l'invitation ordinaire ne vaut plus.
    await setIssuer({ isDisabled: true });
    expect(body(await outcome(acceptNew(plainEmail)))).toEqual(body(unknown));
    expect((await rowOf(plain.id)).status).toBe('pending');
    expect(await accountsOf(plainEmail)).toHaveLength(0);

    // Renvoyées par un administrateur en poste : il devient l'émetteur.
    await inA(() => service.resend(adminA, plain.id));
    await inA(() => service.resend(adminA, system.id));
    expect((await rowOf(plain.id)).invitedByAccountId).toBe(adminA.accountId);
    await acceptNew(plainEmail);
    await acceptance.acceptAuthenticated(asUser(accountId), { token: lastToken(systemEmail) });
    expect(await membership(A, accountId)).toMatchObject({ roleId: role.roleId });
  });

  it('un compte exploitant n’entre dans aucun tenant par une invitation (réponse identique à une adresse différente)', async () => {
    const email = addr('oper');
    const accountId = await provenAccount(email);
    await runAsPlatform(
      () => prisma.account.update({ where: { accountId }, data: { isOperator: true } }),
      unscoped,
    );
    const inv = await inA(() => service.invite(adminA, { email }));
    const token = lastToken(email);

    const refused = await outcome(acceptance.acceptAuthenticated(asUser(accountId), { token }));
    const other = await provenAccount(addr('oper-other'));
    const mismatch = await outcome(acceptance.acceptAuthenticated(asUser(other), { token }));
    expect(refused).toBeInstanceOf(ForbiddenException);
    expect(body(refused)).toEqual(body(mismatch));
    expect((await rowOf(inv.id)).status).toBe('pending');
    expect(await membership(A, accountId)).toBeNull();
  });

  describe('adaptateur du port d’invitation d’un administrateur de tenant', () => {
    const operatorId = 1;

    it('invitation du premier administrateur : lien /accept-invitation, rotation du jeton, acceptation', async () => {
      const email = addr('first');
      const first = await runAsPlatform(
        async () => (await adapter.prepare({ tenantId: A, email, roleId: null, kind: 'member', invitedByAccountId: operatorId })),
        { reason: 'test' },
      );
      expect(await first.deliver()).toBe(true);
      const firstToken = lastToken(email);
      expect(sent.at(-1)?.link).toMatch(/^\/accept-invitation\?token=/);
      expect(await rowOf(first.invitationId)).toMatchObject({ kind: 'member', isAdmin: true, status: 'pending' });

      // Même adresse : l'invitation en attente est réutilisée, l'ancien lien meurt.
      const again = await runAsPlatform(
        () => adapter.prepare({ tenantId: A, email, roleId: null, kind: 'member', invitedByAccountId: operatorId }),
        { reason: 'test' },
      );
      expect(again.invitationId).toBe(first.invitationId);
      await again.deliver();
      // Trace écrite par la console dans la même transaction que l'invitation.
      await runAsPlatform(
        () =>
          prisma.platformAudit.create({
            data: {
              actorAccountId: operatorId,
              action: 'tenant.admin_invite',
              objectType: 'tenant_invitation',
              objectId: String(again.invitationId),
              tenantId: A,
            },
          }),
        unscoped,
      );
      expect(lastToken(email)).not.toBe(firstToken);
      expect(await outcome(acceptance.inspect({ token: firstToken }))).toBeInstanceOf(GoneException);

      await acceptance.acceptNewAccount({ token: lastToken(email), firstName: 'Premier', lastName: 'Admin', password: PASSWORD });
      const [account] = await accountsOf(email);
      expect(await membership(A, account!.accountId)).toMatchObject({ isAdmin: true });
    });

    it('premier administrateur par la console : acceptable après création, puis après une nouvelle émission, même si l’exploitant a changé', async () => {
      const audit = new PlatformAuditService(asService(prisma));
      const provisioning = new TenantProvisioningService(asService(prisma), audit, adapter);
      const admins = new TenantAdminsService(asService(prisma), audit, adapter, {
        sendInvitation: async () => true,
        notifyContact: async () => true,
      });
      const operator = { accountId: await provenAccount(addr('console')), label: 'Exploitant' };
      const created: number[] = [];
      const open = async (label: string) => {
        const email = addr(label);
        const slug = `${TAG}-${label}`;
        const { tenantId } = await provisioning.create(
          createTenantSchema.parse({ name: `${TAG} ${label}`, slug, firstAdmin: { mode: 'invitation', name: 'Awa Test', email } }),
          operator,
        );
        created.push(tenantId);
        return { tenantId, email };
      };
      const accept = async (tenantId: number, email: string) => {
        await acceptance.acceptNewAccount({ token: lastToken(email), firstName: 'Awa', lastName: 'Test', password: PASSWORD });
        const [account] = await accountsOf(email);
        expect(await membership(tenantId, account!.accountId)).toMatchObject({ isAdmin: true });
      };
      try {
        // Le compte émetteur n'a pas (ou plus) la qualité d'exploitant : le journal fait foi.
        const first = await open('ouverture');
        await accept(first.tenantId, first.email);

        const second = await open('reprise');
        const other = addr('reprise-bis');
        await admins.inviteAdmin(second.tenantId, { email: other }, operator);
        await accept(second.tenantId, other);
        // Renvoi par la console : l'invitation d'origine reste acceptable.
        const pending = (await admins.listPendingInvitations(second.tenantId)).find((i) => i.email === second.email)!;
        await admins.resendInvitation(second.tenantId, pending.invitationId, operator);
        await accept(second.tenantId, second.email);
      } finally {
        // Base jetable : jeu de départ et journal en ajout seul supprimés sans contraintes ni déclencheurs.
        await runAsPlatform(
          () =>
            prisma.$transaction(async (tx) => {
              await tx.$executeRawUnsafe(`SET LOCAL session_replication_role = replica`);
              const tables = await tx.$queryRawUnsafe<{ table_name: string }[]>(
                `SELECT c.table_name FROM information_schema.columns c JOIN information_schema.tables t USING (table_schema, table_name)
                  WHERE table_schema = 'public' AND column_name = 'tenant_id' AND table_type = 'BASE TABLE'`,
              );
              for (const { table_name } of tables) {
                await tx.$executeRawUnsafe(`DELETE FROM "${table_name}" WHERE tenant_id = ANY($1::int[])`, created);
              }
            }),
          unscoped,
        );
      }
    }, 60_000);

    it('renvoi d’une invitation dont l’émetteur n’est plus habilité : 409 sans rien changer ; une nouvelle émission ou un administrateur la rétablit', async () => {
      const issuerRow = await inA(() =>
        prisma.appUser.create({
          data: { username: `${TAG}-emetteur-console`, firstName: 'Ancien', lastName: 'Admin', isAdmin: true },
          select: { userId: true, accountId: true },
        }),
      );
      const issuer: AuthUser = { ...adminA, userId: issuerRow.userId, accountId: issuerRow.accountId, username: `${TAG}-emetteur-console` };
      const reissued = addr('reissue-console');
      const replaced = addr('reissue-admin');
      const first = await inA(() => service.invite(issuer, { email: reissued }));
      const other = await inA(() => service.invite(issuer, { email: replaced }));
      await inA(() => prisma.appUser.update({ where: { userId: issuer.userId }, data: { isDisabled: true }, select: { userId: true } }));

      const before = await rowOf(first.id);
      const mails = sent.length;
      const refused = await outcome(adapter.resend(A, first.id, operatorId));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(body(refused)).toMatchObject({ code: 'INVITATION_REISSUE_REQUIRED' });
      expect(await rowOf(first.id)).toEqual(before);
      expect(sent).toHaveLength(mails);

      // Nouvelle émission par la console : même ligne, trace de la plateforme, lien acceptable.
      const prepared = await runAsPlatform(
        () => adapter.prepare({ tenantId: A, email: reissued, roleId: null, kind: 'member', invitedByAccountId: operatorId }),
        { reason: 'test' },
      );
      expect(prepared.invitationId).toBe(first.id);
      await runAsPlatform(
        () =>
          prisma.platformAudit.create({
            data: {
              actorAccountId: operatorId,
              action: 'tenant.admin_invite',
              objectType: 'tenant_invitation',
              objectId: String(prepared.invitationId),
              tenantId: A,
            },
          }),
        unscoped,
      );
      await prepared.deliver();
      expect(await acceptance.inspect({ token: lastToken(reissued) })).toMatchObject({ email: reissued });

      // Renvoi par un administrateur de l'organisation : il devient l'émetteur, la console peut renvoyer.
      await inA(() => service.resend(adminA, other.id));
      const resent = await adapter.resend(A, other.id, operatorId);
      await resent.deliver();
      expect(await acceptance.inspect({ token: lastToken(replaced) })).toMatchObject({ email: replaced });
      expect((await rowOf(other.id)).invitedByAccountId).toBe(adminA.accountId);
    });

    it('invitation de dépannage : l’accord écrit est obligatoire ; renvoi, révocation et 404 d’un autre tenant', async () => {
      const email = addr('sup');
      const refused = await outcome(
        adapter.prepare({ tenantId: A, email, roleId: null, kind: 'support_admin', invitedByAccountId: operatorId }),
      );
      expect(refused).toBeInstanceOf(Error);

      const prepared = await runAsPlatform(
        () =>
          adapter.prepare({
            tenantId: A,
            email,
            roleId: null,
            kind: 'support_admin',
            supportConsentRef: `${TAG}-accord`,
            invitedByAccountId: operatorId,
          }),
        { reason: 'test' },
      );
      await prepared.deliver();
      const oldToken = lastToken(email);
      expect(await rowOf(prepared.invitationId)).toMatchObject({ kind: 'support_admin', supportConsentRef: `${TAG}-accord` });

      // Un autre tenant ne voit ni ne renvoie ni ne révoque cette invitation.
      expect(await outcome(adapter.resend(B, prepared.invitationId, operatorId))).toBeInstanceOf(NotFoundException);
      expect(await outcome(adapter.revoke(B, prepared.invitationId, operatorId))).toBeInstanceOf(NotFoundException);

      const resent = await adapter.resend(A, prepared.invitationId, operatorId);
      await resent.deliver();
      expect(lastToken(email)).not.toBe(oldToken);
      expect(await outcome(acceptance.inspect({ token: oldToken }))).toBeInstanceOf(GoneException);

      await adapter.revoke(A, prepared.invitationId, operatorId);
      expect((await rowOf(prepared.invitationId)).status).toBe('revoked');
      expect(await outcome(adapter.revoke(A, prepared.invitationId, operatorId))).toBeInstanceOf(ConflictException);
    });

    it('administrateur direct : identifiant libre, mot de passe provisoire généré à changer, refus d’une forme d’adresse', async () => {
      const login = `${TAG}-direct-${++seq}`;
      const result = await adapter.createDirectAdmin({
        tenantId: A,
        login,
        firstName: 'Direct',
        lastName: 'Admin',
        roleId: null,
        createdByAccountId: operatorId,
      });
      expect(result.login).toBe(login);
      expect(result.provisionalPassword.length).toBeGreaterThanOrEqual(12);
      expect(await membership(A, result.accountId)).toMatchObject({ isAdmin: true, mustChangePwd: true });
      const session = await auth.login(login, result.provisionalPassword);
      expect(session).toMatchObject({ mustChangePwd: true, isAdmin: true });

      const taken = await outcome(
        adapter.createDirectAdmin({ tenantId: B, login, firstName: 'Autre', lastName: 'Admin', roleId: null, createdByAccountId: operatorId }),
      );
      expect(taken).toBeInstanceOf(ConflictException);
      const addressForm = await outcome(
        adapter.createDirectAdmin({ tenantId: A, login: addr('form'), firstName: 'X', lastName: 'Y', roleId: null, createdByAccountId: operatorId }),
      );
      expect(addressForm).toBeInstanceOf(Error);
    });
  });
});

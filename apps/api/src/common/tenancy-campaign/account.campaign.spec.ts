// Campagne d'étanchéité — module `account` : identité de la personne, preuve d'adresse, lien de
// réinitialisation du mot de passe. Le compte est une identité de plateforme partagée par ses
// appartenances (nom, adresse prouvée) ; ces opérations ne touchent que le compte désigné par le
// jeton ou par le lien, jamais ceux d'un autre tenant ni d'une autre personne.
import { runAsPlatform } from '@archivage/db';
import { IdentityService } from '../../modules/account/identity.service';
import { AccountModule } from '../../modules/account/account.module';
import { EmailProofService } from '../../modules/account/email-proof.service';
import { PasswordResetService } from '../../modules/account/password-reset.service';
import { EmailService } from '../../modules/notifications/email.service';
import {
  describeCampaign,
  outcomeOf,
  responseBody,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { createMailDouble, withExtras } from './helpers-b.fake';

const mail = createMailDouble();
const PASSWORD = 'un-mot-de-passe-long-1';
let seq = 0;
const address = (prefix: string): string => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}@campagne.test`;
const unscoped = { unscoped: true, reason: 'campagne d’étanchéité : relecture de plateforme' } as const;
/** Jeton bien formé jamais émis. */
const UNKNOWN_TOKEN = 'B'.repeat(43);

describeCampaign(
  {
    module: 'account',
    title: 'comptes (identité, adresse prouvée, comptes multi-tenants)',
    modules: [AccountModule],
    overrides: [{ provide: EmailService, useValue: mail.service }],
  },
  (c) => {
    const nameOf = (s: Scenario, tenant: TenantWorld, userId: number) =>
      s.asTenant(tenant, () =>
        s.capp.prisma.appUser.findUnique({ where: { userId }, select: { fullName: true, firstName: true, lastName: true, username: true } }),
      );
    const accountRow = (s: Scenario, accountId: number) =>
      runAsPlatform(
        () =>
          s.capp.prisma.account.findUnique({
            where: { accountId },
            select: { login: true, email: true, firstName: true, lastName: true, sessionEpoch: true },
          }),
        unscoped,
      );

    // ── Identité ────────────────────────────────────────────────────────────────────────────
    c.scenario('ecriture', 'identité d’un compte multi-tenant : toutes ses appartenances, aucune autre', async (s) => {
      const identity = s.get(IdentityService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const mine = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const theirs = await x.member(other, { accountId: acc.accountId, login: acc.login });
          const bystanders = [
            [self, self.users.admin.userId],
            [other, other.users.admin.userId],
          ] as const;
          const before = await Promise.all(bystanders.map(([t, id]) => nameOf(s, t, id)));
          const updated = await identity.updateName(acc.accountId, { firstName: 'Fatou', lastName: 'Diallo' });
          s.check(4);
          expect(updated).toEqual({ firstName: 'Fatou', lastName: 'Diallo', fullName: 'Fatou Diallo' });
          expect((await nameOf(s, self, mine.userId))?.fullName).toBe('Fatou Diallo');
          expect((await nameOf(s, other, theirs.userId))?.fullName).toBe('Fatou Diallo');
          // Les autres collaborateurs des deux tenants ne bougent pas.
          expect(await Promise.all(bystanders.map(([t, id]) => nameOf(s, t, id)))).toEqual(before);
        });
      });
    });

    c.scenario('ecriture', 'HTTP : le compte visé vient du jeton, jamais du corps', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const me = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const victim = other.users.admin;
          const before = await accountRow(s, victim.accountId);
          const res = await s.http
            .patch('/account/identity', x.tokenFor(self, me))
            .send({ firstName: 'Awa', lastName: 'Keita', accountId: victim.accountId, userId: victim.userId });
          s.check(4);
          expect(res.status).toBe(200);
          s.noLeak(responseBody(res), other, 'PATCH /account/identity');
          expect((await accountRow(s, acc.accountId))?.firstName).toBe('Awa');
          expect(await accountRow(s, victim.accountId)).toEqual(before);
          expect((await nameOf(s, other, victim.userId))?.fullName).toBe(`Test ${victim.key}`);
        });
      });
    }, 'http');

    // ── Preuve d'adresse ────────────────────────────────────────────────────────────────────
    c.scenario('ecriture', 'preuve d’adresse : même réponse pour une adresse libre et une adresse déjà prouvée ailleurs', async (s) => {
      const proof = s.get(EmailProofService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const requester = await x.account({ password: PASSWORD });
          await x.member(self, { accountId: requester.accountId, login: requester.login });
          const taken = await x.account({ verifiedEmail: true });
          await x.member(other, { accountId: taken.accountId, login: taken.login });
          const free = address('libre');
          const before = mail.sent.length;
          const takenRes = await proof.request(requester.accountId, { email: taken.login, currentPassword: PASSWORD });
          const freeRes = await proof.request(requester.accountId, { email: free, currentPassword: PASSWORD });
          await proof.whenIdle();
          const sentTo = mail.sent.slice(before).map((m) => m.to);
          s.check(3);
          expect(takenRes).toEqual(freeRes);
          expect(sentTo).toEqual([free]);
          // Mauvais mot de passe : refus, rien n'est envoyé.
          const wrong = await outcomeOf(() => proof.request(requester.accountId, { email: address('x'), currentPassword: 'mauvais' }));
          expect(wrong.status).toBe(400);
        });
      });
    });

    c.scenario('ecriture', 'preuve d’adresse : le jeton ne prouve que l’adresse de son compte', async (s) => {
      const proof = s.get(EmailProofService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const requester = await x.account({ password: PASSWORD });
          const member = await x.member(self, { accountId: requester.accountId, login: requester.login });
          const bystander = await x.account({ password: PASSWORD });
          await x.member(other, { accountId: bystander.accountId, login: bystander.login });
          const bystanderBefore = await accountRow(s, bystander.accountId);
          const email = address('prouvee');
          await proof.request(requester.accountId, { email, currentPassword: PASSWORD });
          await proof.whenIdle();
          const token = mail.lastToken(email);
          await proof.confirm(token);
          const after = await accountRow(s, requester.accountId);
          s.check(4);
          expect(after).toMatchObject({ email, login: email });
          expect((await nameOf(s, self, member.userId))?.username).toBe(email);
          expect(await accountRow(s, bystander.accountId)).toEqual(bystanderBefore);
          // Usage unique : réponse d'un jeton inconnu.
          const again = await outcomeOf(() => proof.confirm(token));
          const unknown = await outcomeOf(() => proof.confirm(UNKNOWN_TOKEN));
          expect(again).toEqual(unknown);
        });
      });
    });

    c.scenario('ecriture', 'HTTP : demande de preuve d’adresse sur le compte du jeton', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const requester = await x.account({ password: PASSWORD });
          const member = await x.member(self, { accountId: requester.accountId, login: requester.login });
          const taken = await x.account({ verifiedEmail: true });
          await x.member(other, { accountId: taken.accountId, login: taken.login });
          const token = x.tokenFor(self, member);
          const a = await s.http.post('/account/email-proof/request', token).send({ email: taken.login, currentPassword: PASSWORD });
          const b = await s.http.post('/account/email-proof/request', token).send({ email: address('libre'), currentPassword: PASSWORD });
          await s.get(EmailProofService).whenIdle();
          s.check(2);
          expect({ status: a.status, body: a.body }).toEqual({ status: b.status, body: b.body });
          expect(a.status).toBe(200);
        });
      });
    }, 'http');

    // ── Réinitialisation du mot de passe ───────────────────────────────────────────────────
    c.scenario('ecriture', 'lien de réinitialisation : ne vaut que pour son compte, ferme ses sessions seulement', async (s) => {
      const reset = s.get(PasswordResetService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const mine = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const theirs = await x.member(other, { accountId: acc.accountId, login: acc.login });
          const mineToken = x.tokenFor(self, mine);
          const theirsToken = x.tokenFor(other, theirs);
          const bystanderToken = s.token(self, 'admin');
          await reset.sendLink({ accountId: acc.accountId, tenantName: self.name, locale: 'fr' });
          const token = mail.lastToken(acc.login);
          const valid = await reset.inspect(token);
          const unknown = await reset.inspect(UNKNOWN_TOKEN);
          s.check(3);
          expect(valid).toEqual({ valid: true });
          expect(unknown).toEqual({ valid: false });
          await reset.confirm(token, 'un-nouveau-mot-de-passe-2');
          // Le mot de passe est celui du COMPTE : toutes les appartenances de cette personne sont déconnectées,
          // et personne d'autre.
          const results = await Promise.all([
            s.http.get('/auth/me', mineToken),
            s.http.get('/auth/me', theirsToken),
            s.http.get('/auth/me', bystanderToken),
          ]);
          s.check(3);
          expect(results.map((r) => r.status)).toEqual([401, 401, 200]);
          const reused = await outcomeOf(() => reset.confirm(token, 'un-nouveau-mot-de-passe-3'));
          const garbage = await outcomeOf(() => reset.confirm(UNKNOWN_TOKEN, 'un-nouveau-mot-de-passe-3'));
          expect(reused).toEqual(garbage);
        });
      });
    }, 'http');

    c.scenario('lecture', 'HTTP public : lien de réinitialisation valide, inconnu ou déjà utilisé', async (s) => {
      const reset = s.get(PasswordResetService);
      await withExtras(s, async (x) => {
        const acc = await x.account({ verifiedEmail: true });
        await x.member(s.world.A, { accountId: acc.accountId, login: acc.login });
        await reset.sendLink({ accountId: acc.accountId, tenantName: s.world.A.name, locale: 'fr' });
        const token = mail.lastToken(acc.login);
        const ok = await s.http.post('/auth/password-reset/inspect').send({ token });
        const unknown = await s.http.post('/auth/password-reset/inspect').send({ token: UNKNOWN_TOKEN });
        const confirmed = await s.http.post('/auth/password-reset/confirm').send({ token, newPassword: 'un-nouveau-mot-de-passe-2' });
        const usedAgain = await s.http.post('/auth/password-reset/inspect').send({ token });
        const garbageConfirm = await s.http
          .post('/auth/password-reset/confirm')
          .send({ token: UNKNOWN_TOKEN, newPassword: 'un-nouveau-mot-de-passe-2' });
        const usedConfirm = await s.http.post('/auth/password-reset/confirm').send({ token, newPassword: 'un-nouveau-mot-de-passe-2' });
        s.check(5);
        expect(ok.body).toEqual({ valid: true });
        expect(confirmed.status).toBe(200);
        expect({ status: usedAgain.status, body: usedAgain.body }).toEqual({ status: unknown.status, body: unknown.body });
        expect({ status: usedConfirm.status, body: usedConfirm.body }).toEqual({ status: garbageConfirm.status, body: garbageConfirm.body });
        s.noLeak(responseBody(ok), s.world.B, 'inspection publique');
      });
    }, 'http');
  },
);

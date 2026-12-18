// Campagne d'étanchéité — module `invitations` : émission, liste, renvoi, révocation, consultation et
// acceptation par jeton. Une invitation (et son jeton) ne vaut que pour le tenant qui l'a émise ;
// une invitation d'un autre tenant, un jeton inconnu et un jeton d'un tenant suspendu donnent la
// même réponse.
import { runAsPlatform } from '@archivage/db';
import { invalidateAuthCache } from '../../modules/auth/auth-cache';
import { InvitationAcceptanceService } from '../../modules/invitations/invitation-acceptance.service';
import { InvitationsController } from '../../modules/invitations/invitations.controller';
import { InvitationsModule } from '../../modules/invitations/invitations.module';
import { InvitationsService } from '../../modules/invitations/invitations.service';
import { EmailService } from '../../modules/notifications/email.service';
import {
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  outcomeOf,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { createMailDouble, probeForeignRoutes, withExtras } from './helpers-b.fake';

const mail = createMailDouble();
let seq = 0;
const address = (prefix: string): string => `${prefix}-${Date.now().toString(36)}${(seq++).toString(36)}@campagne.test`;
const PASSWORD = 'un-mot-de-passe-long-1';
const unscoped = { unscoped: true, reason: 'campagne d’étanchéité : relecture de plateforme' } as const;
/** Jeton bien formé (43 caractères base64url) mais jamais émis. */
const UNKNOWN_TOKEN = 'A'.repeat(43);

/** Ce que `other` ne doit pas faire apparaître, identifiants d'invitation compris. */
const forbiddenWith = (other: TenantWorld, ids: number[]): ForbiddenSet => ({
  ids: { ...other.forbidden.ids, id: ids, tenantInvitationId: ids },
  strings: other.forbidden.strings,
});

describeCampaign(
  {
    module: 'invitations',
    title: 'invitations (jetons)',
    modules: [InvitationsModule],
    overrides: [{ provide: EmailService, useValue: mail.service }],
  },
  (c) => {
    const invite = (s: Scenario, tenant: TenantWorld, email: string, over: { roleId?: number; isAdmin?: boolean } = {}) =>
      s.asTenant(tenant, () => s.get(InvitationsService).invite(tenant.users.admin.auth, { email, ...over }));
    const invitationRow = (s: Scenario, id: number) =>
      runAsPlatform(
        () =>
          s.capp.prisma.tenantInvitation.findUnique({
            where: { tenantInvitationId: id },
            select: { status: true, tenantId: true, tokenHash: true },
          }),
        unscoped,
      );
    const membersOf = (s: Scenario, tenant: TenantWorld, accountId: number) =>
      s.asTenant(tenant, () => s.capp.prisma.appUser.findMany({ where: { accountId }, select: { userId: true } }));

    // ── Liste ───────────────────────────────────────────────────────────────────────────────
    c.scenario('liste', 'liste des invitations : uniquement celles du tenant', async (s) => {
      const service = s.get(InvitationsService);
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const mine = await invite(s, self, address('liste'));
          const theirs = await invite(s, other, address('liste'));
          const rows = await s.asTenant(self, () => service.list({ scope: 'all' }));
          s.noLeak(rows, forbiddenWith(other, [theirs.id]), 'liste des invitations');
          s.check(2);
          expect(rows.map((r) => r.id)).toContain(mine.id);
          expect(rows.map((r) => r.id)).not.toContain(theirs.id);
        });
      });
    });

    // ── Émission ────────────────────────────────────────────────────────────────────────────
    c.scenario('ecriture', 'émission : rôle d’un autre tenant introuvable', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          await expectIndistinguishable(
            (id) => s.asTenant(self, () => s.get(InvitationsService).invite(self.users.admin.auth, { email: address('role'), roleId: id })),
            other.role.roleId,
          );
        });
      });
    });

    c.scenario('ecriture', 'émission : la même adresse invitée dans deux tenants, sans refus croisé', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const email = address('double');
          const first = await invite(s, other, email);
          const second = await invite(s, self, email);
          s.check(3);
          expect(second.id).not.toBe(first.id);
          expect(second.status).toBe('pending');
          // Un second envoi dans le MÊME tenant est refusé, avec le même code dans les deux tenants.
          const dupSelf = await outcomeOf(() => invite(s, self, email));
          const dupOther = await outcomeOf(() => invite(s, other, email));
          expect(dupSelf.status).toBe(409);
          expect(dupOther).toEqual(dupSelf);
        });
      });
    });

    c.scenario('ecriture', 'émission : même réponse pour une adresse connue ailleurs et une adresse inconnue', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          await x.member(other, { accountId: acc.accountId, login: acc.login });
          const known = await invite(s, self, acc.login);
          const unknown = await invite(s, self, address('inconnue'));
          const shape = (r: typeof known) => ({ ...r, id: 0, email: '', createdAt: null, expiresAt: null });
          s.check(2);
          expect(shape(known)).toEqual(shape(unknown));
          expect(known.emailSent).toBe(unknown.emailSent);
        });
      });
    });

    // ── Renvoi, révocation d'une invitation d'un autre tenant ────────────────────────────────
    c.scenario('ecriture', 'renvoi et révocation d’une invitation d’un autre tenant', async (s) => {
      const service = s.get(InvitationsService);
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await invite(s, other, address('autre'));
          const before = await invitationRow(s, theirs.id);
          await expectIndistinguishable((id) => s.asTenant(self, () => service.resend(self.users.admin.auth, id)), theirs.id);
          await expectIndistinguishable((id) => s.asTenant(self, () => service.revoke(self.users.admin.auth, id)), theirs.id);
          const after = await invitationRow(s, theirs.id);
          s.check();
          expect(after).toEqual(before);
        });
      });
    });

    // ── Jetons : consultation et acceptation ───────────────────────────────────────────────
    c.scenario('lecture', 'consultation par jeton : le tenant de l’invitation, jamais un autre', async (s) => {
      const acceptance = s.get(InvitationAcceptanceService);
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const email = address('inspect');
          await invite(s, self, email);
          const preview = await acceptance.inspect({ token: mail.lastToken(email) });
          s.noLeak(preview, other, 'consultation d’une invitation');
          s.check(2);
          expect(preview.tenantName).toBe(self.name);
          expect(preview.email).toBe(email);
          // Jeton inconnu, jeton d'une invitation révoquée : même réponse (410).
          const revoked = await invite(s, self, address('revoque'));
          const revokedToken = mail.lastToken(revoked.email);
          await s.asTenant(self, () => s.get(InvitationsService).revoke(self.users.admin.auth, revoked.id));
          const unknown = await outcomeOf(() => acceptance.inspect({ token: UNKNOWN_TOKEN }));
          const gone = await outcomeOf(() => acceptance.inspect({ token: revokedToken }));
          expect(gone).toEqual(unknown);
          expect(unknown.status).toBe(410);
        });
      });
    });

    c.scenario('ecriture', 'acceptation par jeton : l’appartenance naît dans le tenant de l’invitation seulement', async (s) => {
      const acceptance = s.get(InvitationAcceptanceService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const email = address('accepte');
          await invite(s, self, email);
          const token = mail.lastToken(email);
          const session = await acceptance.acceptNewAccount({ token, firstName: 'Awa', lastName: 'Camp', password: PASSWORD });
          const accountId = await x.trackAccount(email);
          s.check(4);
          expect(session).toBeDefined();
          expect(accountId).not.toBeNull();
          expect((await membersOf(s, self, accountId!)).length).toBe(1);
          expect((await membersOf(s, other, accountId!)).length).toBe(0);
          // Usage unique : le même jeton ne vaut plus, comme un jeton inconnu.
          const again = await outcomeOf(() => acceptance.inspect({ token }));
          const unknown = await outcomeOf(() => acceptance.inspect({ token: UNKNOWN_TOKEN }));
          expect(again).toEqual(unknown);
        });
      });
    });

    c.scenario('ecriture', 'acceptation par un compte connecté : seulement l’adresse invitée, seulement ce tenant', async (s) => {
      const acceptance = s.get(InvitationAcceptanceService);
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const stranger = await x.account({ verifiedEmail: true });
          const base = await x.member(other, { accountId: acc.accountId, login: acc.login });
          await invite(s, self, acc.login);
          const token = mail.lastToken(acc.login);
          // Un autre compte (adresse prouvée différente) n'est pas le destinataire.
          const refused = await outcomeOf(() => acceptance.acceptAuthenticated({ ...base.auth, accountId: stranger.accountId }, { token }));
          s.check(2);
          expect(refused.status).toBe(403);
          const joined = await acceptance.acceptAuthenticated(base.auth, { token });
          expect(joined.tenant.tenantId).toBe(self.tenantId);
          expect((await membersOf(s, self, acc.accountId)).length).toBe(1);
          // Appartenance de l'autre tenant inchangée (une seule, la sienne).
          expect((await membersOf(s, other, acc.accountId)).map((m) => m.userId)).toEqual([base.userId]);
        });
      });
    });

    c.scenario('ecriture', 'jeton d’un tenant suspendu : même réponse qu’un jeton inconnu', async (s) => {
      const acceptance = s.get(InvitationAcceptanceService);
      await withExtras(s, async (x) => {
        const extra = await x.tenant('Suspendu');
        const email = address('suspendu');
        await s.asTenant(extra.world, () => s.get(InvitationsService).invite(extra.admin.auth, { email }), extra.admin);
        const token = mail.lastToken(email);
        s.check();
        expect((await acceptance.inspect({ token })).tenantName).toBe(extra.world.name);
        await runAsPlatform(
          () => s.capp.prisma.tenant.update({ where: { tenantId: extra.world.tenantId }, data: { status: 'suspended' }, select: { tenantId: true } }),
          unscoped,
        );
        invalidateAuthCache();
        const suspended = await outcomeOf(() => acceptance.inspect({ token }));
        const unknown = await outcomeOf(() => acceptance.inspect({ token: UNKNOWN_TOKEN }));
        s.check(2);
        expect(suspended).toEqual(unknown);
        expect(unknown.status).toBe(410);
      });
    });

    // ── HTTP ────────────────────────────────────────────────────────────────────────────────
    c.scenario('liste', 'HTTP : liste, droits de menu, jeton de l’autre tenant', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await invite(s, other, address('http'));
          const res = await s.http.get('/invitations?scope=all', s.token(self, 'admin'));
          s.check(2);
          expect(res.status).toBe(200);
          s.noLeak(responseBody(res), forbiddenWith(other, [theirs.id]), 'GET /invitations');
          expect((await s.http.get('/invitations', s.token(self, 'member'))).status).toBe(403);
        });
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : renvoi et révocation visant l’autre tenant', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await invite(s, other, address('http'));
          const token = s.token(self, 'admin');
          await expectIndistinguishableHttp((id) => s.http.post(`/invitations/${id}/resend`, token), theirs.id);
          await expectIndistinguishableHttp((id) => s.http.post(`/invitations/${id}/revoke`, token), theirs.id);
          expect((await invitationRow(s, theirs.id))?.status).toBe('pending');
          s.check();
          await expectIndistinguishableHttp(
            (id) => s.http.post('/invitations', token).send({ email: address('http'), roleId: id }),
            other.role.roleId,
          );
        });
      });
    }, 'http');

    c.scenario('lecture', 'HTTP public : jeton valide, révoqué, inconnu', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const email = address('public');
          await invite(s, self, email);
          const token = mail.lastToken(email);
          const ok = await s.http.post('/auth/invitations/inspect').send({ token });
          s.check(2);
          expect(ok.status).toBe(200);
          s.noLeak(responseBody(ok), other, 'inspection publique');
          const revoked = await invite(s, self, address('public'));
          const revokedToken = mail.lastToken(revoked.email);
          await s.asTenant(self, () => s.get(InvitationsService).revoke(self.users.admin.auth, revoked.id));
          const a = await s.http.post('/auth/invitations/inspect').send({ token: revokedToken });
          const b = await s.http.post('/auth/invitations/inspect').send({ token: UNKNOWN_TOKEN });
          expect({ status: a.status, body: a.body }).toEqual({ status: b.status, body: b.body });
        });
      });
    }, 'http');

    c.scenario('lecture', 'toutes les routes authentifiées du module avec l’identifiant d’une invitation de l’autre tenant', async (s) => {
      await withExtras(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await invite(s, other, address('probe'));
          const played = await probeForeignRoutes(s, [InvitationsController], {
            token: s.token(self, 'admin'),
            foreignId: theirs.id,
            other,
          });
          s.check();
          expect(played).toBeGreaterThanOrEqual(3);
        });
      });
    }, 'http');
  },
);

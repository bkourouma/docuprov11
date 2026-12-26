// Campagne d'étanchéité — module `users` : liste, création, groupes, désactivation, fermeture de
// sessions, suppression, réinitialisation, affectation en masse. Un compte multi-tenant porte des
// appartenances DISTINCTES : agir sur l'une ne touche jamais l'autre. Niveau SERVICE pour
// l'ensemble, niveau HTTP pour un échantillon critique (jetons réels, gardes réels).
import { runAsPlatform } from '@archivage/db';
import { EmailService } from '../../modules/notifications/email.service';
import { UsersController } from '../../modules/users/users.controller';
import { UsersModule } from '../../modules/users/users.module';
import { USERS_ERROR, UsersService } from '../../modules/users/users.service';
import {
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  MISSING_ID,
  responseBody,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { createMailDouble, probeForeignRoutes, withExtras } from './helpers-b.fake';

const mail = createMailDouble();
let seq = 0;
const unique = (prefix: string): string => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}`;
const PASSWORD = 'un-mot-de-passe-long-1';
const input = (username: string, over: Record<string, unknown> = {}) => ({
  username,
  firstName: 'Test',
  lastName: 'Campagne',
  password: PASSWORD,
  ...over,
});

describeCampaign(
  {
    module: 'users',
    title: 'collaborateurs (users)',
    modules: [UsersModule],
    overrides: [{ provide: EmailService, useValue: mail.service }],
  },
  (c) => {
    /** Ligne d'appartenance relue en base dans le tenant donné (tout l'état utile à la comparaison). */
    const stateOf = (s: Scenario, tenant: TenantWorld, userId: number) =>
      s.asTenant(tenant, () =>
        s.capp.prisma.appUser.findUnique({
          where: { userId },
          select: { userId: true, isDisabled: true, sessionEpoch: true, isAdmin: true, roleId: true, confidentialiteId: true },
        }),
      );

    // ── Liste ───────────────────────────────────────────────────────────────────────────────
    c.scenario('liste', 'liste des collaborateurs : uniquement ceux du tenant', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const rows = await s.asTenant(self, () => users.listUsers());
        s.noLeak(rows, other, 'liste des collaborateurs');
        const ids = rows.map((r) => r.userId);
        s.check(5);
        for (const key of ['admin', 'member', 'reader', 'shared'] as const) expect(ids).toContain(self.users[key].userId);
        for (const key of ['admin', 'member', 'reader', 'shared'] as const) expect(ids).not.toContain(other.users[key].userId);
      });
    });

    c.scenario('liste', 'compte multi-tenant : une appartenance distincte par tenant', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const rows = await s.asTenant(self, () => users.listUsers());
        const mine = rows.find((r) => r.userId === self.users.shared.userId);
        s.check(4);
        expect(mine).toBeDefined();
        // Une seule ligne pour ce compte dans ce tenant, avec l'identifiant d'appartenance de CE tenant.
        expect(rows.filter((r) => r.username === self.users.shared.username)).toHaveLength(1);
        expect(self.users.shared.userId).not.toBe(other.users.shared.userId);
        expect(rows.map((r) => r.userId)).not.toContain(other.users.shared.userId);
      });
    });

    c.scenario('liste', 'liste HTTP : jeton du tenant, droits de menu, jeton de l’autre tenant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const res = await s.http.get('/users', s.token(self, 'admin'));
        s.check();
        expect(res.status).toBe(200);
        s.noLeak(responseBody(res), other, 'GET /users');
        const ids = (res.body as Array<{ userId: number }>).map((r) => r.userId);
        s.check();
        expect(ids).toContain(self.users.member.userId);
        // Un collaborateur sans le menu « Utilisateurs » ou sans rôle reste refusé (accès par défaut fermé).
        for (const key of ['reader', 'member'] as const) {
          const denied = await s.http.get('/users', s.token(self, key));
          s.check();
          expect(denied.status).toBe(403);
          s.noLeak(responseBody(denied), other, 'refus');
        }
      }, );
    }, 'http');

    // ── Écriture : création ────────────────────────────────────────────────────────────────
    c.scenario('ecriture', 'création : rôle, niveau et profil d’un autre tenant introuvables', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const actor = self.users.admin.auth;
        const cases: Array<[string, (id: number) => Record<string, unknown>, number]> = [
          ['rôle', (id) => ({ roleId: id }), other.role.roleId],
          ['niveau de confidentialité', (id) => ({ confidentialiteId: id }), other.confidentialite.confidentialiteId],
          ['profil', (id) => ({ groupId: id }), other.group.groupId],
        ];
        for (const [, over, foreignId] of cases) {
          await expectIndistinguishable(
            (id) => s.asTenant(self, () => users.createUser(actor, input(unique('c'), over(id)))),
            foreignId,
          );
        }
        // Aucune appartenance n'a été créée en chemin.
        const rows = await s.asTenant(self, () => users.listUsers());
        s.noLeak(rows, other, 'liste après refus');
      });
    });

    c.scenario('ecriture', 'création : l’appartenance naît dans le tenant courant seulement', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const username = unique('cree');
        const created = await s.asTenant(self, () =>
          users.createUser(self.users.admin.auth, input(username, { roleId: self.role.roleId, groupId: self.group.groupId })),
        );
        const mineRows = await s.asTenant(self, () => users.listUsers());
        const otherRows = await s.asTenant(other, () => users.listUsers());
        s.check(3);
        expect(mineRows.map((r) => r.userId)).toContain(created.userId);
        expect(otherRows.map((r) => r.userId)).not.toContain(created.userId);
        expect(otherRows.map((r) => r.username)).not.toContain(username);
        const row = await s.asTenant(self, () =>
          s.capp.prisma.appUser.findUnique({ where: { userId: created.userId }, select: { tenantId: true } }),
        );
        s.check();
        expect(row?.tenantId).toBe(self.tenantId);
      });
    });

    c.scenario('ecriture', 'création : un identifiant pris dans l’autre tenant donne la réponse d’un identifiant pris chez soi', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const username = unique('pris');
        await s.asTenant(other, () => users.createUser(other.users.admin.auth, input(username)));
        const takenOther = await s.asTenant(self, () => users.createUser(self.users.admin.auth, input(username))).then(
          () => null,
          (e: { getStatus(): number; getResponse(): unknown }) => ({ status: e.getStatus(), body: e.getResponse() }),
        );
        const ownName = unique('pris');
        await s.asTenant(self, () => users.createUser(self.users.admin.auth, input(ownName)));
        const takenOwn = await s.asTenant(self, () => users.createUser(self.users.admin.auth, input(ownName))).then(
          () => null,
          (e: { getStatus(): number; getResponse(): unknown }) => ({ status: e.getStatus(), body: e.getResponse() }),
        );
        s.check(3);
        expect(takenOther?.status).toBe(409);
        expect(takenOther).toEqual(takenOwn);
        expect((takenOther?.body as { code?: string }).code).toBe(USERS_ERROR.IDENTIFIER_UNAVAILABLE);
      });
    });

    // ── Écriture / suppression sur une appartenance d'un autre tenant ───────────────────────
    c.scenario('ecriture', 'mise à jour, désactivation, réactivation, sessions, mot de passe : appartenance d’un autre tenant', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const actor = self.users.admin.auth;
        const target = other.users.member;
        const before = await stateOf(s, other, target.userId);
        const calls: Array<[string, (id: number) => Promise<unknown>]> = [
          ['mise à jour', (id) => s.asTenant(self, () => users.updateUser(actor, id, { isAdmin: true }))],
          ['désactivation', (id) => s.asTenant(self, () => users.disableUser(actor, id))],
          ['réactivation', (id) => s.asTenant(self, () => users.enableUser(actor, id))],
          ['fermeture des sessions', (id) => s.asTenant(self, () => users.closeSessions(actor, id))],
          ['mot de passe', (id) => s.asTenant(self, () => users.resetPassword(actor, id, 'un-autre-mot-de-passe-2'))],
          ['groupe', (id) => s.asTenant(self, () => users.assignGroup(actor, id, self.group.groupId, false))],
        ];
        for (const [, call] of calls) await expectIndistinguishable(call, target.userId);
        const after = await stateOf(s, other, target.userId);
        s.check();
        expect(after).toEqual(before);
      });
    });

    c.scenario('suppression', 'suppression d’une appartenance d’un autre tenant', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const target = other.users.reader;
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => users.deleteUser(self.users.admin.auth, id)),
          target.userId,
        );
        const after = await stateOf(s, other, target.userId);
        s.check();
        expect(after).not.toBeNull();
      });
    });

    c.scenario('ecriture', 'affectation en masse du niveau : seuls les collaborateurs du tenant sont touchés', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const before = await stateOf(s, other, other.users.reader.userId);
        // Les identifiants de l'autre tenant sont ignorés (aucune ligne touchée).
        const res = await s.asTenant(self, () =>
          users.setConfidentialite(self.users.admin.auth, [other.users.reader.userId, MISSING_ID], self.confidentialite.confidentialiteId),
        );
        s.check(2);
        expect(res).toEqual({ updated: 0 });
        expect(await stateOf(s, other, other.users.reader.userId)).toEqual(before);
        // Niveau d'un autre tenant : introuvable, comme un niveau inexistant.
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => users.setConfidentialite(self.users.admin.auth, [self.users.reader.userId], id)),
          other.confidentialite.confidentialiteId,
        );
      });
    });

    // ── Profils (groupes) ──────────────────────────────────────────────────────────────────
    c.scenario('liste', 'profils : liste et création limitées au tenant', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        const name = unique('Profil ');
        const created = await s.asTenant(self, () => users.createGroup(name));
        const mine = await s.asTenant(self, () => users.listGroups());
        const theirs = await s.asTenant(other, () => users.listGroups());
        s.noLeak(mine, other, 'profils');
        s.check(4);
        expect(mine.map((g) => g.groupId)).toContain(created.groupId);
        expect(mine.map((g) => g.groupId)).toContain(self.group.groupId);
        expect(theirs.map((g) => g.groupId)).not.toContain(created.groupId);
        expect(theirs.map((g) => g.name)).not.toContain(name);
      });
    });

    c.scenario('ecriture', 'rattachement à un profil : profil d’un autre tenant introuvable, état conservé', async (s) => {
      const users = s.get(UsersService);
      await s.bothWays(async ({ self, other }) => {
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => users.assignGroup(self.users.admin.auth, self.users.reader.userId, id, false)),
          other.group.groupId,
        );
        const groups = await s.asTenant(self, () =>
          s.capp.prisma.appUserGroup.findMany({ where: { userId: self.users.reader.userId }, select: { groupId: true } }),
        );
        s.check();
        expect(groups.map((g) => g.groupId)).toEqual([self.group.groupId]);
      });
    });

    // ── Compte multi-tenant : appartenances distinctes ──────────────────────────────────────
    c.scenario('ecriture', 'compte multi-tenant : désactiver ou fermer les sessions d’une appartenance ne touche pas l’autre', async (s) => {
      const users = s.get(UsersService);
      await withExtras(s, async (x) => {
        const { A, B } = s.world;
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const mineM = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const theirM = await x.member(other, { accountId: acc.accountId, login: acc.login });
          const tokens = { mine: x.tokenFor(self, mineM), theirs: x.tokenFor(other, theirM) };
          s.check();
          expect((await s.http.get('/auth/me', tokens.mine)).status).toBe(200);
          expect((await s.http.get('/auth/me', tokens.theirs)).status).toBe(200);

          // Fermeture des sessions de l'appartenance de `self` : l'autre session reste valable.
          await s.asTenant(self, () => users.closeSessions(self.users.admin.auth, mineM.userId));
          const closedMine = await s.http.get('/auth/me', tokens.mine);
          const stillTheirs = await s.http.get('/auth/me', tokens.theirs);
          s.check(2);
          expect(closedMine.status).toBe(401);
          expect(stillTheirs.status).toBe(200);

          // Désactivation de l'appartenance de `self` : celle de `other` n'est ni désactivée ni révoquée.
          await s.asTenant(self, () => users.disableUser(self.users.admin.auth, mineM.userId));
          const theirState = await stateOf(s, other, theirM.userId);
          s.check(2);
          expect(theirState?.isDisabled).toBe(false);
          expect(theirState?.sessionEpoch).toBe(theirM.sessionEpoch);
          expect((await s.http.get('/auth/me', tokens.theirs)).status).toBe(200);

          // Suppression de l'appartenance de `self` : le compte survit tant qu'il est membre ailleurs.
          await s.asTenant(self, () => users.deleteUser(self.users.admin.auth, mineM.userId));
          const account = await runAsPlatform(
            () => s.capp.prisma.account.findUnique({ where: { accountId: acc.accountId }, select: { accountId: true } }),
            { unscoped: true, reason: 'campagne d’étanchéité : relecture du compte' },
          );
          s.check();
          expect(account).not.toBeNull();
          expect((await s.http.get('/auth/me', tokens.theirs)).status).toBe(200);
        });
        void A;
        void B;
      });
    }, 'http');

    // ── HTTP : échantillon critique, jetons réels ───────────────────────────────────────────
    c.scenario('ecriture', 'HTTP : opérations sur une appartenance de l’autre tenant = réponse d’un identifiant inexistant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self, 'admin');
        const target = other.users.member.userId;
        const before = await stateOf(s, other, target);
        const requests: Array<[string, (id: number) => ReturnType<typeof s.http.get>]> = [
          ['PATCH', (id) => s.http.patch(`/users/${id}`, token).send({ isAdmin: true })],
          ['DELETE', (id) => s.http.delete(`/users/${id}`, token)],
          ['disable', (id) => s.http.post(`/users/${id}/disable`, token)],
          ['enable', (id) => s.http.post(`/users/${id}/enable`, token)],
          ['close-sessions', (id) => s.http.post(`/users/${id}/close-sessions`, token)],
          ['reset-password', (id) => s.http.post(`/users/${id}/reset-password`, token).send({ newPassword: 'un-autre-mot-de-passe-2' })],
          ['groups', (id) => s.http.post(`/users/${id}/groups`, token).send({ groupId: self.group.groupId })],
        ];
        for (const [, request] of requests) await expectIndistinguishableHttp((id) => request(id), target);
        s.check();
        expect(await stateOf(s, other, target)).toEqual(before);
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : création avec un rôle ou un profil de l’autre tenant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self, 'admin');
        await expectIndistinguishableHttp(
          (id) => s.http.post('/users', token).send(input(unique('h'), { roleId: id })),
          other.role.roleId,
        );
        await expectIndistinguishableHttp(
          (id) => s.http.post('/users', token).send(input(unique('h'), { groupId: id })),
          other.group.groupId,
        );
      });
    }, 'http');

    c.scenario('liste', 'HTTP : profils et affectation en masse', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self, 'admin');
        const groups = await s.http.get('/users/groups/all', token);
        s.check();
        expect(groups.status).toBe(200);
        s.noLeak(groups.body, other, 'GET /users/groups/all');
        const bulk = await s.http.patch('/users/confidentialite', token).send({
          userIds: [other.users.reader.userId],
          confidentialiteId: null,
        });
        s.check();
        expect(bulk.status).toBe(200);
        expect(bulk.body).toEqual({ updated: 0 });
      });
    }, 'http');

    // ── Parcours générique : toutes les routes du module avec l'identifiant de l'autre tenant ──
    c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’un collaborateur de l’autre tenant', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const played = await probeForeignRoutes(s, [UsersController], {
          token: s.token(self, 'admin'),
          foreignId: other.users.member.userId,
          other,
        });
        s.check();
        expect(played).toBeGreaterThanOrEqual(8);
      });
    }, 'http');
  },
);

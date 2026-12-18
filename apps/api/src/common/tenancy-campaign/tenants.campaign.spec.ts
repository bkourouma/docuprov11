// Campagne d'étanchéité — modules `tenants` et suspension (SC-007, SC-013) : organisations
// accessibles d'un compte, changement d'organisation, suspension d'un tenant, désactivation d'une
// appartenance ou d'un compte, profil de l'organisation, lecture du tenant par l'exploitant.
//
// Mesures publiées par la suite (lignes `[mesure ...]` sur la sortie standard) :
//  - SC-013 : durée d'un changement d'organisation suivi d'une première requête autorisée ;
//  - SC-007 : délai entre un changement d'état fait « par une autre instance » (sans invalidation du
//    cache d'authentification) et son effet sur la requête suivante, pour les trois états.
import { runAsPlatform } from '@archivage/db';
import { AUTH_CACHE_TTL_MS, invalidateAuthCache } from '../../modules/auth/auth-cache';
import { EmailService } from '../../modules/notifications/email.service';
import { PlatformModule } from '../../modules/platform/platform.module';
import { UsersModule } from '../../modules/users/users.module';
import {
  describeCampaign,
  expectIndistinguishableHttp,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { createMailDouble, sleep, withExtras, type Extras } from './helpers-b.fake';

const mail = createMailDouble();
const unscoped = { unscoped: true, reason: 'campagne d’étanchéité : état de plateforme' } as const;
const SC013_LIMIT_MS = 5_000;
const SC007_LIMIT_MS = 60_000;
const POLL_STEP_MS = 250;
const measure = (label: string, value: string): void => {
  process.stdout.write(`\n[mesure ${label}] ${value}\n`);
};

/** Contenu d'un tenant (documents, dossiers, fichiers, textes) : ce que la console d'exploitation ne doit pas montrer. */
const contentOf = (t: TenantWorld): ForbiddenSet => {
  const { tenantId: _t, userId: _u, userGroupId: _g, groupId: _gr, roleId: _r, ...ids } = t.forbidden.ids;
  void [_t, _u, _g, _gr, _r];
  return {
    ids,
    strings: [
      t.marker,
      t.searchTerm,
      ...Object.values(t.docs).map((d) => d.label),
      t.dossier.label,
      t.documentType.label,
    ],
  };
};

describeCampaign(
  {
    module: 'tenants',
    title: 'organisations (changement, suspension, profil, console)',
    modules: [PlatformModule, UsersModule],
    overrides: [{ provide: EmailService, useValue: mail.service }],
  },
  (c) => {
    const setTenantStatus = async (s: Scenario, tenantId: number, status: 'active' | 'suspended') => {
      await runAsPlatform(
        () => s.capp.prisma.tenant.update({ where: { tenantId }, data: { status }, select: { tenantId: true } }),
        unscoped,
      );
    };

    // ── Organisations accessibles ──────────────────────────────────────────────────────────
    c.scenario('liste', 'HTTP : organisations accessibles d’un compte, uniquement les siennes', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const inSelf = await x.member(self, { accountId: acc.accountId, login: acc.login });
          await x.member(other, { accountId: acc.accountId, login: acc.login });

          const shared = await s.http.get('/auth/tenants', x.tokenFor(self, inSelf));
          const sharedIds = (shared.body as { tenants: Array<{ tenantId: number; current: boolean }> }).tenants;
          s.check(4);
          expect(shared.status).toBe(200);
          expect(sharedIds.map((t) => t.tenantId).sort()).toEqual([self.tenantId, other.tenantId].sort());
          expect(sharedIds.find((t) => t.current)?.tenantId).toBe(self.tenantId);
          expect((shared.body as { multiTenant: boolean }).multiTenant).toBe(true);

          // Un compte d'un seul tenant ne voit que celui-ci, rien de l'autre.
          const only = await s.http.get('/auth/tenants', s.token(self, 'admin'));
          s.noLeak(responseBody(only), other, 'GET /auth/tenants');
          expect((only.body as { multiTenant: boolean }).multiTenant).toBe(false);
        });
      });
    }, 'http');

    c.scenario('liste', 'HTTP : une organisation suspendue n’apparaît que chez ses membres', async (s) => {
      await withExtras(s, async (x) => {
        const suspended = await x.tenant('Suspendue');
        const acc = await x.account({ verifiedEmail: true });
        const inA = await x.member(s.world.A, { accountId: acc.accountId, login: acc.login });
        await x.member(suspended.world, { accountId: acc.accountId, login: acc.login });
        await setTenantStatus(s, suspended.world.tenantId, 'suspended');
        invalidateAuthCache();

        const member = await s.http.get('/auth/tenants', x.tokenFor(s.world.A, inA));
        const outsider = await s.http.get('/auth/tenants', s.token(s.world.A, 'admin'));
        const leaked = JSON.stringify(outsider.body);
        s.check(4);
        expect((member.body as { suspendedTenants?: Array<{ tenantId: number }> }).suspendedTenants?.map((t) => t.tenantId)).toEqual([
          suspended.world.tenantId,
        ]);
        expect(leaked).not.toContain(suspended.world.slug);
        expect(leaked).not.toContain(String(suspended.world.tenantId));
        expect(outsider.status).toBe(200);
      });
    }, 'http');

    // ── Changement d'organisation ───────────────────────────────────────────────────────────
    c.scenario('ecriture', 'HTTP : changement d’organisation d’un compte multi-tenant (SC-013 : moins de 5 s)', async (s) => {
      await withExtras(s, async (x) => {
        const durations: number[] = [];
        await s.bothWays(async ({ self, other }) => {
          const acc = await x.account({ verifiedEmail: true });
          const inSelf = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const inOther = await x.member(other, { accountId: acc.accountId, login: acc.login });
          let token = x.tokenFor(self, inSelf);
          for (const target of [other, self, other]) {
            const started = performance.now();
            const res = await s.http.post('/auth/switch-tenant', token).send({ tenantId: target.tenantId });
            const body = res.body as { accessToken: string; tenant: { tenantId: number } };
            const me = await s.http.get('/auth/me', body.accessToken);
            durations.push(performance.now() - started);
            s.check(4);
            expect(res.status).toBe(200);
            expect(body.tenant.tenantId).toBe(target.tenantId);
            expect(me.status).toBe(200);
            expect((me.body as { tenant: { tenantId: number } }).tenant.tenantId).toBe(target.tenantId);
            // Le jeton émis ne donne accès qu'à l'organisation visée : la session précédente reste celle de l'autre.
            s.noLeak(responseBody(me), target === self ? other : self, 'GET /auth/me après changement');
            token = body.accessToken;
          }
          void inOther;
        });
        const max = Math.max(...durations);
        s.check();
        expect(max).toBeLessThan(SC013_LIMIT_MS);
        measure('SC-013', `${durations.length} changements d'organisation + première requête : maximum ${Math.round(max)} ms (limite ${SC013_LIMIT_MS} ms)`);
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : changer pour une organisation dont on n’est pas membre = réponse d’une organisation inexistante', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self, other }) => {
          const token = s.token(self, 'admin');
          const switchTo = (id: number) => s.http.post('/auth/switch-tenant', token).send({ tenantId: id });
          const res = await expectIndistinguishableHttp(switchTo, other.tenantId);
          expect(res.status).toBe(404);
          s.noLeak(responseBody(res), other, 'POST /auth/switch-tenant');

          // Organisation suspendue dont on n'est pas membre : même réponse.
          const suspended = await x.tenant('Suspendue');
          await setTenantStatus(s, suspended.world.tenantId, 'suspended');
          invalidateAuthCache();
          await expectIndistinguishableHttp(switchTo, suspended.world.tenantId);

          // Appartenance désactivée : même réponse qu'une organisation inconnue.
          const acc = await x.account({ verifiedEmail: true });
          const inSelf = await x.member(self, { accountId: acc.accountId, login: acc.login });
          const target = await x.tenant('Desactivee');
          const disabled = await x.member(target.world, { accountId: acc.accountId, login: acc.login });
          await runAsPlatform(
            () =>
              s.capp.prisma.appUser.updateMany({
                where: { userId: disabled.userId, tenantId: target.world.tenantId },
                data: { isDisabled: true },
              }),
            unscoped,
          );
          invalidateAuthCache();
          const accToken = x.tokenFor(self, inSelf);
          await expectIndistinguishableHttp(
            (id) => s.http.post('/auth/switch-tenant', accToken).send({ tenantId: id }),
            target.world.tenantId,
          );
        });
      });
    }, 'http');

    // ── Suspension : effet immédiat par les services réels (SC-007) ─────────────────────────
    c.scenario('ecriture', 'suspension d’un tenant par la console : effet immédiat sur ses seuls membres', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const target = await x.tenant('Cible');
        const memberToken = x.tokenFor(target.world, target.member);
        const bystander = s.token(s.world.A, 'admin');
        s.check();
        expect((await s.http.get('/auth/me', memberToken)).status).toBe(200);

        const started = performance.now();
        const suspend = await s.http
          .post(`/platform/tenants/${target.world.tenantId}/suspend`, operator.token)
          .send({ reason: 'Contrôle de la campagne' });
        const refused = await s.http.get('/auth/me', memberToken);
        const delay = performance.now() - started;
        const unaffected = await s.http.get('/auth/me', bystander);
        s.check(5);
        expect(suspend.status).toBe(200);
        expect(refused.status).toBe(403);
        expect((refused.body as { errorCode?: string; code?: string }).errorCode ?? (refused.body as { code?: string }).code).toBe('TENANT_SUSPENDED');
        expect(unaffected.status).toBe(200);
        expect(delay).toBeLessThan(SC007_LIMIT_MS);
        measure('SC-007 immédiat', `suspension via la console : refus constaté ${Math.round(delay)} ms après la demande`);

        const reactivate = await s.http
          .post(`/platform/tenants/${target.world.tenantId}/reactivate`, operator.token)
          .send({ reason: 'Fin du contrôle' });
        s.check(2);
        expect(reactivate.status).toBe(200);
        expect((await s.http.get('/auth/me', memberToken)).status).toBe(200);
      });
    }, 'http');

    c.scenario('ecriture', 'désactivation d’une appartenance par l’administrateur : effet immédiat, autres membres intacts', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self }) => {
          const target = await x.member(self);
          const peer = await x.member(self);
          const adminToken = s.token(self, 'admin');
          const tokens = { target: x.tokenFor(self, target), peer: x.tokenFor(self, peer) };
          const started = performance.now();
          const disable = await s.http.post(`/users/${target.userId}/disable`, adminToken);
          const refused = await s.http.get('/auth/me', tokens.target);
          const delay = performance.now() - started;
          s.check(4);
          expect(disable.status).toBe(200);
          expect(refused.status).toBe(403);
          expect((refused.body as { errorCode?: string; code?: string }).errorCode ?? (refused.body as { code?: string }).code).toBe('MEMBERSHIP_DISABLED');
          expect((await s.http.get('/auth/me', tokens.peer)).status).toBe(200);
          measure('SC-007 immédiat', `désactivation d'une appartenance : refus constaté ${Math.round(delay)} ms après la demande`);
          // Réactivation : la désactivation avait fermé les sessions, l'ancien jeton reste révoqué.
          await s.http.post(`/users/${target.userId}/enable`, adminToken);
          s.check();
          expect((await s.http.get('/auth/me', tokens.target)).status).toBe(401);
        });
      });
    }, 'http');

    // ── Suspension : délai réel sans invalidation (autre instance) ──────────────────────────
    c.scenario('ecriture', 'SC-007 : délai maximal réel d’une suspension, d’une désactivation d’appartenance ou de compte vue d’une autre instance', async (s) => {
      await withExtras(s, async (x) => {
        const cases: Array<{
          label: string;
          arrange: (t: Awaited<ReturnType<Extras['tenant']>>) => Promise<void>;
          expected: number;
        }> = [
          {
            label: 'suspension du tenant',
            expected: 403,
            arrange: async (t) => setTenantStatus(s, t.world.tenantId, 'suspended'),
          },
          {
            label: 'désactivation de l’appartenance',
            expected: 403,
            arrange: async (t) => {
              await runAsPlatform(
                () =>
                  s.capp.prisma.appUser.updateMany({
                    where: { userId: t.member.userId, tenantId: t.world.tenantId },
                    data: { isDisabled: true },
                  }),
                unscoped,
              );
            },
          },
          {
            label: 'désactivation du compte',
            expected: 401,
            arrange: async (t) => {
              await runAsPlatform(
                () =>
                  s.capp.prisma.account.update({
                    where: { accountId: t.member.accountId },
                    data: { isDisabled: true },
                    select: { accountId: true },
                  }),
                unscoped,
              );
            },
          },
        ];
        const prepared = await Promise.all(
          cases.map(async (k) => {
            const tenant = await x.tenant(k.label);
            const token = x.tokenFor(tenant.world, tenant.member);
            return { ...k, tenant, token };
          }),
        );
        invalidateAuthCache();
        // Amorçage du cache d'authentification : chaque session est connue et valide.
        for (const p of prepared) expect((await s.http.get('/auth/me', p.token)).status).toBe(200);
        s.check(prepared.length);

        // Changement d'état écrit directement en base, sans `invalidateAuthCache()` : c'est ce que voit
        // une instance de l'API qui n'a pas traité la demande.
        const started = performance.now();
        for (const p of prepared) await p.arrange(p.tenant);
        const delays = await Promise.all(
          prepared.map(async (p) => {
            let status = (await s.http.get('/auth/me', p.token)).status;
            const stillCached = status === 200;
            while (status === 200 && performance.now() - started < SC007_LIMIT_MS + 5_000) {
              await sleep(POLL_STEP_MS);
              status = (await s.http.get('/auth/me', p.token)).status;
            }
            return { label: p.label, stillCached, status, delay: performance.now() - started, expected: p.expected };
          }),
        );
        for (const d of delays) {
          s.check(2);
          expect(d.status).toBe(d.expected);
          expect(d.delay).toBeLessThan(SC007_LIMIT_MS);
          expect(d.delay).toBeLessThanOrEqual(AUTH_CACHE_TTL_MS + 1_500);
        }
        measure(
          'SC-007 autre instance',
          `durée de vie du cache ${AUTH_CACHE_TTL_MS} ms ; délais constatés : ${delays
            .map((d) => `${d.label} ${Math.round(d.delay)} ms${d.stillCached ? ' (servi par le cache au premier essai)' : ''}`)
            .join(' ; ')} ; maximum ${Math.round(Math.max(...delays.map((d) => d.delay)))} ms pour une exigence de ${SC007_LIMIT_MS} ms`,
        );
      });
    }, 'http');

    c.scenario('ecriture', 'désactivation d’un compte : effet immédiat par invalidation, appartenances d’autres comptes intactes', async (s) => {
      await withExtras(s, async (x) => {
        await s.bothWays(async ({ self }) => {
          const target = await x.member(self);
          const bystander = s.token(self, 'admin');
          const token = x.tokenFor(self, target);
          s.check();
          expect((await s.http.get('/auth/me', token)).status).toBe(200);
          await runAsPlatform(
            () => s.capp.prisma.account.update({ where: { accountId: target.accountId }, data: { isDisabled: true }, select: { accountId: true } }),
            unscoped,
          );
          invalidateAuthCache();
          const refused = await s.http.get('/auth/me', token);
          s.check(2);
          expect(refused.status).toBe(401);
          expect((await s.http.get('/auth/me', bystander)).status).toBe(200);
        });
      });
    }, 'http');

    // ── Profil de l'organisation ────────────────────────────────────────────────────────────
    c.scenario('ecriture', 'HTTP : profil de l’organisation : lecture et mise à jour de la sienne seulement', async (s) => {
      await withExtras(s, async (x) => {
        const mine = await x.tenant('Profil');
        const before = await runAsPlatform(
          () => s.capp.prisma.tenant.findUnique({ where: { tenantId: s.world.A.tenantId }, select: { name: true, legalName: true } }),
          unscoped,
        );
        const token = x.tokenFor(mine.world, mine.admin);
        const read = await s.http.get('/tenant/profile', token);
        s.check(3);
        expect(read.status).toBe(200);
        s.noLeak(responseBody(read), s.world.A, 'GET /tenant/profile');
        const patch = await s.http.patch('/tenant/profile', token).send({ name: 'Organisation renommée' });
        expect(patch.status).toBe(200);
        const after = await runAsPlatform(
          () => s.capp.prisma.tenant.findUnique({ where: { tenantId: s.world.A.tenantId }, select: { name: true, legalName: true } }),
          unscoped,
        );
        expect(after).toEqual(before);
        // Un membre non administrateur est refusé.
        const denied = await s.http.get('/tenant/profile', x.tokenFor(mine.world, mine.member));
        s.check();
        expect(denied.status).toBe(403);
      });
    }, 'http');

    // ── Console : lecture des organisations par l'exploitant ────────────────────────────────
    c.scenario('liste', 'console : liste et fiche d’une organisation sans aucun contenu documentaire', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const list = await s.http.get('/platform/tenants?pageSize=100', operator.token);
        const ids = (list.body as { items: Array<{ tenantId: number }> }).items.map((t) => t.tenantId);
        s.check(3);
        expect(list.status).toBe(200);
        expect(ids).toEqual(expect.arrayContaining([s.world.A.tenantId, s.world.B.tenantId]));
        for (const t of [s.world.A, s.world.B]) {
          const detail = await s.http.get(`/platform/tenants/${t.tenantId}`, operator.token);
          expect(detail.status).toBe(200);
          s.noLeak(responseBody(detail), contentOf(t), `fiche de l’organisation ${t.key}`);
        }
        s.noLeak(responseBody(list), contentOf(s.world.A), 'liste des organisations');
        s.noLeak(responseBody(list), contentOf(s.world.B), 'liste des organisations');
      });
    }, 'http');

    c.scenario('ecriture', 'console : identité d’une organisation, une seule à la fois', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const target = await x.tenant('Renommee');
        const before = await runAsPlatform(
          () => s.capp.prisma.tenant.findMany({ where: { tenantId: { in: [s.world.A.tenantId, s.world.B.tenantId] } }, select: { tenantId: true, name: true }, orderBy: { tenantId: 'asc' } }),
          unscoped,
        );
        const res = await s.http.patch(`/platform/tenants/${target.world.tenantId}`, operator.token).send({ name: 'Nom modifié par l’exploitant' });
        const after = await runAsPlatform(
          () => s.capp.prisma.tenant.findMany({ where: { tenantId: { in: [s.world.A.tenantId, s.world.B.tenantId] } }, select: { tenantId: true, name: true }, orderBy: { tenantId: 'asc' } }),
          unscoped,
        );
        s.check(2);
        expect(res.status).toBe(200);
        expect(after).toEqual(before);
      });
    }, 'http');
  },
);

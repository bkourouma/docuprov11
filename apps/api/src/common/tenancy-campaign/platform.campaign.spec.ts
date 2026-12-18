// Campagne d'étanchéité — module `platform` : séparation des jetons (tenant, sélection,
// exploitant), console de l'exploitant, journal de la plateforme. Un jeton de tenant est refusé sur
// toute route `/platform` ; un jeton d'exploitant ou de sélection est refusé sur toute route de
// tenant ; le journal de la plateforme n'est lisible que de l'exploitant.
import { runAsTenant } from '@archivage/db';
import { AccessInquiriesController } from '../../modules/access-inquiries/access-inquiries.controller';
import { AccessInquiriesModule } from '../../modules/access-inquiries/access-inquiries.module';
import { AccountController, AccountPublicController } from '../../modules/account/account.controller';
import { AccountModule } from '../../modules/account/account.module';
import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { AuthController } from '../../modules/auth/auth.controller';
import { DocumentsController } from '../../modules/documents/documents.controller';
import { DocumentsModule } from '../../modules/documents/documents.module';
import { GED_GOVERNANCE_QUEUE_TOKEN } from '../../modules/governance/governance-queue.provider';
import { GovernanceController } from '../../modules/governance/governance.controller';
import { GovernanceModule } from '../../modules/governance/governance.module';
import {
  InvitationAcceptAuthenticatedController,
  InvitationsController,
  PublicInvitationsController,
} from '../../modules/invitations/invitations.controller';
import { InvitationsModule } from '../../modules/invitations/invitations.module';
import { EmailService } from '../../modules/notifications/email.service';
import { NotificationsController } from '../../modules/notifications/notifications.controller';
import { NotificationsModule } from '../../modules/notifications/notifications.module';
import { OperatorsController } from '../../modules/platform/operators.controller';
import { PlatformAuditController } from '../../modules/platform/platform-audit.controller';
import { PlatformModule } from '../../modules/platform/platform.module';
import { RolesController } from '../../modules/roles/roles.controller';
import { RolesModule } from '../../modules/roles/roles.module';
import { ScanAgentKeysController } from '../../modules/scan-agent-keys/scan-agent-keys.controller';
import { TenantAiOperatorController } from '../../modules/tenant-ai/tenant-ai-operator.controller';
import { TenantsController } from '../../modules/tenants/tenants.controller';
import { TenantProfileController } from '../../modules/tenants/profile/tenant-profile.controller';
import { UsersController } from '../../modules/users/users.controller';
import { UsersModule } from '../../modules/users/users.module';
import { describeCampaign, responseBody, type Scenario } from './harness/index.fake';
import { createMailDouble, fillPath, routesOf, selectionToken, withExtras, type RouteInfo } from './helpers-b.fake';

const mail = createMailDouble();
const queueDouble = () => ({ add: async () => ({}), close: async () => undefined });

const PLATFORM_CONTROLLERS = [OperatorsController, PlatformAuditController, TenantsController, TenantAiOperatorController];
const TENANT_CONTROLLERS = [
  AuthController,
  UsersController,
  RolesController,
  InvitationsController,
  InvitationAcceptAuthenticatedController,
  PublicInvitationsController,
  AccessInquiriesController,
  NotificationsController,
  AccountController,
  AccountPublicController,
  ScanAgentKeysController,
  TenantProfileController,
  GovernanceController,
  DocumentsController,
];

describeCampaign(
  {
    module: 'platform',
    title: 'plateforme (séparation des jetons, console, journal)',
    modules: [
      PlatformModule,
      UsersModule,
      RolesModule,
      InvitationsModule,
      AccessInquiriesModule,
      NotificationsModule,
      AccountModule,
      DocumentsModule,
      GovernanceModule,
    ],
    overrides: [
      { provide: EmailService, useValue: mail.service },
      { provide: GED_AI_QUEUE_TOKEN, useValue: queueDouble() },
      { provide: GED_GOVERNANCE_QUEUE_TOKEN, useValue: queueDouble() },
    ],
  },
  (c) => {
    const send = (s: Scenario, route: RouteInfo, token: string | undefined, id: number) => {
      const path = fillPath(route.path, {}, id);
      switch (route.method) {
        case 'GET':
          return s.http.get(path, token);
        case 'POST':
          return s.http.post(path, token).send({});
        case 'PUT':
          return s.http.put(path, token).send({});
        case 'PATCH':
          return s.http.patch(path, token).send({});
        case 'DELETE':
          return s.http.delete(path, token);
      }
    };
    const codeOf = (body: unknown): string | undefined => (body as { errorCode?: string; code?: string }).errorCode ?? (body as { code?: string }).code;

    // ── Un jeton de tenant sur la console ───────────────────────────────────────────────────
    c.scenario('lecture', 'jeton de tenant refusé sur toute route de la console', async (s) => {
      const routes = routesOf(...PLATFORM_CONTROLLERS);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self, 'admin');
        for (const route of routes) {
          const res = await send(s, route, token, other.tenantId);
          s.check(3);
          expect(res.status).toBe(403);
          expect(codeOf(res.body)).toBe('PLATFORM_TOKEN_REQUIRED');
          s.noLeak(responseBody(res), other, `${route.method} ${route.path}`);
        }
        expect(routes.length).toBeGreaterThanOrEqual(20);
        s.check();
      });
    }, 'http');

    c.scenario('ecriture', 'jeton de tenant : suspension, réactivation et réglages d’un autre tenant sans effet', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self, 'admin');
        const suspend = await s.http.post(`/platform/tenants/${other.tenantId}/suspend`, token).send({ reason: 'Essai de la campagne' });
        const own = await s.http.post(`/platform/tenants/${self.tenantId}/suspend`, token).send({ reason: 'Essai de la campagne' });
        const ai = await s.http.put(`/platform/tenants/${other.tenantId}/ai-settings`, token).send({ provider: 'x' });
        s.check(4);
        expect([suspend.status, own.status, ai.status]).toEqual([403, 403, 403]);
        // Rien n'a changé : les deux tenants restent actifs et utilisables.
        expect((await s.http.get('/auth/me', token)).status).toBe(200);
        expect((await s.http.get('/auth/me', s.token(other, 'admin'))).status).toBe(200);
      });
    }, 'http');

    // ── Un jeton d'exploitant ou de sélection sur les routes de tenant ──────────────────────
    c.scenario('lecture', 'jeton d’exploitant refusé sur toute route de tenant', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const routes = routesOf(...TENANT_CONTROLLERS).filter((r) => !r.isPublic && !r.isPlatform);
        await s.bothWays(async ({ other }) => {
          for (const route of routes) {
            const res = await send(s, route, operator.token, other.users.member.userId);
            s.check(2);
            expect(res.status).toBe(403);
            expect(codeOf(res.body)).toBe('TENANT_TOKEN_REQUIRED');
          }
        });
        s.check();
        expect(routes.length).toBeGreaterThanOrEqual(50);
      });
    }, 'http');

    c.scenario('lecture', 'jeton de sélection : refusé sur la console et sur les routes de tenant, hors changement d’organisation', async (s) => {
      await withExtras(s, async (x) => {
        const acc = await x.account({ verifiedEmail: true });
        await x.member(s.world.A, { accountId: acc.accountId, login: acc.login });
        await x.member(s.world.B, { accountId: acc.accountId, login: acc.login });
        const token = selectionToken(x.jwt, acc);
        const tenantRoutes = routesOf(...TENANT_CONTROLLERS).filter((r) => !r.isPublic && !r.isPlatform);
        const allowed = new Set(['GET /auth/tenants', 'POST /auth/switch-tenant', 'POST /auth/open-platform', 'POST /invitations/accept-authenticated']);
        let played = 0;
        for (const route of tenantRoutes) {
          if (allowed.has(`${route.method} ${route.path}`)) continue;
          const res = await send(s, route, token, 1);
          s.check(2);
          expect(res.status).toBe(403);
          expect(codeOf(res.body)).toBe('TENANT_TOKEN_REQUIRED');
          played++;
        }
        for (const route of routesOf(...PLATFORM_CONTROLLERS)) {
          const res = await send(s, route, token, 1);
          s.check(2);
          expect(res.status).toBe(403);
          expect(codeOf(res.body)).toBe('TENANT_TOKEN_REQUIRED');
          played++;
        }
        s.check();
        expect(played).toBeGreaterThanOrEqual(60);
        // Le changement d'organisation reste ouvert à ce jeton, vers ses seules organisations.
        const own = await s.http.post('/auth/switch-tenant', token).send({ tenantId: s.world.A.tenantId });
        s.check();
        expect(own.status).toBe(200);
      });
    }, 'http');

    // ── Console de l'exploitant ─────────────────────────────────────────────────────────────
    c.scenario('liste', 'console : comptes exploitants, sans aucun collaborateur de tenant', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const res = await s.http.get('/platform/operators', operator.token);
        s.check(3);
        expect(res.status).toBe(200);
        s.noLeak(responseBody(res), s.world.A, 'GET /platform/operators');
        s.noLeak(responseBody(res), s.world.B, 'GET /platform/operators');
        expect((res.body as Array<{ accountId: number }>).map((o) => o.accountId)).toContain(operator.accountId);
      });
    }, 'http');

    c.scenario('lecture', 'console : l’exploitant n’entre dans aucun tenant par un jeton de tenant fabriqué', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        // Un compte exploitant sans appartenance ne peut pas signer un jeton de tenant valable.
        const forged = x.jwt.sign({
          sub: s.world.A.users.admin.userId,
          userId: s.world.A.users.admin.userId,
          accountId: operator.accountId,
          tenantId: s.world.A.tenantId,
          isOperator: true,
          username: operator.login,
          isAdmin: true,
          userGroupId: s.world.A.users.admin.userGroupId,
          ep: 0,
          tep: 0,
          aep: 0,
          typ: 'tenant',
        });
        const res = await s.http.get('/auth/me', forged);
        s.check(2);
        expect(res.status).toBe(401);
        s.noLeak(responseBody(res), s.world.A, 'jeton de tenant fabriqué');
      });
    }, 'http');

    // ── Journal de la plateforme ────────────────────────────────────────────────────────────
    c.scenario('liste', 'journal de la plateforme : lisible de l’exploitant, refusé aux tenants', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        const target = await x.tenant('Journal');
        const suspend = await s.http
          .post(`/platform/tenants/${target.world.tenantId}/suspend`, operator.token)
          .send({ reason: 'Trace de la campagne' });
        await s.http.post(`/platform/tenants/${target.world.tenantId}/reactivate`, operator.token).send({ reason: 'Fin de la trace' });
        const log = await s.http.get(`/platform/audit?tenantId=${target.world.tenantId}`, operator.token);
        const actions = (log.body as { items?: Array<{ action: string }> }).items?.map((e) => e.action) ?? (log.body as Array<{ action: string }>).map((e) => e.action);
        s.check(4);
        expect(suspend.status).toBe(200);
        expect(log.status).toBe(200);
        expect(actions).toEqual(expect.arrayContaining(['tenant.suspend', 'tenant.reactivate']));
        // Aucun contenu de tenant dans le journal de l'exploitant.
        s.noLeak(responseBody(log), s.world.A, 'journal de la plateforme');
        await s.bothWays(async ({ self }) => {
          for (const token of [s.token(self, 'admin'), x.tokenFor(target.world, target.admin)]) {
            const denied = await s.http.get('/platform/audit', token);
            s.check(2);
            expect(denied.status).toBe(403);
            expect(JSON.stringify(denied.body)).not.toContain('tenant.suspend');
          }
        });
      });
    }, 'http');

    c.scenario('lecture', 'journal de la plateforme : illisible depuis le contexte d’un tenant, hors du journal du tenant', async (s) => {
      await withExtras(s, async (x) => {
        const operator = await x.operator();
        await s.http
          .post(`/platform/tenants/${s.world.A.tenantId}/suspend`, operator.token)
          .send({ reason: 'Trace de la campagne' });
        await s.http
          .post(`/platform/tenants/${s.world.A.tenantId}/reactivate`, operator.token)
          .send({ reason: 'Fin de la trace' });
        await s.bothWays(async ({ self }) => {
          const read = await runAsTenant(self.tenantId, () =>
            s.capp.prisma.platformAudit.findMany({ take: 5 }),
          ).then(
            (rows) => ({ rows }),
            (error: unknown) => ({ error: (error as Error).name }),
          );
          s.check(2);
          // Le client cloisonné refuse la lecture, ou ne rend rien : jamais une trace de l'exploitant.
          expect('rows' in read ? read.rows : []).toEqual([]);
          // Le journal propre au tenant ne reçoit aucune trace de la console.
          const own = await s.asTenant(self, () =>
            s.capp.prisma.dataChangeAudit.count({ where: { objectRef: { contains: 'tenant.suspend' } } }),
          );
          expect(own).toBe(0);
        });
      });
    });
  },
);

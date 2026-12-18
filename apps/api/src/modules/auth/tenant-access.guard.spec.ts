import 'reflect-metadata';
import { type ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ALLOW_TENANT_SELECTION_KEY } from './allow-tenant-selection.decorator';
import { TENANT_SUSPENDED_MESSAGE } from './auth-errors';
import type { AuthUser } from './auth.types';
import { PLATFORM_ROUTE_KEY } from './platform-route.decorator';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ALLOW_SCAN_AGENT_KEY } from './scan-agent-key.decorator';
import type { TenantAccess } from './tenant-access';
import { TenantAccessGuard } from './tenant-access.guard';

type Req = { headers: Record<string, never>; tenantAccess?: TenantAccess; user?: AuthUser };

function run(access: TenantAccess | undefined, opts: { meta?: string[]; user?: Partial<AuthUser> } = {}) {
  const req: Req = {
    headers: {},
    ...(access ? { tenantAccess: access } : {}),
    ...(opts.user ? { user: opts.user as AuthUser } : {}),
  };
  const ctx = {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => req }),
  } as unknown as ExecutionContext;
  const meta = opts.meta ?? [];
  const reflector = {
    getAllAndOverride: (key: string) => meta.includes(key) || undefined,
  } as unknown as Reflector;
  return () => new TenantAccessGuard(reflector).canActivate(ctx);
}

const tenantAccess = (state: TenantAccess['state'], extra: Partial<TenantAccess> = {}): TenantAccess => ({
  state,
  source: 'jwt',
  tokenType: 'tenant',
  tenantId: 3,
  userId: 9,
  accountId: 5,
  ...extra,
});
const user = { userId: 9, tenantId: 3, accountId: 5 };

async function errorOf(fn: () => unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  try {
    fn();
  } catch (e) {
    const ex = e as ForbiddenException | UnauthorizedException;
    return { status: ex.getStatus(), body: ex.getResponse() as Record<string, unknown> };
  }
  throw new Error('aucune erreur levée');
}

describe('TenantAccessGuard — états refusés', () => {
  it('tenant suspendu : 403 TENANT_SUSPENDED et message dédié', async () => {
    const e = await errorOf(run(tenantAccess('tenant_suspended'), { user }));
    expect(e.status).toBe(403);
    expect(e.body).toMatchObject({ code: 'TENANT_SUSPENDED', message: TENANT_SUSPENDED_MESSAGE });
    expect(TENANT_SUSPENDED_MESSAGE).toBe("L'accès de votre organisation est suspendu.");
  });

  it('appartenance désactivée : 403 MEMBERSHIP_DISABLED', async () => {
    const e = await errorOf(run(tenantAccess('membership_disabled'), { user }));
    expect(e.status).toBe(403);
    expect(e.body.code).toBe('MEMBERSHIP_DISABLED');
  });

  it('compte désactivé : 401', async () => {
    const e = await errorOf(run(tenantAccess('account_disabled'), { user }));
    expect(e.status).toBe(401);
    expect(e.body.code).toBe('ACCOUNT_DISABLED');
  });

  it('époque de session périmée ou ancien jeton : 401 SESSION_REVOKED', async () => {
    const e = await errorOf(run(tenantAccess('session_revoked'), { user }));
    expect(e.status).toBe(401);
    expect(e.body.code).toBe('SESSION_REVOKED');
  });

  it('un jeton de sélection est refusé sur une route de tenant (403)', async () => {
    const access: TenantAccess = { state: 'ok', source: 'jwt', tokenType: 'select', accountId: 5 };
    const e = await errorOf(run(access, { user: { userId: 0, accountId: 5 } }));
    expect(e.status).toBe(403);
    expect(e.body.code).toBe('TENANT_TOKEN_REQUIRED');
  });

  it('un jeton d’exploitant est refusé sur une route de tenant (403)', async () => {
    const access: TenantAccess = { state: 'ok', source: 'jwt', tokenType: 'platform', accountId: 5, isOperator: true };
    const e = await errorOf(run(access, { user: { userId: 0, accountId: 5 } }));
    expect(e.status).toBe(403);
    expect(e.body.code).toBe('TENANT_TOKEN_REQUIRED');
  });

  it('un jeton de tenant est refusé sur une route réservée à l’exploitant (403), même pour un exploitant', async () => {
    const e = await errorOf(run(tenantAccess('ok', { isOperator: true }), { meta: [PLATFORM_ROUTE_KEY], user }));
    expect(e.status).toBe(403);
    expect(e.body.code).toBe('PLATFORM_TOKEN_REQUIRED');
  });

  it('la clé d’agent est refusée là où la route ne l’autorise pas', async () => {
    const access: TenantAccess = { state: 'ok', source: 'api_key', tokenType: 'tenant', tenantId: 3 };
    const e = await errorOf(run(access, { user: { userId: -1, tenantId: 3 } }));
    expect(e.status).toBe(401);
  });

  it('clé d’agent d’un tenant suspendu : 403 TENANT_SUSPENDED', async () => {
    const access: TenantAccess = { state: 'tenant_suspended', source: 'api_key', tokenType: 'tenant', tenantId: 3 };
    const e = await errorOf(run(access, { meta: [ALLOW_SCAN_AGENT_KEY], user: { userId: -1, tenantId: 3 } }));
    expect(e.status).toBe(403);
    expect(e.body.code).toBe('TENANT_SUSPENDED');
  });

  it('identité authentifiée sans état d’accès (middleware absent) : refusée', async () => {
    const e = await errorOf(run(undefined, { user }));
    expect(e.status).toBe(401);
    expect(e.body.code).toBe('SESSION_REVOKED');
  });

  it('identité du jeton différente de celle vérifiée par le middleware : refusée', async () => {
    const e = await errorOf(run(tenantAccess('ok'), { user: { userId: 9, tenantId: 4, accountId: 5 } }));
    expect(e.status).toBe(401);
  });
});

describe('TenantAccessGuard — états acceptés', () => {
  it('session de tenant en règle', () => {
    expect(run(tenantAccess('ok'), { user })()).toBe(true);
  });

  it('route publique : rien n’est regardé, même tenant suspendu', () => {
    expect(run(tenantAccess('tenant_suspended'), { meta: [IS_PUBLIC_KEY] })()).toBe(true);
  });

  it('aucun état et aucune identité : la main revient à JwtAuthGuard (401 de sa part)', () => {
    expect(run(undefined)()).toBe(true);
    expect(run({ state: 'none', source: 'none' })()).toBe(true);
  });

  it('jeton de sélection sur une route @AllowTenantSelection()', () => {
    const access: TenantAccess = { state: 'ok', source: 'jwt', tokenType: 'select', accountId: 5 };
    expect(run(access, { meta: [ALLOW_TENANT_SELECTION_KEY], user: { userId: 0, accountId: 5 } })()).toBe(true);
  });

  it('changement d’organisation possible depuis un tenant suspendu ou une appartenance désactivée', () => {
    for (const state of ['tenant_suspended', 'membership_disabled'] as const) {
      expect(run(tenantAccess(state), { meta: [ALLOW_TENANT_SELECTION_KEY], user })()).toBe(true);
    }
  });

  it('...mais jamais depuis un compte désactivé ni une session révoquée', async () => {
    for (const state of ['account_disabled', 'session_revoked'] as const) {
      const e = await errorOf(run(tenantAccess(state), { meta: [ALLOW_TENANT_SELECTION_KEY], user }));
      expect(e.status).toBe(401);
    }
  });

  it('jeton d’exploitant sur une route @PlatformRoute()', () => {
    const access: TenantAccess = { state: 'ok', source: 'jwt', tokenType: 'platform', accountId: 5, isOperator: true };
    expect(run(access, { meta: [PLATFORM_ROUTE_KEY], user: { userId: 0, accountId: 5 } })()).toBe(true);
  });

  it('clé d’agent sur une route @AllowScanAgentKey()', () => {
    const access: TenantAccess = { state: 'ok', source: 'api_key', tokenType: 'tenant', tenantId: 3 };
    expect(run(access, { meta: [ALLOW_SCAN_AGENT_KEY], user: { userId: -1, tenantId: 3 } })()).toBe(true);
  });
});

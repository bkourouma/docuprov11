import 'reflect-metadata';
import { getTenantContext, getTenantScope, isPlatformContext } from '@archivage/db';
import type { AuthAccessService } from './auth-access.service';
import type { RequestWithTenantAccess, TenantAccess } from './tenant-access';
import { TenantContextMiddleware } from './tenant-context.middleware';

const tick = () => new Promise((resolve) => setTimeout(resolve, 1));

function build(result: TenantAccess | Error) {
  const resolve = jest.fn(async () => {
    if (result instanceof Error) throw result;
    return result;
  });
  const middleware = new TenantContextMiddleware({ resolve } as unknown as AuthAccessService);
  return { middleware, resolve };
}

/** `next` observe le contexte à l'appel ET après des attentes (tout le pipeline Nest est asynchrone). */
function observer() {
  const seen: { kind?: string; tenantId?: number; userId?: number | null; later?: string; called: number } = {
    called: 0,
  };
  const next = jest.fn(async (error?: unknown) => {
    if (error) return;
    seen.called += 1;
    seen.kind = getTenantScope()?.kind;
    seen.tenantId = getTenantContext()?.tenantId;
    seen.userId = getTenantContext()?.userId;
    await tick();
    seen.later = getTenantScope()?.kind;
  });
  return { seen, next };
}

const req = (): RequestWithTenantAccess => ({ headers: { authorization: 'Bearer x' } });

describe('TenantContextMiddleware', () => {
  it('état ok (tenant) : next() est appelé DANS le contexte tenant, qui reste en place ensuite', async () => {
    const { middleware } = build({
      state: 'ok',
      source: 'jwt',
      tokenType: 'tenant',
      tenantId: 3,
      userId: 9,
      accountId: 5,
      isOperator: true,
    });
    const { seen, next } = observer();
    const request = req();

    await middleware.use(request, {}, next);
    await tick();
    await tick();

    expect(seen).toMatchObject({ called: 1, kind: 'tenant', tenantId: 3, userId: 9, later: 'tenant' });
    expect(request.tenantAccess?.state).toBe('ok');
    // Le contexte ne déborde pas hors de la requête.
    expect(getTenantScope()).toBeUndefined();
  });

  it('isOperator est transmis au contexte, sans rien accorder', async () => {
    const { middleware } = build({
      state: 'ok',
      source: 'jwt',
      tokenType: 'tenant',
      tenantId: 3,
      userId: 9,
      accountId: 5,
      isOperator: true,
    });
    let ctx;
    await middleware.use(req(), {}, () => {
      ctx = getTenantContext();
    });
    expect(ctx).toEqual({ tenantId: 3, userId: 9, accountId: 5, isOperator: true });
  });

  it('clé d’agent reconnue : contexte du tenant de la clé, sans utilisateur', async () => {
    const { middleware } = build({ state: 'ok', source: 'api_key', tokenType: 'tenant', tenantId: 8 });
    let ctx;
    await middleware.use(req(), {}, () => {
      ctx = getTenantContext();
    });
    expect(ctx).toEqual({ tenantId: 8, userId: null, accountId: null, isOperator: false });
  });

  it('jeton d’exploitant : contexte plateforme', async () => {
    const { middleware } = build({
      state: 'ok',
      source: 'jwt',
      tokenType: 'platform',
      accountId: 5,
      userId: null,
      isOperator: true,
    });
    const { seen, next } = observer();
    await middleware.use(req(), {}, next);
    await tick();
    expect(seen.kind).toBe('platform');
    expect(seen.later).toBe('platform');
    expect(isPlatformContext()).toBe(false);
  });

  it.each([
    ['tenant suspendu', { state: 'tenant_suspended', source: 'jwt', tokenType: 'tenant', tenantId: 3 }],
    ['appartenance désactivée', { state: 'membership_disabled', source: 'jwt', tokenType: 'tenant', tenantId: 3 }],
    ['compte désactivé', { state: 'account_disabled', source: 'jwt', tokenType: 'tenant', tenantId: 3 }],
    ['époque périmée', { state: 'session_revoked', source: 'jwt', tokenType: 'tenant', tenantId: 3 }],
    ['jeton de sélection', { state: 'ok', source: 'jwt', tokenType: 'select', accountId: 5 }],
    ['jeton absent ou invalide', { state: 'none', source: 'none' }],
  ] as [string, TenantAccess][])('%s : aucun contexte, l’état est déposé sur la requête', async (_name, access) => {
    const { middleware } = build(access);
    const { seen, next } = observer();
    const request = req();
    await middleware.use(request, {}, next);
    await tick();
    await tick();
    expect(seen.called).toBe(1);
    expect(seen.kind).toBeUndefined();
    expect(seen.later).toBeUndefined();
    expect(request.tenantAccess).toEqual(access);
  });

  it('panne de lecture : la requête échoue (next(erreur)), sans ouvrir de contexte', async () => {
    const failure = new Error('base indisponible');
    const { middleware } = build(failure);
    const { seen, next } = observer();
    await middleware.use(req(), {}, next);
    expect(next).toHaveBeenCalledWith(failure);
    expect(seen.called).toBe(0);
  });

  it('transmet les en-têtes à la résolution', async () => {
    const { middleware, resolve } = build({ state: 'none', source: 'none' });
    const request: RequestWithTenantAccess = { headers: { 'x-api-key': 'k' } };
    await middleware.use(request, {}, () => undefined);
    expect(resolve).toHaveBeenCalledWith(request.headers);
  });
});

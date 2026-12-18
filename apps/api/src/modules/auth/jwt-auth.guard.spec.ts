import { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { AuthUser } from './auth.types';
import { JwtAuthGuard } from './jwt-auth.guard';
import { IS_PUBLIC_KEY } from './public.decorator';
import { ALLOW_SCAN_AGENT_KEY } from './scan-agent-key.decorator';
import type { RequestWithTenantAccess } from './tenant-access';

type Request = RequestWithTenantAccess & { user?: AuthUser };

function context(request: Request): ExecutionContext {
  return {
    getHandler: () => () => undefined,
    getClass: () => class {},
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

/** Reflector simulé : `metadata` liste les clés que la route porte. */
function reflector(...metadata: string[]): Reflector {
  return {
    getAllAndOverride: (key: string) => metadata.includes(key) || undefined,
  } as unknown as Reflector;
}

/**
 * `super.canActivate` déclenche Passport, hors de portée d'un test unitaire : on le remplace par
 * un marqueur, ce qui rend visible « la requête est retombée sur le JWT » — l'assertion qui compte
 * pour prouver qu'aucune porte n'est ouverte.
 */
function guard(reflectorInstance: Reflector): JwtAuthGuard {
  const g = new JwtAuthGuard(reflectorInstance);
  Object.getPrototypeOf(Object.getPrototypeOf(g)).canActivate = () => 'jwt-fallback';
  return g;
}

/**
 * La reconnaissance de la clé (empreinte, révocation, tenant, clé historique) est testée dans
 * `auth-access.service.spec.ts` : ici, le garde ne fait que poser l'identité machine quand le
 * middleware a rattaché la requête à un tenant par une clé.
 */
const AGENT_ACCESS = { state: 'ok', source: 'api_key', tokenType: 'tenant', tenantId: 4 } as const;

describe('JwtAuthGuard — clé de service', () => {
  it('pose l’identité machine rattachée au tenant de la clé, sur une route qui l’autorise', () => {
    const request: Request = { headers: {}, tenantAccess: { ...AGENT_ACCESS } };
    const ok = guard(reflector(ALLOW_SCAN_AGENT_KEY)).canActivate(context(request));

    expect(ok).toBe(true);
    expect(request.user).toEqual({
      userId: -1,
      username: 'scan-agent',
      isAdmin: false,
      userGroupId: null,
      isScanAgent: true,
      tenantId: 4,
      tokenType: 'tenant',
    });
  });

  it('ignore la clé sur une route qui ne l’autorise pas', () => {
    const request: Request = { headers: {}, tenantAccess: { ...AGENT_ACCESS } };
    expect(guard(reflector()).canActivate(context(request))).toBe('jwt-fallback');
    expect(request.user).toBeUndefined();
  });

  it('n’ouvre rien quand aucune clé n’a été reconnue (aucun état, jeton seul, clé inconnue)', () => {
    for (const tenantAccess of [
      undefined,
      { state: 'none', source: 'none' } as const,
      { state: 'ok', source: 'jwt', tokenType: 'tenant', tenantId: 4 } as const,
    ]) {
      const request: Request = { headers: {}, ...(tenantAccess ? { tenantAccess } : {}) };
      expect(guard(reflector(ALLOW_SCAN_AGENT_KEY)).canActivate(context(request))).toBe(
        'jwt-fallback',
      );
      expect(request.user).toBeUndefined();
    }
  });

  it('laisse passer une route publique sans rien regarder', () => {
    const request: Request = { headers: {} };
    expect(guard(reflector(IS_PUBLIC_KEY)).canActivate(context(request))).toBe(true);
    expect(request.user).toBeUndefined();
  });
});

import type { TokenType } from './auth.types';

/**
 * État d'accès calculé par `TenantContextMiddleware` pour la requête, avant tout garde :
 *  - `ok`                  : jeton ou clé valide, contexte ouvert ;
 *  - `tenant_suspended`    : le tenant de la session est suspendu (403 `TENANT_SUSPENDED`) ;
 *  - `membership_disabled` : l'appartenance est désactivée (403 `MEMBERSHIP_DISABLED`) ;
 *  - `account_disabled`    : le compte est désactivé (401) ;
 *  - `session_revoked`     : époque périmée, appartenance inconnue ou ancien jeton (401) ;
 *  - `none`                : aucun jeton ni clé exploitable (le `JwtAuthGuard` répond 401).
 */
export type TenantAccessState =
  | 'ok'
  | 'tenant_suspended'
  | 'membership_disabled'
  | 'account_disabled'
  | 'session_revoked'
  | 'none';

export interface TenantAccess {
  state: TenantAccessState;
  /** D'où vient l'identité : jeton Bearer, clé d'agent (`X-Api-Key`) ou rien. */
  source: 'jwt' | 'api_key' | 'none';
  tokenType?: TokenType;
  tenantId?: number;
  userId?: number | null;
  accountId?: number;
  isOperator?: boolean;
}

/** Requête portant l'état d'accès (posé par le middleware, lu par les gardes). */
export interface RequestWithTenantAccess {
  headers: Record<string, string | string[] | undefined>;
  tenantAccess?: TenantAccess;
  user?: import('./auth.types').AuthUser;
}

export const NO_ACCESS: TenantAccess = Object.freeze({ state: 'none', source: 'none' });

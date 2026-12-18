import { UnauthorizedException } from '@nestjs/common';

/**
 * Nature d'un jeton :
 *  - `tenant`   : session dans UN tenant (appartenance), la seule valable sur les routes métier ;
 *  - `select`   : jeton de sélection (5 min), émis quand le compte a plusieurs tenants accessibles ;
 *    il ne vaut que sur les routes `@AllowTenantSelection()` ;
 *  - `platform` : session d'exploitant (console de la plateforme), sans tenant.
 */
export type TokenType = 'tenant' | 'select' | 'platform';

/**
 * JWT payload carried in the Bearer token (jetons `tenant` et `platform`).
 * `userGroupId` is the effective actor (D7).
 *
 * `sub` reste l'identifiant de l'appartenance (compatibilité avec les lecteurs historiques du
 * jeton) ; il vaut 0 pour un jeton de plateforme, ce qui le rend inutilisable là où un
 * utilisateur est attendu.
 */
export interface JwtPayload {
  sub: number;
  /** Appartenance (utilisateur dans le tenant) ; `null` pour un jeton de plateforme. */
  userId: number | null;
  accountId: number;
  /** Tenant de la session ; `null` pour un jeton de plateforme. */
  tenantId: number | null;
  isOperator: boolean;
  username: string;
  isAdmin: boolean;
  userGroupId: number | null;
  /**
   * Nom affichable de l'acteur, porte par le jeton pour que les ecritures d'audit puissent
   * le figer sans requete supplementaire. Absent des jetons emis avant 2026-09-08 : les
   * appelants retombent sur `username`.
   */
  fullName?: string | null;
  /** Époque de session de l'appartenance, du tenant et du compte à l'émission du jeton. */
  ep: number;
  tep: number;
  aep: number;
  typ: TokenType;
}

/** Jeton de sélection du tenant : uniquement le compte et son époque de session. */
export interface SelectionJwtPayload {
  /** Toujours 0 : un jeton de sélection n'identifie aucun utilisateur de tenant. */
  sub: 0;
  accountId: number;
  aep: number;
  typ: 'select';
}

/** Authenticated user attached to the request after JWT validation. */
export interface AuthUser {
  userId: number;
  username: string;
  isAdmin: boolean;
  userGroupId: number | null;
  /** Nom affichable (peut manquer sur un jeton anterieur au 2026-09-08). */
  fullName?: string | null;
  /**
   * Tenant, compte et qualité d'exploitant : toujours renseignés à l'exécution ; optionnels dans
   * le type pour ne pas casser les specs qui fabriquent des `AuthUser`. Lire le tenant avec
   * `requireTenantId(user)`.
   */
  tenantId?: number;
  accountId?: number;
  isOperator?: boolean;
  /** Nature du jeton présenté (`tenant` pour une session ordinaire ou une clé d'agent). */
  tokenType?: TokenType;
  /**
   * Identité machine issue d'une clé d'agent de numérisation — pas un compte : `userId` ne
   * correspond à aucune ligne, `userGroupId` est `null` (le dépôt n'a pas d'auteur, l'auteur du
   * courrier est saisi à l'enregistrement §05). Ne peut être posée que sur les routes
   * `@AllowScanAgentKey()`.
   */
  isScanAgent?: boolean;
}

/** Tenant de la session ; refuse (401, à se reconnecter) si l'identité n'en porte pas. */
export function requireTenantId(user: Pick<AuthUser, 'tenantId'> | undefined | null): number {
  const tenantId = user?.tenantId;
  if (typeof tenantId !== 'number' || !Number.isSafeInteger(tenantId) || tenantId <= 0) {
    throw new UnauthorizedException({
      code: 'SESSION_REVOKED',
      message: 'Session expirée, veuillez vous reconnecter.',
    });
  }
  return tenantId;
}

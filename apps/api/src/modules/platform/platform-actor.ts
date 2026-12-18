import { UnauthorizedException } from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';

/** Exploitant auteur d'une action de la console (compte, sans appartenance). */
export interface OperatorActor {
  accountId: number;
  /** Nom affichable pour les traces (jamais utilisé pour décider d'un droit). */
  label: string;
}

/**
 * Auteur d'une action de console, lu sur l'identité de la requête. Les routes `@PlatformRoute()`
 * n'acceptent que des jetons d'exploitant (`TenantAccessGuard`) ; ce contrôle est une seconde
 * barrière : une identité qui n'est pas un exploitant n'a jamais d'auteur de console.
 */
export function operatorActorOf(user: AuthUser | undefined): OperatorActor {
  if (
    !user ||
    user.tokenType !== 'platform' ||
    user.isOperator !== true ||
    typeof user.accountId !== 'number' ||
    !Number.isSafeInteger(user.accountId) ||
    user.accountId <= 0
  ) {
    throw new UnauthorizedException({
      code: 'SESSION_REVOKED',
      message: 'Session expirée, veuillez vous reconnecter.',
    });
  }
  return { accountId: user.accountId, label: user.fullName?.trim() || user.username };
}

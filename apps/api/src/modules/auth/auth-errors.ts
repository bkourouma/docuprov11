import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';

/** Codes d'erreur d'authentification renvoyés dans `errorCode` (voir `AllExceptionsFilter`). */
export const AUTH_ERROR = {
  TENANT_SUSPENDED: 'TENANT_SUSPENDED',
  MEMBERSHIP_DISABLED: 'MEMBERSHIP_DISABLED',
  ACCOUNT_DISABLED: 'ACCOUNT_DISABLED',
  SESSION_REVOKED: 'SESSION_REVOKED',
  NO_TENANT_ACCESS: 'NO_TENANT_ACCESS',
  TENANT_TOKEN_REQUIRED: 'TENANT_TOKEN_REQUIRED',
  PLATFORM_TOKEN_REQUIRED: 'PLATFORM_TOKEN_REQUIRED',
  TENANT_NOT_FOUND: 'TENANT_NOT_FOUND',
} as const;

/** Message dédié affiché aux collaborateurs d'un tenant suspendu (FR-006). */
export const TENANT_SUSPENDED_MESSAGE = "L'accès de votre organisation est suspendu.";

export const tenantSuspended = () =>
  new ForbiddenException({ code: AUTH_ERROR.TENANT_SUSPENDED, message: TENANT_SUSPENDED_MESSAGE });

export const membershipDisabled = () =>
  new ForbiddenException({
    code: AUTH_ERROR.MEMBERSHIP_DISABLED,
    message: "Votre accès à cette organisation est désactivé.",
  });

export const accountDisabled = () =>
  new UnauthorizedException({
    code: AUTH_ERROR.ACCOUNT_DISABLED,
    message: 'Votre compte est désactivé.',
  });

export const sessionRevoked = () =>
  new UnauthorizedException({
    code: AUTH_ERROR.SESSION_REVOKED,
    message: 'Session expirée, veuillez vous reconnecter.',
  });

export const noTenantAccess = () =>
  new ForbiddenException({
    code: AUTH_ERROR.NO_TENANT_ACCESS,
    message: "Aucune organisation accessible pour ce compte.",
  });

export const tenantTokenRequired = () =>
  new ForbiddenException({
    code: AUTH_ERROR.TENANT_TOKEN_REQUIRED,
    message: 'Choisissez une organisation pour continuer.',
  });

export const platformTokenRequired = () =>
  new ForbiddenException({
    code: AUTH_ERROR.PLATFORM_TOKEN_REQUIRED,
    message: "Cette route est réservée à l'exploitant de la plateforme.",
  });

/** Réponse unique pour « pas membre », « appartenance désactivée » et « tenant inconnu ». */
export const tenantNotFound = () =>
  new NotFoundException({
    code: AUTH_ERROR.TENANT_NOT_FOUND,
    message: 'Organisation introuvable.',
  });

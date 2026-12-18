/**
 * Messages d'authentification multi-tenant, traduits par `errorCode` (le serveur répond en
 * français seulement). Module logique pur : sans React ni Next, testable par `node:test`.
 */

import { loginErrorMessage } from './api';
import type { SessionReason } from './session';
import { isAuthErrorCode, type AuthErrorCode } from './tenancy-auth';
import type { TFunction, TnFunction } from '../i18n/types';

/** Code d'erreur → texte français (clé de traduction). */
export const AUTH_ERROR_MESSAGES: Record<AuthErrorCode, string> = {
  TENANT_SUSPENDED: "L'accès de votre organisation est suspendu.",
  MEMBERSHIP_DISABLED: 'Votre accès à cette organisation est désactivé.',
  ACCOUNT_DISABLED: 'Votre compte est désactivé.',
  SESSION_REVOKED: 'Votre session a été fermée. Reconnectez-vous.',
  NO_TENANT_ACCESS: "Aucune organisation n'est accessible avec ce compte.",
  TENANT_NOT_FOUND: "Cette organisation est introuvable ou n'est plus accessible.",
  TENANT_TOKEN_REQUIRED: 'Cette action nécessite une session dans une organisation.',
  PLATFORM_TOKEN_REQUIRED: "Cette action est réservée à l'exploitant de la plateforme.",
};

/** Texte traduit d'un code d'erreur d'authentification, ou `null` si le code est inconnu. */
export function authErrorText(code: string | undefined, t: TFunction): string | null {
  return isAuthErrorCode(code) ? t(AUTH_ERROR_MESSAGES[code]) : null;
}

/** Erreur d'un appel d'authentification (forme minimale d'`ApiError`). */
export interface AuthFailure {
  status: number;
  code?: string;
  retryAfter?: string | null;
}

/**
 * Message de l'écran de connexion pour un refus de `POST /auth/login`.
 *
 * Un 401 reste « identifiants invalides », QUEL QUE SOIT le code (compte inconnu, mot de passe
 * faux et compte désactivé restent indistincts). Un 403/404 avec un code connu est traduit par le
 * code (organisation suspendue, aucun accès...) ; tous les tenants suspendus = message de
 * suspension, sans entrée. Le reste suit `loginErrorMessage` (400, 429, panne).
 */
export function loginFailureMessage(
  failure: AuthFailure,
  now: number,
  t: TFunction,
  tn: TnFunction,
): string {
  if (failure.status !== 401) {
    const byCode = authErrorText(failure.code, t);
    if (byCode) return byCode;
  }
  return loginErrorMessage(failure.status, failure.retryAfter ?? null, now, t, tn);
}

/** Texte français de l'avis « jeton de sélection expiré » (retour au formulaire). */
export const SELECTION_EXPIRED_MESSAGE = 'Le délai de choix est dépassé. Saisissez de nouveau vos identifiants.';

/**
 * Message d'un refus de `POST /auth/switch-tenant` ou `/auth/open-platform` (étape de sélection ou
 * sélecteur de la coque). 401 = jeton de sélection expiré (étape de sélection) ; sinon le code ;
 * sinon le message générique du statut (`fallback`).
 */
export function switchFailureMessage(
  failure: AuthFailure,
  fallback: string,
  t: TFunction,
  opts: { duringSelection: boolean },
): string {
  if (failure.status === 401 && opts.duringSelection) return t(SELECTION_EXPIRED_MESSAGE);
  return authErrorText(failure.code, t) ?? fallback;
}

/** Un refus de l'étape de sélection oblige-t-il à revenir au formulaire (jeton périmé) ? */
export function selectionStepExpired(failure: AuthFailure): boolean {
  return failure.status === 401;
}

/** Avis de l'écran de connexion selon la raison de retour (titre + détail, textes français). */
export interface SessionNoticeText {
  title: string;
  description: string;
  type: 'info' | 'warning';
}

export const SESSION_NOTICES: Record<SessionReason | 'expired', SessionNoticeText> = {
  expired: {
    title: 'Votre session a expiré.',
    description: 'Reconnectez-vous pour reprendre là où vous étiez.',
    type: 'info',
  },
  revoked: {
    title: 'Votre session a été fermée.',
    description: 'Reconnectez-vous pour continuer.',
    type: 'info',
  },
  disabled: {
    title: 'Votre compte est désactivé.',
    description: "Contactez l'administrateur de votre organisation.",
    type: 'warning',
  },
  suspended: {
    title: "L'accès de votre organisation est suspendu.",
    description: "Contactez l'administrateur de la plateforme. Si votre compte donne accès à une autre organisation, reconnectez-vous pour y entrer.",
    type: 'warning',
  },
  membership: {
    title: 'Votre accès à cette organisation est désactivé.',
    description: "Contactez l'administrateur de votre organisation.",
    type: 'warning',
  },
};

/** Avis à afficher : la raison si elle est connue, sinon « session expirée » (si `expired`). */
export function sessionNoticeFor(
  expired: boolean,
  reason: SessionReason | null,
): SessionNoticeText | null {
  if (reason) return SESSION_NOTICES[reason];
  return expired ? SESSION_NOTICES.expired : null;
}

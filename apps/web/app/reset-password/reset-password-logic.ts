/**
 * Logique pure de l'écran « Nouveau mot de passe » (lien reçu par e-mail). Sans React.
 * Un lien absent, inconnu, expiré ou déjà utilisé donne le même état : « invalide ».
 */
import { ApiError } from '../lib/api';
import { passwordIssue, passwordIssueMessage } from '../lib/account-api';
import type { TFunction } from '../i18n/types';

export type ResetState =
  | { kind: 'loading' }
  | { kind: 'invalid' }
  /** Le service ne répond pas : on peut réessayer le même lien. */
  | { kind: 'unavailable' }
  | { kind: 'form' }
  | { kind: 'done' };

/** État déduit d'une réponse 2xx de `inspect` : seul `valid: true` ouvre le formulaire. */
export function stateFromInspection(raw: unknown): ResetState {
  const valid = typeof raw === 'object' && raw !== null && (raw as { valid?: unknown }).valid === true;
  return valid ? { kind: 'form' } : { kind: 'invalid' };
}

export function stateFromInspectionError(e: unknown): ResetState {
  if (e instanceof ApiError && (e.status === 0 || e.status === 429 || e.status >= 500)) {
    return { kind: 'unavailable' };
  }
  return { kind: 'invalid' };
}

/** Un 410 à la confirmation : le lien a cessé d'être utilisable entre-temps. */
export function isLinkGone(e: unknown): boolean {
  return e instanceof ApiError && e.status === 410;
}

/** `{reset: true}` seul vaut succès ; toute autre réponse 2xx est traitée comme un échec. */
export function isResetDone(raw: unknown): boolean {
  return typeof raw === 'object' && raw !== null && (raw as { reset?: unknown }).reset === true;
}

export type ResetErrors = Partial<Record<'password' | 'confirmation', string>>;

export function validateReset(password: string, confirmation: string, t: TFunction): ResetErrors {
  const issue = passwordIssue(password, confirmation);
  if (issue === null) return {};
  return issue === 'mismatch'
    ? { confirmation: passwordIssueMessage(issue, t) }
    : { password: passwordIssueMessage(issue, t) };
}

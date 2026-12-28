/**
 * Logique pure de l'écran « Confirmation d'adresse e-mail ». Sans React.
 * Un échec (410, 409, jeton absent) donne un seul état, sans détail sur la cause.
 */
import { ApiError } from '../lib/api';

export type ConfirmState =
  | { kind: 'loading' }
  | { kind: 'success' }
  | { kind: 'failed' }
  /** Le service ne répond pas : le lien n'a pas été consommé, on peut réessayer. */
  | { kind: 'unavailable' };

export function stateFromConfirmation(raw: unknown): ConfirmState {
  const ok = typeof raw === 'object' && raw !== null && (raw as { confirmed?: unknown }).confirmed === true;
  return ok ? { kind: 'success' } : { kind: 'failed' };
}

export function stateFromConfirmationError(e: unknown): ConfirmState {
  if (e instanceof ApiError && (e.status === 0 || e.status === 429 || e.status >= 500)) {
    return { kind: 'unavailable' };
  }
  return { kind: 'failed' };
}

/**
 * Destination du lien de sortie : la racine (première page autorisée) si un jeton de session existe,
 * sinon connexion.
 */
export function exitPath(sessionToken: string | null | undefined): '/' | '/login' {
  return typeof sessionToken === 'string' && sessionToken !== '' ? '/' : '/login';
}

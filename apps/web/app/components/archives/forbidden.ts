import { ApiError } from '../../lib/api';

/** Le serveur a refusé la lecture (403) : l'écran dit « accès refusé », jamais par le texte du message. */
export function isForbidden(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403;
}

/** Refus d'accès (403) : à dire comme tel, et non comme une panne qu'on réessaie. */
import { ApiError } from '../../lib/api';

export function estRefus(erreur: unknown): boolean {
  return erreur instanceof ApiError && erreur.status === 403;
}

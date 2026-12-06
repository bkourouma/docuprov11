import { ApiError } from './api';

/**
 * Logique pure de la fiche document (hors rendu) : classement d'une erreur de chargement et
 * choix du retour. Extraite de la page pour être testée sans navigateur.
 */

export type DetailLoadIssue = 'not-found' | 'forbidden' | 'failed';

/**
 * Classe l'échec de lecture d'une fiche. Seul un statut HTTP fait dire « introuvable » (404) ou
 * « accès refusé » (403) : jamais le texte du message. Toute autre erreur (réseau, 500, jeton
 * expiré non redirigé) est une panne, qui se réessaie.
 */
export function classifyDetailError(e: unknown): DetailLoadIssue {
  if (e instanceof ApiError) {
    if (e.status === 404) return 'not-found';
    if (e.status === 403) return 'forbidden';
  }
  return 'failed';
}

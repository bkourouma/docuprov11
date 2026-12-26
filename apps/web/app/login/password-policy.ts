/**
 * Règles d'un NOUVEAU mot de passe, partagées par l'étape de première connexion et « Mon profil ».
 * Logique pure, testée par `first-login.test.ts`.
 */
import type { TFunction } from '../i18n/types';

/** Longueur minimale imposée par le serveur (`MIN_PASSWORD_LENGTH`). */
export const MIN_PASSWORD_LENGTH = 6;

/**
 * Premier problème du nouveau mot de passe, ou `null`. Un champ vide relève de la règle `required`.
 * Les espaces de bord sont refusés : l'écran de connexion les retire, le compte serait inaccessible.
 * `provisional` (première connexion) : le mot de passe provisoire ne peut pas être reconduit (H29).
 */
export function newPasswordError(
  password: string | null | undefined,
  t: TFunction,
  opts: { provisional?: string } = {},
): string | null {
  if (!password) return null;
  if (password.length < MIN_PASSWORD_LENGTH) {
    return t('Le mot de passe doit faire au moins {min} caractères', { min: MIN_PASSWORD_LENGTH });
  }
  if (password !== password.trim()) return t('Le mot de passe ne doit ni commencer ni finir par un espace.');
  if (opts.provisional !== undefined && password === opts.provisional) {
    return t('Choisissez un mot de passe différent du mot de passe provisoire.');
  }
  return null;
}

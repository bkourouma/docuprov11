// Messages traduits de l'adresse de publication d'un espace. La règle (bornes, motif) reste celle de
// `lib/espaces-logic.ts` (constantes importées) ; seuls les libellés passent par le traducteur.
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';
import { SLUG_MAX, SLUG_MIN, SLUG_PATTERN } from '../../lib/espaces-logic';

/** Traducteur par défaut : le texte français tel quel. */
const frT: TFunction = createTranslator('fr').t;

/** Dite sous le champ quand le serveur répond 409 sur une adresse saisie. */
export function slugCollisionMessage(t: TFunction = frT): string {
  return t('Cette adresse est déjà utilisée par une autre publication. Choisissez-en une autre.');
}

/** Même décision que `validateSlug` (adresse facultative) ; message rendu dans la langue de `t`. */
export function validateSlugT(raw: string, t: TFunction = frT): string | null {
  const slug = raw.trim();
  if (slug === '') return null;
  if (slug.length < SLUG_MIN) return t('L’adresse doit compter au moins {min} caractères.', { min: SLUG_MIN });
  if (slug.length > SLUG_MAX) return t('L’adresse ne peut pas dépasser {max} caractères.', { max: SLUG_MAX });
  if (!SLUG_PATTERN.test(slug)) {
    return t('Utilisez des minuscules, des chiffres et des tirets entre les mots (ex. rapport-annuel-2026).');
  }
  return null;
}

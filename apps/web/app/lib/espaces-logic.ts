// Logique pure des écrans d'espaces GED : adresse de publication (slug), filtres de la liste
// conservés dans l'URL, décision du retour arrière. Sans React ni réseau : testée à part.

import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

const frT: TFunction = getTranslator('fr').t;

/** Mêmes bornes et même motif que le serveur (`space-slug.ts` de l'API). */
export const SLUG_MIN = 3;
export const SLUG_MAX = 120;
export const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/** Dite sous le champ quand le serveur répond 409 sur une adresse saisie. */
export const SLUG_COLLISION_MESSAGE =
  'Cette adresse est déjà utilisée par une autre publication. Choisissez-en une autre.';

/** Vrai si `slug` respecte la règle du serveur (bornes et alphabet). */
export function isValidSlug(slug: string): boolean {
  return slug.length >= SLUG_MIN && slug.length <= SLUG_MAX && SLUG_PATTERN.test(slug);
}

/**
 * Valide l'adresse saisie dans la modale de publication. Le champ est facultatif : vide (ou
 * espaces seuls) = pas d'erreur, le serveur dérive l'adresse du libellé. Rend le message à
 * écrire sous le champ, ou `null` si la saisie convient. `t` : traducteur facultatif (défaut :
 * français), à passer depuis `useT()`.
 */
export function validateSlug(raw: string, t: TFunction = frT): string | null {
  const slug = raw.trim();
  if (slug === '') return null;
  if (slug.length < SLUG_MIN) return t('L’adresse doit compter au moins {min} caractères.', { min: SLUG_MIN });
  if (slug.length > SLUG_MAX) return t('L’adresse ne peut pas dépasser {max} caractères.', { max: SLUG_MAX });
  if (!SLUG_PATTERN.test(slug)) {
    return t('Utilisez des minuscules, des chiffres et des tirets entre les mots (ex. rapport-annuel-2026).');
  }
  return null;
}

/** `SLUG_COLLISION_MESSAGE` dans la langue du traducteur `t` (défaut : français). */
export const slugCollisionMessage = (t: TFunction = frT): string => t(SLUG_COLLISION_MESSAGE);

/** Filtres de la liste des espaces : recherche libre et type (0 à 3). */
export interface SpaceFilters {
  q: string;
  kind: number | undefined;
}

/** Relit les filtres depuis `window.location.search` (avec ou sans « ? »). Valeur invalide = ignorée. */
export function parseSpaceFilters(search: string): SpaceFilters {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const q = params.get('q') ?? '';
  const rawKind = params.get('kind');
  const kind = rawKind !== null && /^[0-3]$/.test(rawKind) ? Number(rawKind) : undefined;
  return { q, kind };
}

/** Chaîne de requête des filtres (« ?q=…&kind=… »), vide quand aucun filtre n'est posé. */
export function spaceFiltersQuery({ q, kind }: SpaceFilters): string {
  const params = new URLSearchParams();
  if (q.trim() !== '') params.set('q', q);
  if (kind !== undefined) params.set('kind', String(kind));
  const s = params.toString();
  return s ? `?${s}` : '';
}

/**
 * Langues de l'API. Module PUR (aucun import Nest) : utilisable dans une requête, un worker, un
 * test. Aligné sur `apps/web/app/i18n/config.ts`.
 */

/** Langues prises en charge. `fr` est la langue source (les clés des dictionnaires) et le repli. */
export const LOCALES = ['fr', 'en', 'es', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'fr';

/** Langues cibles des dictionnaires (tout sauf le français). */
export type TargetLocale = Exclude<Locale, 'fr'>;

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Valeur quelconque (colonne `locale`, cookie, etc.) → langue valide ; repli sur le français. */
export function normalizeLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

const MAX_HEADER_LENGTH = 500;
const MAX_HEADER_ENTRIES = 20;

/**
 * Valeur d'un en-tête `Accept-Language` → langue supportée. On lit les entrées par qualité `q`
 * décroissante (à égalité : ordre d'apparition), on garde la première dont la langue principale
 * (`en-GB` → `en`) est supportée. Aucune entrée supportée, en-tête absent ou illisible : français.
 *
 * @example localeFromAcceptLanguage('ar-EG,ar;q=0.9,en;q=0.8') // 'ar'
 */
export function localeFromAcceptLanguage(header: string | string[] | null | undefined): Locale {
  const raw = Array.isArray(header) ? header.join(',') : header;
  if (typeof raw !== 'string' || raw.length === 0) return DEFAULT_LOCALE;
  const entries = raw
    .slice(0, MAX_HEADER_LENGTH)
    .split(',')
    .slice(0, MAX_HEADER_ENTRIES)
    .map((part, index) => {
      const [tag = '', ...params] = part.trim().split(';');
      const qParam = params.map((p) => p.trim()).find((p) => p.toLowerCase().startsWith('q='));
      const q = qParam === undefined ? 1 : Number(qParam.slice(2));
      return { primary: tag.trim().toLowerCase().split('-')[0] ?? '', q: Number.isFinite(q) ? q : 0, index };
    })
    .filter((e) => e.q > 0 && isLocale(e.primary))
    .sort((a, b) => b.q - a.q || a.index - b.index);
  return entries.length > 0 ? (entries[0]!.primary as Locale) : DEFAULT_LOCALE;
}

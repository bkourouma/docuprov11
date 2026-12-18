/**
 * Configuration des langues de l'application. Module PUR (aucun import React ni Next) : utilisable
 * côté serveur, côté client, dans les tests et dans les fichiers de logique.
 */

/** Langues prises en charge. `fr` est la langue source et le repli. */
export const LOCALES = ['fr', 'en', 'es', 'ar'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'fr';

/** Cookie portant la langue choisie (lu côté serveur dans `app/layout.tsx`). */
export const LOCALE_COOKIE = 'docupro-locale';

/** Durée de vie du cookie : un an. */
export const LOCALE_COOKIE_MAX_AGE_S = 60 * 60 * 24 * 365;

/** Noms de langue écrits dans leur propre langue : ils ne passent JAMAIS par `t()`. */
export const LOCALE_NAMES: Record<Locale, string> = {
  fr: 'Français',
  en: 'English',
  es: 'Español',
  ar: 'العربية',
};

export type Direction = 'ltr' | 'rtl';

export function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (LOCALES as readonly string[]).includes(value);
}

/** Valeur de cookie (ou toute chaîne) → langue valide ; repli sur le français. */
export function normalizeLocale(value: string | null | undefined): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Sens d'écriture : l'arabe s'écrit de droite à gauche. */
export function dirOf(locale: Locale): Direction {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

/**
 * Étiquette BCP 47 passée à `Intl`. L'arabe est forcé en chiffres latins (`-u-nu-latn`) : les
 * numéros de pièce, cotes et montants restent ainsi comparables d'une langue à l'autre.
 */
const INTL_TAGS: Record<Locale, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  ar: 'ar-EG-u-nu-latn',
};

export function intlTag(locale: Locale): string {
  return INTL_TAGS[locale];
}

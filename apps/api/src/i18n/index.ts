/**
 * API publique de l'i18n côté serveur. Voir README.md.
 *
 * - `t(key, vars?)` / `tn(key, count, vars?)` : dans une requête (langue de l'appelant).
 * - `tFor(locale, key, vars?)` / `tnFor(locale, key, count, vars?)` : hors requête.
 */
import { type Locale } from './config';
import { currentLocale } from './locale-context';
import { getTranslator } from './translate';
import type { Vars } from './types';

export * from './config';
export { currentLocale, runWithLocale } from './locale-context';
export { interpolate, variablesOf, createTranslator, getTranslator, translateKey, type Translator } from './translate';
export { I18nModule } from './i18n.module';
export { LocaleMiddleware } from './locale.middleware';
export { UserLocaleService, localeOfUserRecord } from './user-locale.service';
export type { Messages, Entry, Vars, TranslationValue, PluralForms } from './types';

/** Traduit `key` (texte français exact) dans la langue de la requête en cours ; repli : la clé. */
export function t(key: string, vars?: Vars): string {
  return getTranslator(currentLocale()).t(key, vars);
}

/** Pluriel dans la langue de la requête. `key` = forme française « autre » (`'{count} documents'`). */
export function tn(key: string, count: number, vars?: Vars): string {
  return getTranslator(currentLocale()).tn(key, count, vars);
}

/** Comme `t`, pour une langue explicite (worker, e-mail, notification). */
export function tFor(locale: Locale, key: string, vars?: Vars): string {
  return getTranslator(locale).t(key, vars);
}

/** Comme `tn`, pour une langue explicite. */
export function tnFor(locale: Locale, key: string, count: number, vars?: Vars): string {
  return getTranslator(locale).tn(key, count, vars);
}

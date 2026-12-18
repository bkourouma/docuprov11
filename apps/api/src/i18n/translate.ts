import { DEFAULT_LOCALE, type Locale } from './config';
import { messages as defaultRegistry } from './messages';
import type { Messages, PluralForms, TFunction, TnFunction, TranslationValue, Vars } from './types';

/**
 * Traduction : module PUR (sans Nest), même logique et même format `{nom}` que
 * `apps/web/app/i18n/translate.ts`. La clé est le texte français exact ; repli = la clé.
 */

const VAR_RE = /\{(\w+)\}/g;

/** Remplace `{nom}` par `vars.nom`. Une variable absente laisse `{nom}` visible (bug repérable). */
export function interpolate(text: string, vars?: Vars): string {
  if (!vars) return text;
  return text.replace(VAR_RE, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}

/** Noms des variables `{x}` d'un texte (ensemble trié, sans doublon) — utilisé par le test de complétude. */
export function variablesOf(text: string): string[] {
  return [...new Set([...text.matchAll(VAR_RE)].map((m) => m[1]!))].sort();
}

export interface Translator {
  locale: Locale;
  /** `t('Texte français {x}', { x })` — repli sur le français si la traduction manque. */
  t: TFunction;
  /** Pluriel : `tn('{count} documents', n)` ; `{count}` est fourni d'office. */
  tn: TnFunction;
}

function entryOf(registry: Messages, key: string) {
  if (!Object.prototype.hasOwnProperty.call(registry, key)) return undefined;
  return registry[key];
}

function lookup(registry: Messages, key: string, locale: Locale): TranslationValue | undefined {
  if (locale === DEFAULT_LOCALE) return undefined;
  return entryOf(registry, key)?.[locale];
}

/** Traduction d'une clé SANS interpolation (null si absente) — utilisé par le filtre d'exceptions. */
export function translateKey(locale: Locale, key: string, registry: Messages = defaultRegistry): string | null {
  const value = lookup(registry, key, locale);
  const text = typeof value === 'string' ? value : value?.other;
  return text?.trim() ? text : null;
}

function pluralForm(forms: PluralForms, locale: Locale, count: number): string {
  const category = new Intl.PluralRules(locale).select(count);
  return forms[category] || forms.other;
}

/**
 * Construit le traducteur d'une langue. `registry` est injectable pour les tests ; par défaut, le
 * registre de toutes les zones (`messages/index.ts`).
 */
export function createTranslator(locale: Locale, registry: Messages = defaultRegistry): Translator {
  const t: TFunction = (key, vars) => {
    const value = lookup(registry, key, locale);
    const text = typeof value === 'string' ? value : value?.other;
    return interpolate(text?.trim() ? text : key, vars);
  };

  const tn: TnFunction = (key, count, vars) => {
    const all: Vars = { count, ...vars };
    if (locale === DEFAULT_LOCALE) {
      const fr = entryOf(registry, key)?.fr;
      return interpolate(fr?.other?.trim() ? pluralForm(fr, locale, count) : key, all);
    }
    const value = lookup(registry, key, locale);
    if (typeof value === 'string' && value.trim()) return interpolate(value, all);
    if (value && typeof value === 'object' && value.other?.trim()) return interpolate(pluralForm(value, locale, count), all);
    // Pas de traduction : repli sur le français (singulier si l'entrée le fournit).
    const fr = entryOf(registry, key)?.fr;
    return interpolate(fr?.other?.trim() ? pluralForm(fr, DEFAULT_LOCALE, count) : key, all);
  };

  return { locale, t, tn };
}

const cache = new Map<Locale, Translator>();

/** Traducteur mis en cache pour le registre par défaut. */
export function getTranslator(locale: Locale): Translator {
  let tr = cache.get(locale);
  if (!tr) {
    tr = createTranslator(locale);
    cache.set(locale, tr);
  }
  return tr;
}

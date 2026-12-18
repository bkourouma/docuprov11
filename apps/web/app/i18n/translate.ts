import { DEFAULT_LOCALE, dirOf, type Direction, type Locale } from './config';
import { makeFormatters, type Formatters } from './format';
import { messages as defaultRegistry } from './messages';
import type { Messages, TFunction, TnFunction, Vars } from './types';

/**
 * Traduction : module PUR (sans React), utilisé par `useT()` (client), `getT()` (serveur) et
 * directement par les fichiers de logique (`createTranslator(locale).t(...)`).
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
  dir: Direction;
  /** `t('Texte français {x}', { x })` — repli sur le français si la traduction manque. */
  t: TFunction;
  /** Pluriel : `tn(n, 'Un document', '{count} documents')` ; `{count}` est fourni d'office. */
  tn: TnFunction;
  /** Formatage (dates, nombres, tailles) dans la langue courante. */
  format: Formatters;
}

function lookup(registry: Messages, key: string, locale: Locale) {
  if (locale === DEFAULT_LOCALE) return undefined;
  if (!Object.prototype.hasOwnProperty.call(registry, key)) return undefined;
  return registry[key]?.[locale as Exclude<Locale, 'fr'>];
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

  const tn: TnFunction = (count, one, other, vars) => {
    const all: Vars = { count, ...vars };
    const value = lookup(registry, other, locale);
    if (typeof value === 'string' && value.trim()) return interpolate(value, all);
    if (value && typeof value === 'object' && value.other?.trim()) {
      const category = new Intl.PluralRules(locale).select(count);
      return interpolate(value[category] || value.other, all);
    }
    // Pas de traduction : repli sur le français, règle française (0 et 1 au singulier).
    const frCategory = new Intl.PluralRules(DEFAULT_LOCALE).select(count);
    return interpolate(frCategory === 'one' ? one : other, all);
  };

  return { locale, dir: dirOf(locale), t, tn, format: makeFormatters(locale) };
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

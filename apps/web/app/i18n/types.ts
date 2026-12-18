import type { Locale } from './config';

/** Variables d'interpolation : `t('Bonjour {nom}', { nom: 'Awa' })`. */
export type Vars = Record<string, string | number>;

/** Catégories de pluriel d'`Intl.PluralRules`. */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** Formes plurielles d'une traduction ; `other` est obligatoire (repli de toutes les autres). */
export type PluralForms = { other: string } & Partial<Record<Exclude<PluralCategory, 'other'>, string>>;

/** Traduction : un texte, ou des formes plurielles (lues par `tn`). */
export type TranslationValue = string | PluralForms;

/** Une entrée de dictionnaire : les traductions d'un texte français. */
export type Entry = Record<Exclude<Locale, 'fr'>, TranslationValue>;

/** Dictionnaire d'une zone : clé = texte français exact. */
export type Messages = Record<string, Entry>;

export type TFunction = (key: string, vars?: Vars) => string;
export type TnFunction = (count: number, one: string, other: string, vars?: Vars) => string;

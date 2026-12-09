import type { TargetLocale } from './config';

/** Variables d'interpolation : `t('Bonjour {nom}', { nom: 'Awa' })`. */
export type Vars = Record<string, string | number>;

/** Catégories de pluriel d'`Intl.PluralRules`. */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

/** Formes plurielles d'une traduction ; `other` est obligatoire (repli de toutes les autres). */
export type PluralForms = { other: string } & Partial<Record<Exclude<PluralCategory, 'other'>, string>>;

/** Traduction : un texte, ou des formes plurielles (lues par `tn`). */
export type TranslationValue = string | PluralForms;

/**
 * Une entrée de dictionnaire : les traductions d'un texte français (la clé).
 *
 * `fr` est facultatif et ne sert qu'aux clés PLURIELLES passées à `tn` : la clé est la forme
 * « autre » française (`'{count} documents'`) et `fr.one` donne le singulier (`'Un document'`).
 * Sans `fr`, le français rend toujours la clé.
 */
export type Entry = Record<TargetLocale, TranslationValue> & { fr?: PluralForms };

/** Dictionnaire d'une zone : clé = texte français exact. */
export type Messages = Record<string, Entry>;

export type TFunction = (key: string, vars?: Vars) => string;
export type TnFunction = (key: string, count: number, vars?: Vars) => string;

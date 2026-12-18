/**
 * Logique pure de la palette de commandes (Ctrl+K) : recherche tolérante et filtre de droits.
 * Sans React ni Ant Design, pour être testée seule (`command-search.test.ts`).
 */

import { getTranslator } from '../i18n/translate';
import type { TFunction, TnFunction } from '../i18n/types';

/** Ce que la recherche lit d'une commande. */
export interface SearchableCommand {
  /** Route de l'écran, ou identifiant d'une action sans route. */
  key: string;
  label: string;
  keywords: readonly string[];
  /** Permissions alternatives ouvrant la même entrée (cf. `NavItem.altKeys`). */
  altKeys?: readonly string[];
  /** Toujours proposée, quels que soient les droits (« Mon profil », « Déconnexion »…). */
  always?: boolean;
}

/** L'accueil reste toujours accessible, comme dans la navigation. */
const ALWAYS_ALLOWED_KEY = '/dashboards';

/**
 * Forme de comparaison d'un texte : sans accents ni casse, ligatures « œ » / « æ » dépliées,
 * apostrophes typographiques ramenées à « ' », espaces resserrés. « Générer » → « generer ».
 */
export function normalizeSearch(s: string): string {
  return s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/** Vrai si la requête figure dans le libellé ou dans l'un des mots-clés (requête vide : tout). */
export function matchesQuery(cmd: Pick<SearchableCommand, 'label' | 'keywords'>, query: string): boolean {
  const needle = normalizeSearch(query);
  if (!needle) return true;
  return (
    normalizeSearch(cmd.label).includes(needle) ||
    cmd.keywords.some((k) => normalizeSearch(k).includes(needle))
  );
}

/** Vrai si les droits ouvrent la commande (`allowedKeys` null : pas de filtrage). */
export function isCommandAllowed(cmd: SearchableCommand, allowedKeys: readonly string[] | null): boolean {
  if (!allowedKeys || cmd.always || cmd.key === ALWAYS_ALLOWED_KEY) return true;
  const allowed = new Set(allowedKeys);
  return allowed.has(cmd.key) || (cmd.altKeys?.some((k) => allowed.has(k)) ?? false);
}

/** Vrai si un MOT du libellé commence par la requête (« cour » dans « Suivi des courriers »). */
function labelWordStartsWith(label: string, needle: string): boolean {
  return normalizeSearch(label)
    .split(/[\s'’\-/]+/)
    .some((w) => w.startsWith(needle));
}

/**
 * Commandes ouvertes par les droits et répondant à la requête. Un mot du libellé qui COMMENCE par
 * la saisie passe avant une correspondance au milieu d'un mot ou dans les mots-clés seuls ; à rang
 * égal, l'ordre d'origine est conservé. Requête vide : ordre d'origine.
 */
export function filterCommands<T extends SearchableCommand>(
  all: readonly T[],
  query: string,
  allowedKeys: readonly string[] | null,
): T[] {
  const found = all.filter((c) => isCommandAllowed(c, allowedKeys) && matchesQuery(c, query));
  const needle = normalizeSearch(query);
  if (!needle) return found;
  const starts = found.filter((c) => labelWordStartsWith(c.label, needle));
  const others = found.filter((c) => !labelWordStartsWith(c.label, needle));
  return [...starts, ...others];
}

/**
 * Mots-clés de recherche d'une commande : les mots français (toujours cherchables, quelle que soit
 * la langue de l'interface) suivis de leur traduction dans la langue de `t`. `frLabel` (libellé
 * français de la commande) s'ajoute en minuscules quand l'interface n'est pas en français.
 * Un mot sans traduction (« OCR », « P2 »…) reste tel quel, sans doublon.
 */
export function localizeKeywords(
  t: TFunction,
  keywords: readonly string[],
  frLabel?: string,
): string[] {
  const out: string[] = [];
  const add = (k: string) => {
    if (k && !out.includes(k)) out.push(k);
  };
  for (const k of keywords) {
    add(k);
    add(t(k));
  }
  if (frLabel && t(frLabel) !== frLabel) add(frLabel.toLowerCase());
  return out;
}

const FR = getTranslator('fr');

/**
 * Décompte annoncé aux lecteurs d'écran : « Aucune commande », « 1 résultat », « 5 résultats ».
 * `tr` : `t` et `tn` de la langue courante (`useT()`), français par défaut.
 */
export function resultCountLabel(
  count: number,
  tr: { t: TFunction; tn: TnFunction } = FR,
): string {
  if (count <= 0) return tr.t('Aucune commande');
  return tr.tn(count, '1 résultat', '{count} résultats');
}

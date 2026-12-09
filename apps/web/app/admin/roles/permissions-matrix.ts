/**
 * Logique pure de la matrice de permissions d’un rôle (menus regroupés par section).
 * Aucune dépendance à React : testée dans `permissions-matrix.test.ts`.
 */

import { createTranslator } from '../../i18n/translate';
import type { TFunction, TnFunction } from '../../i18n/types';

/** Traducteur par défaut : français (les littéraux sont les clés du dictionnaire). */
const frTranslator = createTranslator('fr');

/** État des cases d’une section : tout accordé, une partie, ou rien. */
export type SectionState = 'all' | 'partial' | 'none';

export interface SectionSelection {
  /** Nombre de menus de la section accordés. */
  granted: number;
  /** Nombre de menus de la section. */
  total: number;
  state: SectionState;
}

/** Menus regroupés par section, dans l’ordre du catalogue. */
export function groupBySection<T extends { section: string }>(menus: T[]): [string, T[]][] {
  const map = new Map<string, T[]>();
  for (const m of menus) {
    const arr = map.get(m.section) ?? [];
    arr.push(m);
    map.set(m.section, arr);
  }
  return [...map.entries()];
}

/** Combien de menus d’une section sont accordés, et dans quel état se trouve la section. */
export function sectionSelection(sectionKeys: string[], selected: string[]): SectionSelection {
  const chosen = new Set(selected);
  const granted = sectionKeys.filter((k) => chosen.has(k)).length;
  const total = sectionKeys.length;
  const state: SectionState = granted === 0 ? 'none' : granted === total ? 'all' : 'partial';
  return { granted, total, state };
}

/** Coche (`on`) ou décoche toute une section ; les menus des autres sections ne bougent pas. */
export function setSectionAll(selected: string[], sectionKeys: string[], on: boolean): string[] {
  if (!on) return selected.filter((k) => !sectionKeys.includes(k));
  const chosen = new Set(selected);
  return [...selected, ...sectionKeys.filter((k) => !chosen.has(k))];
}

/** Remplace la sélection d’une section par `vals` (cases une à une), sans toucher aux autres. */
export function setSectionValues(selected: string[], sectionKeys: string[], vals: string[]): string[] {
  return [...selected.filter((k) => !sectionKeys.includes(k)), ...vals];
}

/** Menus accordés sur l’ensemble du catalogue (les clés inconnues du catalogue ne comptent pas). */
export function countGranted(
  menus: { key: string }[],
  selected: string[],
): { granted: number; total: number } {
  const chosen = new Set(selected);
  return { granted: menus.filter((m) => chosen.has(m.key)).length, total: menus.length };
}

/** « 3 menus accordés sur 12 » (accord au singulier pour 0 et 1). */
export function grantedSummary(
  granted: number,
  total: number,
  tn: TnFunction = frTranslator.tn,
  t: TFunction = frTranslator.t,
): string {
  return t('{granted} sur {total}', {
    granted: tn(granted, '{count} menu accordé', '{count} menus accordés'),
    total,
  });
}

/** Libellé du bouton de section : il propose l’inverse de ce qui est entièrement acquis. */
export function sectionToggleLabel(
  state: SectionState,
  t: TFunction = frTranslator.t,
): string {
  return state === 'all' ? t('Tout décocher') : t('Tout cocher');
}

/** Compteur de section en toutes lettres (ne repose pas sur la couleur). */
export function sectionStatusText(
  { granted, total, state }: SectionSelection,
  t: TFunction = frTranslator.t,
): string {
  if (state === 'all') return total > 1 ? t('Tous accordés ({total})', { total }) : t('Accordé');
  if (state === 'none') return t('Aucun accordé sur {total}', { total });
  return t('{granted} sur {total} accordés', { granted, total });
}

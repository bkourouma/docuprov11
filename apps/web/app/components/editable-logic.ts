/**
 * Logique pure des cellules « cliquer pour modifier » (voir `editable.tsx`).
 * Isolée pour être testée sans rendu : `cd apps/web && npx tsx --test app/components/editable-logic.test.ts`.
 */

/** Ce qu'il faut faire quand l'utilisateur valide (Entrée ou sortie du champ) une saisie de texte. */
export type TextCommit =
  /** Rien à enregistrer : on quitte l'édition, la valeur affichée ne change pas. */
  | { action: 'keep' }
  /** Champ requis laissé vide : on revient à la valeur d'avant, sans enregistrer. */
  | { action: 'restore' }
  /** Valeur modifiée : à enregistrer (`next` est la saisie nettoyée). */
  | { action: 'save'; next: string };

/**
 * Décide du sort d'une saisie de texte.
 * - saisie nettoyée (espaces de bord retirés) ;
 * - champ requis vidé → restauré ; champ optionnel vidé → enregistre la valeur vide ;
 * - identique à la valeur actuelle → rien à faire.
 */
export function decideTextCommit(input: {
  draft: string;
  value: string | null;
  required?: boolean;
}): TextCommit {
  const next = input.draft.trim();
  if (input.required && !next) return { action: 'restore' };
  if (next === (input.value ?? '')) return { action: 'keep' };
  return { action: 'save', next };
}

/** Valeur interne de l'option « aucun » d'un sélecteur : les identifiants réels sont strictement positifs. */
export const EMPTY_OPTION_VALUE = 0;

/** Ajoute l'option « aucun » en tête, seulement quand une valeur est posée. */
export function withEmptyOption<T extends { value: number; title: string }>(
  options: readonly T[],
  currentId: number | null,
  label: string,
): (T | { value: number; title: string })[] {
  if (currentId == null) return [...options];
  return [{ value: EMPTY_OPTION_VALUE, title: label }, ...options];
}

/** Valeur à enregistrer pour un choix du sélecteur : l'option « aucun » vaut `null`. */
export function selectedIdOf(v: unknown): number | null {
  return typeof v === 'number' && v !== EMPTY_OPTION_VALUE ? v : null;
}

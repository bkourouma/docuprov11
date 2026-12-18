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

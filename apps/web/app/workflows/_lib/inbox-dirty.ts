// Docu-Flow : détection d'une saisie en cours dans la boîte de tâches (logique pure, testée par
// `inbox-dirty.test.ts`). Sert à demander confirmation avant d'abandonner ce que l'utilisateur a tapé.

/** Textes de la confirmation d'abandon (tiroir, refus, délégation). */
export const ABANDON_TITLE = 'Abandonner la saisie ?';
export const ABANDON_CONTENT = 'Ce que vous avez saisi dans cette tâche sera perdu.';
export const ABANDON_OK = 'Abandonner la saisie';

/** Vrai si au moins un des champs contient autre chose que des espaces. */
export function hasTypedInput(values: readonly string[]): boolean {
  return values.some((v) => v.trim() !== '');
}

/**
 * Vrai si fermer le tiroir ferait perdre une saisie : le formulaire de clôture est ouvert ET a été modifié.
 * Un formulaire ouvert mais intact se ferme sans question.
 */
export function shouldConfirmDrawerClose(formOpen: boolean, formDirty: boolean): boolean {
  return formOpen && formDirty;
}

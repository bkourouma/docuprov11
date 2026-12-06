/**
 * Règles pures de l'onglet « Indexation » : message d'erreur du libellé et raison pour laquelle
 * l'enregistrement est impossible. Extraites de l'écran pour être testées sans le rendre.
 */

/** Erreur du libellé, écrite sous le champ : seulement après une tentative d'envoi. */
export function labelError(label: string, submitted: boolean): string | undefined {
  return submitted && !label.trim() ? 'Le libellé est obligatoire.' : undefined;
}

/**
 * Raison pour laquelle « Enregistrer » est inactif, ou `null` s'il peut l'être. Tant qu'une liste
 * de choix ou les champs du type manquent, enregistrer enverrait un formulaire incomplet et
 * pourrait effacer des valeurs : l'échec n'est jamais confondu avec « ce type n'a aucun champ ».
 */
export function saveBlockReason(state: {
  refsFailed: boolean;
  fieldsLoading: boolean;
  fieldsFailed: boolean;
}): string | null {
  if (state.refsFailed) return 'Les listes de choix n’ont pas pu être chargées.';
  if (state.fieldsFailed) return 'Les champs du type n’ont pas pu être chargés.';
  if (state.fieldsLoading) return 'Chargement des champs du type en cours.';
  return null;
}

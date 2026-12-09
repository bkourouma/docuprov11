/**
 * Règles pures de l'onglet « Indexation » : message d'erreur du libellé et raison pour laquelle
 * l'enregistrement est impossible. Extraites de l'écran pour être testées sans le rendre.
 */
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traducteur par défaut (français) : sans `t`, les textes d'origine sont conservés. */
const frT: TFunction = createTranslator('fr').t;

/** Erreur du libellé, écrite sous le champ : seulement après une tentative d'envoi. */
export function labelError(
  label: string,
  submitted: boolean,
  t: TFunction = frT,
): string | undefined {
  return submitted && !label.trim() ? t('Le libellé est obligatoire.') : undefined;
}

/**
 * Raison pour laquelle « Enregistrer » est inactif, ou `null` s'il peut l'être. Tant qu'une liste
 * de choix ou les champs du type manquent, enregistrer enverrait un formulaire incomplet et
 * pourrait effacer des valeurs : l'échec n'est jamais confondu avec « ce type n'a aucun champ ».
 */
export function saveBlockReason(
  state: {
    refsFailed: boolean;
    fieldsLoading: boolean;
    fieldsFailed: boolean;
  },
  t: TFunction = frT,
): string | null {
  if (state.refsFailed) return t('Les listes de choix n’ont pas pu être chargées.');
  if (state.fieldsFailed) return t('Les champs du type n’ont pas pu être chargés.');
  if (state.fieldsLoading) return t('Chargement des champs du type en cours.');
  return null;
}

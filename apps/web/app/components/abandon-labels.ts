import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

/**
 * Libellé du bouton qui REFUSE d'abandonner une saisie non enregistrée (`cancelText` de
 * `useConfirm`). Source unique : formulaires d'archives et boîte de tâches Docu-Flow l'utilisent.
 */
export const KEEP_EDITING_LABEL = 'Continuer la saisie';

/** Même libellé dans la langue courante : `keepEditingLabel(t)` (sans `t` : français). `useConfirm` traduit aussi `KEEP_EDITING_LABEL` passé en `cancelText`. */
export function keepEditingLabel(t: TFunction = getTranslator('fr').t): string {
  return t(KEEP_EDITING_LABEL);
}

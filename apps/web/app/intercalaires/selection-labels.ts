import { createTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

/**
 * Libellé du bouton de la carte de la liste des intercalaires. Quand une recherche est active,
 * le bouton n'agit que sur les éléments affichés : son libellé le dit, pour ne pas être confondu
 * avec « Tout désélectionner » du pied de page, qui vide toute la sélection.
 *
 * `t` est facultatif : sans traducteur, les libellés sont en français.
 */
export function toggleResultsLabel(
  searchActive: boolean,
  allSelected: boolean,
  t: TFunction = createTranslator('fr').t,
): string {
  if (searchActive) {
    return allSelected ? t('Désélectionner les résultats') : t('Sélectionner les résultats');
  }
  return allSelected ? t('Tout désélectionner') : t('Tout sélectionner');
}

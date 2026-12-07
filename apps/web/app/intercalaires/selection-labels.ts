/**
 * Libellé du bouton de la carte de la liste des intercalaires. Quand une recherche est active,
 * le bouton n'agit que sur les éléments affichés : son libellé le dit, pour ne pas être confondu
 * avec « Tout désélectionner » du pied de page, qui vide toute la sélection.
 */
export function toggleResultsLabel(searchActive: boolean, allSelected: boolean): string {
  if (searchActive) return allSelected ? 'Désélectionner les résultats' : 'Sélectionner les résultats';
  return allSelected ? 'Tout désélectionner' : 'Tout sélectionner';
}

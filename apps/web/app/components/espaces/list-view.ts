// État d'affichage de la liste des espaces : fonction PURE, sans React.
// Un chargement en échec n'est pas une liste vide.

export type SpacesListView = 'loading' | 'error' | 'empty' | 'table';

export function spacesListView(state: {
  loading: boolean;
  rowCount: number;
  failed: boolean;
}): SpacesListView {
  // Des lignes déjà affichées le restent pendant un rechargement ou après son échec.
  if (state.rowCount > 0) return 'table';
  if (state.loading) return 'loading';
  if (state.failed) return 'error';
  return 'empty';
}

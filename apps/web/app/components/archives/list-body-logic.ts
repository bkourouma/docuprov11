/** Ce que `ListBody` affiche à la place (ou au-dessus) des lignes. */
export type ListBodyView = 'loading' | 'access-denied' | 'error' | 'refresh-error' | 'content';

/**
 * Décide du corps d'une liste. Un refus d'accès (403) prime sur une liste périmée : l'accès est
 * retiré, les anciennes lignes ne s'affichent plus et aucun bandeau « actualisation manquée »
 * (avec un « Réessayer » inutile) ne les accompagne. Hors refus : une liste déjà chargée reste
 * affichée avec un bandeau, une liste jamais chargée montre l'échec.
 */
export function resolveListBodyView(input: {
  loading: boolean;
  loaded: boolean;
  failed: boolean;
  accessDenied: boolean;
}): ListBodyView {
  const { loading, loaded, failed, accessDenied } = input;
  if (loading && !loaded) return 'loading';
  if (failed && accessDenied) return 'access-denied';
  if (failed) return loaded ? 'refresh-error' : 'error';
  return 'content';
}

/**
 * Sélection des comptes à habiliter : logique pure, indépendante de l'écran.
 */

/**
 * « Sélectionner tout le monde » : ajoute à la sélection les seuls comptes VISIBLES (ceux que le
 * filtre de recherche laisse passer). Une sélection déjà faite n'est pas perdue ; aucun doublon.
 */
export function selectVisible(current: number[], visibleIds: number[]): number[] {
  const next = new Set(current);
  for (const id of visibleIds) next.add(id);
  return [...next];
}

/** « Tout désélectionner » : sélection vide. */
export function clearSelection(): number[] {
  return [];
}

/** Libellé du bouton de sélection : le nombre est celui des comptes affichés. */
export function selectVisibleLabel(visibleCount: number): string {
  return `Sélectionner tout le monde (${visibleCount})`;
}

/** Pluriel français : 0 et 1 au singulier. */
export function utilisateurs(n: number): string {
  return `${n} ${n > 1 ? 'utilisateurs' : 'utilisateur'}`;
}

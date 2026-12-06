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

/** Comptes cochés que la recherche masque actuellement (ils restent pourtant dans la sélection). */
export function nombreMasques(selected: number[], visibleIds: number[]): number {
  const visibles = new Set(visibleIds);
  return selected.filter((id) => !visibles.has(id)).length;
}

/**
 * Titre de la confirmation d'application en masse : chiffre la portée réelle, et dit combien de
 * comptes cochés ne sont plus affichés (« dont 2 masqués par la recherche »).
 */
export function libelleConfirmation(selectedCount: number, hiddenCount: number): string {
  const base = `Appliquer à ${utilisateurs(selectedCount)}`;
  if (hiddenCount <= 0) return `${base} ?`;
  return `${base}, dont ${hiddenCount} ${hiddenCount > 1 ? 'masqués' : 'masqué'} par la recherche ?`;
}

/** Après un rechargement : retire de la sélection les comptes qui n'existent plus. */
export function purgerSelection(selected: number[], existingIds: number[]): number[] {
  const existants = new Set(existingIds);
  const garde = selected.filter((id) => existants.has(id));
  return garde.length === selected.length ? selected : garde;
}

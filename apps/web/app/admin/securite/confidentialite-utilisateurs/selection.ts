import { createTranslator } from '../../../i18n/translate';
import type { TFunction, TnFunction } from '../../../i18n/types';

/**
 * Sélection des comptes à habiliter : logique pure, indépendante de l'écran.
 */

/** Traducteur reçu en paramètre facultatif ; sans lui, les libellés restent en français. */
export interface SelectionI18n {
  t: TFunction;
  tn: TnFunction;
}

const FR: SelectionI18n = createTranslator('fr');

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
export function selectVisibleLabel(visibleCount: number, { t }: SelectionI18n = FR): string {
  return t('Sélectionner tout le monde ({n})', { n: visibleCount });
}

/** Pluriel (en français : 0 et 1 au singulier). */
export function utilisateurs(n: number, { tn }: SelectionI18n = FR): string {
  return tn(n, '{count} utilisateur', '{count} utilisateurs');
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
export function libelleConfirmation(
  selectedCount: number,
  hiddenCount: number,
  i18n: SelectionI18n = FR,
): string {
  const { t, tn } = i18n;
  const users = utilisateurs(selectedCount, i18n);
  if (hiddenCount <= 0) return t('Appliquer à {users} ?', { users });
  return t('Appliquer à {users}, dont {hidden} par la recherche ?', {
    users,
    hidden: tn(hiddenCount, '{count} masqué', '{count} masqués'),
  });
}

/** Après un rechargement : retire de la sélection les comptes qui n'existent plus. */
export function purgerSelection(selected: number[], existingIds: number[]): number[] {
  const existants = new Set(existingIds);
  const garde = selected.filter((id) => existants.has(id));
  return garde.length === selected.length ? selected : garde;
}

/** Ce qu'il faut d'un compte pour savoir si l'acteur peut changer son niveau. */
export interface CompteHabilitable {
  userId: number;
  isAdmin?: boolean;
  role?: { isSystem?: boolean; isActive?: boolean } | null;
}

/**
 * Comptes que seul un administrateur peut habiliter : les administrateurs et les titulaires du
 * rôle système actif. Pour tout autre acteur, ils ne sont pas sélectionnables. Le rôle système est
 * reconnu sur le compte lui-même (`GET /users`).
 */
export function comptesVerrouilles(
  comptes: CompteHabilitable[],
  acteurAdmin: boolean,
): number[] {
  if (acteurAdmin) return [];
  return comptes
    .filter((c) => c.isAdmin === true || (c.role?.isSystem === true && c.role.isActive !== false))
    .map((c) => c.userId);
}

import { getTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/**
 * Plafond de lignes d'une liste de tableau de bord (logique pure, testée).
 *
 * Un widget grandit avec son contenu : une liste sans borne (les agents, les services d'un
 * organigramme) rendrait la page interminable. On n'en montre donc que les premières lignes, et un
 * lien « Voir tout » déplie le reste SUR PLACE — les lignes sont déjà dans la réponse du serveur,
 * aucune requête ni route supplémentaire.
 *
 * La tolérance évite le lien qui ne sert à rien : replier deux lignes derrière un bouton qui en
 * occupe une ne raccourcit pas la page et coûte un clic.
 */

/** Lignes montrées tant que la liste n'est pas dépliée. */
export const LIGNES_PLAFOND = 6;
/** Une liste qui ne dépasse le plafond que de ce nombre de lignes est montrée en entier. */
export const TOLERANCE_PLAFOND = 2;

export interface ListePlafonnee<T> {
  /** Lignes à afficher. */
  visibles: T[];
  /** Nombre total de lignes de la liste. */
  total: number;
  /** La liste dépasse le plafond et sa tolérance : le lien « Voir tout » / « Réduire » s'affiche. */
  plafonnee: boolean;
  /** Lignes actuellement repliées (0 si la liste est dépliée ou n'est pas plafonnée). */
  masquees: number;
}

/**
 * @example plafonner([1, 2, 3, 4, 5, 6, 7, 8, 9], false).visibles // [1, 2, 3, 4, 5, 6]
 * @example plafonner([1, 2, 3, 4, 5, 6, 7, 8], false).plafonnee   // false : tolérance
 */
export function plafonner<T>(
  lignes: readonly T[],
  deplie: boolean,
  plafond: number = LIGNES_PLAFOND,
  tolerance: number = TOLERANCE_PLAFOND,
): ListePlafonnee<T> {
  const borne = Math.max(1, Math.trunc(plafond));
  const marge = Math.max(0, Math.trunc(tolerance));
  const total = lignes.length;
  const plafonnee = total > borne + marge;
  const visibles = plafonnee && !deplie ? lignes.slice(0, borne) : [...lignes];
  return { visibles, total, plafonnee, masquees: total - visibles.length };
}

/** Texte du lien : « Voir tout (24) » replié, « Réduire » déplié (`t` facultatif, défaut : français). */
export function libelleVoirTout(
  total: number,
  deplie: boolean,
  t: TFunction = getTranslator('fr').t,
): string {
  return deplie ? t('Réduire') : t('Voir tout ({total})', { total });
}

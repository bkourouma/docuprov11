/**
 * Libellé d'une graduation d'axe qui compte des courriers : seuls les entiers sont écrits. Sur une
 * petite échelle, G2 pose des graduations à 0,5 ; arrondies, elles répéteraient le même nombre
 * (« 2, 2, 1, 1, 0 »).
 */
export function graduationEntiere(valeur: number, formater: (n: number) => string): string {
  return Number.isInteger(valeur) ? formater(valeur) : '';
}

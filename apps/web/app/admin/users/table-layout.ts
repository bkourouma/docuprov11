/**
 * Côté d'épinglage de la colonne d'actions : côté fin (inversé en écriture de droite à gauche),
 * et aucun en vue étroite, où une colonne épinglée masque les autres.
 */
export function actionsColumnPin(wide: boolean, dir: 'ltr' | 'rtl'): 'left' | 'right' | undefined {
  if (!wide) return undefined;
  return dir === 'rtl' ? 'left' : 'right';
}

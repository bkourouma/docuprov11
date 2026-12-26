/**
 * Épinglage de la colonne d'actions, côté fin. La valeur ne dépend pas du sens de lecture : en
 * écriture de droite à gauche, AntD inverse de lui-même le côté (`right` s'affiche à gauche).
 * Aucun épinglage en vue étroite, où une colonne épinglée masque les autres.
 */
export function actionsColumnPin(wide = true): 'right' | undefined {
  return wide ? 'right' : undefined;
}

/*
 * Sens d'un texte saisi (objet, libellé) affiché sur une ligne tronquée : la coupure doit se faire
 * à la fin du texte, quelle que soit la langue de l'interface, sans déplacer la colonne.
 */

type PageDirection = 'ltr' | 'rtl';

/** Côté de départ de la page : un élément en `dir="auto"` garde ainsi l'alignement de sa colonne. */
export function startSide(pageDir: PageDirection): 'left' | 'right' {
  return pageDir === 'rtl' ? 'right' : 'left';
}

/** `onCell` d'une colonne `ellipsis` : la cellule, qui porte la troncature, prend le sens du texte. */
export function autoDirCell(pageDir: PageDirection) {
  return () => ({ dir: 'auto' as const, style: { textAlign: startSide(pageDir) } });
}

/** Équivalent de `dir="auto"` (première lettre forte) là où seule la propriété CSS l'emporte. */
export function textDirection(text: string): PageDirection {
  const first = /\p{L}/u.exec(text)?.[0] ?? '';
  return /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/.test(first) ? 'rtl' : 'ltr';
}

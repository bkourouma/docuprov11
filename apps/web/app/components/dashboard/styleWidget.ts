import type { CSSProperties } from 'react';

/**
 * Style d'un widget de tableau de bord selon le mode de la grille (logique pure, testée).
 *
 * - **grille** (768 px et plus) : la hauteur du widget est celle que react-grid-layout lui donne
 *   (`h` lignes + gouttières) et son contenu défile à l'intérieur ;
 * - **compact** (sous 768 px, widgets empilés) : hauteur NATURELLE, ni hauteur fixe ni
 *   défilement interne. Tout le contenu est visible, c'est la page qui défile.
 */

/** Cadre du widget (en-tête + contenu). */
export function styleCadre(compact: boolean): CSSProperties {
  return compact
    ? { display: 'flex', flexDirection: 'column' }
    : { height: '100%', display: 'flex', flexDirection: 'column' };
}

/** Zone de contenu du widget. */
export function styleContenu(compact: boolean): CSSProperties {
  return compact ? {} : { flex: 1, minHeight: 0, overflowX: 'hidden', overflowY: 'auto' };
}

/** Une carte `fit` ne remplit sa cellule que si le widget a une hauteur imposée (hors compact). */
export function fitApplicable(fit: boolean, hauteurImposee: boolean): boolean {
  return fit && hauteurImposee;
}

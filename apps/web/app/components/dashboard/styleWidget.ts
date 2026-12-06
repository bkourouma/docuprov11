import type { CSSProperties } from 'react';

/**
 * Style d'un widget de tableau de bord selon le mode de la grille (logique pure, testée).
 *
 * - **grille** (768 px et plus) : le widget a la hauteur que son auteur lui a donnée
 *   (`h` lignes + gouttières) et son contenu défile à l'intérieur ;
 * - **compact** (sous 768 px, widgets empilés) : hauteur NATURELLE, ni hauteur fixe ni
 *   défilement interne. Tout le contenu est visible, c'est la page qui défile.
 */

/** Hauteur d'un widget de `h` lignes : la formule de react-grid-layout (lignes + gouttières). */
export function hauteurWidget(h: number, hauteurLigne: number, marge: number): number {
  return h * hauteurLigne + (h - 1) * marge;
}

/** Enveloppe d'un widget dans l'empilement compact. */
export function styleEnveloppeCompacte(
  compact: boolean,
  h: number,
  hauteurLigne: number,
  marge: number,
): CSSProperties {
  if (compact) return {};
  return { height: hauteurWidget(h, hauteurLigne, marge), overflow: 'hidden' };
}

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

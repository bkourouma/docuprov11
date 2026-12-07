import type { CSSProperties } from 'react';

/**
 * Géométrie et style d'un widget de tableau de bord selon le mode de la grille (logique pure,
 * testée).
 *
 * - **édition** (768 px et plus, « Personnaliser ») : la hauteur du widget est celle que
 *   react-grid-layout lui donne (`h` lignes + gouttières) et son contenu défile à l'intérieur.
 *   C'est la grille fixe que l'on compose et que l'on enregistre ;
 * - **lecture** (768 px et plus, hors édition) : mêmes colonnes, mêmes positions, mais la hauteur
 *   enregistrée devient un PLANCHER. Un widget dont le contenu dépasse grandit et pousse ce qui est
 *   dessous, au lieu de cacher la suite derrière un défilement interne ;
 * - **compact** (sous 768 px, widgets empilés) : hauteur NATURELLE, ni hauteur fixe ni défilement
 *   interne. Tout le contenu est visible, c'est la page qui défile.
 */
export type ModeGrille = 'edition' | 'lecture' | 'compact';

/** Sous 768 px l'empilement l'emporte, y compris en édition (pas de glisser-déposer au doigt). */
export function modeGrille(compact: boolean, edition: boolean): ModeGrille {
  if (compact) return 'compact';
  return edition ? 'edition' : 'lecture';
}

/**
 * Géométrie commune aux deux grilles (édition : react-grid-layout ; lecture : grille CSS). Une
 * seule source : c'est ce qui garantit qu'un agencement composé en édition se relit à l'identique.
 */
export const GEOMETRIE_GRILLE = {
  /** Colonnes de l'agencement enregistré (`GRILLE_COLONNES` côté API). */
  colonnes: 12,
  /** Hauteur d'une ligne de grille, en px. */
  hauteurLigne: 30,
  /** Gouttière entre deux cellules, en px (horizontale et verticale). */
  marge: 16,
} as const;

/** Hauteur (px) d'une cellule de `h` lignes : la hauteur en édition, le plancher en lecture. */
export function hauteurCellule(h: number): number {
  const lignes = Math.max(1, Math.trunc(h));
  return lignes * GEOMETRIE_GRILLE.hauteurLigne + (lignes - 1) * GEOMETRIE_GRILLE.marge;
}

/**
 * Conteneur de la grille de LECTURE : les 12 colonnes et les gouttières de la grille d'édition,
 * avec des lignes qui font au moins `hauteurLigne` et s'étirent sur leur contenu (`auto`). Un
 * widget de `h` lignes mesure donc `hauteurCellule(h)` tant que son contenu y tient, davantage
 * sinon — et deux widgets côte à côte gardent la même hauteur, puisqu'ils partagent leurs lignes.
 */
export function styleGrilleLecture(): CSSProperties {
  const { colonnes, hauteurLigne, marge } = GEOMETRIE_GRILLE;
  return {
    display: 'grid',
    gridTemplateColumns: `repeat(${colonnes}, minmax(0, 1fr))`,
    gridAutoRows: `minmax(${hauteurLigne}px, auto)`,
    columnGap: marge,
    rowGap: marge,
  };
}

/**
 * Cellule d'un widget dans la grille de lecture : la position enregistrée (`x`, `y`, `w`, `h`, en
 * unités de grille, origine 0) traduite en lignes de grille CSS (origine 1). Une position hors
 * grille — agencement écrit par une version antérieure, JSON abîmé — est ramenée dans les 12
 * colonnes plutôt que de créer des colonnes implicites qui déformeraient toute la page.
 */
export function styleCellule(place: { x: number; y: number; w: number; h: number }): CSSProperties {
  const { colonnes } = GEOMETRIE_GRILLE;
  const entier = (n: number, repli: number) => (Number.isFinite(n) ? Math.trunc(n) : repli);
  const w = Math.min(colonnes, Math.max(1, entier(place.w, colonnes)));
  const x = Math.min(colonnes - w, Math.max(0, entier(place.x, 0)));
  const y = Math.max(0, entier(place.y, 0));
  const h = Math.max(1, entier(place.h, 1));
  return {
    gridColumn: `${x + 1} / span ${w}`,
    gridRow: `${y + 1} / span ${h}`,
    // Sans ce plancher nul, un tableau ou un graphique large élargirait sa cellule au-delà de ses
    // colonnes (un élément de grille ne rétrécit pas sous son contenu par défaut).
    minWidth: 0,
  };
}

/** Cadre du widget (en-tête + contenu). */
export function styleCadre(mode: ModeGrille): CSSProperties {
  return mode === 'compact'
    ? { display: 'flex', flexDirection: 'column' }
    : { height: '100%', display: 'flex', flexDirection: 'column' };
}

/** Zone de contenu du widget. */
export function styleContenu(mode: ModeGrille): CSSProperties {
  if (mode === 'compact') return {};
  if (mode === 'edition') {
    return { flex: 1, minHeight: 0, overflowX: 'hidden', overflowY: 'auto' };
  }
  // Lecture : la zone remplit sa cellule sans jamais rétrécir sous son contenu (`1 0 auto`), et ne
  // défile pas. `clip` et non `hidden` en largeur : `hidden` ferait de la zone un conteneur de
  // défilement, donc `overflow-y: auto`, donc de nouveau du contenu caché. Le rognage horizontal
  // reste nécessaire pour les marges négatives des gouttières `Row` (cf. `GrilleWidgets`).
  return { flex: '1 0 auto', overflowX: 'clip' };
}

/** Une carte `fit` ne remplit sa cellule que si le widget a une hauteur imposée (hors compact). */
export function fitApplicable(fit: boolean, hauteurImposee: boolean): boolean {
  return fit && hauteurImposee;
}

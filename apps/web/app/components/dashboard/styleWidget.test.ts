// Tests de la géométrie et du style d'un widget selon le mode de la grille
// (édition / lecture / empilement compact).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  GEOMETRIE_GRILLE,
  fitApplicable,
  hauteurCellule,
  modeGrille,
  styleCadre,
  styleCellule,
  styleContenu,
  styleGrilleLecture,
} from './styleWidget';

test('mode : compact sous 768 px, sinon édition ou lecture', () => {
  assert.equal(modeGrille(false, false), 'lecture');
  assert.equal(modeGrille(false, true), 'edition');
  // Empilé, l'édition ne ramène pas la grille fixe : ni glissement ni redimensionnement au doigt.
  assert.equal(modeGrille(true, false), 'compact');
  assert.equal(modeGrille(true, true), 'compact');
});

test('édition : hauteur fixe, rognage et défilement interne', () => {
  assert.equal(styleCadre('edition').height, '100%');
  assert.equal(styleContenu('edition').overflowY, 'auto');
  assert.equal(styleContenu('edition').minHeight, 0);
});

test('lecture : la zone remplit sa cellule, ne rétrécit pas sous son contenu et ne défile pas', () => {
  assert.equal(styleCadre('lecture').height, '100%');
  const zone = styleContenu('lecture');
  assert.equal(zone.flex, '1 0 auto');
  assert.equal(zone.overflowY, undefined);
  assert.equal(zone.minHeight, undefined);
  // `hidden` rendrait `overflow-y` calculé à `auto` : la zone redeviendrait défilante.
  assert.equal(zone.overflowX, 'clip');
});

test('compact : hauteur naturelle, aucun rognage ni défilement interne', () => {
  assert.equal(styleCadre('compact').height, undefined);
  assert.deepEqual(styleContenu('compact'), {});
});

test('hauteur de cellule : h lignes de 30 px et h − 1 gouttières de 16 px', () => {
  assert.equal(hauteurCellule(1), 30);
  assert.equal(hauteurCellule(4), 168);
  assert.equal(hauteurCellule(12), 536);
  // Jamais moins d'une ligne, même sur une valeur abîmée.
  assert.equal(hauteurCellule(0), 30);
  assert.equal(hauteurCellule(4.9), 168);
});

test('grille de lecture : la géométrie de la grille d’édition, avec des lignes extensibles', () => {
  const g = styleGrilleLecture();
  assert.equal(g.display, 'grid');
  assert.equal(g.gridTemplateColumns, `repeat(${GEOMETRIE_GRILLE.colonnes}, minmax(0, 1fr))`);
  // Plancher = la ligne d'édition ; plafond = le contenu. C'est ce qui évite le contenu caché.
  assert.equal(g.gridAutoRows, 'minmax(30px, auto)');
  assert.equal(g.columnGap, 16);
  assert.equal(g.rowGap, 16);
});

test('cellule de lecture : position enregistrée (origine 0) traduite en lignes CSS (origine 1)', () => {
  assert.deepEqual(styleCellule({ x: 0, y: 0, w: 12, h: 4 }), {
    gridColumn: '1 / span 12',
    gridRow: '1 / span 4',
    minWidth: 0,
  });
  assert.deepEqual(styleCellule({ x: 6, y: 5, w: 6, h: 9 }), {
    gridColumn: '7 / span 6',
    gridRow: '6 / span 9',
    minWidth: 0,
  });
});

test('cellule de lecture : une position hors grille est ramenée dans les 12 colonnes', () => {
  // Trop large : bornée à 12 colonnes.
  assert.equal(styleCellule({ x: 0, y: 0, w: 20, h: 3 }).gridColumn, '1 / span 12');
  // Déborde à droite : décalée pour tenir, sans colonne implicite.
  assert.equal(styleCellule({ x: 10, y: 0, w: 6, h: 3 }).gridColumn, '7 / span 6');
  // Valeurs négatives, nulles ou non entières.
  const abimee = styleCellule({ x: -2, y: -1, w: 0, h: 0 });
  assert.equal(abimee.gridColumn, '1 / span 1');
  assert.equal(abimee.gridRow, '1 / span 1');
  assert.equal(styleCellule({ x: 2.7, y: 3.2, w: 4.9, h: 5.5 }).gridColumn, '3 / span 4');
  assert.equal(styleCellule({ x: 2.7, y: 3.2, w: 4.9, h: 5.5 }).gridRow, '4 / span 5');
  // Non numérique : pleine largeur, première ligne.
  const nan = styleCellule({ x: NaN, y: NaN, w: NaN, h: NaN });
  assert.equal(nan.gridColumn, '1 / span 12');
  assert.equal(nan.gridRow, '1 / span 1');
});

test('fit : seulement quand la hauteur est imposée', () => {
  assert.equal(fitApplicable(true, true), true);
  assert.equal(fitApplicable(true, false), false);
  assert.equal(fitApplicable(false, true), false);
});

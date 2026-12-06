// Tests du style d'un widget selon le mode de la grille (grille / empilement compact).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fitApplicable, styleCadre, styleContenu } from './styleWidget';

test('grille : hauteur fixe, rognage et défilement interne', () => {
  assert.equal(styleCadre(false).height, '100%');
  assert.equal(styleContenu(false).overflowY, 'auto');
});

test('compact : hauteur naturelle, aucun rognage ni défilement interne', () => {
  assert.equal(styleCadre(true).height, undefined);
  assert.deepEqual(styleContenu(true), {});
});

test('fit : seulement quand la hauteur est imposée', () => {
  assert.equal(fitApplicable(true, true), true);
  assert.equal(fitApplicable(true, false), false);
  assert.equal(fitApplicable(false, true), false);
});

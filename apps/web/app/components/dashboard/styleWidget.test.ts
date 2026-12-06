// Tests du style d'un widget selon le mode de la grille (grille / empilement compact).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  fitApplicable,
  hauteurWidget,
  styleCadre,
  styleContenu,
  styleEnveloppeCompacte,
} from './styleWidget';

test('hauteurWidget : lignes + gouttières, comme react-grid-layout', () => {
  assert.equal(hauteurWidget(1, 30, 16), 30);
  assert.equal(hauteurWidget(4, 30, 16), 168);
});

test('grille : hauteur fixe, rognage et défilement interne', () => {
  assert.deepEqual(styleEnveloppeCompacte(false, 4, 30, 16), { height: 168, overflow: 'hidden' });
  assert.equal(styleCadre(false).height, '100%');
  assert.equal(styleContenu(false).overflowY, 'auto');
});

test('compact : hauteur naturelle, aucun rognage ni défilement interne', () => {
  assert.deepEqual(styleEnveloppeCompacte(true, 4, 30, 16), {});
  assert.equal(styleCadre(true).height, undefined);
  assert.deepEqual(styleContenu(true), {});
});

test('fit : seulement quand la hauteur est imposée', () => {
  assert.equal(fitApplicable(true, true), true);
  assert.equal(fitApplicable(true, false), false);
  assert.equal(fitApplicable(false, true), false);
});

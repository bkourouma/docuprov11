import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toggleResultsLabel } from './selection-labels';

test('sans recherche active : libellés « Tout … »', () => {
  assert.equal(toggleResultsLabel(false, false), 'Tout sélectionner');
  assert.equal(toggleResultsLabel(false, true), 'Tout désélectionner');
});

test('avec une recherche active : le libellé parle des résultats', () => {
  assert.equal(toggleResultsLabel(true, false), 'Sélectionner les résultats');
  assert.equal(toggleResultsLabel(true, true), 'Désélectionner les résultats');
});

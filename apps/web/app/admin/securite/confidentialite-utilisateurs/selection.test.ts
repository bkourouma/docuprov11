import test from 'node:test';
import assert from 'node:assert/strict';
import { clearSelection, selectVisible, selectVisibleLabel, utilisateurs } from './selection';

test('selectVisible ajoute seulement les comptes visibles', () => {
  assert.deepEqual(selectVisible([], [2, 5]), [2, 5]);
});

test('selectVisible garde la sélection existante, sans doublon', () => {
  assert.deepEqual(selectVisible([9, 2], [2, 5]).sort((a, b) => a - b), [2, 5, 9]);
});

test('selectVisible sur un filtre vide ne change rien', () => {
  assert.deepEqual(selectVisible([1], []), [1]);
});

test('clearSelection vide la sélection', () => {
  assert.deepEqual(clearSelection(), []);
});

test('le libellé reflète le nombre de comptes visibles', () => {
  assert.equal(selectVisibleLabel(3), 'Sélectionner tout le monde (3)');
});

test('utilisateurs : pluriel réel', () => {
  assert.equal(utilisateurs(0), '0 utilisateur');
  assert.equal(utilisateurs(1), '1 utilisateur');
  assert.equal(utilisateurs(4), '4 utilisateurs');
});

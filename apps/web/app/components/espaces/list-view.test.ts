// Tests de l'état d'affichage de la liste des espaces.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { spacesListView } from './list-view';

test('chargement sans ligne : squelette, y compris pendant un nouvel essai', () => {
  assert.equal(spacesListView({ loading: true, rowCount: 0, failed: false }), 'loading');
  assert.equal(spacesListView({ loading: true, rowCount: 0, failed: true }), 'loading');
});

test('liste chargée et vide : état vide', () => {
  assert.equal(spacesListView({ loading: false, rowCount: 0, failed: false }), 'empty');
});

test('échec du chargement : état d’erreur, jamais l’état vide', () => {
  assert.equal(spacesListView({ loading: false, rowCount: 0, failed: true }), 'error');
});

test('lignes présentes : tableau, même après un échec de rechargement', () => {
  assert.equal(spacesListView({ loading: false, rowCount: 3, failed: true }), 'table');
  assert.equal(spacesListView({ loading: true, rowCount: 3, failed: false }), 'table');
});

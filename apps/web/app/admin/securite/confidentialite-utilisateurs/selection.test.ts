import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearSelection,
  comptesVerrouilles,
  libelleConfirmation,
  nombreMasques,
  purgerSelection,
  selectVisible,
  selectVisibleLabel,
  utilisateurs,
} from './selection';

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

test('nombreMasques : compte les cochés absents de la liste affichée', () => {
  assert.equal(nombreMasques([1, 2, 3], [2]), 2);
  assert.equal(nombreMasques([1], [1, 2]), 0);
  assert.equal(nombreMasques([], [1]), 0);
});

test('libelleConfirmation : sans masqué, juste la portée', () => {
  assert.equal(libelleConfirmation(3, 0), 'Appliquer à 3 utilisateurs ?');
  assert.equal(libelleConfirmation(1, 0), 'Appliquer à 1 utilisateur ?');
});

test('libelleConfirmation : dit combien sont masqués par la recherche, accord compris', () => {
  assert.equal(
    libelleConfirmation(3, 2),
    'Appliquer à 3 utilisateurs, dont 2 masqués par la recherche ?',
  );
  assert.equal(
    libelleConfirmation(2, 1),
    'Appliquer à 2 utilisateurs, dont 1 masqué par la recherche ?',
  );
});

test('purgerSelection : retire les comptes disparus, garde l’ordre', () => {
  assert.deepEqual(purgerSelection([5, 1, 9], [1, 5]), [5, 1]);
});

test('purgerSelection : rend la même sélection quand rien ne disparaît', () => {
  const sel = [1, 2];
  assert.equal(purgerSelection(sel, [1, 2, 3]), sel);
});

const comptes = [
  { userId: 1, isAdmin: true },
  { userId: 2, role: { isSystem: true, isActive: true } },
  { userId: 3, role: { isSystem: true, isActive: false } },
  { userId: 4, role: { isSystem: false, isActive: true } },
  { userId: 5, role: null },
];

test('comptesVerrouilles : un administrateur sélectionne tout le monde', () => {
  assert.deepEqual(comptesVerrouilles(comptes, true), []);
});

test('comptesVerrouilles : sinon, ni administrateur ni porteur du rôle système actif', () => {
  assert.deepEqual(comptesVerrouilles(comptes, false), [1, 2]);
});

// Tests de la détection de saisie en cours (boîte de tâches Docu-Flow).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEEP_EDITING_LABEL } from '../../components/abandon-labels';
import { ABANDON_OK, hasTypedInput, shouldConfirmDrawerClose } from './inbox-dirty';

test('hasTypedInput : vrai dès qu’un champ contient du texte', () => {
  assert.equal(hasTypedInput([]), false);
  assert.equal(hasTypedInput(['', '   ', '\n']), false);
  assert.equal(hasTypedInput(['', 'bonjour']), true);
});

test('shouldConfirmDrawerClose : seulement formulaire ouvert ET modifié', () => {
  assert.equal(shouldConfirmDrawerClose(false, false), false);
  assert.equal(shouldConfirmDrawerClose(false, true), false);
  assert.equal(shouldConfirmDrawerClose(true, false), false);
  assert.equal(shouldConfirmDrawerClose(true, true), true);
});

test('confirmation d’abandon : deux verbes distincts, jamais « Annuler »', () => {
  assert.equal(KEEP_EDITING_LABEL, 'Continuer la saisie');
  assert.notEqual(KEEP_EDITING_LABEL, ABANDON_OK);
});

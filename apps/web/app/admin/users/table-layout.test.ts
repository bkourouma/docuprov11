import assert from 'node:assert/strict';
import { test } from 'node:test';
import { actionsColumnPin } from './table-layout';

test('grand écran : colonne épinglée côté fin, selon le sens de lecture', () => {
  assert.equal(actionsColumnPin(true, 'ltr'), 'right');
  assert.equal(actionsColumnPin(true, 'rtl'), 'left');
});

test('vue étroite : aucune colonne épinglée', () => {
  assert.equal(actionsColumnPin(false, 'ltr'), undefined);
  assert.equal(actionsColumnPin(false, 'rtl'), undefined);
});

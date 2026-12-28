import assert from 'node:assert/strict';
import { test } from 'node:test';
import { restoreFocus } from './return-focus';

test('retour du focus : au bouton d’origine seulement s’il est encore dans la page', () => {
  let calls = 0;
  const target = { isConnected: true, focus: () => void (calls += 1) };
  assert.equal(restoreFocus(target), true);
  assert.equal(calls, 1);
  assert.equal(restoreFocus({ ...target, isConnected: false }), false);
  assert.equal(restoreFocus(null), false);
  assert.equal(calls, 1);
});

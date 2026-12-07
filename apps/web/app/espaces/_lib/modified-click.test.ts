// Tests purs : `pnpm --filter @archivage/web test -- app/espaces/_lib/modified-click.test.ts`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isModifiedClick } from './modified-click';

const noop = () => undefined;

test('un clic simple du bouton principal n’est pas modifié', () => {
  assert.equal(isModifiedClick({ preventDefault: noop, button: 0 }), false);
  assert.equal(isModifiedClick({ preventDefault: noop }), false);
});

test('Ctrl, Cmd, Maj ou Alt : clic modifié', () => {
  for (const key of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
    assert.equal(isModifiedClick({ preventDefault: noop, button: 0, [key]: true }), true, key);
  }
});

test('clic du milieu ou du bouton secondaire : modifié', () => {
  assert.equal(isModifiedClick({ preventDefault: noop, button: 1 }), true);
  assert.equal(isModifiedClick({ preventDefault: noop, button: 2 }), true);
});

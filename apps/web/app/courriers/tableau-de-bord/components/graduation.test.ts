import { test } from 'node:test';
import assert from 'node:assert/strict';
import { graduationEntiere } from './graduation';

test('une graduation entière est écrite, une graduation intermédiaire reste vide', () => {
  const libelles = [0, 0.5, 1, 1.5, 2].map((v) => graduationEntiere(v, String));
  assert.deepEqual(libelles, ['0', '', '1', '', '2']);
});

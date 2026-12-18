import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ERROR_MESSAGE_DURATION_S, MESSAGE_DURATION_S } from './notify-config';

test('une erreur reste affichée plus longtemps que les autres messages', () => {
  assert.ok(ERROR_MESSAGE_DURATION_S > MESSAGE_DURATION_S);
});

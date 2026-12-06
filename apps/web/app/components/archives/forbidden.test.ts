import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { isForbidden } from './forbidden';

test('isForbidden : seul un ApiError 403 est un accès refusé', () => {
  assert.equal(isForbidden(new ApiError(403)), true);
  assert.equal(isForbidden(new ApiError(500)), false);
  assert.equal(isForbidden(new ApiError(404)), false);
  assert.equal(isForbidden(new Error('403 Forbidden')), false);
  assert.equal(isForbidden(null), false);
});

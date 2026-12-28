import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { estRefus } from './acces';

test('un 403 est un refus d’accès', () => {
  assert.equal(estRefus(new ApiError(403)), true);
});

test('une panne n’est pas un refus', () => {
  assert.equal(estRefus(new ApiError(500)), false);
  assert.equal(estRefus(new ApiError(0)), false);
  assert.equal(estRefus(new Error('réseau')), false);
});

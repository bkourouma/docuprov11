import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from './api';
import { isForbiddenError } from './connecteurs';

test('isForbiddenError : se fie au statut d’une ApiError, quel que soit le texte', () => {
  assert.equal(isForbiddenError(new ApiError(403)), true);
  assert.equal(isForbiddenError(new ApiError(403, { message: 'Forbidden resource' })), true);
  assert.equal(isForbiddenError(new ApiError(403, { message: 'Réservé aux administrateurs.' })), true);
  assert.equal(isForbiddenError(new ApiError(404, { message: 'Forbidden' })), false);
  assert.equal(isForbiddenError(new ApiError(500)), false);
  assert.equal(isForbiddenError(new ApiError(0)), false);
});

test('isForbiddenError : erreur à statut d’un autre client', () => {
  assert.equal(isForbiddenError(Object.assign(new Error('x'), { status: 403 })), true);
  assert.equal(isForbiddenError(Object.assign(new Error('forbidden'), { status: 409 })), false);
});

test('isForbiddenError : erreurs sans statut reconnues au texte (anciens cas)', () => {
  assert.equal(isForbiddenError(new Error('HTTP 403')), true);
  assert.equal(isForbiddenError(new Error('Réservé aux administrateurs')), true);
  assert.equal(isForbiddenError(new Error('Vous n’avez pas accès à ce connecteur')), true);
  assert.equal(isForbiddenError(new Error('Forbidden resource')), true);
  assert.equal(isForbiddenError(new Error('boom')), false);
  assert.equal(isForbiddenError('forbidden'), false);
  assert.equal(isForbiddenError(null), false);
});

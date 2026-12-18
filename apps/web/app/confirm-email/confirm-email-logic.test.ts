import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../lib/api';
import { exitPath, stateFromConfirmation, stateFromConfirmationError } from './confirm-email-logic';

test('confirmation : confirmed:true = succès, tout le reste = échec neutre', () => {
  assert.deepEqual(stateFromConfirmation({ confirmed: true }), { kind: 'success' });
  assert.deepEqual(stateFromConfirmation({ confirmed: false }), { kind: 'failed' });
  assert.deepEqual(stateFromConfirmation(null), { kind: 'failed' });
});

test('erreurs : 410 et 409 donnent le même état ; seule une panne laisse réessayer', () => {
  assert.deepEqual(stateFromConfirmationError(new ApiError(410)), { kind: 'failed' });
  assert.deepEqual(stateFromConfirmationError(new ApiError(409)), { kind: 'failed' });
  assert.deepEqual(stateFromConfirmationError(new ApiError(0)), { kind: 'unavailable' });
  assert.deepEqual(stateFromConfirmationError(new ApiError(502)), { kind: 'unavailable' });
});

test('lien de sortie : tableau de bord avec un jeton de session, sinon connexion', () => {
  assert.equal(exitPath('abc'), '/dashboards');
  assert.equal(exitPath(''), '/login');
  assert.equal(exitPath(null), '/login');
  assert.equal(exitPath(undefined), '/login');
});

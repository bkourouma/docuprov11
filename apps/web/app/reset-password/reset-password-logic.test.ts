import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError } from '../lib/api';
import {
  isLinkGone,
  isResetDone,
  stateFromInspection,
  stateFromInspectionError,
  validateReset,
} from './reset-password-logic';

const fr = createTranslator('fr');

test('inspection : seul valid:true ouvre le formulaire', () => {
  assert.deepEqual(stateFromInspection({ valid: true }), { kind: 'form' });
  assert.deepEqual(stateFromInspection({ valid: false }), { kind: 'invalid' });
  assert.deepEqual(stateFromInspection({}), { kind: 'invalid' });
  assert.deepEqual(stateFromInspection(null), { kind: 'invalid' });
});

test('inspection en erreur : refus = invalide (sans distinguer jeton inconnu et expiré), panne = réessayer', () => {
  assert.deepEqual(stateFromInspectionError(new ApiError(410)), { kind: 'invalid' });
  assert.deepEqual(stateFromInspectionError(new ApiError(400)), { kind: 'invalid' });
  assert.deepEqual(stateFromInspectionError(new ApiError(0)), { kind: 'unavailable' });
  assert.deepEqual(stateFromInspectionError(new ApiError(500)), { kind: 'unavailable' });
});

test('confirmation : 410 = lien terminé ; succès = reset:true', () => {
  assert.equal(isLinkGone(new ApiError(410)), true);
  assert.equal(isLinkGone(new ApiError(400)), false);
  assert.equal(isResetDone({ reset: true }), true);
  assert.equal(isResetDone({ reset: false }), false);
  assert.equal(isResetDone(undefined), false);
});

test('validation : politique de l’API (6 caractères), confirmation identique', () => {
  assert.deepEqual(validateReset('secret1', 'secret1', fr.t), {});
  assert.equal(validateReset('abc', 'abc', fr.t).password, 'Le mot de passe doit faire au moins 6 caractères');
  assert.equal(validateReset('secret1', 'secret2', fr.t).confirmation, 'Les deux saisies diffèrent');
  assert.equal(validateReset('', '', fr.t).password, 'Le mot de passe est obligatoire.');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../../i18n/translate';
import { ApiError } from '../../../lib/api';
import { isSystemType, systemTypeErrorMessage } from './system-types';

const en = createTranslator('en').t;

test('type système : code système non nul', () => {
  assert.equal(isSystemType({ systemCode: 5 }), true);
  assert.equal(isSystemType({ systemCode: 0 }), true);
  assert.equal(isSystemType({ systemCode: null }), false);
  assert.equal(isSystemType({}), false);
});

test('refus serveur d’un type système : phrase traduite', () => {
  const e = new ApiError(409, { message: 'Un type d\'imputation système ne peut pas être désactivé' });
  assert.equal(systemTypeErrorMessage(e, en), 'A system assignment type can be neither renamed nor deactivated.');
});

test('autres erreurs : non prises en charge ici', () => {
  assert.equal(systemTypeErrorMessage(new ApiError(409, { message: 'Un type actif porte déjà ce libellé' }), en), null);
  assert.equal(systemTypeErrorMessage(new Error('x'), en), null);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../../i18n/translate';
import { libelleConfirmation, selectVisibleLabel, utilisateurs } from './selection';

test('anglais', () => {
  const i = createTranslator('en');
  assert.equal(selectVisibleLabel(3, i), 'Select everyone (3)');
  assert.equal(utilisateurs(1, i), '1 user');
  assert.equal(utilisateurs(4, i), '4 users');
  assert.equal(libelleConfirmation(4, 0, i), 'Apply to 4 users?');
  assert.equal(libelleConfirmation(4, 2, i), 'Apply to 4 users, of which 2 hidden by the search?');
});

test('arabe : pluriels', () => {
  const i = createTranslator('ar');
  assert.equal(selectVisibleLabel(3, i), 'تحديد الجميع (3)');
  assert.equal(utilisateurs(2, i), 'مستخدمان');
  assert.equal(utilisateurs(5, i), '5 مستخدمين');
});

test('espagnol', () => {
  assert.equal(utilisateurs(5, createTranslator('es')), '5 usuarios');
});

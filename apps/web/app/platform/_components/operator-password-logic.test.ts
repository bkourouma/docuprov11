import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { createTranslator } from '../../i18n/translate';
import { hasOperatorPasswordErrors, operatorPasswordErrorText, validateOperatorPassword } from './operator-password-logic';

const { t } = createTranslator('fr');
const ok = { current: 'ancien-mot-de-passe', next: 'nouveau-mot-de-passe-12', confirm: 'nouveau-mot-de-passe-12' };

test('exploitant : mot de passe valide, aucune erreur', () => {
  assert.equal(hasOperatorPasswordErrors(validateOperatorPassword(ok, t)), false);
});

test('exploitant : bornes 12 à 72 caractères, différent de l’actuel, confirmation identique', () => {
  assert.notEqual(validateOperatorPassword({ ...ok, next: 'court', confirm: 'court' }, t).next, null);
  const long = 'x'.repeat(73);
  assert.notEqual(validateOperatorPassword({ ...ok, next: long, confirm: long }, t).next, null);
  const edge = 'y'.repeat(72);
  assert.equal(validateOperatorPassword({ ...ok, next: edge, confirm: edge }, t).next, null);
  assert.notEqual(validateOperatorPassword({ ...ok, next: ok.current.padEnd(12, 'a'), confirm: ok.current.padEnd(12, 'a'), current: ok.current.padEnd(12, 'a') }, t).next, null);
  assert.notEqual(validateOperatorPassword({ ...ok, confirm: 'autre' }, t).confirm, null);
  assert.notEqual(validateOperatorPassword({ ...ok, current: '' }, t).current, null);
});

test('exploitant : erreurs de changement traduites sans détail serveur', () => {
  assert.match(operatorPasswordErrorText(new ApiError(400, { message: 'Mot de passe actuel incorrect' }), t), /actuel/);
  assert.match(operatorPasswordErrorText(new ApiError(500), t), /indisponible/);
  assert.equal(operatorPasswordErrorText(new Error('x'), t), 'Changement du mot de passe impossible.');
});

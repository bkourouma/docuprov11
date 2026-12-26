import assert from 'node:assert/strict';
import { test } from 'node:test';
import { firstInvalidField, isValidEmail, validateUserForm, type UserFormValues } from './user-form';

const valid: UserFormValues = {
  username: 'agent.archives',
  firstName: 'Awa',
  lastName: 'Koné',
  email: 'awa.kone@exemple.ci',
  password: 'secret1',
  editing: false,
};

test('formulaire valide : aucune erreur', () => {
  assert.deepEqual(validateUserForm(valid), {});
  assert.deepEqual(validateUserForm({ ...valid, editing: true, password: '' }), {});
});

test('champs obligatoires vides : un message par champ', () => {
  const e = validateUserForm({ ...valid, username: ' ', firstName: '', lastName: '', email: '', password: '' });
  assert.deepEqual(Object.keys(e).sort(), ['email', 'firstName', 'lastName', 'password', 'username']);
  assert.equal(e.username, 'Saisissez un nom d’utilisateur.');
  assert.equal(e.password, 'Saisissez un mot de passe.');
});

test('mot de passe de moins de 6 caractères : erreur nommant la longueur', () => {
  assert.equal(
    validateUserForm({ ...valid, password: 'abc' }).password,
    'Le mot de passe doit contenir au moins 6 caractères.',
  );
  assert.equal(validateUserForm({ ...valid, password: 'abcdef' }).password, undefined);
});

test('modification : mot de passe vide accepté, mais un mot de passe trop court est refusé', () => {
  assert.equal(validateUserForm({ ...valid, editing: true, password: '' }).password, undefined);
  assert.ok(validateUserForm({ ...valid, editing: true, password: 'abc' }).password);
});

test('adresse e-mail : vide et invalide se distinguent', () => {
  assert.equal(validateUserForm({ ...valid, email: '' }).email, 'Saisissez une adresse e-mail.');
  assert.equal(validateUserForm({ ...valid, email: 'pas-une-adresse' }).email, 'Cette adresse e-mail n’est pas valide.');
  assert.equal(isValidEmail(' a@b.ci '), true);
  assert.equal(isValidEmail('a@b'), false);
});

test('firstInvalidField : premier champ dans l’ordre d’affichage', () => {
  assert.equal(firstInvalidField({}), null);
  assert.equal(firstInvalidField({ password: 'x', email: 'y' }), 'email');
  assert.equal(firstInvalidField({ lastName: 'z', username: 'u' }), 'username');
});

test('création directe : adresse facultative, mais invalide refusée', () => {
  assert.equal(validateUserForm({ ...valid, email: '', emailOptional: true }).email, undefined);
  assert.equal(validateUserForm({ ...valid, email: 'pas-une-adresse', emailOptional: true }).email, 'Cette adresse e-mail n’est pas valide.');
});

test('identifiant libre en forme d’adresse refusé à la création seulement', () => {
  assert.ok(validateUserForm({ ...valid, username: 'awa@exemple.ci' }).username);
  assert.equal(validateUserForm({ ...valid, username: 'awa@exemple.ci', editing: true }).username, undefined);
});

test('compte à adresse prouvée : rien à valider', () => {
  assert.deepEqual(
    validateUserForm({ ...valid, username: '', firstName: '', email: 'x', password: 'a', editing: true, identityLocked: true }),
    {},
  );
});

test('mot de passe bordé d’espaces : refusé (la connexion les retire)', () => {
  assert.equal(
    validateUserForm({ ...valid, password: 'secret1 ' }).password,
    'Le mot de passe ne doit ni commencer ni finir par un espace.',
  );
});

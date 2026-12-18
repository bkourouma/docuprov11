import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import {
  emailProofNotice,
  identityChanged,
  showEmailProof,
  validateEmailProof,
  validateIdentity,
} from './profil-logic';

const fr = createTranslator('fr');

test('preuve d’adresse : seulement pour un identifiant libre', () => {
  assert.equal(showEmailProof('awa.diallo'), true);
  assert.equal(showEmailProof('awa@example.org'), false);
  assert.equal(showEmailProof(undefined), true);
});

test('identité : prénom et nom requis, 50 caractères au plus', () => {
  assert.deepEqual(validateIdentity({ firstName: 'Awa', lastName: 'Diallo' }, fr.t), {});
  const bad = validateIdentity({ firstName: '', lastName: 'x'.repeat(51) }, fr.t);
  assert.equal(bad.firstName, 'Le prénom est obligatoire.');
  assert.equal(bad.lastName, 'Le nom ne peut pas dépasser 50 caractères.');
  assert.equal(identityChanged({ firstName: 'Awa', lastName: 'D' }, { firstName: ' Awa ', lastName: 'D' }), false);
  assert.equal(identityChanged({ firstName: 'Awa', lastName: 'D' }, { firstName: 'Awa', lastName: 'Diallo' }), true);
});

test('preuve d’adresse : adresse valide et mot de passe actuel requis', () => {
  assert.deepEqual(validateEmailProof({ email: 'awa@example.org', currentPassword: 'x' }, fr.t), {});
  const bad = validateEmailProof({ email: 'pas-une-adresse', currentPassword: '' }, fr.t);
  assert.equal(bad.email, 'Cette adresse e-mail n’est pas valide.');
  assert.equal(bad.currentPassword, 'Le mot de passe actuel est obligatoire');
  assert.equal(validateEmailProof({ email: '', currentPassword: 'x' }, fr.t).email, 'L’adresse e-mail est obligatoire.');
});

test('preuve d’adresse : réponse toujours neutre, sans indice sur l’adresse', () => {
  assert.equal(
    emailProofNotice({ requested: true }, fr.t),
    'Si l’adresse peut être utilisée, un lien de confirmation vous a été envoyé.',
  );
  assert.equal(emailProofNotice({}, fr.t), null);
});

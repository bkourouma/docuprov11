import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError } from '../lib/api';
import {
  AFTER_ACCEPT_PATH,
  NEW_ACCOUNT_REDIRECT_DELAY_MS,
  existingAccountFailure,
  existingLoginStep,
  hasErrors,
  joinedDecision,
  newAccountFailure,
  sessionDecision,
  stateFromInspection,
  stateFromInspectionError,
  suggestedUsername,
  validateInlineLogin,
  validateNewAccount,
} from './accept-invitation-logic';

const fr = createTranslator('fr');
const en = createTranslator('en');

const info = { tenantName: 'Mairie', email: 'awa@example.org', accountExists: false, expiresAt: '2027-01-01T00:00:00Z' };

test('inspection : compte nouveau ou existant, forme inattendue = invalide', () => {
  assert.equal(stateFromInspection(info).kind, 'new');
  assert.equal(stateFromInspection({ ...info, accountExists: true }).kind, 'existing');
  assert.equal(stateFromInspection(null).kind, 'invalid');
  assert.equal(stateFromInspection({ email: 'a@b.c' }).kind, 'invalid');
  assert.equal(stateFromInspection({ ...info, tenantName: '' }).kind, 'invalid');
});

test('inspection en erreur : 410, 400, 404 = le même état ; seule une panne laisse réessayer', () => {
  assert.deepEqual(stateFromInspectionError(new ApiError(410, { code: 'INVITATION_INVALID' })), { kind: 'invalid' });
  assert.deepEqual(stateFromInspectionError(new ApiError(400)), { kind: 'invalid' });
  assert.deepEqual(stateFromInspectionError(new ApiError(404)), { kind: 'invalid' });
  assert.deepEqual(stateFromInspectionError(new ApiError(0)), { kind: 'unavailable' });
  assert.deepEqual(stateFromInspectionError(new ApiError(503)), { kind: 'unavailable' });
  assert.deepEqual(stateFromInspectionError(new ApiError(429)), { kind: 'unavailable' });
});

test('création du compte : ACCOUNT_EXISTS bascule, 410 invalide, le reste est une erreur de formulaire', () => {
  assert.deepEqual(newAccountFailure(new ApiError(409, { code: 'ACCOUNT_EXISTS' })), { kind: 'switch-existing' });
  assert.deepEqual(newAccountFailure(new ApiError(409, { code: 'IDENTIFIER_UNAVAILABLE' })), { kind: 'error' });
  assert.deepEqual(newAccountFailure(new ApiError(410, { code: 'INVITATION_INVALID' })), { kind: 'invalid' });
  assert.deepEqual(newAccountFailure(new ApiError(0)), { kind: 'error' });
});

test('compte existant : 410 invalide ; 403 et 409 restent des erreurs affichées', () => {
  assert.deepEqual(existingAccountFailure(new ApiError(410)), { kind: 'invalid' });
  assert.deepEqual(existingAccountFailure(new ApiError(403, { code: 'INVITATION_NOT_FOR_ACCOUNT' })), { kind: 'error' });
  assert.deepEqual(existingAccountFailure(new ApiError(409, { code: 'ALREADY_MEMBER' })), { kind: 'error' });
});

test('stockage de session : seul un jeton de tenant est posé', () => {
  const tenant = { accessToken: 'tok', mustChangePwd: false, isAdmin: false, tenant: { tenantId: 3, name: 'M', slug: 'm' } };
  assert.deepEqual(sessionDecision(tenant), { action: 'open', token: 'tok', canOpenPlatform: false });
  assert.deepEqual(sessionDecision({ ...tenant, canOpenPlatform: true }), { action: 'open', token: 'tok', canOpenPlatform: true });
  const selection = { selectionRequired: true, selectionToken: 's', tenants: [{ tenantId: 1 }], mustChangePwd: false };
  assert.deepEqual(sessionDecision(selection), { action: 'login' });
  assert.deepEqual(sessionDecision({ accessToken: 'p', platform: true, isOperator: true }), { action: 'login' });
  assert.deepEqual(sessionDecision({}), { action: 'login' });
  assert.deepEqual(sessionDecision(null), { action: 'login' });
});

test('connexion inline : jeton de tenant ou de sélection accepté, exploitant refusé', () => {
  const tenant = { accessToken: 'tok', mustChangePwd: false, isAdmin: false, tenant: { tenantId: 3, name: 'M', slug: 'm' } };
  assert.deepEqual(existingLoginStep(tenant), { kind: 'bearer', token: 'tok', selection: false, canOpenPlatform: false });
  const selection = { selectionRequired: true, selectionToken: 'sel', tenants: [{ tenantId: 1 }], mustChangePwd: false, canOpenPlatform: true };
  assert.deepEqual(existingLoginStep(selection), { kind: 'bearer', token: 'sel', selection: true, canOpenPlatform: true });
  assert.deepEqual(existingLoginStep({ accessToken: 'p', platform: true }), { kind: 'refused' });
  assert.deepEqual(existingLoginStep(undefined), { kind: 'refused' });
});

test('formulaire nouveau compte : champs requis, bornes, mot de passe et confirmation', () => {
  const ok = { firstName: 'Awa', lastName: 'Diallo', password: 'secret1', confirmation: 'secret1' };
  assert.equal(hasErrors(validateNewAccount(ok, fr.t)), false);
  const bad = validateNewAccount({ firstName: ' ', lastName: 'x'.repeat(51), password: 'abc', confirmation: 'abd' }, fr.t);
  assert.equal(bad.firstName, 'Le prénom est obligatoire.');
  assert.equal(bad.lastName, 'Le nom ne peut pas dépasser 50 caractères.');
  assert.equal(bad.password, 'Le mot de passe doit faire au moins 6 caractères');
  assert.equal(bad.confirmation, undefined);
  const mismatch = validateNewAccount({ ...ok, confirmation: 'autre12' }, en.t);
  assert.equal(mismatch.confirmation, 'The two entries do not match');
});

test('connexion inline : identifiant et mot de passe requis ; pré-remplissage par l’adresse invitée', () => {
  assert.deepEqual(Object.keys(validateInlineLogin({ username: ' ', password: '' }, fr.t)).sort(), ['password', 'username']);
  assert.equal(hasErrors(validateInlineLogin({ username: 'a', password: 'b' }, fr.t)), false);
  assert.equal(suggestedUsername({ email: 'awa@example.org' }), 'awa@example.org');
  assert.equal(suggestedUsername({ email: 'pas-une-adresse' }), '');
});

test('après acceptation : la racine, qui choisit la première page autorisée', () => {
  assert.equal(AFTER_ACCEPT_PATH, '/');
});

test('avis d’arrivée du nouveau compte : quelques secondes', () => {
  assert.ok(NEW_ACCOUNT_REDIRECT_DELAY_MS >= 3000 && NEW_ACCOUNT_REDIRECT_DELAY_MS <= 15000);
});

test('rattachement : un mot de passe provisoire impose le changement avant toute session', () => {
  const tenant = { accessToken: 'tok', tenant: {} };
  const provisional = { ...tenant, mustChangePwd: true };
  const selection = { selectionRequired: true, selectionToken: 'sel', tenants: [{ tenantId: 1, name: 'A' }], mustChangePwd: true };
  const step = { action: 'change-password', token: 'new', canOpenPlatform: false };

  assert.deepEqual(joinedDecision(provisional, { accessToken: 'new', tenant: {} }), step);
  assert.deepEqual(joinedDecision(selection, { accessToken: 'new', tenant: {} }), step);
  assert.deepEqual(joinedDecision(tenant, { accessToken: 'new', tenant: {}, mustChangePwd: true }), step);
  assert.deepEqual(joinedDecision(tenant, { accessToken: 'new', tenant: {} }), { action: 'open', token: 'new', canOpenPlatform: false });
  assert.deepEqual(joinedDecision({ ...tenant, canOpenPlatform: true }, { accessToken: 'new', tenant: {} }), {
    action: 'open',
    token: 'new',
    canOpenPlatform: true,
  });
  assert.deepEqual(joinedDecision(provisional, null), { action: 'login' });
});

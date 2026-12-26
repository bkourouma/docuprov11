import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { createTranslator } from '../../i18n/translate';
import { operatorActionPath } from '../../lib/platform-ops-api';
import { codeKey, isMissing, opsErrorText, opsIssueLines } from './ops-errors';
import {
  LAST_OPERATOR_REASON,
  activeOperatorCount,
  buildOperatorBody,
  emptyOperatorForm,
  hasLastLogin,
  isLastActiveOperator,
  operatorActionPlan,
  operatorState,
  validateOperatorForm,
} from './operators-logic';

const op = (isOperator: boolean, isDisabled = false) => ({ isOperator, isDisabled });

test('état : exploitant actif, compte désactivé, qualité retirée', () => {
  assert.equal(operatorState(op(true)), 'active');
  assert.equal(operatorState(op(true, true)), 'disabled');
  assert.equal(operatorState(op(false)), 'removed');
  assert.equal(operatorState(op(false, true)), 'removed');
});

test('dernier exploitant actif : seul actif de la liste', () => {
  const alone = [op(true), op(false), op(true, true)];
  assert.equal(activeOperatorCount(alone), 1);
  assert.equal(isLastActiveOperator(alone[0]!, alone), true);
  assert.equal(operatorActionPlan(alone[0]!, alone).blockedReason, LAST_OPERATOR_REASON);
  assert.equal(operatorActionPlan(alone[0]!, alone).action, 'deactivate');
});

test('deux actifs : la désactivation est permise', () => {
  const two = [op(true), op(true)];
  assert.equal(isLastActiveOperator(two[0]!, two), false);
  assert.deepEqual(operatorActionPlan(two[0]!, two), { action: 'deactivate', blockedReason: null });
});

test('exploitant au compte désactivé : se désactive même s’il est le seul actif', () => {
  const list = [op(true), op(true, true)];
  assert.deepEqual(operatorActionPlan(list[1]!, list), { action: 'deactivate', blockedReason: null });
});

test('réactivation : seulement pour un compte non désactivé sans qualité', () => {
  const list = [op(true), op(false), op(false, true)];
  assert.deepEqual(operatorActionPlan(list[1]!, list), { action: 'reactivate', blockedReason: null });
  assert.deepEqual(operatorActionPlan(list[2]!, list), { action: null, blockedReason: null });
});

test('formulaire d’ajout : bornes du serveur', () => {
  assert.deepEqual(Object.keys(validateOperatorForm(emptyOperatorForm())).sort(), [
    'firstName',
    'lastName',
    'login',
    'password',
  ]);
  const ok = { login: 'exploit.1', firstName: 'Awa', lastName: 'Diallo', password: 'a'.repeat(12) };
  assert.deepEqual(validateOperatorForm(ok), {});
  assert.equal(validateOperatorForm({ ...ok, password: 'a'.repeat(11) }).password, 'Le mot de passe doit contenir au moins 12 caractères.');
  assert.equal(validateOperatorForm({ ...ok, password: 'a'.repeat(73) }).password, 'Le mot de passe ne peut pas dépasser 72 caractères.');
  assert.ok(validateOperatorForm({ ...ok, login: 'a@b' }).login);
  assert.ok(validateOperatorForm({ ...ok, login: 'a b' }).login);
  assert.ok(validateOperatorForm({ ...ok, login: 'ab' }).login);
  assert.ok(validateOperatorForm({ ...ok, firstName: 'x'.repeat(51) }).firstName);
});

test('corps d’ajout : champs rognés, mot de passe tel que saisi, clés exactes', () => {
  const body = buildOperatorBody({ login: ' exploit ', firstName: ' Awa ', lastName: ' Diallo ', password: ' secret-sans-trim ' });
  assert.deepEqual(Object.keys(body).sort(), ['firstName', 'lastName', 'login', 'password']);
  assert.equal(body.login, 'exploit');
  assert.equal(body.password, ' secret-sans-trim ');
});

test('chemin d’action : identifiant entier positif exigé', () => {
  assert.equal(operatorActionPath(12, 'deactivate'), '/platform/operators/12/deactivate');
  assert.equal(operatorActionPath(3, 'reactivate'), '/platform/operators/3/reactivate');
  assert.throws(() => operatorActionPath(0, 'deactivate'));
  assert.throws(() => operatorActionPath(1.5, 'deactivate'));
});

test('dernière connexion : colonne utile seulement si fournie', () => {
  assert.equal(hasLastLogin([{}, { lastLoginAt: null }]), false);
  assert.equal(hasLastLogin([{ lastLoginAt: '2026-12-01T10:00:00Z' }]), true);
});

test('erreurs par code : table de ce volet, puis table de la console', () => {
  assert.equal(codeKey('LAST_OPERATOR'), 'Impossible : il ne resterait aucun exploitant actif.');
  assert.equal(codeKey('TENANT_NOT_FOUND'), 'Ce tenant est introuvable.');
  assert.equal(codeKey('INCONNU'), null);
  assert.equal(codeKey('constructor'), null);
  assert.equal(codeKey(undefined), null);
});

test('texte d’erreur : traduit par code, jamais le texte du serveur', () => {
  const e = new ApiError(409, { message: 'Impossible : il ne resterait aucun exploitant actif', code: 'LAST_OPERATOR' });
  assert.equal(opsErrorText(e, createTranslator('fr').t), 'Impossible : il ne resterait aucun exploitant actif.');
  assert.equal(opsErrorText(e, createTranslator('en').t), 'Not possible: no active operator would remain.');
  const unknown = new ApiError(404, { message: 'Compte introuvable' });
  assert.equal(opsErrorText(unknown, createTranslator('fr').t), 'Compte introuvable.');
  assert.equal(isMissing(unknown), true);
  assert.equal(isMissing(e), false);
});

test('lignes de refus : champ et cause traduits ; aucun code brut inconnu masqué', () => {
  const e = new ApiError(409, {
    message: 'x',
    code: 'CONNECTOR_ROOT_OVERLAP',
    issues: [{ field: 'value', code: 'CONNECTOR_ROOT_OVERLAP' }],
  });
  assert.deepEqual(opsIssueLines(e, createTranslator('fr').t), [
    'Valeur : Ce dossier recoupe la racine d’une autre organisation.',
  ]);
  assert.deepEqual(opsIssueLines(new Error('x'), createTranslator('fr').t), []);
  const validation = new ApiError(400, { message: ['Le chemin est obligatoire'] });
  assert.deepEqual(opsIssueLines(validation, createTranslator('fr').t), ['Le chemin est obligatoire']);
  const prefixed = new ApiError(400, { message: ['value: Le chemin est obligatoire'] });
  assert.deepEqual(opsIssueLines(prefixed, createTranslator('fr').t), ['Le chemin est obligatoire']);
});

test('refus 400 : la liste perd le chemin du champ, la phrase seule à deux-points reste entière', () => {
  const fr = createTranslator('fr').t;
  const listed = new ApiError(400, { message: ['value: Le chemin est obligatoire', 'value: Chemin trop long'] });
  assert.deepEqual(opsIssueLines(listed, fr), ['Le chemin est obligatoire', 'Chemin trop long']);
  const sentence = new ApiError(400, { message: 'exemple: le dossier doit être absolu' });
  assert.deepEqual(opsIssueLines(sentence, fr), ['exemple: le dossier doit être absolu']);
});

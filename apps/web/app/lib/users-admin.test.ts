import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError } from './api';
import {
  USER_ERROR_TEXTS,
  buildCreatePayload,
  buildUpdatePayload,
  countWithoutGroup,
  hasNoGroup,
  lastLoginText,
  resetMode,
  resetOutcome,
  rowActions,
  userErrorMessage,
  type AdminUser,
} from './users-admin';

const en = createTranslator('en').t;
const ar = createTranslator('ar').t;

const user = (over: Partial<AdminUser> = {}): AdminUser => ({
  userId: 2,
  username: 'agent.archives',
  firstName: 'Awa',
  lastName: 'Koné',
  fullName: 'Awa Koné',
  email: null,
  isAdmin: false,
  isDisabled: false,
  lastLoginAt: null,
  roleId: null,
  role: null,
  confidentialiteId: null,
  confidentialite: null,
  state: 'active',
  identifierKind: 'identifier',
  ...over,
});

const err = (status: number, code: string) => new ApiError(status, { message: 'texte serveur', code });

test('erreurs : chaque code est traduit, sans reprendre le texte du serveur', () => {
  for (const code of Object.keys(USER_ERROR_TEXTS)) {
    const text = userErrorMessage(err(409, code), en);
    assert.notEqual(text, USER_ERROR_TEXTS[code], `${code} non traduit en anglais`);
    assert.doesNotMatch(text, /texte serveur/);
  }
  assert.equal(
    userErrorMessage(err(409, 'LAST_ADMIN'), en),
    'The last administrator can be neither deactivated nor demoted.',
  );
  assert.equal(
    userErrorMessage(err(409, 'LAST_ADMIN')),
    'Le dernier administrateur ne peut être ni désactivé ni rétrogradé.',
  );
  assert.match(userErrorMessage(err(403, 'SELF_ACTION_FORBIDDEN'), ar), /[\u0600-\u06FF]/);
});

test('IDENTIFIER_UNAVAILABLE : message générique, sans dire où l’identifiant existe', () => {
  const text = userErrorMessage(err(409, 'IDENTIFIER_UNAVAILABLE'));
  assert.doesNotMatch(text, /organisation|tenant|déjà|existe/i);
});

test('erreurs : code inconnu ou absent, repli commun', () => {
  assert.match(userErrorMessage(err(500, 'AUTRE'), en), /Try again/);
  assert.ok(userErrorMessage(new ApiError(404), en).length > 0);
});

test('actions : compte actif à identifiant libre', () => {
  const a = rowActions(user(), { isSelf: false, actorIsAdmin: false });
  assert.equal(a.disable, true);
  assert.equal(a.enable, false);
  assert.equal(a.closeSessions, true);
  assert.equal(a.resetPassword, true);
  assert.equal(a.editIdentity, true);
});

test('actions : compte désactivé se réactive', () => {
  const a = rowActions(user({ state: 'disabled', isDisabled: true }), { isSelf: false, actorIsAdmin: true });
  assert.equal(a.enable, true);
  assert.equal(a.disable, false);
});

test('actions : aucune action sur soi-même', () => {
  const a = rowActions(user(), { isSelf: true, actorIsAdmin: true });
  assert.deepEqual([a.disable, a.enable, a.closeSessions, a.resetPassword, a.remove], [false, false, false, false, false]);
});

test('actions : un administrateur ne se gère que par un administrateur', () => {
  const target = user({ isAdmin: true });
  const byMember = rowActions(target, { isSelf: false, actorIsAdmin: false });
  assert.deepEqual([byMember.disable, byMember.closeSessions, byMember.remove, byMember.edit], [false, false, false, false]);
  assert.equal(rowActions(target, { isSelf: false, actorIsAdmin: true }).disable, true);
});

test('actions : adresse prouvée, identité non modifiable', () => {
  assert.equal(rowActions(user({ identifierKind: 'address' }), { isSelf: false, actorIsAdmin: true }).editIdentity, false);
});

test('réinitialisation : lien pour une adresse, mot de passe provisoire sinon', () => {
  assert.equal(resetMode(user({ identifierKind: 'address' })), 'link');
  assert.equal(resetMode(user()), 'temporary');
});

test('réinitialisation : message selon le résultat, canal e-mail inactif en avertissement', () => {
  assert.deepEqual(resetOutcome({ reset: true, method: 'link', sent: true }), {
    level: 'success',
    text: 'Un lien de réinitialisation a été envoyé.',
  });
  const off = resetOutcome({ reset: true, method: 'link', sent: false }, en);
  assert.equal(off.level, 'warning');
  assert.match(off.text, /email channel is inactive/);
  const temp = resetOutcome({ reset: true, method: 'temporary' }, en);
  assert.equal(temp.level, 'success');
  assert.match(temp.text, /Temporary password/);
});

test('sans groupe : seulement un compte actif dont la liste de groupes est connue et vide', () => {
  assert.equal(hasNoGroup({ state: 'active', groupIds: [] }), true);
  assert.equal(hasNoGroup({ state: 'active', groupIds: [3] }), false);
  assert.equal(hasNoGroup({ state: 'disabled', groupIds: [] }), false);
  // Information absente du contrat : aucun avertissement posé.
  assert.equal(hasNoGroup({ state: 'active' }), false);
  assert.equal(hasNoGroup({ state: 'active', groupIds: null }), false);
  assert.equal(
    countWithoutGroup([
      { state: 'active', groupIds: [] },
      { state: 'active', groupIds: [1] },
      { state: 'active', groupIds: [] },
    ]),
    2,
  );
});

test('dernière connexion : « jamais » quand absente', () => {
  const fmt = (v: string) => `<${v}>`;
  assert.equal(lastLoginText(null, fmt), 'Jamais');
  assert.equal(lastLoginText(null, fmt, en), 'Never');
  assert.equal(lastLoginText('2026-12-01T10:00:00Z', fmt), '<2026-12-01T10:00:00Z>');
});

test('charge de création : adresse facultative omise, rôle et groupe seulement si choisis', () => {
  const base = { username: ' a.b ', firstName: 'A', lastName: 'B', email: ' ', password: 'secret1', roleId: null, groupId: null };
  assert.deepEqual(buildCreatePayload(base), { username: 'a.b', firstName: 'A', lastName: 'B', password: 'secret1' });
  assert.deepEqual(buildCreatePayload({ ...base, email: 'a@b.ci', roleId: 4, groupId: 2 }), {
    username: 'a.b', firstName: 'A', lastName: 'B', email: 'a@b.ci', password: 'secret1', roleId: 4, groupId: 2,
  });
});

test('charge de modification : un compte à adresse n’envoie jamais son identité', () => {
  const f = { username: 'x', firstName: 'A', lastName: 'B', email: 'a@b.ci', password: 'zzzzzz', roleId: 3, confidentialiteId: 1 };
  assert.deepEqual(buildUpdatePayload(f, 'address'), { roleId: 3, confidentialiteId: 1 });
  const free = buildUpdatePayload({ ...f, email: '', password: '' }, 'identifier');
  assert.equal(free.email, null);
  assert.equal('password' in free, false);
  assert.equal(free.username, 'x');
});

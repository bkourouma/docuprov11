import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError } from './api';
import {
  INVITATION_ERROR_TEXTS,
  buildInvitePayload,
  invitationActions,
  invitationErrorMessage,
  invitationOutcome,
  invitationStatusLabel,
  invitationStatusTone,
} from './invitations-admin';

const en = createTranslator('en').t;

test('états : libellés et teintes des quatre valeurs réelles', () => {
  assert.equal(invitationStatusLabel('pending'), 'En attente');
  assert.equal(invitationStatusLabel('accepted', en), 'Accepted');
  assert.equal(invitationStatusLabel('revoked', en), 'Revoked');
  assert.equal(invitationStatusLabel('expired', en), 'Expired');
  assert.equal(invitationStatusTone('expired'), 'warning');
  // Valeur inconnue : affichée telle quelle, sans casser.
  assert.equal(invitationStatusLabel('autre'), 'autre');
  assert.equal(invitationStatusTone('autre'), 'neutral');
  assert.equal(invitationStatusLabel('constructor'), 'constructor');
});

test('actions : renvoi et révocation sur les invitations de membre ouvertes seulement', () => {
  assert.deepEqual(invitationActions({ status: 'pending', kind: 'member' }), { resend: true, revoke: true });
  assert.deepEqual(invitationActions({ status: 'expired', kind: 'member' }), { resend: true, revoke: true });
  assert.deepEqual(invitationActions({ status: 'accepted', kind: 'member' }), { resend: false, revoke: false });
  assert.deepEqual(invitationActions({ status: 'revoked', kind: 'member' }), { resend: false, revoke: false });
  assert.deepEqual(invitationActions({ status: 'pending', kind: 'support_admin' }), { resend: false, revoke: false });
});

test('émission : avertissement net quand le canal e-mail est inactif', () => {
  assert.deepEqual(invitationOutcome({ emailSent: true }), { level: 'success', text: 'Invitation envoyée.' });
  const off = invitationOutcome({ emailSent: false });
  assert.equal(off.level, 'warning');
  assert.match(off.text, /canal e-mail est inactif/);
  assert.match(off.text, /aucun message/);
  assert.match(invitationOutcome({ emailSent: false }, en).text, /email channel is inactive/);
});

test('erreurs : ALREADY_MEMBER, INVITATION_PENDING, INVITATION_CLOSED traduites par code', () => {
  for (const code of Object.keys(INVITATION_ERROR_TEXTS)) {
    const text = invitationErrorMessage(new ApiError(409, { message: 'texte serveur', code }), en);
    assert.notEqual(text, INVITATION_ERROR_TEXTS[code]);
    assert.doesNotMatch(text, /texte serveur/);
  }
  assert.match(invitationErrorMessage(new ApiError(404)), /introuvable|trouvé|périmètre/i);
});

test('charge d’émission : adresse nettoyée, options seulement si choisies', () => {
  assert.deepEqual(buildInvitePayload({ email: ' a@b.ci ', roleId: null, isAdmin: false }), { email: 'a@b.ci' });
  assert.deepEqual(buildInvitePayload({ email: 'a@b.ci', roleId: 3, isAdmin: true }), {
    email: 'a@b.ci',
    roleId: 3,
    isAdmin: true,
  });
});

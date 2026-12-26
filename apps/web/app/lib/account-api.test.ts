import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { ApiError } from './api';
import {
  takeLinkToken,
  LINK_UNUSABLE_MESSAGE,
  RESET_LINK_UNUSABLE_MESSAGE,
  createOnceGuard,
  noticeAfterTake,
  switcherView,
  emailProofErrorMessage,
  identityErrorMessage,
  inlineLoginErrorMessage,
  invitationErrorMessage,
  isAddressIdentifier,
  isIdentityNotEditable,
  isPlausibleEmail,
  passwordIssue,
  passwordIssueMessage,
  resetErrorMessage,
  tokenFromSearch,
} from './account-api';

const fr = createTranslator('fr');
const en = createTranslator('en');

test('mot de passe : mêmes bornes que les DTO (6 à 128), confirmation, espaces de bord', () => {
  assert.equal(passwordIssue('', ''), 'empty');
  assert.equal(passwordIssue('abc12', 'abc12'), 'short');
  assert.equal(passwordIssue('abc123', 'abc123'), null);
  assert.equal(passwordIssue('a'.repeat(128), 'a'.repeat(128)), null);
  assert.equal(passwordIssue('a'.repeat(129), 'a'.repeat(129)), 'long');
  assert.equal(passwordIssue(' abc123', ' abc123'), 'edgeSpace');
  assert.equal(passwordIssue('abc123 ', 'abc123 '), 'edgeSpace');
  assert.equal(passwordIssue('abc123', 'abc124'), 'mismatch');
  assert.equal(passwordIssueMessage('short', fr.t), 'Le mot de passe doit faire au moins 6 caractères');
  assert.equal(passwordIssueMessage('short', en.t), 'The password must be at least 6 characters long');
});

test('forme de l’identifiant : adresse = x@y, sans espace', () => {
  assert.equal(isAddressIdentifier('awa@example.org'), true);
  assert.equal(isAddressIdentifier('awa.diallo'), false);
  assert.equal(isAddressIdentifier('awa @x'), false);
  assert.equal(isAddressIdentifier(null), false);
  assert.equal(isPlausibleEmail('a@b.co'), true);
  assert.equal(isPlausibleEmail('a@b'), false);
  assert.equal(isPlausibleEmail(' '), false);
});

test('jeton du lien : lu de la requête, absent/vide/démesuré = null', () => {
  assert.equal(tokenFromSearch('?token=abc'), 'abc');
  assert.equal(tokenFromSearch('token=abc'), 'abc');
  assert.equal(tokenFromSearch('?token='), null);
  assert.equal(tokenFromSearch('?autre=1'), null);
  assert.equal(tokenFromSearch(''), null);
  assert.equal(tokenFromSearch(null), null);
  assert.equal(tokenFromSearch(`?token=${'a'.repeat(513)}`), null);
});

test('anti-double appel : la fonction ne s’exécute qu’une fois (mode strict)', () => {
  const once = createOnceGuard();
  let calls = 0;
  assert.equal(once(() => (calls += 1)), true);
  assert.equal(once(() => (calls += 1)), false);
  assert.equal(calls, 1);
});

test('invitation : un message par errorCode, 410 toujours le même', () => {
  const gone = new ApiError(410, { code: 'INVITATION_INVALID', message: 'Cette invitation est expirée.' });
  const goneOther = new ApiError(410, { message: 'Autre détail' });
  assert.equal(invitationErrorMessage(gone, fr.t, fr.tn), fr.t(LINK_UNUSABLE_MESSAGE));
  assert.equal(invitationErrorMessage(goneOther, fr.t, fr.tn), fr.t(LINK_UNUSABLE_MESSAGE));
  assert.equal(
    invitationErrorMessage(new ApiError(409, { code: 'IDENTIFIER_UNAVAILABLE' }), en.t, en.tn),
    'This username is unavailable. Contact your organization administrator.',
  );
  assert.match(invitationErrorMessage(new ApiError(403, { code: 'INVITATION_NOT_FOR_ACCOUNT' }), en.t, en.tn), /not meant for this account/);
  assert.match(invitationErrorMessage(new ApiError(409, { code: 'ALREADY_MEMBER' }), en.t, en.tn), /already a member/);
  // Le texte du serveur n'est jamais repris.
  assert.equal(
    invitationErrorMessage(new ApiError(400, { message: 'détail interne' }), fr.t, fr.tn),
    'L’opération a échoué. Réessayez.',
  );
  assert.equal(invitationErrorMessage(new ApiError(0), fr.t, fr.tn), 'Le serveur est injoignable. Vérifiez votre connexion.');
});

test('invitation et connexion inline : 429 avec délai Retry-After', () => {
  const limited = new ApiError(429, { retryAfter: '120' });
  assert.equal(invitationErrorMessage(limited, fr.t, fr.tn), 'Trop d’essais. Réessayez dans 2 minutes.');
  assert.equal(inlineLoginErrorMessage(limited, fr.t, fr.tn), 'Trop d’essais. Réessayez dans 2 minutes.');
  assert.equal(
    inlineLoginErrorMessage(new ApiError(401), fr.t, fr.tn),
    'Identifiants invalides — vérifiez votre nom d’utilisateur et votre mot de passe.',
  );
  assert.equal(
    invitationErrorMessage(new ApiError(429), fr.t, fr.tn),
    'Trop d’essais. Patientez quelques minutes puis réessayez.',
  );
});

test('réinitialisation : 410 = lien invalide, sans détail', () => {
  assert.equal(resetErrorMessage(new ApiError(410, { message: 'expiré' }), fr.t, fr.tn), fr.t(RESET_LINK_UNUSABLE_MESSAGE));
  assert.equal(resetErrorMessage(new ApiError(500), fr.t, fr.tn), 'Le service ne répond pas. Réessayez dans un instant.');
});

test('preuve d’adresse : 429 annonce l’attente, 400 reste générique (jamais d’indice sur l’adresse)', () => {
  assert.equal(
    emailProofErrorMessage(new ApiError(429, { retryAfter: '60' }), fr.t, fr.tn),
    'Trop d’essais. Réessayez dans 1 minute.',
  );
  const bad = emailProofErrorMessage(new ApiError(400, { message: 'Ce compte a déjà une adresse e-mail confirmée.' }), fr.t, fr.tn);
  assert.equal(bad, 'Vérifiez le mot de passe actuel et l’adresse saisie, puis réessayez.');
});

test('identité : IDENTITY_NOT_EDITABLE reconnu, autres erreurs sans détail serveur', () => {
  assert.equal(isIdentityNotEditable(new ApiError(403, { code: 'IDENTITY_NOT_EDITABLE' })), true);
  assert.equal(isIdentityNotEditable(new ApiError(403)), false);
  assert.equal(isIdentityNotEditable(new Error('x')), false);
  assert.equal(identityErrorMessage(new ApiError(400), fr.t), 'Le prénom et le nom doivent faire entre 1 et 50 caractères.');
  assert.equal(identityErrorMessage(new ApiError(403), fr.t), 'Modification impossible.');
});

test('lien d’e-mail : le jeton est lu puis effacé de l’adresse affichée', () => {
  const calls: Array<string | null | undefined> = [];
  const win = {
    location: { pathname: '/reset-password', search: '?token=abc123' },
    history: { replaceState: (_d: unknown, _u: string, url?: string | null) => calls.push(url) },
  };
  assert.equal(takeLinkToken(win), 'abc123');
  assert.deepEqual(calls, ['/reset-password']);
  const none = { ...win, location: { pathname: '/confirm-email', search: '' } };
  assert.equal(takeLinkToken(none), null);
  const broken = {
    location: win.location,
    history: {
      replaceState: () => {
        throw new Error('x');
      },
    },
  };
  assert.equal(takeLinkToken(broken), 'abc123');
});

test('sélecteur d’organisation : un échec de lecture ne masque pas l’organisation', () => {
  assert.equal(switcherView(null, false), 'loading');
  assert.equal(switcherView(null, true), 'failed');
  assert.equal(switcherView({ multiTenant: false }, false), 'hidden');
  assert.equal(switcherView({ multiTenant: true }, false), 'ready');
});

test('avis de suspension : une seconde lecture vide ne retire pas les noms', () => {
  assert.deepEqual(noticeAfterTake([], ['A']), ['A']);
  assert.deepEqual(noticeAfterTake(['A'], []), ['A']);
  assert.deepEqual(noticeAfterTake([], []), []);
});

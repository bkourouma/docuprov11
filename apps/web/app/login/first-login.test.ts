// Première connexion (mot de passe provisoire) et règles d'un nouveau mot de passe.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { decideAfterLogin } from '../lib/login-flow';
import { changeProvisionalPassword, entryStep } from './first-login';
import { newPasswordError } from '../lib/account-api';

const t = createTranslator('fr').t;
const tenant = { tenantId: 3, name: 'Acme', slug: 'acme' };

test('session de tenant : changement imposé seulement si mustChangePwd vaut true', () => {
  const reply = { accessToken: 'T', isAdmin: false, tenant };
  assert.equal(entryStep(decideAfterLogin({ ...reply, mustChangePwd: true })), 'change-password');
  assert.equal(entryStep(decideAfterLogin({ ...reply, mustChangePwd: false })), 'open');
  assert.equal(entryStep(decideAfterLogin(reply)), 'open');
});

test('la session d’exploitant garde sa propre garde (console)', () => {
  const d = decideAfterLogin({ accessToken: 'P', platform: true, mustChangePwd: true });
  assert.equal(entryStep(d), 'open');
});

test('nouveau mot de passe : longueur, espaces de bord, reconduction du provisoire', () => {
  assert.match(newPasswordError('abcde', t) ?? '', /au moins 6/);
  assert.match(newPasswordError('abcdef ', t) ?? '', /espace/);
  assert.match(newPasswordError('Init-1234', t, { provisional: 'Init-1234' }) ?? '', /différent/);
  assert.equal(newPasswordError('abc def', t), null);
  assert.equal(newPasswordError('', t), null);
});

test('changement : jeton en mémoire et corps attendu', async () => {
  const original = globalThis.fetch;
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  globalThis.fetch = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return new Response(JSON.stringify({ changed: true }), { status: 200 });
  }) as typeof fetch;
  try {
    await changeProvisionalPassword('tok', 'Init-1234', 'Perso-5678');
  } finally {
    globalThis.fetch = original;
  }
  assert.match(calls[0]!.url, /\/auth\/change-password$/);
  assert.equal((calls[0]!.init?.headers as Record<string, string>).Authorization, 'Bearer tok');
  assert.deepEqual(JSON.parse(String(calls[0]!.init?.body)), {
    currentPassword: 'Init-1234',
    newPassword: 'Perso-5678',
  });
});

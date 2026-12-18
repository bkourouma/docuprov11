import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import {
  AUTH_ERROR_MESSAGES,
  SELECTION_EXPIRED_MESSAGE,
  SESSION_NOTICES,
  authErrorText,
  loginFailureMessage,
  selectionStepExpired,
  sessionNoticeFor,
  switchFailureMessage,
} from './login-errors';
import { AUTH_ERROR_CODES } from './tenancy-auth';

const fr = createTranslator('fr');
const en = createTranslator('en');
const NOW = 1_700_000_000_000;

test('chaque code d’erreur d’authentification a un texte', () => {
  for (const code of AUTH_ERROR_CODES) assert.ok(AUTH_ERROR_MESSAGES[code], code);
  assert.equal(authErrorText('TENANT_SUSPENDED', fr.t), "L'accès de votre organisation est suspendu.");
  assert.equal(authErrorText('TENANT_SUSPENDED', en.t), 'Your organization’s access is suspended.');
  assert.equal(authErrorText('N_IMPORTE_QUOI', fr.t), null);
  assert.equal(authErrorText(undefined, fr.t), null);
});

test('connexion : un 401 reste « identifiants invalides », quel que soit le code', () => {
  const plain = loginFailureMessage({ status: 401 }, NOW, fr.t, fr.tn);
  assert.match(plain, /Identifiants invalides/);
  for (const code of ['ACCOUNT_DISABLED', 'SESSION_REVOKED', 'TENANT_SUSPENDED']) {
    assert.equal(loginFailureMessage({ status: 401, code }, NOW, fr.t, fr.tn), plain, code);
  }
});

test('connexion : refus par code (tous tenants suspendus, aucun accès...)', () => {
  assert.equal(
    loginFailureMessage({ status: 403, code: 'TENANT_SUSPENDED' }, NOW, fr.t, fr.tn),
    "L'accès de votre organisation est suspendu.",
  );
  assert.match(loginFailureMessage({ status: 403, code: 'NO_TENANT_ACCESS' }, NOW, fr.t, fr.tn), /Aucune organisation/);
  assert.match(loginFailureMessage({ status: 403, code: 'MEMBERSHIP_DISABLED' }, NOW, fr.t, fr.tn), /désactivé/);
  assert.match(loginFailureMessage({ status: 404, code: 'TENANT_NOT_FOUND' }, NOW, fr.t, fr.tn), /introuvable/);
});

test('connexion : 400, 429 et panne suivent les messages existants', () => {
  assert.match(loginFailureMessage({ status: 400 }, NOW, fr.t, fr.tn), /Saisissez/);
  assert.match(loginFailureMessage({ status: 429, retryAfter: '120' }, NOW, fr.t, fr.tn), /2 minutes/);
  assert.match(loginFailureMessage({ status: 0 }, NOW, fr.t, fr.tn), /ne répond pas/);
  assert.match(loginFailureMessage({ status: 500, code: 'INCONNU' }, NOW, fr.t, fr.tn), /ne répond pas/);
});

test('étape de sélection : 401 = jeton périmé, retour au formulaire', () => {
  assert.equal(selectionStepExpired({ status: 401 }), true);
  assert.equal(selectionStepExpired({ status: 403, code: 'TENANT_SUSPENDED' }), false);
  assert.equal(
    switchFailureMessage({ status: 401 }, 'repli', fr.t, { duringSelection: true }),
    SELECTION_EXPIRED_MESSAGE,
  );
  assert.equal(
    switchFailureMessage({ status: 403, code: 'TENANT_SUSPENDED' }, 'repli', fr.t, { duringSelection: true }),
    "L'accès de votre organisation est suspendu.",
  );
  assert.equal(switchFailureMessage({ status: 500 }, 'repli', fr.t, { duringSelection: false }), 'repli');
});

test('avis de retour à la connexion : raison connue sinon « session expirée »', () => {
  assert.equal(sessionNoticeFor(false, null), null);
  assert.equal(sessionNoticeFor(true, null), SESSION_NOTICES.expired);
  assert.equal(sessionNoticeFor(true, 'revoked'), SESSION_NOTICES.revoked);
  assert.equal(sessionNoticeFor(true, 'suspended')?.title, "L'accès de votre organisation est suspendu.");
  assert.equal(sessionNoticeFor(true, 'membership')?.type, 'warning');
});

// --- i18n de la zone tenant-auth -------------------------------------------------------------

/** Clés françaises littérales des `t('…')` d'un fichier source (apostrophes ou guillemets). */
function literalKeys(file: string): string[] {
  const src = readFileSync(join(__dirname, file), 'utf8');
  const out: string[] = [];
  for (const m of src.matchAll(/\bt\(\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")/g)) {
    out.push((m[1] ?? m[2] ?? '').replace(/\\'/g, "'").replace(/\\"/g, '"'));
  }
  return out;
}

const dataKeys = [
  ...Object.values(AUTH_ERROR_MESSAGES),
  SELECTION_EXPIRED_MESSAGE,
  ...Object.values(SESSION_NOTICES).flatMap((n) => [n.title, n.description]),
];
const sourceKeys = [
  '../login/SelectionStep.tsx',
  '../login/SessionNotice.tsx',
  '../components/TenantSwitcher.tsx',
  '../components/SuspensionNotice.tsx',
].flatMap(literalKeys);
// UserMenu et TopBar portent aussi des clés d'autres zones : on ne liste que les clés ajoutées ici.
const shellKeys = ['Console exploitant', 'Organisation : {name}', 'Organisation'];

test('toutes les clés de la zone tenant-auth sont traduites en en, es et ar', () => {
  const keys = [...new Set([...dataKeys, ...sourceKeys, ...shellKeys])];
  assert.ok(keys.length > 20);
  for (const locale of ['en', 'es', 'ar'] as const) {
    const { t } = createTranslator(locale);
    for (const key of keys) {
      const vars = { date: 'd', name: 'n', names: 'n' };
      const out = t(key, vars);
      assert.notEqual(out, createTranslator('fr').t(key, vars), `${locale} : « ${key} » non traduite`);
    }
  }
});

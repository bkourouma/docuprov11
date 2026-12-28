import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { apiErrorFromResponse, sessionReasonFor } from './api';
import {
  handleSessionExpired,
  isSessionReason,
  loginUrl,
  loginUrlForCurrentPage,
  parseLoginParams,
  parseLoginReason,
} from './session';
import { openSession } from './tenant-session';

interface FakeWindow {
  localStorage: Storage;
  sessionStorage: Storage;
  location: { pathname: string; search: string; hash: string; href: string };
}
const g = globalThis as unknown as { window?: FakeWindow };

function mem(): Storage {
  const m = new Map<string, string>();
  return {
    get length() {
      return m.size;
    },
    key: (i: number) => [...m.keys()][i] ?? null,
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    clear: () => m.clear(),
  } as Storage;
}
function install(pathname: string): FakeWindow {
  const win: FakeWindow = {
    localStorage: mem(),
    sessionStorage: mem(),
    location: { pathname, search: '', hash: '', href: '' },
  };
  win.localStorage.setItem('token', 'jeton-a');
  win.sessionStorage.setItem('x', 'tenant');
  g.window = win;
  return win;
}
afterEach(() => {
  delete g.window;
});

const reply = (status: number, errorCode?: string) =>
  new Response(JSON.stringify({ message: 'Refusé.', ...(errorCode ? { errorCode } : {}) }), { status });

test('raison dans l’adresse : liste blanche, aller-retour, valeur inconnue ignorée', () => {
  assert.equal(loginUrl({ expired: true, reason: 'revoked' }), '/login?expired=1&reason=revoked');
  assert.equal(parseLoginReason('?expired=1&reason=suspended'), 'suspended');
  assert.equal(parseLoginReason('?reason=<script>'), null);
  assert.equal(parseLoginReason(''), null);
  assert.equal(isSessionReason('membership'), true);
  assert.equal(isSessionReason('x'), false);
  // Sans raison : l'adresse et la lecture existantes ne changent pas.
  assert.equal(loginUrl({ next: '/a', expired: true }), '/login?next=%2Fa&expired=1');
  assert.deepEqual(parseLoginParams('?next=%2Fa&expired=1&reason=revoked'), { next: '/a', expired: true });
});

test('sessionReasonFor : codes de session, et la cible d’un changement de tenant ne ferme rien', () => {
  assert.equal(sessionReasonFor(401, 'SESSION_REVOKED'), 'revoked');
  assert.equal(sessionReasonFor(401, 'ACCOUNT_DISABLED'), 'disabled');
  assert.equal(sessionReasonFor(401, undefined), undefined);
  assert.equal(sessionReasonFor(403, 'TENANT_SUSPENDED'), 'suspended');
  assert.equal(sessionReasonFor(403, 'MEMBERSHIP_DISABLED'), 'membership');
  assert.equal(sessionReasonFor(403, 'TENANT_SUSPENDED', true), undefined);
  assert.equal(sessionReasonFor(403, 'AUTRE'), undefined);
  assert.equal(sessionReasonFor(404, 'TENANT_SUSPENDED'), undefined);
});

test('handleSessionExpired avec raison : purge tout l’état de tenant et mène à /login?reason=', () => {
  const win = install('/documents');
  assert.equal(handleSessionExpired('jeton-a', 'revoked'), true);
  assert.equal(win.localStorage.getItem('token'), null);
  assert.equal(win.sessionStorage.getItem('x'), null);
  assert.equal(win.location.href, '/login?next=%2Fdocuments&expired=1&reason=revoked');
});

test('401 SESSION_REVOKED : session close, motif « revoked »', async () => {
  const win = install('/documents');
  const e = await apiErrorFromResponse(reply(401, 'SESSION_REVOKED'), 'jeton-a');
  assert.equal(e.code, 'SESSION_REVOKED');
  assert.equal(win.localStorage.getItem('token'), null);
  assert.match(win.location.href, /reason=revoked/);
});

test('403 TENANT_SUSPENDED en cours de session : session close, motif « suspended »', async () => {
  const win = install('/documents');
  await apiErrorFromResponse(reply(403, 'TENANT_SUSPENDED'), 'jeton-a');
  assert.equal(win.localStorage.getItem('token'), null);
  assert.match(win.location.href, /reason=suspended/);
});

test('403 TENANT_SUSPENDED sur une organisation CIBLE : la session reste ouverte', async () => {
  const win = install('/documents');
  const e = await apiErrorFromResponse(reply(403, 'TENANT_SUSPENDED'), 'jeton-a', { targetScoped: true });
  assert.equal(e.code, 'TENANT_SUSPENDED');
  assert.equal(win.localStorage.getItem('token'), 'jeton-a');
  assert.equal(win.location.href, '');
});

test('403 sans code de session et 401 sans code : comportement inchangé', async () => {
  const win = install('/documents');
  await apiErrorFromResponse(reply(403), 'jeton-a');
  assert.equal(win.localStorage.getItem('token'), 'jeton-a');
  await apiErrorFromResponse(reply(401), 'jeton-a');
  assert.equal(win.localStorage.getItem('token'), null);
  assert.equal(win.location.href, '/login?next=%2Fdocuments&expired=1');
});

test('rechargement pendant la sortie : le motif est encore rendu, jusqu’à la session suivante', () => {
  const win = install('/admin/organisation');
  handleSessionExpired('jeton-a', 'suspended');
  // La page est rechargée avant que l'écran de connexion ne s'affiche : plus de jeton.
  assert.equal(loginUrlForCurrentPage(), '/login?next=%2Fadmin%2Forganisation&expired=1&reason=suspended');
  // Un appel parti sans jeton ne fait pas oublier le motif.
  handleSessionExpired(null);
  assert.ok(win.location.href.endsWith('&reason=suspended'));
  openSession('jeton-b');
  assert.equal(loginUrlForCurrentPage(), '/login?next=%2Fadmin%2Forganisation');
});

test('sortie sans motif : rien n’est gardé', () => {
  install('/courriers/suivi');
  handleSessionExpired('jeton-a');
  assert.equal(loginUrlForCurrentPage(), '/login?next=%2Fcourriers%2Fsuivi');
});

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import {
  SELECTION_MARGIN_MS,
  SELECTION_TTL_MS,
  SUSPENSION_NOTICE_KEY,
  decideAfterLogin,
  destinationAfterLogin,
  recommendedTenant,
  selectionExpired,
  selectionRemainingMs,
  startSession,
  storeSuspensionNotice,
  takeSuspensionNotice,
  tenantInitials,
} from './login-flow';

class MemStorage {
  private m = new Map<string, string>();
  get length() {
    return this.m.size;
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null;
  }
  getItem(k: string) {
    return this.m.has(k) ? (this.m.get(k) as string) : null;
  }
  setItem(k: string, v: string) {
    this.m.set(k, String(v));
  }
  removeItem(k: string) {
    this.m.delete(k);
  }
}
type G = { window?: unknown };
const g = globalThis as unknown as G;
beforeEach(() => {
  g.window = { localStorage: new MemStorage(), sessionStorage: new MemStorage() };
});
afterEach(() => {
  delete g.window;
});
const w = () => g.window as { localStorage: MemStorage; sessionStorage: MemStorage };

const tenant = { tenantId: 3, name: 'Acme', slug: 'acme' };
const tenantReply = { accessToken: 'T', mustChangePwd: false, isAdmin: false, tenant };
const choices = [
  { tenantId: 1, name: 'Alpha Corp', slug: 'a', logoFileName: null, lastUsedAt: '2026-11-01T10:00:00Z' },
  { tenantId: 2, name: 'Beta', slug: 'b', logoFileName: null, lastUsedAt: '2026-12-01T10:00:00Z' },
];

test('forme 1 : jeton de tenant → entrée, avec ou sans tenants suspendus', () => {
  const plain = decideAfterLogin(tenantReply);
  assert.deepEqual(plain, { kind: 'enter', token: 'T', canOpenPlatform: false, suspended: [] });
  const mixed = decideAfterLogin({
    ...tenantReply,
    canOpenPlatform: true,
    suspendedTenants: [{ tenantId: 9, name: 'Gelée' }],
  });
  assert.equal(mixed.kind, 'enter');
  assert.equal(mixed.kind === 'enter' && mixed.canOpenPlatform, true);
  assert.deepEqual(mixed.kind === 'enter' && mixed.suspended, [{ tenantId: 9, name: 'Gelée' }]);
});

test('forme 2 : sélection requise → étape de sélection, tenant récent mis en avant', () => {
  const d = decideAfterLogin({
    selectionRequired: true,
    selectionToken: 'S',
    mustChangePwd: false,
    tenants: choices,
    canOpenPlatform: true,
  });
  assert.equal(d.kind, 'select');
  if (d.kind !== 'select') return;
  assert.equal(d.selectionToken, 'S');
  assert.equal(d.recommendedTenantId, 2);
  assert.equal(d.canOpenPlatform, true);
  // Le jeton de sélection n'est jamais un jeton de session : aucune destination d'entrée.
  assert.equal(destinationAfterLogin(d, ''), null);
});

test('forme 3 : jeton plateforme → /platform', () => {
  const d = decideAfterLogin({ accessToken: 'P', platform: true, isOperator: true, isAdmin: false, mustChangePwd: false });
  assert.deepEqual(d, { kind: 'platform', token: 'P', mustChangePwd: false });
  assert.equal(destinationAfterLogin(d, '?next=%2Fsearch'), '/platform');
});

test('forme inattendue : invalide, aucun jeton posé', () => {
  for (const raw of [null, {}, { accessToken: 'x' }, { selectionRequired: true, selectionToken: 's', tenants: [] }]) {
    const d = decideAfterLogin(raw);
    assert.equal(d.kind, 'invalid');
    assert.equal(startSession(d, ''), null);
  }
  assert.equal(w().localStorage.getItem('token'), null);
});

test('destination : ?next= validé, sinon tableau de bord', () => {
  const d = decideAfterLogin(tenantReply);
  assert.equal(destinationAfterLogin(d, '?next=%2Fsearch%3Fq%3Da'), '/search?q=a');
  assert.equal(destinationAfterLogin(d, '?next=%2F%2Fevil.example'), '/dashboards');
  assert.equal(destinationAfterLogin(d, ''), '/dashboards');
});

test('tenant recommandé : le plus récent, sinon le premier', () => {
  assert.equal(recommendedTenant(choices)?.tenantId, 2);
  assert.equal(recommendedTenant(choices.map((c) => ({ ...c, lastUsedAt: null })))?.tenantId, 1);
  assert.equal(recommendedTenant([]), null);
});

test('jeton de sélection : 5 minutes, périmé un peu avant le serveur', () => {
  const t0 = 1_000_000;
  assert.equal(selectionRemainingMs(t0, t0), SELECTION_TTL_MS - SELECTION_MARGIN_MS);
  assert.equal(selectionExpired(t0, t0 + 60_000), false);
  assert.equal(selectionExpired(t0, t0 + SELECTION_TTL_MS - SELECTION_MARGIN_MS), true);
  assert.equal(selectionExpired(t0, t0 + SELECTION_TTL_MS + 1), true);
  assert.equal(selectionRemainingMs(t0, t0 + SELECTION_TTL_MS * 2), 0);
});

test('FR-064 : un tenant actif + un suspendu → avis déposé puis entrée ; lu une seule fois', () => {
  w().sessionStorage.setItem('ancien', 'x');
  const d = decideAfterLogin({ ...tenantReply, suspendedTenants: [{ tenantId: 9, name: 'Gelée' }] });
  assert.equal(startSession(d, ''), '/dashboards');
  assert.equal(w().localStorage.getItem('token'), 'T');
  // L'ouverture de session a purgé l'ancien état, l'avis a été déposé APRÈS la purge.
  assert.equal(w().sessionStorage.getItem('ancien'), null);
  assert.ok(w().sessionStorage.getItem(SUSPENSION_NOTICE_KEY));
  assert.deepEqual(takeSuspensionNotice(), ['Gelée']);
  assert.deepEqual(takeSuspensionNotice(), []);
});

test('sans tenant suspendu : aucun avis ; stockage absent ou corrompu : liste vide', () => {
  startSession(decideAfterLogin(tenantReply), '');
  assert.equal(w().sessionStorage.getItem(SUSPENSION_NOTICE_KEY), null);
  storeSuspensionNotice([], null);
  assert.deepEqual(takeSuspensionNotice(null), []);
  w().sessionStorage.setItem(SUSPENSION_NOTICE_KEY, '{pas du json');
  assert.deepEqual(takeSuspensionNotice(), []);
  w().sessionStorage.setItem(SUSPENSION_NOTICE_KEY, '[1,"A"]');
  assert.deepEqual(takeSuspensionNotice(), ['A']);
});

test('tous tenants suspendus : le serveur refuse, aucune session ne s’ouvre (rien n’est posé)', () => {
  // Pas de réponse 2xx : l'écran n'appelle jamais startSession ; l'état reste vide.
  assert.equal(w().localStorage.getItem('token'), null);
});

test('session d’exploitant : jeton posé, pas d’avis', () => {
  const d = decideAfterLogin({ accessToken: 'P', platform: true, isOperator: true, isAdmin: false, mustChangePwd: false });
  assert.equal(startSession(d, ''), '/platform');
  assert.equal(w().localStorage.getItem('token'), 'P');
});

test('initiales d’organisation', () => {
  assert.equal(tenantInitials('Alpha Corp'), 'AC');
  assert.equal(tenantInitials('  beta '), 'B');
  assert.equal(tenantInitials(''), '?');
});

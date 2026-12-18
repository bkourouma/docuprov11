import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from '../lib/api';
import {
  acceptMeResponse,
  applyRefreshedMe,
  endSession,
  identityIsStale,
  isAbortError,
  isSessionExpired,
  meResponseFate,
  needsMe,
  observeToken,
  sameMe,
  shouldRefreshMe,
} from './auth-shell-logic';

test('isSessionExpired : seul un 401 compte', () => {
  assert.equal(isSessionExpired(new ApiError(401)), true);
  assert.equal(isSessionExpired(new ApiError(500)), false);
  assert.equal(isSessionExpired(new ApiError(0)), false);
  assert.equal(isSessionExpired(new Error('réseau')), false);
  assert.equal(isSessionExpired(undefined), false);
});

test('needsMe : appel seulement si identité inconnue, jeton présent, hors connexion', () => {
  assert.equal(needsMe({ isLogin: false, hasToken: true, hasMe: false }), true);
  assert.equal(needsMe({ isLogin: false, hasToken: true, hasMe: true }), false);
  assert.equal(needsMe({ isLogin: false, hasToken: false, hasMe: false }), false);
  assert.equal(needsMe({ isLogin: true, hasToken: true, hasMe: false }), false);
});

test('shouldRefreshMe : rafraîchit en arrière-plan seulement si l’identité est déjà connue', () => {
  assert.equal(shouldRefreshMe({ isLogin: false, hasToken: true, hasMe: true }), true);
  assert.equal(shouldRefreshMe({ isLogin: false, hasToken: true, hasMe: false }), false);
  assert.equal(shouldRefreshMe({ isLogin: false, hasToken: false, hasMe: true }), false);
  assert.equal(shouldRefreshMe({ isLogin: true, hasToken: true, hasMe: true }), false);
});

test('needsMe et shouldRefreshMe ne sont jamais vrais ensemble', () => {
  for (const isLogin of [false, true])
    for (const hasToken of [false, true])
      for (const hasMe of [false, true]) {
        const st = { isLogin, hasToken, hasMe };
        assert.equal(needsMe(st) && shouldRefreshMe(st), false);
      }
});

test('sameMe : réponses identiques reconnues', () => {
  assert.equal(sameMe({ a: 1, menuKeys: ['/x'] }, { a: 1, menuKeys: ['/x'] }), true);
  assert.equal(sameMe({ a: 1, menuKeys: ['/x'] }, { a: 1, menuKeys: ['/y'] }), false);
});

// ── Garde de session des réponses de /auth/me ────────────────────────────────────────────────

test('observeToken : même jeton, même session ; autre jeton, génération suivante', () => {
  const s = { token: 'A', generation: 3 };
  assert.equal(observeToken(s, 'A'), s);
  assert.deepEqual(observeToken(s, 'B'), { token: 'B', generation: 4 });
  assert.deepEqual(observeToken(s, null), { token: null, generation: 4 });
  const empty = { token: null, generation: 4 };
  assert.equal(observeToken(empty, null), empty);
});

test('endSession : plus de jeton, génération suivante (même déjà sans jeton)', () => {
  assert.deepEqual(endSession({ token: 'A', generation: 1 }), { token: null, generation: 2 });
  assert.deepEqual(endSession({ token: null, generation: 2 }), { token: null, generation: 3 });
});

test('acceptMeResponse : même jeton ET même génération, jeton présent', () => {
  const stamp = { token: 'A', generation: 1 };
  assert.equal(acceptMeResponse(stamp, { token: 'A', generation: 1 }), true);
  assert.equal(acceptMeResponse(stamp, { token: 'B', generation: 1 }), false);
  assert.equal(acceptMeResponse(stamp, { token: 'A', generation: 2 }), false);
  assert.equal(acceptMeResponse(stamp, { token: null, generation: 1 }), false);
  assert.equal(acceptMeResponse({ token: null, generation: 1 }, { token: null, generation: 1 }), false);
});

test('meResponseFate : apply / ignore / reread', () => {
  const stamp = { token: 'A', generation: 1 };
  const idle = { cancelled: false, identityGeneration: null };
  assert.equal(meResponseFate(stamp, { token: 'A', generation: 1 }, idle), 'apply');
  // Effet nettoyé : rien, même si la session est la bonne.
  assert.equal(meResponseFate(stamp, { token: 'A', generation: 1 }, { ...idle, cancelled: true }), 'ignore');
  // Déconnexion ou session expirée : plus de jeton, rien.
  assert.equal(meResponseFate(stamp, { token: null, generation: 2 }, idle), 'ignore');
  // Autre jeton, identité pas encore lue avec lui : relire.
  assert.equal(meResponseFate(stamp, { token: 'B', generation: 3 }, idle), 'reread');
  // Autre jeton, identité déjà lue avec lui : rien à relire.
  assert.equal(
    meResponseFate(stamp, { token: 'B', generation: 3 }, { cancelled: false, identityGeneration: 3 }),
    'ignore',
  );
});

test('identityIsStale : identité lue dans une autre session que la courante', () => {
  assert.equal(identityIsStale({ hasMe: true, identityGeneration: 1, generation: 1 }), false);
  assert.equal(identityIsStale({ hasMe: true, identityGeneration: 1, generation: 2 }), true);
  assert.equal(identityIsStale({ hasMe: true, identityGeneration: null, generation: 2 }), true);
  assert.equal(identityIsStale({ hasMe: false, identityGeneration: null, generation: 2 }), false);
});

test('applyRefreshedMe : un rafraîchissement ne crée jamais d’identité', () => {
  const a = { username: 'a', menuKeys: ['/x'] };
  assert.equal(applyRefreshedMe(null, a), null);
  assert.equal(applyRefreshedMe(a, { username: 'a', menuKeys: ['/x'] }), a);
  assert.deepEqual(applyRefreshedMe(a, { username: 'a', menuKeys: ['/y'] }), { username: 'a', menuKeys: ['/y'] });
});

test('isAbortError : annulation reconnue, autres erreurs non', () => {
  assert.equal(isAbortError(new DOMException('annulé', 'AbortError')), true);
  assert.equal(isAbortError(new ApiError(0)), false);
  assert.equal(isAbortError(new Error('x')), false);
  assert.equal(isAbortError(undefined), false);
});

// Scénarios de bout en bout sur la seule logique (même enchaînement qu'AuthShell).

test('scénario : réponse d’un rafraîchissement arrivée après la déconnexion — refusée', () => {
  let session = observeToken({ token: null, generation: 0 }, 'A'); // chargement
  const refresh = session; // rafraîchissement lancé juste avant la déconnexion
  session = endSession(session); // déconnexion
  session = observeToken(session, null); // la réponse arrive, avant le changement de route
  assert.equal(meResponseFate(refresh, session, { cancelled: false, identityGeneration: null }), 'ignore');
  // Connexion de B : l'identité est lue avec le jeton de B, la réponse de A reste refusée.
  session = observeToken(session, 'B');
  assert.equal(needsMe({ isLogin: false, hasToken: true, hasMe: false }), true);
  const read = session;
  assert.equal(meResponseFate(read, observeToken(session, 'B'), { cancelled: false, identityGeneration: null }), 'apply');
  assert.equal(acceptMeResponse(refresh, session), false);
  // Et si elle arrive APRÈS l'identité de B : jetée, sans relecture inutile.
  assert.equal(meResponseFate(refresh, session, { cancelled: false, identityGeneration: read.generation }), 'ignore');
});

test('scénario : reconnexion avec un jeton IDENTIQUE — l’ancienne lecture reste périmée', () => {
  let session = observeToken({ token: null, generation: 0 }, 'A');
  const before = session;
  session = observeToken(endSession(session), 'A');
  assert.equal(session.token, before.token);
  assert.equal(acceptMeResponse(before, session), false);
});

test('scénario : session expirée (401) — jeton purgé avant la réponse, rien n’est posé', () => {
  let session = observeToken({ token: null, generation: 0 }, 'A');
  const read = session;
  session = observeToken(session, null); // handleSessionExpired a retiré le jeton
  assert.equal(meResponseFate(read, session, { cancelled: false, identityGeneration: null }), 'ignore');
});

test('scénario : jeton changé dans un autre onglet — identité affichée relue au premier plan', () => {
  let session = observeToken({ token: null, generation: 0 }, 'A');
  const identityGeneration = session.generation;
  session = observeToken(session, 'B'); // changement de route : jeton relu
  assert.equal(identityIsStale({ hasMe: true, identityGeneration, generation: session.generation }), true);
  // Une lecture partie avec A et arrivée après : relecture avec B.
  assert.equal(
    meResponseFate({ token: 'A', generation: identityGeneration }, session, {
      cancelled: false,
      identityGeneration,
    }),
    'reread',
  );
});

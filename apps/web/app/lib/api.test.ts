import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError,
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  apiErrorFromResponse,
  apiFetch,
  apiJson,
  errorMessage,
  filenameFromDisposition,
  httpErrorMessage,
} from './api';

/** Rien de technique ne doit jamais atteindre l'écran. */
function assertClean(msg: string): void {
  assert.doesNotMatch(msg, /HTTP/i);
  assert.doesNotMatch(msg, /failed to fetch/i);
  assert.doesNotMatch(msg, /\/api\b/);
  assert.doesNotMatch(msg, /\b(Route|Cannot)\b/);
  assert.ok(msg.length > 0);
}

test('errorMessage : tableau class-validator anglais → phrase française, jamais le texte brut', () => {
  const e = new ApiError(400, { message: ['email must be an email', 'password should not be empty'] });
  const msg = errorMessage(e);
  assertClean(msg);
  assert.doesNotMatch(msg, /must be|should not/);
  assert.match(msg, /refusées par le serveur/);
  assert.deepEqual(Object.keys(e.fieldErrors ?? {}).sort(), ['email', 'password']);
  assert.equal(e.message, msg);
});

test('errorMessage : tableau de messages français joint lisiblement', () => {
  const e = new ApiError(400, { message: ['Le nom est obligatoire', 'La date est invalide.'] });
  assert.equal(errorMessage(e), 'Le nom est obligatoire. La date est invalide.');
});

test('errorMessage : 401, 403, 404, 409, 413, 422, 429, 500 → phrases françaises fixes', () => {
  assert.match(errorMessage(new ApiError(401, { message: 'Unauthorized' })), /session a expiré/);
  assert.match(errorMessage(new ApiError(403, { message: 'Forbidden resource' })), /niveau d’accès/);
  assert.match(errorMessage(new ApiError(404, { message: 'Not Found' })), /introuvable/);
  assert.match(errorMessage(new ApiError(409, { message: 'Conflict' })), /état a changé/);
  assert.match(errorMessage(new ApiError(413)), /trop volumineux/);
  assert.match(errorMessage(new ApiError(422)), /refusées/);
  assert.match(errorMessage(new ApiError(429)), /Trop de demandes/);
  const m500 = errorMessage(new ApiError(500, { message: 'PrismaClientKnownRequestError: secret SQL' }));
  assert.match(m500, /momentanément indisponible/);
  assert.doesNotMatch(m500, /Prisma|SQL/);
  assert.equal(errorMessage(new ApiError(503)), m500);
  for (const s of [401, 403, 404, 409, 413, 422, 429, 500]) {
    assertClean(errorMessage(new ApiError(s, { message: `HTTP ${s}` })));
  }
});

test('errorMessage : messages français du serveur conservés (403, 404, 409, 422)', () => {
  assert.equal(errorMessage(new ApiError(409, { message: 'Ce nom est déjà utilisé.' })), 'Ce nom est déjà utilisé.');
  assert.equal(errorMessage(new ApiError(403, { message: 'Réservé aux administrateurs' })), 'Réservé aux administrateurs.');
});

test('errorMessage : route brute du routeur jamais affichée', () => {
  const msg = errorMessage(new ApiError(404, { message: 'Route GET /api/workflows/inbox not found' }));
  assertClean(msg);
  assert.match(msg, /pas disponible/);
});

test('errorMessage : panne réseau (TypeError) et statut 0', () => {
  assert.equal(errorMessage(new TypeError('Failed to fetch')), NETWORK_ERROR_MESSAGE);
  assert.equal(errorMessage(new TypeError('NetworkError when attempting to fetch resource.')), NETWORK_ERROR_MESSAGE);
  assert.equal(errorMessage(new TypeError('Load failed')), NETWORK_ERROR_MESSAGE);
  assert.equal(errorMessage(new ApiError(0)), NETWORK_ERROR_MESSAGE);
  assertClean(NETWORK_ERROR_MESSAGE);
});

test('errorMessage : ancien repli « HTTP nnn » et erreurs à statut des clients de module', () => {
  assert.match(errorMessage(new Error('HTTP 404')), /introuvable/);
  assert.match(errorMessage(new Error('HTTP 500')), /momentanément/);
  const moduleError = Object.assign(new Error('HTTP 403'), { status: 403 });
  assert.match(errorMessage(moduleError), /niveau d’accès/);
});

test('errorMessage : valeur inconnue → phrase générique ou repli fourni', () => {
  for (const v of [undefined, null, 42, {}, [], 'boom', new Error('boom'), new TypeError('x is undefined')]) {
    assert.equal(errorMessage(v), GENERIC_ERROR_MESSAGE);
    assert.equal(errorMessage(v, 'Enregistrement impossible.'), 'Enregistrement impossible.');
  }
  // Un statut connu garde sa phrase, le repli n'écrase pas une information précise.
  assert.match(errorMessage(new ApiError(404), 'Enregistrement impossible.'), /introuvable/);
  // Statut sans phrase connue : repli.
  assert.equal(errorMessage(new ApiError(418), 'Enregistrement impossible.'), 'Enregistrement impossible.');
});

test('errorMessage : un Error français porté par le client est repris', () => {
  assert.equal(errorMessage(new Error('Le fichier est vide.')), 'Le fichier est vide.');
});

test('httpErrorMessage : texte anglais ou technique écarté, même sur un 4xx libre', () => {
  assert.equal(httpErrorMessage(409, 'duplicate key value violates unique constraint'), 'L’état a changé entre-temps. Actualisez puis réessayez.');
  assert.equal(httpErrorMessage(418, 'I am a teapot'), GENERIC_ERROR_MESSAGE);
});

test('apiErrorFromResponse : lit le message du serveur et le code texte', async () => {
  const res = new Response(JSON.stringify({ message: ['Le champ est requis'], errorCode: 'FIELD_REQUIRED' }), {
    status: 400,
    headers: { 'Content-Type': 'application/json' },
  });
  const e = await apiErrorFromResponse(res);
  assert.equal(e.status, 400);
  assert.equal(e.code, 'FIELD_REQUIRED');
  assert.equal(e.message, 'Le champ est requis.');
  const empty = await apiErrorFromResponse(new Response('<html>', { status: 502 }));
  assert.match(empty.message, /momentanément/);
});

test('filenameFromDisposition : nom simple, encodé, absent', () => {
  assert.equal(filenameFromDisposition('attachment; filename="rapport.pdf"'), 'rapport.pdf');
  assert.equal(filenameFromDisposition("attachment; filename*=UTF-8''r%C3%A9sum%C3%A9.pdf"), 'résumé.pdf');
  assert.equal(filenameFromDisposition(null), null);
});

// --- apiFetch : panne réseau et annulation -----------------------------------------------------

const realFetch = globalThis.fetch;

test('apiFetch : panne réseau → ApiError de statut 0, message français', async () => {
  globalThis.fetch = (async () => {
    throw new TypeError('Failed to fetch');
  }) as typeof fetch;
  try {
    await assert.rejects(apiFetch('/x'), (e: unknown) => {
      assert.ok(e instanceof ApiError);
      assert.equal(e.status, 0);
      assert.equal(e.message, NETWORK_ERROR_MESSAGE);
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('apiFetch : AbortError relancée telle quelle', async () => {
  const abort = new DOMException('The operation was aborted.', 'AbortError');
  globalThis.fetch = (async () => {
    throw abort;
  }) as typeof fetch;
  try {
    await assert.rejects(apiFetch('/x'), (e: unknown) => e === abort);
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('apiJson : statut non-2xx → ApiError au message français ; 204 → undefined', async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ message: ['name should not be empty'] }), { status: 400 })) as typeof fetch;
  try {
    await assert.rejects(apiJson('/x'), (e: unknown) => e instanceof ApiError && e.status === 400 && !/should not/.test(e.message));
    globalThis.fetch = (async () => new Response(null, { status: 204 })) as typeof fetch;
    assert.equal(await apiJson('/x'), undefined);
  } finally {
    globalThis.fetch = realFetch;
  }
});

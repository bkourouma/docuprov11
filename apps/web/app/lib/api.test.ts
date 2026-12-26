import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ApiError,
  GENERIC_ERROR_MESSAGE,
  NETWORK_ERROR_MESSAGE,
  apiErrorFromResponse,
  apiFetch,
  apiJson,
  apiUpload,
  authHeaders,
  errorMessage,
  filenameFromDisposition,
  httpErrorMessage,
  stripFieldPath,
  loginErrorMessage,
  retryAfterSeconds,
  waitText,
} from './api';
import { messages as apiMessages } from '../../../api/src/i18n/messages';
import { messages as webMessages } from '../i18n/messages';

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
  assert.equal(errorMessage(e), 'Le nom est obligatoire ; La date est invalide.');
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
  const e = await apiErrorFromResponse(res, null);
  assert.equal(e.status, 400);
  assert.equal(e.code, 'FIELD_REQUIRED');
  assert.equal(e.message, 'Le champ est requis.');
  const empty = await apiErrorFromResponse(new Response('<html>', { status: 502 }), null);
  assert.match(empty.message, /momentanément/);
});

// --- Retry-After et messages de l'écran de connexion ---------------------------------------------

test('retryAfterSeconds : secondes entières, date HTTP, valeurs écartées', () => {
  assert.equal(retryAfterSeconds('120'), 120);
  assert.equal(retryAfterSeconds(' 1 '), 1);
  assert.equal(retryAfterSeconds('86400'), 86400);
  const now = Date.parse('2026-12-06T10:00:00Z');
  assert.equal(retryAfterSeconds('Sun, 06 Dec 2026 10:02:00 GMT', now), 120);
  assert.equal(retryAfterSeconds('Sun, 06 Dec 2026 10:00:00 GMT', now + 500), null, 'date passée');
  for (const bad of [null, undefined, '', '  ', '0', '-5', '1.5', '1e3', 'bientôt', '86401', '999999999']) {
    assert.equal(retryAfterSeconds(bad), null, `écarté : ${JSON.stringify(bad)}`);
  }
});

test('waitText : secondes, minutes, heures, toujours arrondi vers le haut', () => {
  assert.equal(waitText(1), '1 seconde');
  assert.equal(waitText(45), '45 secondes');
  assert.equal(waitText(59), '59 secondes');
  assert.equal(waitText(60), '1 minute');
  assert.equal(waitText(61), '2 minutes');
  assert.equal(waitText(900), '15 minutes');
  assert.equal(waitText(3541), '1 heure');
  assert.equal(waitText(3600), '1 heure');
  assert.equal(waitText(3601), '2 heures');
  assert.equal(waitText(0), '1 seconde');
});

test('loginErrorMessage : 429 = trop d’essais, avec le délai annoncé', () => {
  assert.equal(loginErrorMessage(429, '900'), 'Trop d’essais. Réessayez dans 15 minutes.');
  assert.equal(loginErrorMessage(429, '60'), 'Trop d’essais. Réessayez dans 1 minute.');
  assert.equal(loginErrorMessage(429, '42'), 'Trop d’essais. Réessayez dans 42 secondes.');
  const now = Date.parse('2026-12-06T10:00:00Z');
  assert.equal(
    loginErrorMessage(429, 'Sun, 06 Dec 2026 10:05:00 GMT', now),
    'Trop d’essais. Réessayez dans 5 minutes.',
  );
  // Sans délai exploitable : le message reste celui des essais, sans durée inventée.
  for (const header of [null, undefined, '', 'bientôt', '0']) {
    assert.equal(loginErrorMessage(429, header), 'Trop d’essais. Patientez quelques minutes puis réessayez.');
  }
});

test('loginErrorMessage : le 429 ne se confond ni avec des identifiants refusés ni avec une panne', () => {
  const refused = loginErrorMessage(401);
  const incomplete = loginErrorMessage(400);
  const tooMany = loginErrorMessage(429, '900');
  const down = loginErrorMessage(503);
  assert.match(refused, /^Identifiants invalides/);
  assert.match(incomplete, /^Saisissez/);
  assert.match(down, /ne répond pas/);
  assert.equal(new Set([refused, incomplete, tooMany, down]).size, 4);
  assert.doesNotMatch(tooMany, /Identifiants|session|ne répond pas/);
  // Sur l'écran de connexion, un 401 n'est jamais « session expirée » ; un Retry-After n'y change rien.
  assert.doesNotMatch(refused, /session/);
  assert.equal(loginErrorMessage(401, '900'), refused);
  // Panne (statut 0, 5xx, statut inattendu) : même phrase.
  for (const status of [0, 500, 502, 404, 418]) assert.equal(loginErrorMessage(status), down);
  for (const msg of [refused, incomplete, tooMany, down]) assertClean(msg);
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

test('apiUpload : le corps d’erreur est lu, messages en tableau joints par « ; »', async () => {
  globalThis.fetch = (async () =>
    new Response(JSON.stringify({ message: ['Le fichier est vide.', 'Le format est refusé.'] }), {
      status: 400,
    })) as typeof fetch;
  try {
    await assert.rejects(apiUpload('/x', new FormData()), (e: unknown) => {
      assert.ok(e instanceof ApiError);
      assert.equal(e.message, 'Le fichier est vide ; Le format est refusé.');
      return true;
    });
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('authHeaders : hors navigateur, jeton -> Authorization seul ; sans jeton -> {}', () => {
  assert.deepEqual(authHeaders('abc'), { Authorization: 'Bearer abc' });
  assert.deepEqual(authHeaders(null), {});
});

test('authHeaders : en navigateur, la langue part avec ou sans jeton', () => {
  const g = globalThis as { document?: unknown };
  g.document = { cookie: 'docupro-locale=en' };
  try {
    assert.deepEqual(authHeaders('abc'), { 'Accept-Language': 'en', Authorization: 'Bearer abc' });
    assert.deepEqual(authHeaders(null), { 'Accept-Language': 'en' });
  } finally {
    delete g.document;
  }
});

test('message annoncé traduit par le serveur (Content-Language) : repris tel quel, dans la langue', async () => {
  const message = 'This name is already used.';
  const refus = (headers: Record<string, string>) =>
    apiErrorFromResponse(
      new Response(JSON.stringify({ code: 409, message }), { status: 409, headers }),
      null,
    );
  const traduit = await refus({ 'Content-Language': 'en' });
  assert.equal(errorMessage(traduit), message);
  assert.equal(traduit.message, message);
  // Sans l'annonce, un texte non français reste écarté.
  assert.notEqual(errorMessage(await refus({})), message);
});

test('400 de validation : le nom technique du champ n’est jamais affiché, le détail par champ reste', () => {
  const e = new ApiError(400, {
    message: ['confidentialityId: Une valeur obligatoire est manquante', '(root): Valeur invalide'],
  });
  assert.equal(e.message, 'Une valeur obligatoire est manquante ; Valeur invalide.');
  assert.equal(errorMessage(e), e.message);
  assert.deepEqual(Object.keys(e.fieldErrors ?? {}), ['confidentialityId']);
  assert.equal(e.serverMessages.length, 2);
  // Même message pour plusieurs champs : affiché une fois.
  const twice = ['title: Valeur invalide', 'steps.0.name: Valeur invalide'];
  assert.equal(httpErrorMessage(400, twice), 'Valeur invalide.');
  // Traduit par le serveur : même règle.
  const en = new ApiError(400, { message: ['name: A required value is missing'], localized: true });
  assert.equal(en.message, 'A required value is missing.');
});

test('dans une liste : chemin accentué, à tiret, à chiffre ou à libellé derrière un chemin, retiré', () => {
  const retire = [
    'métadonnée: Valeur invalide',
    'x-code: Valeur invalide',
    '0.name: Valeur invalide',
    '3d: Valeur invalide',
    'metadata.Date de signature: Valeur invalide',
    'metadata.Date d’arrivée: Valeur invalide',
    '(root): Valeur invalide',
  ];
  for (const m of retire) {
    assert.equal(stripFieldPath(m), 'Valeur invalide', m);
    assert.equal(new ApiError(400, { message: [m] }).message, 'Valeur invalide.', m);
  }
  // Dans le doute, le chemin reste visible plutôt qu'une phrase ne soit coupée.
  const garde = [
    'Envoi impossible : le fichier est vide.',
    'Import impossible: Le fichier est vide.',
    'Date de signature: La date n’est pas valide',
    'Référence: Valeur invalide',
    'تعذّر الاستيراد: الملف فارغ.',
    'خطأ: الملف فارغ.',
    'Le fichier a été refusé. Cause: Format inconnu',
    'Heure attendue 12:30',
    'rights.fallbackUserGroupIds cannot be empty: a document would be visible to everyone',
  ];
  for (const m of garde) assert.equal(stripFieldPath(m), m, m);
});

test('phrase seule ou liste : une vraie phrase à deux-points reste entière, dans les quatre langues', () => {
  const phrases = [
    'Import impossible: Le fichier est vide.',
    'Import failed: The file is empty.',
    'Importación imposible: El archivo está vacío.',
    'تعذّر الاستيراد: الملف فارغ.',
  ];
  for (const phrase of phrases) {
    for (const message of [phrase, [phrase]]) {
      const e = new ApiError(400, { message, localized: true });
      assert.equal(e.message, phrase);
      assert.equal(errorMessage(e), phrase);
      assert.deepEqual(e.serverMessages, [phrase]);
    }
  }
  // Une liste garde le retrait du libellé ; une phrase seule, non.
  const libelle = 'metadata.Date de signature: La date n’est pas valide';
  assert.equal(new ApiError(400, { message: [libelle] }).message, 'La date n’est pas valide.');
  assert.match(new ApiError(400, { message: libelle }).message, /Date de signature/);
});

test('aucune phrase à deux-points des dictionnaires n’est raccourcie, seule ou en liste', () => {
  const phrases = [apiMessages, webMessages].flatMap((dictionnaire) =>
    Object.entries(dictionnaire).flatMap(([fr, autres]) => [fr, ...Object.values(autres as Record<string, unknown>)]),
  );
  const avecDeuxPoints = phrases.filter((p): p is string => typeof p === 'string' && p.includes(': '));
  assert.ok(avecDeuxPoints.length > 100, String(avecDeuxPoints.length));
  assert.deepEqual(avecDeuxPoints.filter((p) => stripFieldPath(p, false) !== p), []);
  // Reçue par `ApiError`, une phrase n'est jamais réduite à sa fin (elle peut céder la place à la phrase du statut).
  const amputees = avecDeuxPoints.filter((p) => {
    const affiche = new ApiError(400, { message: p, localized: true }).message.replace(/\.$/, '').toLowerCase();
    const recu = p.trim().replace(/\.$/, '').toLowerCase();
    return affiche !== recu && recu.endsWith(affiche);
  });
  assert.deepEqual(amputees, []);
  // En liste, seul un préfixe d'un seul tenant (un nom de champ) est retiré, jamais un début de phrase.
  const coupeesEnListe = avecDeuxPoints.filter(
    (p) => stripFieldPath(p, true) !== p && p.slice(0, p.indexOf(': ')).includes(' '),
  );
  assert.deepEqual(coupeesEnListe, []);
});

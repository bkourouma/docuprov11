import assert from 'node:assert/strict';
import { test } from 'node:test';
import { acceptLanguageHeader, persistLocale, readLocaleCookie } from './locale-header';

/** Simule `document.cookie` le temps d'un test. */
function withDocument<T>(cookie: string, fn: () => T): T {
  const g = globalThis as { document?: unknown };
  const before = g.document;
  g.document = { cookie };
  try {
    return fn();
  } finally {
    if (before === undefined) delete g.document;
    else g.document = before;
  }
}

test('readLocaleCookie : cookie présent', () => {
  assert.equal(readLocaleCookie('docupro-locale=en'), 'en');
  assert.equal(readLocaleCookie('docupro-locale=ar'), 'ar');
});

test('readLocaleCookie : absent ou vide -> fr', () => {
  assert.equal(readLocaleCookie(''), 'fr');
  assert.equal(readLocaleCookie('autre=es'), 'fr');
});

test('readLocaleCookie : valeur invalide -> fr', () => {
  assert.equal(readLocaleCookie('docupro-locale=de'), 'fr');
  assert.equal(readLocaleCookie('docupro-locale='), 'fr');
  assert.equal(readLocaleCookie('docupro-locale=%E0%A4%A'), 'fr');
});

test('readLocaleCookie : plusieurs cookies, nom exact', () => {
  assert.equal(readLocaleCookie('a=1; docupro-locale=es; b=2'), 'es');
  assert.equal(readLocaleCookie('x-docupro-locale=en; docupro-locale=ar'), 'ar');
  assert.equal(readLocaleCookie('x-docupro-locale=en'), 'fr');
});

test('readLocaleCookie : valeur encodée', () => {
  assert.equal(readLocaleCookie('docupro-locale=%65%6E'), 'en');
});

test('acceptLanguageHeader : hors navigateur -> {}', () => {
  assert.deepEqual(acceptLanguageHeader(), {});
});

test('acceptLanguageHeader : navigateur -> langue du cookie, repli fr', () => {
  assert.deepEqual(
    withDocument('docupro-locale=es', () => acceptLanguageHeader()),
    { 'Accept-Language': 'es' },
  );
  assert.deepEqual(
    withDocument('', () => acceptLanguageHeader()),
    { 'Accept-Language': 'fr' },
  );
});

test('persistLocale : sans jeton, aucun appel', () => {
  let calls = 0;
  persistLocale('en', { readToken: () => null, send: async () => void calls++ });
  assert.equal(calls, 0);
});

test('persistLocale : avec jeton, envoie la langue', () => {
  const sent: string[] = [];
  persistLocale('ar', { readToken: () => 'tok', send: async (l) => void sent.push(l) });
  assert.deepEqual(sent, ['ar']);
});

test('persistLocale : échec asynchrone ou synchrone silencieux', async () => {
  const unhandled: unknown[] = [];
  const onRej = (e: unknown) => unhandled.push(e);
  process.on('unhandledRejection', onRej);
  try {
    persistLocale('en', { readToken: () => 'tok', send: () => Promise.reject(new Error('réseau')) });
    persistLocale('en', {
      readToken: () => 'tok',
      send: () => {
        throw new Error('sync');
      },
    });
    persistLocale('en', {
      readToken: () => {
        throw new Error('stockage');
      },
      send: async () => {},
    });
    await new Promise((r) => setTimeout(r, 20));
    assert.deepEqual(unhandled, []);
  } finally {
    process.off('unhandledRejection', onRej);
  }
});

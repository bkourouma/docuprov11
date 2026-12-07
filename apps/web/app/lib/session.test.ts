import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import {
  handleSessionExpired,
  loginUrl,
  parseLoginParams,
  postLoginPath,
  readSessionToken,
  safeNextPath,
} from './session';

test('safeNextPath : refuse ce qui sort du site ou boucle sur la connexion', () => {
  for (const bad of [
    '//evil.example',
    'https://evil.example',
    'http://evil.example/x',
    '/\\evil.example',
    '\\\\evil.example',
    'javascript:alert(1)',
    'data:text/html,x',
    '/login',
    '/login?next=/x',
    '/login/',
    '/\t/evil.example',
    '/a\nb',
    '',
    '   ',
    'courriers/suivi',
    null,
    undefined,
    42,
  ]) {
    assert.equal(safeNextPath(bad), null, `refusé : ${JSON.stringify(bad)}`);
  }
});

test('safeNextPath : accepte un chemin interne avec requête et ancre', () => {
  assert.equal(safeNextPath('/courriers/suivi?page=2'), '/courriers/suivi?page=2');
  assert.equal(safeNextPath('/dashboards'), '/dashboards');
  assert.equal(safeNextPath('/search?q=a%20b#haut'), '/search?q=a%20b#haut');
  assert.equal(safeNextPath('/loginx'), '/loginx');
});

test('loginUrl / parseLoginParams / postLoginPath : aller-retour et repli', () => {
  const url = loginUrl({ next: '/search?q=a', expired: true });
  assert.equal(url, '/login?next=%2Fsearch%3Fq%3Da&expired=1');
  assert.deepEqual(parseLoginParams(url.slice(url.indexOf('?'))), { next: '/search?q=a', expired: true });
  assert.equal(postLoginPath('?next=%2Fcourriers%2Fsuivi%3Fpage%3D2'), '/courriers/suivi?page=2');
  assert.equal(postLoginPath('?next=%2F%2Fevil.example'), '/dashboards');
  assert.equal(postLoginPath(''), '/dashboards');
  assert.equal(loginUrl({ next: '//evil.example' }), '/login');
  assert.equal(loginUrl(), '/login');
  assert.equal(parseLoginParams('?expired=0').expired, false);
});

// --- readSessionToken / handleSessionExpired avec un faux `window` ------------------------------

interface FakeWindow {
  localStorage: {
    getItem(k: string): string | null;
    setItem(k: string, v: string): void;
    removeItem(k: string): void;
  };
  location: { pathname: string; search: string; hash: string; href: string };
}

const g = globalThis as unknown as { window?: FakeWindow };

/** Faux navigateur : un `localStorage` qui retient vraiment le jeton, et une adresse. */
function install(pathname: string, opts: { token?: string | null; search?: string } = {}): FakeWindow {
  const store = new Map<string, string>();
  const token = opts.token === undefined ? 'jeton-a' : opts.token;
  if (token !== null) store.set('token', token);
  const win: FakeWindow = {
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => void store.set(k, v),
      removeItem: (k) => void store.delete(k),
    },
    location: { pathname, search: opts.search ?? '', hash: '', href: '' },
  };
  g.window = win;
  return win;
}

afterEach(() => {
  delete g.window;
});

test('readSessionToken : jeton en place, absent, hors navigateur, stockage indisponible', () => {
  install('/dashboards', { token: 'jeton-a' });
  assert.equal(readSessionToken(), 'jeton-a');
  install('/dashboards', { token: null });
  assert.equal(readSessionToken(), null);
  delete g.window;
  assert.equal(readSessionToken(), null);
  const win = install('/dashboards');
  win.localStorage.getItem = () => {
    throw new Error('stockage bloqué');
  };
  assert.equal(readSessionToken(), null);
});

test('handleSessionExpired : purge le jeton et revient sur la page d’origine', () => {
  const win = install('/courriers/suivi', { search: '?page=2' });
  assert.equal(handleSessionExpired('jeton-a'), true);
  assert.equal(win.localStorage.getItem('token'), null);
  assert.equal(win.location.href, '/login?next=%2Fcourriers%2Fsuivi%3Fpage%3D2&expired=1');
});

test('handleSessionExpired : sur /login, ne redirige pas', () => {
  const win = install('/login', { search: '?expired=1' });
  assert.equal(handleSessionExpired('jeton-a'), true);
  assert.equal(win.localStorage.getItem('token'), null);
  assert.equal(win.location.href, '');
});

test('handleSessionExpired : hors navigateur, ne fait rien', () => {
  delete g.window;
  assert.doesNotThrow(() => handleSessionExpired('jeton-a'));
  assert.equal(handleSessionExpired(null), false);
});

test('handleSessionExpired : requête A envoyée, déconnexion, connexion d’un autre, 401 de A → le nouveau jeton reste', () => {
  const win = install('/courriers/suivi');
  // Requête A : le client lit le jeton avant d'envoyer.
  const sentByA = readSessionToken();
  assert.equal(sentByA, 'jeton-a');
  // Déconnexion, puis connexion d'une autre personne.
  win.localStorage.removeItem('token');
  win.location.pathname = '/login';
  win.localStorage.setItem('token', 'jeton-b');
  win.location.pathname = '/dashboards';
  // Le 401 de A arrive enfin.
  assert.equal(handleSessionExpired(sentByA), false);
  assert.equal(win.localStorage.getItem('token'), 'jeton-b');
  assert.equal(win.location.href, '');
});

test('handleSessionExpired : déconnexion sans reconnexion → rien à retirer, pas de seconde redirection', () => {
  const win = install('/courriers/suivi');
  const sentByA = readSessionToken();
  win.localStorage.removeItem('token');
  assert.equal(handleSessionExpired(sentByA), false);
  assert.equal(win.location.href, '');
});

test('handleSessionExpired : requête partie sans jeton', () => {
  // Toujours sans jeton à la réponse : retour à la connexion, comme avant.
  const anonymous = install('/courriers/suivi', { token: null });
  assert.equal(handleSessionExpired(null), true);
  assert.equal(anonymous.location.href, '/login?next=%2Fcourriers%2Fsuivi&expired=1');
  // Une connexion a eu lieu entre-temps : le jeton posé depuis reste.
  const signedIn = install('/dashboards', { token: null });
  signedIn.localStorage.setItem('token', 'jeton-b');
  assert.equal(handleSessionExpired(null), false);
  assert.equal(signedIn.localStorage.getItem('token'), 'jeton-b');
  assert.equal(signedIn.location.href, '');
});

test('handleSessionExpired : deux 401 de la même session → une seule sortie', () => {
  const win = install('/courriers/suivi');
  assert.equal(handleSessionExpired('jeton-a'), true);
  win.location.href = '';
  assert.equal(handleSessionExpired('jeton-a'), false);
  assert.equal(win.location.href, '');
});

test('handleSessionExpired : stockage indisponible → pas d’exception, retour à la connexion', () => {
  const win = install('/courriers/suivi');
  win.localStorage.getItem = () => {
    throw new Error('stockage bloqué');
  };
  win.localStorage.removeItem = () => {
    throw new Error('stockage bloqué');
  };
  // Le client n'a pas pu lire de jeton à l'envoi non plus.
  assert.equal(handleSessionExpired(readSessionToken()), true);
  assert.equal(win.location.href, '/login?next=%2Fcourriers%2Fsuivi&expired=1');
});

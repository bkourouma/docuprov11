import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { handleSessionExpired, loginUrl, parseLoginParams, postLoginPath, safeNextPath } from './session';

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

// --- handleSessionExpired avec un faux `window` -----------------------------------------------

interface FakeWindow {
  localStorage: { removeItem(k: string): void };
  location: { pathname: string; search: string; hash: string; href: string };
}

const g = globalThis as unknown as { window?: FakeWindow };

function install(pathname: string, search = '', hash = ''): { win: FakeWindow; removed: string[] } {
  const removed: string[] = [];
  const win: FakeWindow = {
    localStorage: { removeItem: (k) => void removed.push(k) },
    location: { pathname, search, hash, href: '' },
  };
  g.window = win;
  return { win, removed };
}

afterEach(() => {
  delete g.window;
});

test('handleSessionExpired : purge le jeton et revient sur la page d’origine', () => {
  const { win, removed } = install('/courriers/suivi', '?page=2');
  handleSessionExpired();
  assert.deepEqual(removed, ['token']);
  assert.equal(win.location.href, '/login?next=%2Fcourriers%2Fsuivi%3Fpage%3D2&expired=1');
});

test('handleSessionExpired : sur /login, ne redirige pas', () => {
  const { win, removed } = install('/login', '?expired=1');
  handleSessionExpired();
  assert.deepEqual(removed, ['token']);
  assert.equal(win.location.href, '');
});

test('handleSessionExpired : hors navigateur, ne fait rien', () => {
  delete g.window;
  assert.doesNotThrow(() => handleSessionExpired());
});

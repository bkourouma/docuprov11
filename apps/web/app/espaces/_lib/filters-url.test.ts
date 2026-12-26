// Tests purs : `pnpm --filter @archivage/web test -- app/espaces/_lib/filters-url.test.ts`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { writeFiltersToUrl } from './filters-url';

const fakeWindow = (search: string) => {
  const urls: string[] = [];
  return {
    urls,
    win: {
      location: { pathname: '/espaces', search },
      history: { replaceState: (_d: unknown, _u: string, url: string) => void urls.push(url) },
    },
  };
};

test('la saisie est écrite dans l’adresse au moment même', () => {
  const { urls, win } = fakeWindow('');
  writeFiltersToUrl(win, { q: 'comité', kind: 2 });
  assert.deepEqual(urls, ['/espaces?q=comit%C3%A9&kind=2']);
});

test('filtres vidés : retour à l’adresse nue ; adresse déjà à jour : aucune écriture', () => {
  const cleared = fakeWindow('?q=a');
  writeFiltersToUrl(cleared.win, { q: '', kind: undefined });
  assert.deepEqual(cleared.urls, ['/espaces']);

  const same = fakeWindow('?q=a');
  writeFiltersToUrl(same.win, { q: 'a', kind: undefined });
  assert.deepEqual(same.urls, []);
});

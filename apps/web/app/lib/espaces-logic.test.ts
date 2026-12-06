import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SLUG_MAX,
  isValidSlug,
  parseSpaceFilters,
  spaceFiltersQuery,
  validateSlug,
} from './espaces-logic';

test('validateSlug : vide ou espaces seuls = facultatif, sans erreur', () => {
  assert.equal(validateSlug(''), null);
  assert.equal(validateSlug('   '), null);
});

test('validateSlug : adresses conformes à la règle du serveur', () => {
  for (const ok of ['abc', 'mon-espace', 'rapport-annuel-2026', '2026', 'a1-b2-c3', '  mon-espace  ']) {
    assert.equal(validateSlug(ok), null, ok);
  }
  assert.equal(validateSlug('a'.repeat(SLUG_MAX)), null);
});

test('validateSlug : refuse majuscules, accents, espaces, tirets mal placés', () => {
  for (const bad of ['Mon-Espace', 'espace public', 'été-2026', '-espace', 'espace-', 'mon--espace', 'a_b_c', 'a/b/c']) {
    assert.ok(validateSlug(bad), bad);
  }
});

test('validateSlug : bornes de longueur', () => {
  assert.match(validateSlug('ab') ?? '', /au moins 3 caractères/);
  assert.match(validateSlug('a'.repeat(SLUG_MAX + 1)) ?? '', /120 caractères/);
});

test('isValidSlug : mêmes règles, sans trim', () => {
  assert.equal(isValidSlug('mon-espace'), true);
  assert.equal(isValidSlug(' mon-espace'), false);
  assert.equal(isValidSlug('ab'), false);
  assert.equal(isValidSlug('Mon-espace'), false);
});

test('parseSpaceFilters : lit q et kind, ignore ce qui est invalide', () => {
  assert.deepEqual(parseSpaceFilters(''), { q: '', kind: undefined });
  assert.deepEqual(parseSpaceFilters('?q=budget&kind=2'), { q: 'budget', kind: 2 });
  assert.deepEqual(parseSpaceFilters('q=%C3%A9quipe'), { q: 'équipe', kind: undefined });
  assert.deepEqual(parseSpaceFilters('?kind=0'), { q: '', kind: 0 });
  assert.deepEqual(parseSpaceFilters('?kind=7'), { q: '', kind: undefined });
  assert.deepEqual(parseSpaceFilters('?kind=abc'), { q: '', kind: undefined });
  assert.deepEqual(parseSpaceFilters('?kind=1.5'), { q: '', kind: undefined });
});

test('spaceFiltersQuery : vide sans filtre, sinon chaîne encodée relisible', () => {
  assert.equal(spaceFiltersQuery({ q: '', kind: undefined }), '');
  assert.equal(spaceFiltersQuery({ q: '   ', kind: undefined }), '');
  assert.equal(spaceFiltersQuery({ q: '', kind: 0 }), '?kind=0');
  const filters = { q: 'budget 2026 & suivi', kind: 3 };
  assert.deepEqual(parseSpaceFilters(spaceFiltersQuery(filters)), filters);
});

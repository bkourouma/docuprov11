import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveListBodyView } from './list-body-logic';

const base = { loading: false, loaded: false, failed: false, accessDenied: false };

test('premier chargement : squelette', () => {
  assert.equal(resolveListBodyView({ ...base, loading: true }), 'loading');
});

test('échec sans liste déjà lue : état d’échec ; avec liste : bandeau d’actualisation manquée', () => {
  assert.equal(resolveListBodyView({ ...base, failed: true }), 'error');
  assert.equal(resolveListBodyView({ ...base, failed: true, loaded: true }), 'refresh-error');
});

test('403 : « accès refusé » remplace la liste, même périmée, sans bandeau', () => {
  assert.equal(resolveListBodyView({ ...base, failed: true, accessDenied: true }), 'access-denied');
  assert.equal(
    resolveListBodyView({ ...base, failed: true, accessDenied: true, loaded: true }),
    'access-denied',
  );
});

test('lecture réussie : contenu, y compris pendant un rechargement', () => {
  assert.equal(resolveListBodyView({ ...base, loaded: true }), 'content');
  assert.equal(resolveListBodyView({ ...base, loaded: true, loading: true }), 'content');
});

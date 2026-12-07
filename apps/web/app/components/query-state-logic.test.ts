import assert from 'node:assert/strict';
import { test } from 'node:test';
import { hasQueryError, isForbiddenError, resolveQueryState } from './query-state-logic';

test('resolveQueryState : premier chargement → squelette, jamais vide ni échec', () => {
  assert.equal(resolveQueryState({ loading: true }), 'loading');
  assert.equal(resolveQueryState({ loading: true, empty: true }), 'loading');
  // Relance en cours après un échec : on montre le chargement.
  assert.equal(resolveQueryState({ loading: true, error: new Error('x') }), 'loading');
});

test('resolveQueryState : un échec ne s’annonce jamais vide', () => {
  assert.equal(resolveQueryState({ error: new Error('x'), empty: true }), 'error');
  assert.equal(resolveQueryState({ error: new Error('x') }), 'error');
  assert.equal(resolveQueryState({ error: 'panne' }), 'error');
});

test('resolveQueryState : 403 → accès refusé', () => {
  assert.equal(resolveQueryState({ error: { status: 403 }, empty: true }), 'forbidden');
  assert.equal(resolveQueryState({ error: { status: 500 } }), 'error');
});

test('resolveQueryState : données déjà affichées (stale)', () => {
  assert.equal(resolveQueryState({ stale: true, loading: true }), 'content');
  assert.equal(resolveQueryState({ stale: true, error: new Error('x') }), 'refresh-error');
  assert.equal(resolveQueryState({ stale: true, error: { status: 403 } }), 'refresh-error');
});

test('resolveQueryState : vide et contenu', () => {
  assert.equal(resolveQueryState({ empty: true }), 'empty');
  assert.equal(resolveQueryState({}), 'content');
  assert.equal(resolveQueryState({ error: null, empty: false }), 'content');
});

test('hasQueryError / isForbiddenError', () => {
  for (const v of [null, undefined, false, '']) assert.equal(hasQueryError(v), false);
  for (const v of [new Error('x'), 'x', true, 0, {}]) assert.equal(hasQueryError(v), true);
  assert.equal(isForbiddenError({ status: 403 }), true);
  assert.equal(isForbiddenError(null), false);
  assert.equal(isForbiddenError({ status: '403' }), false);
});

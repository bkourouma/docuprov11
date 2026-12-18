// Tests de la logique pure du sélecteur de documents.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSequence, numericDocumentId } from './picker-logic';

test('createSequence : seule la dernière requête est courante', () => {
  const seq = createSequence();
  const a = seq.next();
  const b = seq.next();
  assert.equal(seq.isCurrent(a), false);
  assert.equal(seq.isCurrent(b), true);
});

test('createSequence : invalidate écarte les requêtes en vol', () => {
  const seq = createSequence();
  const a = seq.next();
  seq.invalidate();
  assert.equal(seq.isCurrent(a), false);
  assert.equal(seq.isCurrent(seq.next()), true);
});

test('numericDocumentId : texte entièrement numérique seulement', () => {
  assert.equal(numericDocumentId('1204'), 1204);
  assert.equal(numericDocumentId(' 1204 '), 1204);
  assert.equal(numericDocumentId('0'), null);
  assert.equal(numericDocumentId('12 04'), null);
  assert.equal(numericDocumentId('12ab'), null);
  assert.equal(numericDocumentId('99999999999'), null);
  assert.equal(numericDocumentId('3000000000'), null);
});

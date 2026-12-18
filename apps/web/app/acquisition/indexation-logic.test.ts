import assert from 'node:assert/strict';
import { test } from 'node:test';
import { indexOfDocument } from './indexation-logic';

const docs = Array.from({ length: 25 }, (_, i) => ({ documentId: 100 + i }));

test('indexOfDocument : rang dans tout le lot, pas dans la page affichée', () => {
  assert.equal(indexOfDocument(docs, 100), 0);
  // Un document de la 3e page (pages de 10) garde son rang réel.
  assert.equal(indexOfDocument(docs, 122), 22);
});

test('indexOfDocument : document absent ou lot vide → -1', () => {
  assert.equal(indexOfDocument(docs, 999), -1);
  assert.equal(indexOfDocument([], 1), -1);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { count, documentName, namesSummary, restLabel, splitNames } from './wording';

test('count : singulier à 0 et à 1, pluriel au-delà', () => {
  assert.equal(count(0, 'document', 'documents'), '0 document');
  assert.equal(count(1, 'document', 'documents'), '1 document');
  assert.equal(count(2, 'document épuré', 'documents épurés'), '2 documents épurés');
});

test('namesSummary : cinq noms au plus, puis « et n autres »', () => {
  assert.equal(namesSummary([]), '');
  assert.equal(namesSummary(['A']), 'A');
  assert.equal(namesSummary(['A', 'B']), 'A et B');
  assert.equal(namesSummary(['A', 'B', 'C', 'D', 'E']), 'A, B, C, D et E');
  assert.equal(namesSummary(['A', 'B', 'C', 'D', 'E', 'F']), 'A, B, C, D, E et 1 autre');
  assert.equal(
    namesSummary(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H']),
    'A, B, C, D, E et 3 autres',
  );
  assert.equal(namesSummary(['A', 'B', 'C'], 2), 'A, B et 1 autre');
});

test('splitNames / restLabel : base de la liste citée dans une confirmation', () => {
  assert.deepEqual(splitNames(['A', 'B']), { shown: ['A', 'B'], rest: 0 });
  assert.deepEqual(splitNames(['A', 'B', 'C', 'D', 'E', 'F', 'G']), {
    shown: ['A', 'B', 'C', 'D', 'E'],
    rest: 2,
  });
  assert.equal(restLabel(1), 'et 1 autre');
  assert.equal(restLabel(12), 'et 12 autres');
});

test('documentName : intitulé, puis n° de pièce quand il existe', () => {
  assert.equal(documentName('Facture 12', 'C-004'), 'Facture 12 (N° pièce C-004)');
  assert.equal(documentName('Facture 12', null), 'Facture 12');
  assert.equal(documentName('  Facture 12 ', '  '), 'Facture 12');
});

test('wording : traduit nombres, listes et noms de pièces (en, es, ar)', () => {
  const en = createTranslator('en');
  assert.equal(count(2, 'document', 'documents', en.t), '2 documents');
  assert.equal(restLabel(1, en.tn), 'and 1 other');
  assert.equal(restLabel(3, en.tn), 'and 3 others');
  assert.equal(namesSummary(['A', 'B'], 5, en.t, en.tn), 'A and B');
  assert.equal(namesSummary(['A', 'B', 'C'], 2, en.t, en.tn), 'A, B and 1 other');
  assert.equal(documentName('Facture 12', 'C-004', en.t), 'Facture 12 (item no. C-004)');
  const es = createTranslator('es');
  assert.equal(namesSummary(['A', 'B', 'C'], 2, es.t, es.tn), 'A, B y 1 más');
  const ar = createTranslator('ar');
  assert.equal(restLabel(2, ar.tn), 'وآخران');
  assert.equal(namesSummary(['A', 'B', 'C'], 2, ar.t, ar.tn), 'A، B وآخر');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  parseSearchParams,
  serializeSearchParams,
  sortOrderFor,
  type SearchState,
} from './search-params';

const parse = (qs: string) => parseSearchParams(new URLSearchParams(qs));

test('adresse vide : état par défaut', () => {
  assert.deepEqual(parse(''), { criteria: {}, sort: [], page: 1, pageSize: 20 });
});

test('aller-retour complet', () => {
  const state: SearchState = {
    criteria: {
      fullText: 'facture mars',
      documentTypeId: 3,
      dossierId: 12,
      planId: 7,
      fileTypeId: 2,
      documentDateFrom: '2026-01-05',
      documentDateTo: '2026-03-31',
    },
    sort: [{ field: 'createdAt', dir: 'desc' }],
    page: 4,
    pageSize: 50,
  };
  assert.deepEqual(parse(serializeSearchParams(state)), state);
});

test('les valeurs par défaut ne sont pas écrites', () => {
  assert.equal(
    serializeSearchParams({ criteria: {}, sort: [], page: 1, pageSize: 20 }),
    '',
  );
  assert.equal(
    serializeSearchParams({ criteria: { fullText: '  ' }, sort: [], page: 1, pageSize: 20 }),
    '',
  );
  assert.equal(
    serializeSearchParams({ criteria: {}, sort: [], page: 2, pageSize: 20 }),
    'page=2',
  );
});

test('valeurs invalides ignorées', () => {
  const s = parse(
    'type=abc&dossier=-1&plan=0&ftype=1.5&from=2026-13-40&to=hier&sort=secret:asc&page=0&size=7',
  );
  assert.deepEqual(s, { criteria: {}, sort: [], page: 1, pageSize: 20 });
  assert.deepEqual(parse('sort=label:up').sort, []);
  assert.deepEqual(parse('sort=label').sort, []);
  assert.deepEqual(parse('page=x&size=100').pageSize, 100);
  assert.equal(parse('from=2026-02-30').criteria.documentDateFrom, undefined);
});

test('le texte est encodé et retrouvé tel quel', () => {
  const qs = serializeSearchParams({
    criteria: { fullText: 'a&b=c é' },
    sort: [],
    page: 1,
    pageSize: 20,
  });
  assert.equal(parse(qs).criteria.fullText, 'a&b=c é');
});

test('sortOrderFor : tri contrôlé', () => {
  assert.equal(sortOrderFor([], 'label'), null);
  assert.equal(sortOrderFor([{ field: 'label', dir: 'asc' }], 'label'), 'ascend');
  assert.equal(sortOrderFor([{ field: 'label', dir: 'desc' }], 'label'), 'descend');
  assert.equal(sortOrderFor([{ field: 'label', dir: 'desc' }], 'plan'), null);
});

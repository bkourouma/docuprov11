// Filtres de la liste des définitions conservés au retour (sérialisation et validation pures).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { WF_DEFINITION_STATUS_VALUES } from '@archivage/types';
import {
  DEFAULT_DEFINITIONS_FILTERS,
  parseDefinitionsFilters,
  serializeDefinitionsFilters,
} from './definitions-persist';

test('relit ce qui a été sérialisé', () => {
  const f = { status: WF_DEFINITION_STATUS_VALUES[0] as number, search: 'facture', page: 3 };
  assert.deepEqual(parseDefinitionsFilters(serializeDefinitionsFilters(f)), f);
});

test('conserve l’absence de statut', () => {
  const f = { status: undefined, search: '', page: 1 };
  assert.deepEqual(parseDefinitionsFilters(serializeDefinitionsFilters(f)), f);
});

test('retombe sur les valeurs par défaut si rien ou illisible', () => {
  for (const raw of [null, undefined, '', '{pas du json', '[1,2]', '12', 'null']) {
    assert.deepEqual(parseDefinitionsFilters(raw), DEFAULT_DEFINITIONS_FILTERS);
  }
});

test('écarte chaque valeur hors domaine séparément', () => {
  assert.deepEqual(parseDefinitionsFilters(JSON.stringify({ status: 999, search: 'x', page: 2 })), {
    status: undefined,
    search: 'x',
    page: 2,
  });
  assert.deepEqual(
    parseDefinitionsFilters(JSON.stringify({ status: '1', search: 5, page: 0 })),
    DEFAULT_DEFINITIONS_FILTERS,
  );
  assert.equal(parseDefinitionsFilters(JSON.stringify({ page: 1.5 })).page, 1);
  assert.equal(parseDefinitionsFilters(JSON.stringify({ page: -2 })).page, 1);
});

test('borne la longueur du texte de recherche', () => {
  assert.equal(parseDefinitionsFilters(JSON.stringify({ search: 'a'.repeat(500) })).search.length, 200);
});

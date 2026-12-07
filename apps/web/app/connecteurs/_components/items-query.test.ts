// Tests purs des filtres d'éléments dans l'URL.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildItemsSearch, parseItemsUrl } from './items-query';

test('parseItemsUrl : valeurs par défaut', () => {
  assert.deepEqual(parseItemsUrl(''), { q: '', state: undefined, page: 1, tab: undefined });
});

test('parseItemsUrl : lit recherche, état, page et onglet', () => {
  assert.deepEqual(parseItemsUrl('?q=facture&etat=4&page=3&onglet=elements'), {
    q: 'facture',
    state: 4,
    page: 3,
    tab: 'elements',
  });
});

test('parseItemsUrl : état hors énumération ignoré', () => {
  assert.equal(parseItemsUrl('?etat=7').state, undefined);
  assert.equal(parseItemsUrl('?etat=999').state, undefined);
  assert.equal(parseItemsUrl('?etat=6').state, 6);
});

test('parseItemsUrl : état 0 conservé, valeurs invalides ignorées', () => {
  assert.equal(parseItemsUrl('?etat=0').state, 0);
  assert.equal(parseItemsUrl('?etat=abc').state, undefined);
  assert.equal(parseItemsUrl('?page=-2').page, 1);
  assert.equal(parseItemsUrl('?page=0').page, 1);
});

test('buildItemsSearch : retire les valeurs par défaut', () => {
  assert.equal(buildItemsSearch('?q=a&etat=1&page=2', { q: '', state: undefined, page: 1 }), '');
});

test('buildItemsSearch : écrit l’état 0 et garde les paramètres étrangers', () => {
  const s = buildItemsSearch('?autre=x', { state: 0, q: 'rap port', page: 2, tab: 'elements' });
  const p = new URLSearchParams(s);
  assert.equal(p.get('autre'), 'x');
  assert.equal(p.get('etat'), '0');
  assert.equal(p.get('q'), 'rap port');
  assert.equal(p.get('page'), '2');
  assert.equal(p.get('onglet'), 'elements');
});

test('buildItemsSearch : un patch partiel conserve le reste', () => {
  const s = buildItemsSearch('?q=a&etat=3&page=2', { page: 5 });
  assert.deepEqual(parseItemsUrl(s), { q: 'a', state: 3, page: 5, tab: undefined });
});

// Tests de la logique pure de la recherche de courriers (URL <-> critères).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  buildRechercheQuery,
  hasCriteria,
  parseRechercheQuery,
  type RechercheState,
} from './rechercheQuery';

const vide: RechercheState = { criteria: {}, page: 1, pageSize: 25, sort: [] };

test('URL vide : état par défaut, sans critère', () => {
  assert.deepEqual(parseRechercheQuery(''), vide);
  assert.equal(hasCriteria(parseRechercheQuery('').criteria), false);
});

test('aller-retour : critères, tri et page conservés', () => {
  const state: RechercheState = {
    criteria: {
      fullText: 'facture mars',
      mailType: 1,
      status: 2,
      externalEntityId: 12,
      mailNatureId: 3,
      dateFrom: '2026-01-05',
      dateTo: '2026-02-28',
    },
    page: 3,
    pageSize: 50,
    sort: [{ field: 'date', dir: 'desc' }],
  };
  const qs = buildRechercheQuery(state);
  assert.deepEqual(parseRechercheQuery(qs), state);
  assert.equal(hasCriteria(state.criteria), true);
});

test('aucune valeur par défaut dans l’URL', () => {
  assert.equal(buildRechercheQuery(vide), '');
  assert.equal(
    buildRechercheQuery({ ...vide, criteria: { fullText: 'x' } }),
    'q=x',
  );
});

test('analyse tolérante : valeurs invalides ignorées', () => {
  const s = parseRechercheQuery(
    'sens=99&statut=abc&correspondant=-4&nature=0&du=2026-13-40&au=hier&page=0&taille=7&tri=password.asc',
  );
  assert.deepEqual(s, vide);
  assert.deepEqual(parseRechercheQuery('tri=title.up').sort, []);
});

test('bornes de page', () => {
  assert.equal(parseRechercheQuery('page=-2').page, 1);
  assert.equal(parseRechercheQuery('page=2.5').page, 1);
  assert.equal(parseRechercheQuery('page=999999999').page, 100000);
  assert.equal(parseRechercheQuery('page=4').page, 4);
});

test('texte : espaces retirés, vide ignoré', () => {
  assert.equal(parseRechercheQuery('q=%20%20').criteria.fullText, undefined);
  assert.equal(parseRechercheQuery('q=%20note%20').criteria.fullText, 'note');
});

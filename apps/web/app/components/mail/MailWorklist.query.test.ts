// Tests de la page et de la taille de page des files de courriers dans l'URL.
// Lancer : cd apps/web && npx tsx --test app/components/mail/MailWorklist.query.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseWorklistQuery, serializeWorklistQuery } from './MailWorklist.query';

test('sans paramètre : valeurs par défaut', () => {
  assert.deepEqual(parseWorklistQuery(''), { page: 1, pageSize: 25 });
  assert.deepEqual(parseWorklistQuery('?'), { page: 1, pageSize: 25 });
});

test('lit page et pageSize, avec ou sans « ? »', () => {
  assert.deepEqual(parseWorklistQuery('?page=3&pageSize=50'), { page: 3, pageSize: 50 });
  assert.deepEqual(parseWorklistQuery('page=2'), { page: 2, pageSize: 25 });
});

test('la page est bornée à 1 minimum et refuse le non-entier', () => {
  for (const bad of ['0', '-4', '2.5', 'abc', '']) {
    assert.equal(parseWorklistQuery(`?page=${bad}`).page, 1, bad);
  }
});

test('la taille de page vaut 10, 25, 50 ou 100, sinon 25', () => {
  assert.equal(parseWorklistQuery('?pageSize=10').pageSize, 10);
  assert.equal(parseWorklistQuery('?pageSize=100').pageSize, 100);
  for (const bad of ['30', '100000', 'x', '0']) {
    assert.equal(parseWorklistQuery(`?pageSize=${bad}`).pageSize, 25, bad);
  }
});

test('la sérialisation n’écrit rien au défaut, et seulement l’écart sinon', () => {
  assert.equal(serializeWorklistQuery({ page: 1, pageSize: 25 }), '');
  assert.equal(serializeWorklistQuery({ page: 2, pageSize: 25 }), '?page=2');
  assert.equal(serializeWorklistQuery({ page: 1, pageSize: 50 }), '?pageSize=50');
  assert.equal(serializeWorklistQuery({ page: 4, pageSize: 100 }), '?page=4&pageSize=100');
});

test('la sérialisation conserve les autres paramètres et remplace les anciens', () => {
  assert.equal(
    serializeWorklistQuery({ page: 2, pageSize: 25 }, '?q=abc&page=9&pageSize=10'),
    '?q=abc&page=2',
  );
  assert.equal(serializeWorklistQuery({ page: 1, pageSize: 25 }, '?q=abc&page=9'), '?q=abc');
});

test('aller-retour cohérent', () => {
  const state = { page: 7, pageSize: 10 };
  assert.deepEqual(parseWorklistQuery(serializeWorklistQuery(state)), state);
});

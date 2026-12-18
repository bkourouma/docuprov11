// Tests de la persistance des filtres de la liste des instances.
// Lancer : cd apps/web && npx tsx --test app/workflows/_lib/instances-persist.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  instancesFiltersKey,
  isDefaultInstancesFilters,
  parseInstancesFilters,
  serializeInstancesFilters,
  type InstancesFilters,
} from './instances-persist';

const base: InstancesFilters = { status: 1, definitionId: 7, mineOnly: true, page: 3 };
const none = { status: undefined, definitionId: undefined, mineOnly: false, page: 1 };

test('relit ce qui a été sérialisé (administration)', () => {
  assert.deepEqual(parseInstancesFilters(serializeInstancesFilters('all', base), 'all'), base);
});

test('ignore « mes instances seulement » hors administration', () => {
  assert.deepEqual(parseInstancesFilters(serializeInstancesFilters('mine', base), 'mine'), { ...base, mineOnly: false });
});

test('refuse les valeurs enregistrées pour l’autre écran', () => {
  assert.equal(parseInstancesFilters(serializeInstancesFilters('all', base), 'mine'), null);
});

test('refuse un texte absent, altéré ou qui n’est pas un objet', () => {
  assert.equal(parseInstancesFilters(null, 'mine'), null);
  assert.equal(parseInstancesFilters('', 'mine'), null);
  assert.equal(parseInstancesFilters('{pas du json', 'mine'), null);
  assert.equal(parseInstancesFilters('[1,2]', 'mine'), null);
  assert.equal(parseInstancesFilters('"x"', 'mine'), null);
});

test('écarte champ par champ les valeurs invalides', () => {
  const raw = JSON.stringify({ scope: 'mine', status: 99, definitionId: -4, mineOnly: 'oui', page: 0 });
  assert.deepEqual(parseInstancesFilters(raw, 'mine'), none);
  const raw2 = JSON.stringify({ scope: 'mine', status: 'x', definitionId: 1.5, page: 1e12 });
  assert.deepEqual(parseInstancesFilters(raw2, 'mine'), none);
});

test('accepte le statut 0', () => {
  const raw = serializeInstancesFilters('mine', { ...base, status: 0 });
  assert.equal(parseInstancesFilters(raw, 'mine')?.status, 0);
});

test('reconnaît les filtres par défaut', () => {
  assert.equal(isDefaultInstancesFilters(none), true);
  assert.equal(isDefaultInstancesFilters(base), false);
});

test('instancesFiltersKey : une clé distincte par portée', () => {
  assert.notEqual(instancesFiltersKey('mine'), instancesFiltersKey('all'));
  assert.match(instancesFiltersKey('mine'), /mine$/);
  assert.match(instancesFiltersKey('all'), /all$/);
});

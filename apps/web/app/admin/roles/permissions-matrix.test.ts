import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  countGranted,
  groupBySection,
  grantedSummary,
  sectionSelection,
  sectionStatusText,
  sectionToggleLabel,
  setSectionAll,
  setSectionValues,
} from './permissions-matrix';

const menus = [
  { key: '/a', label: 'A', section: 'Archives' },
  { key: '/b', label: 'B', section: 'Archives' },
  { key: '/c', label: 'C', section: 'Courriers' },
];

test('groupBySection : regroupe dans l’ordre du catalogue', () => {
  const g = groupBySection(menus);
  assert.deepEqual(
    g.map(([s, items]) => [s, items.map((i) => i.key)]),
    [
      ['Archives', ['/a', '/b']],
      ['Courriers', ['/c']],
    ],
  );
});

test('sectionSelection : tout, partiel, rien', () => {
  assert.deepEqual(sectionSelection(['/a', '/b'], []), { granted: 0, total: 2, state: 'none' });
  assert.deepEqual(sectionSelection(['/a', '/b'], ['/b', '/z']), { granted: 1, total: 2, state: 'partial' });
  assert.deepEqual(sectionSelection(['/a', '/b'], ['/a', '/b', '/c']), { granted: 2, total: 2, state: 'all' });
});

test('setSectionAll : coche ou décoche une section sans toucher aux autres', () => {
  assert.deepEqual(setSectionAll(['/c', '/a'], ['/a', '/b'], true), ['/c', '/a', '/b']);
  assert.deepEqual(setSectionAll(['/c', '/a', '/b'], ['/a', '/b'], false), ['/c']);
  // Idempotent : pas de doublon si tout est déjà coché.
  assert.deepEqual(setSectionAll(['/a', '/b'], ['/a', '/b'], true), ['/a', '/b']);
});

test('setSectionValues : remplace uniquement la section', () => {
  assert.deepEqual(setSectionValues(['/c', '/a'], ['/a', '/b'], ['/b']), ['/c', '/b']);
});

test('countGranted : ignore les clés absentes du catalogue', () => {
  assert.deepEqual(countGranted(menus, ['/a', '/c', '/inconnu']), { granted: 2, total: 3 });
  assert.deepEqual(countGranted([], ['/a']), { granted: 0, total: 0 });
});

test('grantedSummary : singulier pour 0 et 1, pluriel au-delà', () => {
  assert.equal(grantedSummary(0, 12), '0 menu accordé sur 12');
  assert.equal(grantedSummary(1, 12), '1 menu accordé sur 12');
  assert.equal(grantedSummary(3, 12), '3 menus accordés sur 12');
});

test('sectionToggleLabel et sectionStatusText', () => {
  assert.equal(sectionToggleLabel('all'), 'Tout décocher');
  assert.equal(sectionToggleLabel('partial'), 'Tout cocher');
  assert.equal(sectionToggleLabel('none'), 'Tout cocher');
  assert.equal(sectionStatusText({ granted: 5, total: 5, state: 'all' }), 'Tous accordés (5)');
  assert.equal(sectionStatusText({ granted: 1, total: 1, state: 'all' }), 'Accordé');
  assert.equal(sectionStatusText({ granted: 0, total: 5, state: 'none' }), 'Aucun accordé sur 5');
  assert.equal(sectionStatusText({ granted: 2, total: 5, state: 'partial' }), '2 sur 5 accordés');
});

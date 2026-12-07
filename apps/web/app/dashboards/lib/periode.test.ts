import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDateFr, formatHeureFr, libellePeriode } from './periode';

test('formatDateFr : une date de calendrier est réécrite sans décalage de fuseau', () => {
  assert.equal(formatDateFr('2026-11-01'), '01/11/2026');
  assert.equal(formatDateFr('2026-12-31'), '31/12/2026');
});

test('formatDateFr : valeur absente ou invalide', () => {
  assert.equal(formatDateFr(undefined), null);
  assert.equal(formatDateFr(null), null);
  assert.equal(formatDateFr(''), null);
  assert.equal(formatDateFr('pas une date'), null);
});

test('formatDateFr : un horodatage complet est lu en heure locale', () => {
  const instant = new Date(2026, 10, 5, 12, 0, 0); // 5 novembre 2026, midi local
  assert.equal(formatDateFr(instant.toISOString()), '05/11/2026');
});

test('formatHeureFr : heures et minutes sur deux chiffres', () => {
  assert.equal(formatHeureFr(new Date(2026, 11, 6, 9, 5)), '09:05');
  assert.equal(formatHeureFr(new Date(2026, 11, 6, 14, 32)), '14:32');
});

test('libellePeriode : période et fraîcheur', () => {
  assert.equal(
    libellePeriode('2026-11-01', '2026-12-06', new Date(2026, 11, 6, 14, 32)),
    'Du 01/11/2026 au 06/12/2026 · actualisé à 14:32',
  );
});

test('libellePeriode : sans heure de fraîcheur, ou un seul jour', () => {
  assert.equal(libellePeriode('2026-11-01', '2026-12-06'), 'Du 01/11/2026 au 06/12/2026');
  assert.equal(libellePeriode('2026-12-06', '2026-12-06', null), 'Le 06/12/2026');
});

test('libellePeriode : bornes inconnues', () => {
  assert.equal(libellePeriode(undefined, '2026-12-06'), null);
  assert.equal(libellePeriode('2026-11-01', 'x'), null);
});

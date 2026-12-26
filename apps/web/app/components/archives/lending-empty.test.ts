import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TFunction } from '../../i18n/types';
import { lendingEmptyTitle } from './lending-empty';

const t = ((key: string) => key) as unknown as TFunction;

test('sans recherche, le titre dit que la liste est vide', () => {
  assert.equal(lendingEmptyTitle(t, true), 'Aucune communication en cours');
  assert.equal(lendingEmptyTitle(t, false, ''), 'Aucune communication terminée');
});

test('avec une recherche, le titre le précise', () => {
  assert.equal(
    lendingEmptyTitle(t, true, 'bail'),
    'Aucune communication en cours pour cette recherche',
  );
  assert.equal(
    lendingEmptyTitle(t, false, 'bail'),
    'Aucune communication terminée pour cette recherche',
  );
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { toggleResultsLabel } from './selection-labels';

test('libellés traduits en anglais', () => {
  const { t } = createTranslator('en');
  assert.equal(toggleResultsLabel(false, false, t), 'Select all');
  assert.equal(toggleResultsLabel(false, true, t), 'Deselect all');
  assert.equal(toggleResultsLabel(true, false, t), 'Select the results');
  assert.equal(toggleResultsLabel(true, true, t), 'Deselect the results');
});

test('libellés traduits en arabe', () => {
  const { t } = createTranslator('ar');
  assert.equal(toggleResultsLabel(false, false, t), 'تحديد الكل');
  assert.equal(toggleResultsLabel(false, true, t), 'إلغاء تحديد الكل');
  assert.equal(toggleResultsLabel(true, false, t), 'تحديد النتائج');
  assert.equal(toggleResultsLabel(true, true, t), 'إلغاء تحديد النتائج');
});

test('sans traducteur : français inchangé', () => {
  assert.equal(toggleResultsLabel(false, false), 'Tout sélectionner');
  assert.equal(toggleResultsLabel(true, true), 'Désélectionner les résultats');
});

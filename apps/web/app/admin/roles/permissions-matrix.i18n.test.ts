import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { grantedSummary, sectionStatusText, sectionToggleLabel } from './permissions-matrix';

test('anglais', () => {
  const { t, tn } = createTranslator('en');
  assert.equal(sectionToggleLabel('all', t), 'Clear all');
  assert.equal(sectionToggleLabel('none', t), 'Select all');
  assert.equal(sectionStatusText({ granted: 5, total: 5, state: 'all' }, t), 'All granted (5)');
  assert.equal(sectionStatusText({ granted: 0, total: 5, state: 'none' }, t), 'None granted out of 5');
  assert.equal(sectionStatusText({ granted: 2, total: 5, state: 'partial' }, t), '2 of 5 granted');
  assert.equal(grantedSummary(3, 12, tn, t), '3 menus granted of 12');
  assert.equal(grantedSummary(1, 12, tn, t), '1 menu granted of 12');
});

test('arabe', () => {
  const { t, tn } = createTranslator('ar');
  assert.equal(sectionToggleLabel('all', t), 'إلغاء تحديد الكل');
  assert.equal(sectionToggleLabel('partial', t), 'تحديد الكل');
  assert.equal(sectionStatusText({ granted: 5, total: 5, state: 'all' }, t), 'الكل ممنوح (5)');
  assert.equal(grantedSummary(2, 12, tn, t), 'قائمتان ممنوحتان من 12');
});

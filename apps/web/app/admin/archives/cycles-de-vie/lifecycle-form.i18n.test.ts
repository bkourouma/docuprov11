import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../../i18n/translate';
import { saveBlockReason, validateLifeCycle } from './lifecycle-form';

const empty = { documentTypeId: null, complianceLifespanYears: null, usefulnessLifespanYears: null };

test('messages traduits en anglais puis en arabe', () => {
  const en = validateLifeCycle(empty, createTranslator('en').t);
  assert.equal(en.documentType, 'Choose a document type.');
  assert.equal(en.compliance, 'Enter the compliance period (0 for immediate effect).');
  assert.equal(saveBlockReason(en), 'Choose a document type.');
  const ar = validateLifeCycle(empty, createTranslator('ar').t);
  assert.equal(ar.documentType, 'اختر نوع الوثيقة.');
  assert.equal(ar.compliance, 'أدخل مدة الامتثال (0 للتأثير الفوري).');
});

test('sans traducteur : français inchangé', () => {
  assert.equal(validateLifeCycle(empty).documentType, 'Choisissez un type de document.');
});

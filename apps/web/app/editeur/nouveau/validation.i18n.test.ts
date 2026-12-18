import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { validateImportFile, validateTitle } from './validation';

test('messages de validation traduits en anglais puis en arabe', () => {
  const en = createTranslator('en').t;
  assert.equal(validateTitle('', false, en), 'Enter a title.');
  assert.equal(validateImportFile(false, true, en), 'Choose the DOCX file to import, or untick the option.');
  const ar = createTranslator('ar').t;
  assert.equal(validateTitle('  ', false, ar), 'أدخل عنوانًا.');
  assert.equal(validateImportFile(false, true, ar), 'اختر ملف DOCX المراد استيراده، أو ألغِ تحديد الخيار.');
});

test('sans traducteur : français inchangé, et aucune erreur quand la saisie est valide', () => {
  assert.equal(validateTitle('', false), 'Saisissez un titre.');
  assert.equal(validateTitle('', true, createTranslator('en').t), null);
  assert.equal(validateImportFile(true, true, createTranslator('en').t), null);
});

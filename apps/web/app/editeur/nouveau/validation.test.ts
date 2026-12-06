import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  IMPORT_FILE_REQUIRED_MESSAGE,
  TITLE_REQUIRED_MESSAGE,
  validateImportFile,
  validateTitle,
} from './validation';

test('validateTitle : titre obligatoire hors import, espaces seuls refusés', () => {
  assert.equal(validateTitle('', false), TITLE_REQUIRED_MESSAGE);
  assert.equal(validateTitle('   ', false), TITLE_REQUIRED_MESSAGE);
  assert.equal(validateTitle(undefined, false), TITLE_REQUIRED_MESSAGE);
  assert.equal(validateTitle(null, false), TITLE_REQUIRED_MESSAGE);
  assert.equal(validateTitle('Compte rendu', false), null);
});

test('validateTitle : facultatif avec l’import DOCX', () => {
  assert.equal(validateTitle('', true), null);
  assert.equal(validateTitle(undefined, true), null);
});

test('validateImportFile : fichier requis seulement avec l’import', () => {
  assert.equal(validateImportFile(false, true), IMPORT_FILE_REQUIRED_MESSAGE);
  assert.equal(validateImportFile(true, true), null);
  assert.equal(validateImportFile(false, false), null);
});

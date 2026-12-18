import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { ABANDON_PROMPT, abandonPrompt, isDirty } from './form-dirty';

const EMPTY = { typeId: null as number | null, ocr: false, note: '' };

test('isDirty : formulaire identique à son origine → pas de saisie', () => {
  assert.equal(isDirty({ ...EMPTY }, EMPTY), false);
});

test('isDirty : une valeur change → saisie non enregistrée', () => {
  assert.equal(isDirty({ ...EMPTY, typeId: 3 }, EMPTY), true);
  assert.equal(isDirty({ ...EMPTY, note: 'a' }, EMPTY), true);
  assert.equal(isDirty({ ...EMPTY, ocr: true }, EMPTY), true);
});

test('isDirty : revenir à la valeur d’origine efface la saisie', () => {
  const loaded = { typeId: 3, ocr: true, note: 'x' };
  assert.equal(isDirty({ ...loaded, note: 'y' }, loaded), true);
  assert.equal(isDirty({ ...loaded, note: 'x' }, loaded), false);
});

test('ABANDON_PROMPT : libellés décidés', () => {
  assert.equal(ABANDON_PROMPT.title, 'Abandonner la saisie ?');
  assert.equal(ABANDON_PROMPT.okText, 'Abandonner');
  assert.equal(ABANDON_PROMPT.cancelText, 'Continuer la saisie');
});

test('abandonPrompt : libellés dans la langue du traducteur', () => {
  assert.equal(abandonPrompt().title, 'Abandonner la saisie ?');
  const en = abandonPrompt(createTranslator('en').t);
  assert.equal(en.okText, 'Discard');
  assert.equal(en.cancelText, 'Keep editing');
  assert.equal(abandonPrompt(createTranslator('es').t).okText, 'Descartar');
});

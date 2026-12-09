import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { bulkResultMessage } from './bulk-message';

const ONE = '{count} valeur créée';
const OTHER = '{count} valeurs créées';
const msg = (locale: 'fr' | 'en' | 'es' | 'ar', created: number, skipped: string[]) => {
  const { t, tn } = createTranslator(locale);
  return bulkResultMessage(t, tn, { created, skipped }, ONE, OTHER);
};

test('français : rien, créés seuls, ignorés seuls, les deux', () => {
  assert.equal(msg('fr', 0, []), 'Rien à créer');
  assert.equal(msg('fr', 1, []), '1 valeur créée');
  assert.equal(msg('fr', 3, []), '3 valeurs créées');
  assert.equal(msg('fr', 0, ['a', 'b']), '2 ignoré(s) (doublon)');
  assert.equal(msg('fr', 2, ['a']), '2 valeurs créées — 1 ignoré(s) (doublon)');
});

test('anglais', () => {
  assert.equal(msg('en', 0, []), 'Nothing to create');
  assert.equal(msg('en', 1, []), '1 value created');
  assert.equal(msg('en', 3, []), '3 values created');
  assert.equal(msg('en', 0, ['a', 'b']), '2 skipped (duplicate)');
  assert.equal(msg('en', 2, ['a']), '2 values created — 1 skipped (duplicate)');
});

test('espagnol', () => {
  assert.equal(msg('es', 0, []), 'Nada que crear');
  assert.equal(msg('es', 1, []), '1 valor creado');
  assert.equal(msg('es', 3, []), '3 valores creados');
  assert.equal(msg('es', 0, ['a', 'b']), '2 omitido(s) (duplicado)');
  assert.equal(msg('es', 2, ['a']), '2 valores creados — 1 omitido(s) (duplicado)');
});

test('arabe : pluriels et phrases', () => {
  assert.equal(msg('ar', 0, []), 'لا شيء لإنشائه');
  assert.equal(msg('ar', 1, []), 'تم إنشاء قيمة واحدة');
  assert.equal(msg('ar', 2, []), 'تم إنشاء قيمتين');
  assert.equal(msg('ar', 5, []), 'تم إنشاء 5 قيم');
  assert.equal(msg('ar', 0, ['a', 'b']), 'تم تخطي 2 (مكرر)');
  assert.equal(msg('ar', 2, ['a']), 'تم إنشاء قيمتين — تم تخطي 1 (مكرر)');
});

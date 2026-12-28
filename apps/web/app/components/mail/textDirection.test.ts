import assert from 'node:assert/strict';
import { test } from 'node:test';
import { autoDirCell, startSide, textDirection } from './textDirection';

test('le sens suit la première lettre du texte', () => {
  assert.equal(textDirection('Demande d’autorisation'), 'ltr');
  assert.equal(textDirection('2026 — Étude'), 'ltr');
  assert.equal(textDirection('طلب ترخيص'), 'rtl');
  assert.equal(textDirection('12/2026 طلب'), 'rtl');
  assert.equal(textDirection('123'), 'ltr');
});

test('la cellule prend le sens du texte et garde l’alignement de la page', () => {
  assert.equal(startSide('rtl'), 'right');
  assert.deepEqual(autoDirCell('rtl')(), { dir: 'auto', style: { textAlign: 'right' } });
  assert.deepEqual(autoDirCell('ltr')(), { dir: 'auto', style: { textAlign: 'left' } });
});

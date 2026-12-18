// Tests du plafond de lignes des listes de tableau de bord (« Voir tout »).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { LIGNES_PLAFOND, TOLERANCE_PLAFOND, libelleVoirTout, plafonner } from './plafond';

const liste = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

test('liste courte : montrée en entier, sans lien', () => {
  const p = plafonner(liste(3), false);
  assert.deepEqual(p.visibles, [1, 2, 3]);
  assert.equal(p.plafonnee, false);
  assert.equal(p.masquees, 0);
  assert.equal(p.total, 3);
});

test('liste vide : rien à montrer, pas de lien', () => {
  const p = plafonner([], false);
  assert.deepEqual(p.visibles, []);
  assert.equal(p.plafonnee, false);
  assert.equal(p.total, 0);
});

test('tolérance : une liste qui dépasse de peu le plafond n’est pas repliée', () => {
  const limite = LIGNES_PLAFOND + TOLERANCE_PLAFOND;
  const p = plafonner(liste(limite), false);
  assert.equal(p.visibles.length, limite);
  assert.equal(p.plafonnee, false);
});

test('liste longue : les premières lignes seulement, dans l’ordre reçu', () => {
  const total = LIGNES_PLAFOND + TOLERANCE_PLAFOND + 1;
  const p = plafonner(liste(total), false);
  assert.deepEqual(p.visibles, liste(LIGNES_PLAFOND));
  assert.equal(p.plafonnee, true);
  assert.equal(p.masquees, total - LIGNES_PLAFOND);
  assert.equal(p.total, total);
});

test('le lien ne replie jamais moins de lignes que la tolérance + 1', () => {
  for (let n = 0; n <= 40; n++) {
    const p = plafonner(liste(n), false);
    if (p.plafonnee) assert.ok(p.masquees > TOLERANCE_PLAFOND, `n=${n}`);
    else assert.equal(p.masquees, 0, `n=${n}`);
  }
});

test('dépliée : toutes les lignes, et le lien reste pour replier', () => {
  const p = plafonner(liste(20), true);
  assert.deepEqual(p.visibles, liste(20));
  assert.equal(p.plafonnee, true);
  assert.equal(p.masquees, 0);
});

test('la liste reçue n’est pas modifiée et le résultat en est une copie', () => {
  const source = liste(20);
  const p = plafonner(source, true);
  assert.notEqual(p.visibles, source);
  p.visibles.pop();
  assert.equal(source.length, 20);
});

test('plafond et tolérance explicites, bornés à des valeurs utilisables', () => {
  assert.equal(plafonner(liste(10), false, 3, 0).visibles.length, 3);
  assert.equal(plafonner(liste(4), false, 3, 1).plafonnee, false);
  // Un plafond nul ou négatif montrerait une liste vide avec un lien : ramené à une ligne.
  assert.equal(plafonner(liste(10), false, 0, 0).visibles.length, 1);
  assert.equal(plafonner(liste(10), false, 3, -5).plafonnee, true);
});

test('libellé : le total quand la liste est repliée, « Réduire » quand elle est dépliée', () => {
  assert.equal(libelleVoirTout(24, false), 'Voir tout (24)');
  assert.equal(libelleVoirTout(24, true), 'Réduire');
});

test('libellé : dans la langue du traducteur', () => {
  const en = createTranslator('en').t;
  assert.equal(libelleVoirTout(24, false, en), 'View all (24)');
  assert.equal(libelleVoirTout(24, true, en), 'Show less');
  assert.equal(libelleVoirTout(24, false, createTranslator('es').t), 'Ver todo (24)');
});

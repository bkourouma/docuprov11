import test from 'node:test';
import assert from 'node:assert/strict';
import { actorTotalLabel, pluralFr } from './security';

test('pluralFr : 0 et 1 au singulier, pluriel dès 2', () => {
  assert.equal(pluralFr(0, 'droit'), '0 droit');
  assert.equal(pluralFr(1, 'droit'), '1 droit');
  assert.equal(pluralFr(2, 'droit'), '2 droits');
  assert.equal(pluralFr(3, 'niveau', 'niveaux'), '3 niveaux');
  assert.equal(pluralFr(1, 'niveau', 'niveaux'), '1 niveau');
});

test('actorTotalLabel écrit les deux pluriels sans « (s) »', () => {
  assert.equal(actorTotalLabel(1, 'Rôle', 1), '1 rôle — 1 droit');
  assert.equal(actorTotalLabel(3, 'Utilisateur', 12), '3 utilisateurs — 12 droits');
});

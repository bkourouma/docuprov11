import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decideTextCommit } from './editable-logic';

test('decideTextCommit : saisie modifiée → enregistrement de la valeur nettoyée', () => {
  assert.deepEqual(decideTextCommit({ draft: '  Nouveau  ', value: 'Ancien' }), {
    action: 'save',
    next: 'Nouveau',
  });
});

test('decideTextCommit : saisie identique → rien à enregistrer', () => {
  assert.deepEqual(decideTextCommit({ draft: 'Ancien ', value: 'Ancien' }), { action: 'keep' });
  assert.deepEqual(decideTextCommit({ draft: '', value: null }), { action: 'keep' });
});

test('decideTextCommit : champ requis vidé → restauré, jamais enregistré', () => {
  assert.deepEqual(decideTextCommit({ draft: '   ', value: 'Ancien', required: true }), {
    action: 'restore',
  });
});

test('decideTextCommit : champ optionnel vidé → enregistre la valeur vide', () => {
  assert.deepEqual(decideTextCommit({ draft: '', value: 'Ancien' }), { action: 'save', next: '' });
});

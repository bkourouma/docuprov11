import assert from 'node:assert/strict';
import { test } from 'node:test';
import { EMPTY_OPTION_VALUE, decideTextCommit, selectedIdOf, withEmptyOption } from './editable-logic';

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

test('withEmptyOption : option « aucun » en tête seulement quand une valeur est posée', () => {
  const options = [{ value: 3, title: 'A' }];
  assert.deepEqual(withEmptyOption(options, null, 'Aucun rattachement'), options);
  assert.deepEqual(withEmptyOption(options, 3, 'Aucun rattachement'), [
    { value: EMPTY_OPTION_VALUE, title: 'Aucun rattachement' },
    ...options,
  ]);
});

test('selectedIdOf : l’option « aucun » vaut null', () => {
  assert.equal(selectedIdOf(EMPTY_OPTION_VALUE), null);
  assert.equal(selectedIdOf(undefined), null);
  assert.equal(selectedIdOf(7), 7);
});

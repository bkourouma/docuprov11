import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { TFunction } from '../../i18n/types';
import { selectionLabels } from './selection';

const t = ((key: string, vars?: Record<string, unknown>) =>
  key.replace('{label}', String(vars?.label ?? ''))) as unknown as TFunction;
const labels = selectionLabels<{ nom: string }>(t, (r) => r.nom);

test('la case d’une ligne porte le libellé de la ligne', () => {
  assert.equal(labels.getCheckboxProps({ nom: 'Broyage' })['aria-label'], 'Sélectionner Broyage');
});

test('la case d’en-tête est nommée', () => {
  assert.equal(labels.getTitleCheckboxProps()['aria-label'], 'Tout sélectionner');
});

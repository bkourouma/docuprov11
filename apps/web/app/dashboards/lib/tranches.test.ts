import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { translateSlices } from './tranches';

const data = [
  { name: 'Contrat', value: 3 },
  { name: 'Autres', value: 2 },
  { name: '— Sans type —', value: 1 },
  { name: '— Sans dossier —', value: 1 },
  { name: '— Sans plan —', value: 1 },
];

test('les tranches synthétiques sont traduites, les données non', () => {
  assert.deepEqual(translateSlices(data, createTranslator('fr').t), data);
  for (const locale of ['en', 'es', 'ar'] as const) {
    const out = translateSlices(data, createTranslator(locale).t);
    assert.equal(out[0]!.name, 'Contrat');
    out.slice(1).forEach((d, i) => assert.notEqual(d.name, data[i + 1]!.name, locale));
  }
});

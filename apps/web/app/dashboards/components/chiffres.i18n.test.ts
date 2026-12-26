// Tests de l'alternative textuelle des graphiques dans les autres langues (en, ar).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import {
  dateFr,
  dateGraphique,
  entierGraphique,
  graduationsEntieres,
  decrireCroissance,
  decrireRepartition,
  entier,
  libelleLegende,
  partEnPourcent,
  tableauCroissance,
  tableauRepartition,
} from './chiffres';

// L'espace fine de fr-FR varie selon la version d'ICU : on compare sans elle.
const nu = (s: string) => s.replace(new RegExp('[\u202f\u00a0]', 'g'), ' ');

test('répartition décrite en anglais, avec liste et pluriel des autres', () => {
  const en = createTranslator('en');
  const data = [
    { name: 'Contrat', value: 128 },
    { name: 'Facture', value: 40 },
  ];
  assert.equal(nu(decrireRepartition('By type', data, en)), 'By type: Contrat 128 and Facture 40 (total 168).');
  const long = Array.from({ length: 7 }, (_, i) => ({ name: `T${i + 1}`, value: 10 }));
  assert.match(decrireRepartition('By plan', long, en), /T5 10 and 2 others \(total 70\)\.$/);
});

test('croissance décrite en anglais puis en arabe', () => {
  const points = [
    { bucket: '2026-11-01', count: 5, cumulative: 100 },
    { bucket: '2026-12-01', count: 30, cumulative: 150 },
  ];
  assert.equal(
    nu(decrireCroissance('Growth', points, createTranslator('en'))),
    'Growth: from 100 on 01/11/2026 to 150 on 01/12/2026, a change of +50.',
  );
  const ar = decrireCroissance('النمو', points, createTranslator('ar'));
  assert.match(ar, /^النمو: من 100 بتاريخ .+ إلى 150 بتاريخ .+، أي \+50\.$/);
  assert.equal(decrireCroissance('Growth', [], createTranslator('en')), 'Growth: no data.');
});

test('tableaux : en-têtes traduits et chiffres dans la langue', () => {
  const en = createTranslator('en');
  const rep = tableauRepartition([{ name: 'Contrat', value: 1234 }], undefined, en);
  assert.deepEqual(rep.entetes, ['Category', 'Documents', 'Share']);
  assert.deepEqual(rep.lignes[0]?.cellules, ['Contrat', '1,234', '100%']);
  const cro = tableauCroissance([{ bucket: '2026-11-01', count: 5, cumulative: 100 }], createTranslator('ar'));
  assert.deepEqual(cro.entetes, ['التاريخ', 'المضافة', 'التراكمي']);
});

test('formats autonomes : entier, date, part, légende', () => {
  assert.equal(entier(12345, 'en'), '12,345');
  assert.equal(dateFr('2026-11-03', 'en'), '03/11/2026');
  assert.equal(dateFr('2026-W45', 'ar'), '2026-W45');
  assert.equal(partEnPourcent(1, 3, 'en'), '33.3%');
  assert.equal(libelleLegende('Contract', 1000, 'en'), 'Contract — 1,000');
});

test('graphiques : aucune marque de sens dans les dates et les nombres en arabe', () => {
  assert.equal(dateGraphique('2026-12-03', 'ar'), '03/12/2026');
  assert.equal(dateGraphique('2026-12-03', 'fr'), '03/12/2026');
  assert.equal(dateGraphique('2026-W45', 'ar'), '2026-W45');
  assert.equal(entierGraphique(-5, 'ar'), '-5');
});

test('graphiques : graduations entières, distinctes, dans le domaine', () => {
  assert.deepEqual(graduationsEntieres(0, 1), [0, 1]);
  assert.deepEqual(graduationsEntieres(0, 3), [0, 1, 2, 3]);
  assert.deepEqual(graduationsEntieres(0, 7), [0, 2, 4, 6]);
  assert.deepEqual(graduationsEntieres(0, 1200), [0, 500, 1000]);
  assert.deepEqual(graduationsEntieres(0, 0), [0]);
  for (let max = 0; max <= 300; max += 1) {
    const g = graduationsEntieres(0, max);
    assert.ok(g.every(Number.isInteger) && new Set(g).size === g.length && g.length <= 6, String(max));
  }
});

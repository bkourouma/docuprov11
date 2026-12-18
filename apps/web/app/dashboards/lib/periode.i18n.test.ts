// Tests du libellé de période dans les autres langues (en, ar) ; sans traducteur : français inchangé.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { formatDateFr, libellePeriode } from './periode';

test('libellé de période traduit en anglais puis en arabe', () => {
  const instant = new Date(2026, 11, 6, 14, 32);
  assert.equal(
    libellePeriode('2026-11-01', '2026-12-06', instant, createTranslator('en')),
    'From 01/11/2026 to 06/12/2026 · updated at 14:32',
  );
  assert.equal(libellePeriode('2026-12-06', '2026-12-06', null, createTranslator('en')), 'On 06/12/2026');
  assert.match(libellePeriode('2026-11-01', '2026-12-06', null, createTranslator('ar')) ?? '', /^من .+ إلى .+$/);
});

test('date de calendrier lue sans décalage de fuseau, quelle que soit la langue', () => {
  assert.equal(formatDateFr('2026-11-01', 'en'), '01/11/2026');
  assert.equal(formatDateFr('pas une date', 'ar'), null);
});

test('sans traducteur : français inchangé', () => {
  assert.equal(libellePeriode('2026-11-01', '2026-12-06'), 'Du 01/11/2026 au 06/12/2026');
});

// Tests de la phrase de précision des lignes de délai (tableau de bord Docu-Courriers).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { phraseDelai } from './phraseDelai';
import { createTranslator } from '../../../i18n/translate';
import dictionnaire from '../../../i18n/messages/courriers';

test('traitement de courriers', () => {
  assert.equal(
    phraseDelai('traitement', 4, 12),
    '9 courriers sur 10 traités en 4 j ou moins · sur 12 courriers',
  );
});

test('prise en charge : pris en charge, pas traités', () => {
  assert.equal(
    phraseDelai('priseEnCharge', 2, 8),
    '9 courriers sur 10 pris en charge en 2 j ou moins · sur 8 courriers',
  );
});

test('imputations : ni courriers ni « traités »', () => {
  assert.equal(
    phraseDelai('imputations', 6, 30),
    '9 imputations sur 10 traitées en 6 j ou moins · sur 30 imputations',
  );
});

test('ligne inconnue : repli neutre', () => {
  assert.equal(phraseDelai(undefined, 3, 9), '9 sur 10 en 3 j ou moins · sur 9');
  assert.equal(phraseDelai(undefined, null, 9), 'sur 9');
});

test('singulier quand l’effectif vaut 1', () => {
  assert.equal(
    phraseDelai('traitement', 1, 1),
    '9 courriers sur 10 traités en 1 j ou moins · sur 1 courrier',
  );
  assert.equal(
    phraseDelai('priseEnCharge', 0, 1),
    '9 courriers sur 10 pris en charge en 0 j ou moins · sur 1 courrier',
  );
  assert.equal(
    phraseDelai('imputations', 2, 1),
    '9 imputations sur 10 traitées en 2 j ou moins · sur 1 imputation',
  );
});

test('durée absente : seule la partie effectif reste', () => {
  assert.equal(phraseDelai('traitement', null, 5), 'sur 5 courriers');
  assert.equal(phraseDelai('imputations', undefined, 1), 'sur 1 imputation');
  assert.equal(phraseDelai('priseEnCharge', null, 1), 'sur 1 courrier');
});

test('effectif formaté fourni par l’appelant', () => {
  assert.equal(
    phraseDelai('traitement', 4, 1200, '1 200'),
    '9 courriers sur 10 traités en 4 j ou moins · sur 1 200 courriers',
  );
});

// --- Traductions (fr/en/es/ar) : le dictionnaire du tableau de bord est injecté dans le traducteur ---

const traducteur = (locale: 'fr' | 'en' | 'es' | 'ar') => createTranslator(locale, dictionnaire);

test('fr explicite : identique au défaut', () => {
  assert.equal(
    phraseDelai('traitement', 4, 12, '12', traducteur('fr')),
    '9 courriers sur 10 traités en 4 j ou moins · sur 12 courriers',
  );
});

test('en : phrases complètes et pluriel anglais', () => {
  const en = traducteur('en');
  assert.equal(
    phraseDelai('traitement', 4, 12, '12', en),
    '9 out of 10 mail items processed in 4 d or less · out of 12 mail items',
  );
  assert.equal(
    phraseDelai('imputations', 2, 1, '1', en),
    '9 out of 10 assignments processed in 2 d or less · out of 1 assignment',
  );
  // 0 est au pluriel en anglais (« 0 mail items »), contrairement au français.
  assert.equal(phraseDelai('priseEnCharge', null, 0, '0', en), 'out of 0 mail items');
  assert.equal(phraseDelai(undefined, 3, 9, '9', en), '9 out of 10 in 3 d or less · out of 9');
});

test('es : effectif formaté fourni par l’appelant', () => {
  assert.equal(
    phraseDelai('priseEnCharge', 2, 1200, '1.200', traducteur('es')),
    '9 de cada 10 correspondencias tomadas a cargo en 2 d o menos · sobre 1.200 correspondencias',
  );
});

test('ar : formes plurielles (un, deux, quelques, beaucoup)', () => {
  const ar = traducteur('ar');
  assert.equal(phraseDelai('traitement', null, 1, '1', ar), 'من أصل 1 مراسلة');
  assert.equal(phraseDelai('traitement', null, 2, '2', ar), 'من أصل 2 مراسلتين');
  assert.equal(phraseDelai('traitement', null, 5, '5', ar), 'من أصل 5 مراسلات');
  assert.equal(phraseDelai('imputations', null, 11, '11', ar), 'من أصل 11 إسنادًا');
  assert.equal(
    phraseDelai('traitement', 4, 12, '12', ar),
    'تمت معالجة 9 من كل 10 مراسلات خلال 4 يوم أو أقل · من أصل 12 مراسلة',
  );
});

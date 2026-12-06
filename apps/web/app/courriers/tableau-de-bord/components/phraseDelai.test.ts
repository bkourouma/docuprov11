// Tests de la phrase de précision des lignes de délai (tableau de bord Docu-Courriers).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { phraseDelai } from './phraseDelai';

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

// Tests des textes et validations pures de la gouvernance.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS, type GovernanceAnalyzeResponse } from '@archivage/types';
import { analyzeResultText, count, tooManyDocumentsMessage } from './gouvernance-text';

const response = (queued: number, ignored: number) => ({ queued, ignored }) as GovernanceAnalyzeResponse;

test('count : 0 et 1 au singulier, au-delà au pluriel', () => {
  assert.equal(count(0, 'document'), '0 document');
  assert.equal(count(1, 'document'), '1 document');
  assert.equal(count(2, 'document'), '2 documents');
  assert.equal(count(3, 'validée'), '3 validées');
  assert.equal(count(2, 'document mis', 'documents mis'), '2 documents mis');
});

test('analyzeResultText : singulier, pluriel et ignorés', () => {
  assert.equal(analyzeResultText(response(1, 0)), '1 document mis en file.');
  assert.equal(analyzeResultText(response(5, 0)), '5 documents mis en file.');
  assert.equal(analyzeResultText(response(1, 1)), '1 document mis en file, 1 document ignoré.');
  assert.equal(analyzeResultText(response(4, 3)), '4 documents mis en file, 3 documents ignorés.');
});

test('tooManyDocumentsMessage : cite le plafond de l’API', () => {
  assert.equal(tooManyDocumentsMessage(), `Au plus ${GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS} documents à la fois.`);
});

// Les fichiers de logique S2 appliquent bien la traduction fournie (anglais, espagnol, arabe).
// Lancer : cd apps/web && npx tsx --test app/workflows/_lib/i18n-s2.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { autonomyAvailability, getAutonomyOptions } from './autonomy';
import { evalRunStatusLabel, parseMinAccuracy } from './eval-logic';
import { sideEffectLabel, validateMaxCalls } from './guardrails-logic';
import { validateFieldKey } from './step-config';
import { runAnnouncement } from '../conception/_components/evaluation/evaluation-view-logic';
import { usedByLabel } from '../conception/_components/tools/tools-logic';

const en = createTranslator('en').t;
const es = createTranslator('es').t;
const ar = createTranslator('ar').t;

test('autonomy : motif et options traduits', () => {
  const r = autonomyAvailability({ isLowRisk: false, hasPassedEval: true }, en);
  assert.equal(r.allowed, false);
  assert.match(r.reason ?? '', /autonomous level is reserved/);
  assert.equal(getAutonomyOptions(en).length, getAutonomyOptions().length);
  assert.ok(getAutonomyOptions(es).some((o) => o.label === 'Autónomo'));
});

test('step-config : erreur de clé traduite', () => {
  assert.equal(validateFieldKey('', [], en), 'The key is required.');
  assert.notEqual(validateFieldKey('', [], ar), 'La clé est obligatoire.');
});

test('guardrails-logic : effet et plafond traduits', () => {
  assert.equal(sideEffectLabel(0, en), 'Read');
  const r = validateMaxCalls('0', en);
  assert.equal(r.ok, false);
});

test('eval-logic : statut et seuil traduits', () => {
  assert.equal(evalRunStatusLabel(99, en), 'Unknown status');
  const r = parseMinAccuracy('', en);
  assert.equal(r.ok, false);
  assert.equal(r.error, 'Enter an accuracy threshold (for example 0.85).');
});

test('evaluation-view-logic : annonce traduite', () => {
  assert.equal(runAnnouncement({ status: 0, passed: null, passedCases: null, totalCases: null } as never, en), 'Evaluation in progress.');
});

test('tools-logic : utilisé par traduit', () => {
  assert.equal(usedByLabel(['A'], en), 'used by step “A”');
  assert.equal(usedByLabel(['A', 'B'], es), 'usada por los pasos « A », « B »');
});

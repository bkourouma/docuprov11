// Tests de la traduction des textes de la gouvernance (en, ar) ; sans traducteur : français inchangé.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GOVERNANCE_STATUS_LABELS, GovernanceKind, type GovernanceAnalyzeResponse } from '@archivage/types';
import { createTranslator } from '../i18n/translate';
import { GovernanceApiError, errorMessage } from './gouvernance-api';
import { analyzeResultText, tooManyDocumentsMessage } from './gouvernance-text';
import {
  docName,
  duplicateMethodLabel,
  formatBytes,
  formatDate,
  formatDateTime,
  kindLabel,
  percent,
  piiEntityLabel,
  sensitivityReasonLabel,
  statusLabel,
  validateWording,
} from './_components/labels';

const response = (queued: number, ignored: number) => ({ queued, ignored }) as GovernanceAnalyzeResponse;
// L'espace fine de fr-FR varie selon la version d'ICU : on compare sans elle.
const nu = (s: string) => s.replace(new RegExp('[\u202f\u00a0]', 'g'), ' ');

test('messages d’erreur traduits en anglais puis en arabe', () => {
  const en = createTranslator('en').t;
  const ar = createTranslator('ar').t;
  assert.equal(
    errorMessage(new GovernanceApiError('forbidden'), 'review', en),
    'Your access level does not allow you to review this proposal.',
  );
  assert.equal(errorMessage(new GovernanceApiError('unavailable'), 'load', en), 'The service is temporarily unavailable. Try again in a moment.');
  assert.equal(errorMessage(new GovernanceApiError('forbidden'), 'load', ar), 'ليس لديك صلاحية الوصول إلى الحوكمة.');
  assert.equal(errorMessage(new GovernanceApiError('generic'), 'review', ar), 'تعذر حفظ القرار. أعد المحاولة بعد قليل.');
});

test('plafond et résultat d’analyse traduits, avec pluriels', () => {
  const en = createTranslator('en');
  const ar = createTranslator('ar');
  assert.match(tooManyDocumentsMessage(en.t), /^At most \d+ documents at a time\.$/);
  assert.equal(analyzeResultText(response(1, 0), en), '1 document queued.');
  assert.equal(analyzeResultText(response(5, 0), en), '5 documents queued.');
  assert.equal(analyzeResultText(response(4, 3), en), '4 documents queued, 3 documents ignored.');
  assert.equal(analyzeResultText(response(2, 1), ar), 'وثيقتان في قائمة الانتظار، تم تجاهل وثيقة واحدة.');
});

test('libellés : natures, statuts, familles, raisons, méthodes', () => {
  const en = createTranslator('en').t;
  const ar = createTranslator('ar').t;
  assert.equal(kindLabel(GovernanceKind.DoublonExact, en), 'Exact duplicate');
  assert.equal(kindLabel(GovernanceKind.Sensibilite, ar), 'الحساسية');
  assert.equal(statusLabel(1 as keyof typeof GOVERNANCE_STATUS_LABELS, en), 'Validated');
  assert.equal(piiEntityLabel('iban', en), 'IBAN');
  assert.equal(piiEntityLabel('email', ar), 'عناوين البريد الإلكتروني');
  assert.equal(sensitivityReasonLabel('keyword_health', en), 'Health-related vocabulary');
  assert.equal(duplicateMethodLabel('embedding', ar), 'تشابه دلالي');
  assert.equal(docName(12, null, en), 'Document no. 12');
  assert.equal(docName(null, null, ar), 'وثيقة غير معروفة');
  assert.equal(validateWording(GovernanceKind.QuasiDoublon, en).button, 'Archive the duplicate');
  assert.equal(validateWording(GovernanceKind.DonneesPersonnelles, ar).button, 'الإحاطة علمًا');
});

test('dates, tailles et pourcentages suivent la langue', () => {
  assert.equal(percent(0.87, 'en'), '87%');
  assert.equal(nu(percent(0.87)), '87 %');
  assert.equal(percent(null, 'ar'), '—');
  assert.equal(formatDate(null, 'en'), '—');
  assert.equal(formatDateTime('pas une date', 'ar'), '—');
  assert.equal(formatBytes(null), '—');
  assert.match(formatBytes(1536, 'en'), /1\.5/);
});

test('sans traducteur : français inchangé', () => {
  assert.equal(kindLabel(GovernanceKind.QuasiDoublon), 'Quasi-doublon');
  assert.equal(docName(7, null), 'Document n° 7');
  assert.equal(validateWording(GovernanceKind.Sensibilite).title, 'Appliquer le niveau de confidentialité proposé ?');
  assert.equal(analyzeResultText(response(1, 1)), '1 document mis en file, 1 document ignoré.');
  assert.equal(nu(percent(0.5)), '50 %');
});

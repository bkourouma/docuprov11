import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { pipelineCounts, pipelineMessage, plural, realPercent } from './batchPipelineLogic';

test('plural : 0 et 1 au singulier, au-delà au pluriel', () => {
  assert.equal(plural(1, 'fichier'), '1 fichier');
  assert.equal(plural(3, 'fichier'), '3 fichiers');
  assert.equal(plural(0, 'fichier'), '0 fichier');
});

test('realPercent : aucun pourcentage sans signal réel', () => {
  assert.equal(realPercent('processing', 0, 5), null);
  assert.equal(realPercent('processing', 2, undefined), null);
  assert.equal(realPercent('failed', 2, 5), null);
});

test('realPercent : ratio réel, plafonné à 99 en traitement, 100 si prêt', () => {
  assert.equal(realPercent('uploading', 1, 4), 25);
  assert.equal(realPercent('uploading', 0, 4), 0);
  assert.equal(realPercent('processing', 2, 4), 50);
  assert.equal(realPercent('processing', 4, 4), 99);
  assert.equal(realPercent('ready', 0, undefined), 100);
});

test('pipelineMessage : pas de « (s) », accords réels', () => {
  assert.equal(pipelineMessage('uploading', 0, 1, 0), 'Téléversement de 1 fichier…');
  assert.equal(pipelineMessage('uploading', 0, 3, 0), 'Téléversement de 3 fichiers…');
  assert.match(pipelineMessage('ready', 3, 3, 1), /document prêt à être indexé/);
  assert.match(pipelineMessage('ready', 3, 3, 2), /documents prêts à être indexés/);
  for (const p of ['uploading', 'processing', 'ready', 'failed'] as const) {
    assert.doesNotMatch(pipelineMessage(p, 1, 2, 2), /\(s\)/);
  }
});

test('pipelineCounts : accords réels', () => {
  assert.equal(pipelineCounts('processing', 1, 3, 0), ' / 3 fichiers traités');
  assert.equal(pipelineCounts('processing', 1, 1, 1), ' / 1 fichier traité · 1 document produit');
  assert.equal(pipelineCounts('uploading', 2, undefined, 0), ' fichiers envoyés');
});

test('phrases du lot dans la langue courante (anglais, arabe)', () => {
  const en = createTranslator('en');
  assert.equal(pipelineMessage('uploading', 0, 1, 0, en), 'Uploading 1 file…');
  assert.equal(pipelineMessage('uploading', 0, 3, 0, en), 'Uploading 3 files…');
  assert.equal(pipelineMessage('failed', 0, 3, 0, en), 'Batch processing failed.');
  assert.match(pipelineMessage('ready', 3, 3, 2, en), /documents ready to be indexed/);
  assert.equal(pipelineCounts('processing', 1, 3, 1, en), ' / 3 files processed · 1 document produced');
  assert.equal(pipelineCounts('uploading', 2, undefined, 0, en), ' files uploaded');
  const ar = createTranslator('ar');
  assert.equal(pipelineMessage('uploading', 0, 2, 0, ar), 'جارٍ رفع ملفين…');
});

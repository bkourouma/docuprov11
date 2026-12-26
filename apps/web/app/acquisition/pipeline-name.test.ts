// Lancer : cd apps/web && npx tsx --test app/acquisition/pipeline-name.test.ts
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type Pipeline = typeof import('../components/BatchPipeline').BatchPipeline;
let BatchPipeline: Pipeline;
before(async () => {
  (globalThis as { React?: unknown }).React = React;
  ({ BatchPipeline } = await import('../components/BatchPipeline'));
});

test('la barre de progression d’un lot a un nom accessible', () => {
  const html = renderToStaticMarkup(
    createElement(BatchPipeline, {
      phase: 'processing',
      processed: 1,
      documentCount: 0,
      fileCount: 3,
    }),
  );
  assert.match(html, /role="progressbar"[^>]*aria-label="Traitement du lot en cours"|aria-label="Traitement du lot en cours"[^>]*role="progressbar"/);
});

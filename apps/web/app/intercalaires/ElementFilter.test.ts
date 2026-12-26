// Lancer : cd apps/web && npx tsx --test app/intercalaires/ElementFilter.test.ts
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type Filter = typeof import('./ElementFilter').ElementFilter;
let ElementFilter: Filter;
before(async () => {
  (globalThis as { React?: unknown }).React = React;
  ({ ElementFilter } = await import('./ElementFilter'));
});

test('le filtre des éléments a un nom accessible, même une fois rempli', () => {
  for (const value of ['', 'contrat']) {
    const html = renderToStaticMarkup(createElement(ElementFilter, { value, onChange: () => {} }));
    assert.match(html, /<input[^>]*aria-label="Filtrer les éléments…"/);
  }
});

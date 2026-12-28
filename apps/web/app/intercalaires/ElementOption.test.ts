// Lancer : cd apps/web && npx tsx --test app/intercalaires/ElementOption.test.ts
import assert from 'node:assert/strict';
import { before, test } from 'node:test';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

type Option = typeof import('./ElementOption').ElementOption;
let ElementOption: Option;
before(async () => {
  (globalThis as { React?: unknown }).React = React;
  ({ ElementOption } = await import('./ElementOption'));
});

test('la case est nommée par le libellé : un seul <label> l’entoure avec son texte', () => {
  const html = renderToStaticMarkup(
    createElement(ElementOption, {
      label: 'Facture fournisseur',
      depth: 1,
      checked: false,
      onChange: () => {},
    }),
  );
  assert.equal(html.match(/<label/g)?.length, 1);
  assert.match(html, /^<label[^>]*>.*type="checkbox".*Facture fournisseur.*<\/label>$/);
  assert.match(html, /padding-inline-start:28px/);
});

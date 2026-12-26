// Droite-à-gauche : pictogramme de la marque et propriétés logiques dans les fichiers communs.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import * as React from 'react';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const here = dirname(fileURLToPath(import.meta.url));
const app = resolve(here, '..');

test('LogoIcon : le recadrage reste en LTR, le pictogramme n’est pas tronqué en arabe', async () => {
  (globalThis as { React?: unknown }).React = React;
  const { LogoIcon } = await import('./BrandMark');
  const html = renderToStaticMarkup(createElement(LogoIcon, { size: 32 }));
  assert.match(html, /<span[^>]*\sdir="ltr"/);
});

/** Fichiers d'un dossier (sans les tests) ; `deep` : sous-dossiers compris. */
function sources(dir: string, deep: boolean): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return deep ? sources(p, true) : [];
    return /\.(tsx?|css)$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

// `globals.css` et les styles de l'éditeur ont leurs exceptions commentées : hors de ce contrôle.
const PHYSICAL =
  /\b(?:margin|padding|border)(?:Left|Right)\w*\s*:|\b(?:margin|padding|border)-(?:left|right)\b|textAlign:\s*['"](?:left|right)['"]|text-align:\s*(?:left|right)\b|className=[^>\n]*[\s"'`](?:-?(?:ml|mr|pl|pr|left|right)-[\d[]|text-(?:left|right)\b)/;

test('fichiers communs : aucune propriété gauche/droite (propriétés logiques seulement)', () => {
  const files = [
    ...sources(here, false),
    ...sources(join(here, 'assistant'), true),
    ...sources(join(app, 'i18n'), false),
    ...sources(join(app, 'theme'), true),
  ];
  assert.ok(files.length > 30, 'les fichiers communs sont bien parcourus');
  const found = files.flatMap((f) =>
    readFileSync(f, 'utf8')
      .split('\n')
      .flatMap((l, i) => (PHYSICAL.test(l) ? [`${relative(app, f)}:${i + 1} ${l.trim()}`] : [])),
  );
  assert.deepEqual(found, []);
  assert.match("style={{ marginLeft: 8 }}", PHYSICAL);
  assert.match('<div className="flex ml-2">', PHYSICAL);
});

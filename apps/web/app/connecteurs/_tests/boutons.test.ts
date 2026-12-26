// Un bouton AntD sans icône anime l'apparition de sa roue d'attente ; une réponse rapide peut la
// laisser accrochée. Avec une icône, la roue la remplace sans animation.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import ts from 'typescript';

const APP = join(__dirname, '..', '..');
const SCREENS = [
  'espaces',
  'recherche-ia',
  'gouvernance',
  'connecteurs',
  'admin/organisation/ia',
  'components/espaces',
];

const sources = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? sources(join(dir, e.name))
      : e.name.endsWith('.tsx')
        ? [join(dir, e.name)]
        : [],
  );

function loadingWithoutIcon(file: string): number[] {
  const src = ts.createSourceFile(
    file,
    readFileSync(file, 'utf8'),
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const lines: number[] = [];
  const visit = (n: ts.Node) => {
    if (
      (ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) &&
      n.tagName.getText() === 'Button'
    ) {
      const names = n.attributes.properties.map((p) =>
        ts.isJsxAttribute(p) ? p.name.getText() : '',
      );
      if (names.includes('loading') && !names.includes('icon')) {
        lines.push(src.getLineAndCharacterOfPosition(n.getStart()).line + 1);
      }
    }
    ts.forEachChild(n, visit);
  };
  visit(src);
  return lines;
}

test('tout bouton à état d’attente porte une icône', () => {
  const faults = SCREENS.flatMap((s) => sources(join(APP, s))).flatMap((f) =>
    loadingWithoutIcon(f).map((line) => `${f}:${line}`),
  );
  assert.deepEqual(faults, []);
});

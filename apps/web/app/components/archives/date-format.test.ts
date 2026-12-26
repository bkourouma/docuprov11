import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const app = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');

function pages(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return pages(p);
    return p.endsWith('.tsx') ? [p] : [];
  });
}

describe('saisie des dates Docu-Archives', () => {
  it('chaque sélecteur de date affiche JJ/MM/AAAA, comme le reste de l’application', () => {
    const sources = ['archives', 'admin/archives', 'components/archives'].flatMap((d) =>
      pages(join(app, d)),
    );
    const pickers = sources.flatMap((f) =>
      readFileSync(f, 'utf8')
        .split('<DatePicker')
        .slice(1)
        .map((s) => ({ f, props: s.slice(0, s.indexOf('/>')) })),
    );
    assert.ok(pickers.length >= 2);
    for (const { f, props } of pickers) assert.match(props, /format="DD\/MM\/YYYY"/, f);
  });
});

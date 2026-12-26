import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const appDir = join(__dirname, '..', '..');

const FOLDERS = ['platform', 'accept-invitation', 'reset-password', 'confirm-email', join('admin', 'organisation')];

function tsxFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) tsxFiles(path, out);
    else if (entry.name.endsWith('.tsx')) out.push(path);
  }
  return out;
}

/** Balises ouvrantes `<Form.Item …>` : le `>` d'une expression entre accolades ne ferme pas la balise. */
function formItemTags(source: string): string[] {
  const tags: string[] = [];
  for (const match of source.matchAll(/<Form\.Item\b/g)) {
    let depth = 0;
    let end = match.index;
    for (; end < source.length; end++) {
      const c = source[end];
      if (c === '{') depth++;
      else if (c === '}') depth--;
      else if (c === '>' && depth === 0) break;
    }
    tags.push(source.slice(match.index, end + 1));
  }
  return tags;
}

const files = FOLDERS.flatMap((folder) => tsxFiles(join(appDir, folder)));

test('tout Form.Item libellé est relié à son champ (name, ou htmlFor avec un id correspondant)', () => {
  const orphans: string[] = [];
  let labelled = 0;
  for (const file of files) {
    const source = readFileSync(file, 'utf8');
    for (const tag of formItemTags(source)) {
      if (!/\blabel=/.test(tag)) continue;
      labelled++;
      if (/\bname=/.test(tag)) continue;
      const id = /\bhtmlFor="([^"]+)"/.exec(tag)?.[1];
      if (!id || !new RegExp(`\\sid="${id}"`).test(source)) {
        orphans.push(`${relative(appDir, file)} › ${/label=\{[^\n]*?\)\}/.exec(tag)?.[0] ?? tag}`);
      }
    }
  }
  assert.ok(labelled >= 8, 'les champs libellés doivent être trouvés');
  assert.deepEqual(orphans, []);
});

test('console : un tableau défilant ne peut pas élargir la page', () => {
  const unbounded = files
    .filter((file) => relative(appDir, file).startsWith('platform') && file.endsWith('page.tsx'))
    .filter((file) => {
      const source = readFileSync(file, 'utf8');
      return /<Table</.test(source) && !source.includes("gridTemplateColumns: 'minmax(0, 1fr)'");
    })
    .map((file) => relative(appDir, file));
  assert.deepEqual(unbounded, []);
});

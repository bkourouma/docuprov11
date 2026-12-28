// Garde-fous lus dans les sources (les effets React ne s’exécutent pas dans ces tests).
// Lancer : cd apps/web && npx tsx --test app/workflows/_lib/rechargements.test.ts
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8').replace(/\r\n/g, '\n');

/** Texte d’un `useCallback`, de sa déclaration à sa liste de dépendances incluse. */
function callback(source: string, name: string): string {
  const match = new RegExp(`const ${name} = useCallback\\([\\s\\S]*?\\[[^\\[\\]]*\\],?\\s*\\);`).exec(source);
  assert.ok(match, name);
  return match[0];
}

const deps = (body: string) => /\[([^[\]]*)\],?\s*\);$/.exec(body)?.[1]?.split(',').map((d) => d.trim());

test('changer de langue ne recharge ni l’éditeur ni les outils autorisés (saisie conservée)', () => {
  const editor = read('conception/_components/editor/EditorView.tsx');
  const tools = read('conception/_components/tools/ToolGrantsView.tsx');
  for (const body of [callback(editor, 'adopt'), callback(editor, 'loadAll'), callback(tools, 'loadAll')]) {
    assert.equal(deps(body)?.includes('t'), false);
  }
});

test('boîte : un chargement qui en remplace un autre éteint son indicateur', () => {
  const page = read('boite/page.tsx');
  assert.match(callback(page, 'loadInitial'), /setRefreshing\(false\);\n\s*setLoadingMore\(false\);/);
  assert.match(callback(page, 'refresh'), /setLoadingMore\(false\);/);
  assert.match(page, /setLoadingMore\(true\);\n\s*setRefreshing\(false\);/);
});

test('liste de conception : une réponse périmée est ignorée', () => {
  const load = callback(read('conception/_components/editor/DefinitionsList.tsx'), 'load');
  assert.match(load, /if \(seq !== loadSeq\.current\) return;\n\s*setItems/);
});

test('boîte : après un refus, la clôture attend la version de ligne relue', () => {
  const source = read('boite/_components/InboxDrawer.tsx');
  assert.match(source, /setRereading\(true\);\n\s+setReloadKey/);
  assert.match(source, /setDetail\(d\);\n\s+setDetailError\(null\);\n\s+setRereading\(false\);/);
  assert.match(source, /completeBlocked = rowVersion === null \|\| rereading/);
  assert.match(source, /disabled=\{busy \|\| rereading\}/);
  // Prise en charge réussie : même attente, rejet compris.
  assert.match(source, /run\(actions\.onClaim, setActionError, true\)/);
  assert.match(source, /disabled=\{busy \|\| rereading\} onClick=\{\(\) => setModal\('reject'\)\}/);
});

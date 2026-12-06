// Découverte automatique des tests : trouve tous les `*.test.ts` sous app/ et lance `tsx --test`.
// Usage : `pnpm test` (découverte) ou `pnpm test -- app/lib/foo.test.ts [autre.test.ts]` (remplace la découverte).
import { readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, relative, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const webDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const IGNORED_DIRS = new Set(['node_modules', '.next', 'dist']);

/**
 * Fichiers de test découverts mais volontairement exclus (échec ou blocage constaté, non corrigé ici).
 * @type {{ path: string, reason: string }[]}
 */
const EXCLUDED = [];

function walk(dir, out) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!IGNORED_DIRS.has(entry.name)) walk(join(dir, entry.name), out);
    } else if (entry.isFile() && entry.name.endsWith('.test.ts')) {
      out.push(relative(webDir, join(dir, entry.name)).split('\\').join('/'));
    }
  }
}

const args = process.argv.slice(2).filter((a) => a !== '--');
let files;
if (args.length > 0) {
  files = args;
  console.log(`[run-tests] ${files.length} fichier(s) demandé(s) explicitement (découverte ignorée)`);
} else {
  const found = [];
  walk(join(webDir, 'app'), found);
  const excluded = new Set(EXCLUDED.map((e) => e.path));
  files = found.filter((f) => !excluded.has(f)).sort();
  console.log(`[run-tests] ${found.length} fichier(s) découvert(s), ${found.length - files.length} exclu(s)`);
}

// tsx est lancé via node + son CLI JS : fonctionne pareil sous Windows, Linux et Docker.
const require = createRequire(join(webDir, 'package.json'));
const tsxCli = require.resolve('tsx/cli');

const res = spawnSync(process.execPath, [tsxCli, '--test', ...files], { cwd: webDir, stdio: 'inherit' });
if (res.error) {
  console.error(`[run-tests] échec du lancement : ${res.error.message}`);
  process.exit(1);
}
process.exit(res.status ?? 1);

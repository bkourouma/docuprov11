import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { zones } from '../../i18n/messages';
import tenantAdmin from '../../i18n/messages/tenant-admin';
import { TENANT_ADMIN_ERROR_TEXTS } from '../../lib/tenant-admin-api';
import { AI_MODE_HELP, AI_MODE_LABELS } from './ia/ai-logic';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', '..');

/** Fichiers de cette tâche dont les chaînes visibles passent par `t()` / `tn()`. */
const FILES = [
  'admin/organisation/page.tsx',
  'admin/organisation/profile-logic.ts',
  'admin/organisation/cles-agent/page.tsx',
  'admin/organisation/cles-agent/scan-keys-logic.ts',
  'admin/organisation/ia/page.tsx',
  'admin/organisation/ia/ai-logic.ts',
  'lib/tenant-admin-api.ts',
];

const unescape = (s: string) => s.replace(/\\'/g, "'").replace(/\\"/g, '"');
const STR = String.raw`(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")`;

function keysOf(source: string): string[] {
  const keys: string[] = [];
  // t( 'clé' ) ; une clé sur la ligne suivante est admise (`t(\n 'clé',`).
  const t = new RegExp(String.raw`\bt\(\s*` + STR, 'g');
  for (const m of source.matchAll(t)) keys.push(unescape(m[1] ?? m[2] ?? ''));
  // tn(n, 'singulier', 'pluriel') : la clé du dictionnaire est la forme plurielle.
  const tn = new RegExp(String.raw`\btn\([^,]+,\s*` + STR + String.raw`\s*,\s*` + STR, 'g');
  for (const m of source.matchAll(tn)) keys.push(unescape(m[3] ?? m[4] ?? ''));
  return keys;
}

const present = (key: string) =>
  Object.values(zones).some((z) => Object.prototype.hasOwnProperty.call(z, key));

test('toutes les clés t()/tn() des fichiers de la tâche sont traduites (en, es, ar)', () => {
  const missing: string[] = [];
  for (const f of FILES) {
    for (const key of keysOf(readFileSync(join(app, f), 'utf8'))) {
      if (!present(key)) missing.push(`${f} › ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('textes dynamiques (erreurs par code, modes IA) présents dans le dictionnaire', () => {
  const dynamic = [
    ...Object.values(TENANT_ADMIN_ERROR_TEXTS),
    ...Object.values(AI_MODE_LABELS),
    ...Object.values(AI_MODE_HELP),
  ];
  const missing = dynamic.filter((k) => !present(k));
  assert.deepEqual(missing, []);
});

test('la zone tenant-admin est complète : en, es, ar non vides', () => {
  assert.ok(Object.keys(tenantAdmin).length > 0);
  for (const [key, value] of Object.entries(tenantAdmin as Record<string, Record<string, unknown>>)) {
    for (const locale of ['en', 'es', 'ar']) {
      const v = value[locale];
      const text = typeof v === 'string' ? v : v && typeof v === 'object' ? JSON.stringify(v) : '';
      assert.ok(text.trim() !== '', `${key} › ${locale}`);
    }
  }
});

test('le texte du refus de nom reste générique dans toutes les langues', () => {
  const generic = TENANT_ADMIN_ERROR_TEXTS.NAME_UNAVAILABLE ?? '';
  assert.ok(generic !== '');
  assert.ok(!/autre (organisation|tenant)|déjà (utilisé|pris|porté)/i.test(generic));
  const entry = (tenantAdmin as unknown as Record<string, { en: string }>)[generic];
  assert.ok(entry?.en && !/other organi|another organi|already|taken/i.test(entry.en));
});

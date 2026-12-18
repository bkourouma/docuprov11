import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { zones } from '../../i18n/messages';
import { INVITATION_ERROR_TEXTS } from '../../lib/invitations-admin';
import { USER_ERROR_TEXTS } from '../../lib/users-admin';
import { SYSTEM_TYPE_REFUSAL } from '../courriers/types-imputation/system-types';
import tenantUsers from '../../i18n/messages/tenant-users';

const here = dirname(fileURLToPath(import.meta.url));
const app = join(here, '..', '..');

/** Fichiers de cette tâche dont les chaînes visibles passent par `t()` / `tn()`. */
const FILES = [
  'admin/users/UsersPanel.tsx',
  'admin/users/InvitationsPanel.tsx',
  'admin/users/page.tsx',
  'admin/users/user-form.ts',
  'lib/users-admin.ts',
  'lib/invitations-admin.ts',
  'admin/courriers/types-imputation/page.tsx',
  'components/notification-display.ts',
];

const unescape = (s: string) => s.replace(/\\'/g, "'").replace(/\\"/g, '"');
const STR = String.raw`(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")`;

function keysOf(source: string): string[] {
  const keys: string[] = [];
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

test('textes d’erreur par code et clés dynamiques présents dans la zone tenant-users', () => {
  const dynamic = [
    ...Object.values(USER_ERROR_TEXTS),
    ...Object.values(INVITATION_ERROR_TEXTS),
    SYSTEM_TYPE_REFUSAL,
    'En attente', 'Acceptée', 'Révoquée', 'Expirée',
    'Des traitements de workflow en retard ont été repris après la réactivation de votre organisation.',
  ];
  const missing = dynamic.filter((k) => !Object.prototype.hasOwnProperty.call(tenantUsers, k));
  assert.deepEqual(missing, []);
});

test('la zone est complète : en, es, ar non vides', () => {
  for (const [key, entry] of Object.entries(tenantUsers)) {
    for (const loc of ['en', 'es', 'ar'] as const) {
      const v = (entry as Record<string, unknown>)[loc];
      const text = typeof v === 'string' ? v : (v as { other?: string })?.other;
      assert.ok(text && text.trim(), `${key} (${loc})`);
    }
  }
});

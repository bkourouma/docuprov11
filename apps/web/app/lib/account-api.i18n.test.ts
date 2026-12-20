import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { createTranslator } from '../i18n/translate';
import type { TranslationValue } from '../i18n/types';
import tenantPublic from '../i18n/messages/tenant-public';
import {
  EMAIL_LINK_UNUSABLE_MESSAGE,
  INVITATION_ERROR_KEYS,
  LINK_UNUSABLE_MESSAGE,
  RESET_LINK_UNUSABLE_MESSAGE,
} from './account-api';

const appDir = join(dirname(fileURLToPath(import.meta.url)), '..');

/** Fichiers de la zone : écrans, logique, composants et client d'API. */
const FILES = [
  'accept-invitation/page.tsx',
  'accept-invitation/accept-invitation-logic.ts',
  'reset-password/page.tsx',
  'reset-password/reset-password-logic.ts',
  'confirm-email/page.tsx',
  'confirm-email/confirm-email-logic.ts',
  'profil/page.tsx',
  'profil/IdentityBlock.tsx',
  'profil/EmailProofBlock.tsx',
  'profil/profil-logic.ts',
  'components/PublicShell.tsx',
  'lib/account-api.ts',
];

/** Clés françaises des appels `t('…')` d'un source (littéraux simples ou doubles). */
function keysOf(source: string): string[] {
  const out: string[] = [];
  const re = /\bt\(\s*(?:'((?:\\.|[^'\\])*)'|"((?:\\.|[^"\\])*)")/g;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    out.push((m[1] ?? m[2] ?? '').replace(/\\(.)/g, '$1'));
  }
  return out;
}

const constants = [
  ...Object.values(INVITATION_ERROR_KEYS),
  LINK_UNUSABLE_MESSAGE,
  RESET_LINK_UNUSABLE_MESSAGE,
  EMAIL_LINK_UNUSABLE_MESSAGE,
];

test('toutes les clés t() de la zone tenant-public sont traduites en en, es et ar', () => {
  const keys = new Set<string>(constants);
  for (const file of FILES) for (const k of keysOf(readFileSync(join(appDir, file), 'utf8'))) keys.add(k);
  assert.ok(keys.size > 40, 'le balayage doit trouver les clés');
  const missing: string[] = [];
  for (const locale of ['en', 'es', 'ar'] as const) {
    const { t } = createTranslator(locale);
    for (const key of keys) if (t(key) === key && !(key in tenantPublic)) missing.push(`${locale} › ${key}`);
  }
  assert.deepEqual(missing, []);
});

test('la zone tenant-public : aucune traduction vide', () => {
  for (const [key, entry] of Object.entries(tenantPublic)) {
    for (const locale of ['en', 'es', 'ar'] as const) {
      const v = entry[locale] as TranslationValue;
      const text = typeof v === 'string' ? v : v.other;
      assert.ok(text.trim() !== '', `${locale} › ${key}`);
    }
  }
});

test('messages d’invitation traduits (anglais, arabe)', () => {
  const en = createTranslator('en');
  const ar = createTranslator('ar');
  assert.equal(en.t(LINK_UNUSABLE_MESSAGE), 'This link is no longer valid. Ask your administrator for a new one.');
  assert.ok(/[\u0600-\u06FF]/.test(ar.t(LINK_UNUSABLE_MESSAGE)));
});

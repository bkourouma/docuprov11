import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { createTranslator, variablesOf } from '../../i18n/translate';
import { LOCALES } from '../../i18n/config';
import { messages } from '../../i18n/messages';
import platformConsole from '../../i18n/messages/platform-console';
import {
  CONSOLE_NAV,
  ISSUE_FIELD_KEYS,
  PLATFORM_ERROR_KEYS,
  attentionKeys,
  emptyCreateForm,
  suspensionActionKey,
  tenantStatusMark,
  validateCreateForm,
  validateIdentityForm,
  validateInviteForm,
  validateLogin,
  validateReason,
  validateSupportConsent,
  identityFormOf,
  issueLines,
} from './platform-logic';

const appDir = join(__dirname, '..', '..');
const platformDir = join(appDir, 'platform');

/** Fichiers de T4a : la coque, la liste, la fiche, l'ouverture et leurs composants (pas T4b). */
const RESERVED_FOR_T4B = ['operators', 'connector-roots', 'audit'];

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    const rel = relative(platformDir, path).split('\\').join('/');
    if (statSync(path).isDirectory()) {
      const top = rel.split('/')[0]!;
      if (RESERVED_FOR_T4B.includes(top) || rel === 'tenants/[tenantId]/ai') continue;
      sources(path, out);
    } else if (/\.tsx?$/.test(name) && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

const PATTERNS = [
  /\bt\(\s*'((?:[^'\\]|\\.)*)'/g,
  /\bokText:\s*'((?:[^'\\]|\\.)*)'/g,
  /\bfallback="([^"]*)"/g,
  /\bnotify\.\w+\([^,)]+,\s*'((?:[^'\\]|\\.)*)'/g,
];

function usedKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of sources(platformDir)) {
    const text = readFileSync(file, 'utf8');
    for (const re of PATTERNS) for (const m of text.matchAll(re)) keys.add(m[1]!.replace(/\\'/g, "'"));
  }
  return keys;
}

/** Clés produites par la logique (messages d'erreur, libellés) sans passer par un `t('…')` littéral. */
function logicKeys(): Set<string> {
  const keys = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === 'string' && v !== '') keys.add(v);
  };
  Object.values(PLATFORM_ERROR_KEYS).forEach(add);
  Object.values(ISSUE_FIELD_KEYS).forEach(add);
  CONSOLE_NAV.forEach((i) => add(i.label));
  for (const status of ['active', 'suspended']) add(tenantStatusMark(status).label);
  for (const action of ['suspend', 'reactivate']) add(suspensionActionKey(action));
  attentionKeys({ noLoginableAdmin: true, neverUsed: true }).forEach(add);
  for (const raw of ['', 'ab', 'x'.repeat(1001)]) add(validateReason(raw).error);
  for (const raw of ['', 'x'.repeat(301)]) add(validateSupportConsent(raw).error);
  for (const login of ['', 'a'.repeat(101), 'a b c', 'x@y']) add(validateLogin(login));
  const bad = {
    ...emptyCreateForm(),
    name: 'a',
    slug: '-x-',
    legalName: 'x'.repeat(301),
    contactEmail: 'pas-un-mail',
    contactPhone: 'x'.repeat(61),
    address: 'x'.repeat(501),
    country: 'GUINEE',
    timeZone: 'Nulle/Part',
    adminName: 'x'.repeat(102),
    adminEmail: 'pas-un-mail',
  };
  Object.values(validateCreateForm(bad)).forEach(add);
  Object.values(validateCreateForm({ ...bad, name: 'x'.repeat(201), slug: '', adminName: '', adminEmail: '' })).forEach(add);
  Object.values(validateCreateForm({ ...bad, adminMode: 'direct', adminLogin: '', adminFirstName: '', adminLastName: '' })).forEach(add);
  Object.values(
    validateCreateForm({ ...bad, adminMode: 'direct', adminFirstName: 'x'.repeat(51), adminLastName: 'x'.repeat(51) }),
  ).forEach(add);
  const identity = identityFormOf({
    tenantId: 1,
    name: 'a',
    slug: 'a',
    legalName: null,
    logoFileName: null,
    contactEmail: null,
    contactPhone: null,
    address: null,
    country: null,
    locale: 'fr',
    timeZone: 'Nulle/Part',
    status: 'active',
    createdAt: '',
    lastActivityAt: null,
  });
  Object.values(validateIdentityForm({ ...identity, contactEmail: 'x', country: 'GUINEE' })).forEach(add);
  Object.values(validateInviteForm({ email: '', name: 'x'.repeat(102), supportConsentRef: '' }, 'support')).forEach(add);
  Object.values(validateInviteForm({ email: 'x', name: '', supportConsentRef: '' }, 'first')).forEach(add);
  return keys;
}

const OWN = platformConsole as Record<string, Record<string, unknown>>;

test('zone platform-console : chaque entrée est traduite en en, es, ar, variables identiques', () => {
  for (const [key, entry] of Object.entries(OWN)) {
    for (const locale of LOCALES.filter((l) => l !== 'fr')) {
      const value = entry[locale];
      const text = typeof value === 'string' ? value : (value as { other?: string } | undefined)?.other;
      assert.ok(typeof text === 'string' && text.trim() !== '', `« ${key} » : traduction ${locale} absente`);
      assert.deepEqual(variablesOf(text!), variablesOf(key), `« ${key} » : variables différentes en ${locale}`);
    }
  }
});

test('toutes les clés de la console T4a sont traduites en en, es, ar (zone ou libellé commun)', () => {
  const keys = new Set([...usedKeys(), ...logicKeys()]);
  assert.ok(keys.size > 100, 'les clés doivent être trouvées');
  const missing: string[] = [];
  for (const key of keys) {
    for (const locale of ['en', 'es', 'ar'] as const) {
      const entry = (messages as Record<string, Record<string, unknown> | undefined>)[key];
      const value = entry?.[locale];
      const text = typeof value === 'string' ? value : (value as { other?: string } | undefined)?.other;
      if (!text || text.trim() === '') missing.push(`${locale} : ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('toutes les clés propres à la console sont dans sa zone ; la zone ne garde pas de clé inutilisée', () => {
  const keys = new Set([...usedKeys(), ...logicKeys()]);
  const unused = Object.keys(OWN).filter((k) => !keys.has(k));
  assert.deepEqual(unused, []);
});

test('rendu : un refus traduit en espagnol et en arabe', () => {
  const e = new ApiError(409, {
    message: 'x',
    code: 'TENANT_SLUG_TAKEN',
    issues: [{ field: 'slug', code: 'TENANT_SLUG_TAKEN' }],
  });
  assert.equal(
    issueLines(e, createTranslator('es').t)[0],
    'Identificador corto: Ya existe una organización con este identificador corto.',
  );
  assert.equal(issueLines(e, createTranslator('ar').t)[0], 'المعرّف المختصر: توجد مؤسسة بهذا المعرّف المختصر بالفعل.');
});

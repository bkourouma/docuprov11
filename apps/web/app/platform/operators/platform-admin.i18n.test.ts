import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { ApiError } from '../../lib/api';
import { LOCALES } from '../../i18n/config';
import { messages } from '../../i18n/messages';
import platformAdmin from '../../i18n/messages/platform-admin';
import { createTranslator, variablesOf } from '../../i18n/translate';
import { AUDIT_ACTION_MAX } from '../../lib/platform-ops-api';
import { OBJECT_KEYS, validateAuditFilters } from '../audit/audit-logic';
import { ROOT_ERRORS, ROOT_FOLDER_HELP, rootKindLabel, validateRootForm } from '../connector-roots/connector-roots-logic';
import { validateAiForm, type AiForm } from '../tenants/[tenantId]/ai/ai-logic';
import { OPS_ERROR_KEYS, OPS_ISSUE_FIELD_KEYS, opsErrorText, opsIssueLines } from './ops-errors';
import {
  LAST_OPERATOR_REASON,
  operatorStateMark,
  validateOperatorForm,
  type OperatorState,
} from './operators-logic';

const platformDir = join(__dirname, '..');

/** Fichiers de T4b : écrans du volet exploitation et leurs composants. */
function ownSources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      ownSources(path, out);
      continue;
    }
    if (!/\.tsx?$/.test(name) || name.endsWith('.test.ts')) continue;
    const norm = path.split('\\').join('/');
    const inOwnDir = /\/platform\/(operators|connector-roots|audit)\//.test(norm) || /\/platform\/tenants\/\[tenantId\]\/ai\//.test(norm);
    const ownComponent = /\/platform\/_components\/(Operators|ConnectorRoots|Audit|OperatorAi)[A-Za-z]*\.tsx$/.test(norm);
    if (inOwnDir || ownComponent) out.push(path);
  }
  return out;
}

const PATTERNS = [
  /\bt\(\s*'((?:[^'\\]|\\.)*)'/g,
  /\bokText:\s*'((?:[^'\\]|\\.)*)'/g,
  /\bfallback="([^"]*)"/g,
];

/** Clé telle qu'écrite dans le code source : séquences d'échappement `\\` et `\'` résolues. */
const unescape = (raw: string): string => raw.replace(/\\(['\\])/g, '$1');

function usedKeys(): Set<string> {
  const keys = new Set<string>();
  for (const file of ownSources(platformDir)) {
    const text = readFileSync(file, 'utf8');
    for (const re of PATTERNS) for (const m of text.matchAll(re)) keys.add(unescape(m[1]!));
  }
  return keys;
}

const baseAi: AiForm = {
  provider: '',
  model: '',
  embeddingModel: '',
  endpoint: '',
  apiKeyRef: '',
  autoApplyThreshold: '',
  timeoutSeconds: '30',
};

/** Clés produites par la logique (messages d'erreur, libellés) sans `t('…')` littéral. */
function logicKeys(): Set<string> {
  const keys = new Set<string>();
  const add = (v: unknown) => {
    if (typeof v === 'string' && v !== '') keys.add(v);
  };
  Object.values(OPS_ERROR_KEYS).forEach(add);
  Object.values(OBJECT_KEYS).forEach(add);
  Object.values(OPS_ISSUE_FIELD_KEYS).forEach(add);
  Object.values(ROOT_ERRORS).forEach(add);
  add(ROOT_FOLDER_HELP);
  add(LAST_OPERATOR_REASON);
  for (const state of ['active', 'removed', 'disabled'] as OperatorState[]) add(operatorStateMark(state).label);
  for (const kind of ['folder', 'host']) add(rootKindLabel(kind));

  const badOperator = { login: 'a b', firstName: 'x'.repeat(51), lastName: 'x'.repeat(51), password: 'court' };
  Object.values(validateOperatorForm(badOperator)).forEach(add);
  Object.values(validateOperatorForm({ login: '', firstName: '', lastName: '', password: 'x'.repeat(73) })).forEach(add);
  Object.values(validateOperatorForm({ login: 'a@b', firstName: '', lastName: '', password: '' })).forEach(add);
  Object.values(validateOperatorForm({ login: 'x'.repeat(101), firstName: '', lastName: '', password: '' })).forEach(add);
  Object.values(validateOperatorForm({ login: 'ab', firstName: '', lastName: '', password: '' })).forEach(add);

  Object.values(validateRootForm({ tenantId: 'x', kind: 'folder', value: 'relatif', label: 'x'.repeat(201) })).forEach(add);
  Object.values(validateAuditFilters({ tenantId: '0', actorAccountId: 'x', action: 'x'.repeat(AUDIT_ACTION_MAX + 1) })).forEach(add);
  Object.values(
    validateAiForm({
      provider: 'x'.repeat(51),
      model: 'x'.repeat(201),
      embeddingModel: 'x'.repeat(201),
      endpoint: 'ftp://hote',
      apiKeyRef: 'sk-pas-une-reference',
      autoApplyThreshold: '2',
      timeoutSeconds: '0',
    }),
  ).forEach(add);
  Object.values(validateAiForm({ ...baseAi, endpoint: `https://${'a'.repeat(500)}.fr` })).forEach(add);
  return keys;
}

const OWN = platformAdmin as Record<string, Record<string, unknown>>;
const textOf = (value: unknown): string | undefined =>
  typeof value === 'string' ? value : (value as { other?: string } | undefined)?.other;

test('zone platform-admin : chaque entrée est traduite en en, es, ar, variables identiques', () => {
  for (const [key, entry] of Object.entries(OWN)) {
    for (const locale of LOCALES.filter((l) => l !== 'fr')) {
      const text = textOf(entry[locale]);
      assert.ok(typeof text === 'string' && text.trim() !== '', `« ${key} » : traduction ${locale} absente`);
      assert.deepEqual(variablesOf(text!), variablesOf(key), `« ${key} » : variables différentes en ${locale}`);
    }
  }
});

test('toutes les clés des écrans du volet exploitation sont traduites en en, es, ar', () => {
  const keys = new Set([...usedKeys(), ...logicKeys()]);
  assert.ok(keys.size > 60, 'les clés doivent être trouvées');
  const missing: string[] = [];
  for (const key of keys) {
    for (const locale of ['en', 'es', 'ar'] as const) {
      const entry = (messages as Record<string, Record<string, unknown> | undefined>)[key];
      const text = textOf(entry?.[locale]);
      if (!text || text.trim() === '') missing.push(`${locale} : ${key}`);
    }
  }
  assert.deepEqual(missing, []);
});

test('la zone ne garde pas de clé inutilisée', () => {
  const keys = new Set([...usedKeys(), ...logicKeys()]);
  assert.deepEqual(
    Object.keys(OWN).filter((k) => !keys.has(k)),
    [],
  );
});

test('rendu : un refus par code, traduit en espagnol et en arabe', () => {
  const e = new ApiError(409, {
    message: 'Impossible',
    code: 'LAST_OPERATOR',
  });
  assert.equal(opsErrorText(e, createTranslator('es').t), 'Imposible: no quedaría ningún operador activo.');
  assert.equal(opsErrorText(e, createTranslator('ar').t), 'غير ممكن: لن يبقى أي مشغّل نشط.');
  const taken = new ApiError(409, {
    message: 'x',
    code: 'OPERATOR_LOGIN_TAKEN',
    issues: [{ field: 'login', code: 'OPERATOR_LOGIN_TAKEN' }],
  });
  assert.deepEqual(opsIssueLines(taken, createTranslator('en').t), ['Username: This identifier is already in use.']);
});

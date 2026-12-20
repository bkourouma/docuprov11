import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { OperatorAiSettings } from '../../../../lib/platform-ops-api';
import {
  OPERATOR_AI_FIELDS,
  aiFormOf,
  buildAiBody,
  isApiKeyRef,
  isValidEndpoint,
  parseThreshold,
  parseTimeout,
  validateAiForm,
  type AiForm,
} from './ai-logic';

const view = (over: Record<string, unknown> = {}): OperatorAiSettings =>
  ({
    tenantId: 5,
    provider: 'openai',
    model: 'gpt-x',
    embeddingModel: 'emb-x',
    embeddingDimension: 1024,
    endpoint: 'https://api.exemple.test/v1',
    apiKeyRef: 'OPENAI_API_KEY',
    autoApplyThreshold: 0.8,
    timeoutSeconds: 60,
    updatedAt: null,
    operatorConfigured: true,
    // Le serveur renvoie aussi ces champs, réservés au tenant : ils ne doivent jamais ressortir.
    mode: 2,
    maskingEnabled: true,
    ...over,
  }) as unknown as OperatorAiSettings;

test('formulaire initial : champs de l’exploitant seulement', () => {
  const { form, apiKeyRefHidden } = aiFormOf(view());
  assert.deepEqual(Object.keys(form).sort(), [...OPERATOR_AI_FIELDS].sort());
  assert.equal(form.apiKeyRef, 'OPENAI_API_KEY');
  assert.equal(form.autoApplyThreshold, '0.8');
  assert.equal(form.timeoutSeconds, '60');
  assert.equal(apiKeyRefHidden, false);
  assert.ok(!('mode' in form) && !('maskingEnabled' in form));
});

test('garde : le corps émis ne contient jamais mode ni masquage', () => {
  const state = aiFormOf(view());
  const body = buildAiBody(state.form, state.apiKeyRefHidden)!;
  assert.ok(body);
  for (const key of Object.keys(body)) assert.ok((OPERATOR_AI_FIELDS as readonly string[]).includes(key), key);
  assert.ok(!('mode' in body) && !('maskingEnabled' in body) && !('embeddingDimension' in body));
  // Même si un champ parasite se glisse dans l'état, la liste fermée de champs l'écarte.
  const polluted = { ...state.form, mode: '1', maskingEnabled: 'true' } as unknown as AiForm;
  const out = buildAiBody(polluted, false)!;
  assert.ok(!('mode' in out) && !('maskingEnabled' in out));
  assert.ok(!JSON.stringify(out).includes('maskingEnabled'));
});

test('corps : champs vides -> null, seuil et délai numériques', () => {
  const body = buildAiBody(
    { provider: ' ', model: '', embeddingModel: '', endpoint: '', apiKeyRef: '', autoApplyThreshold: '', timeoutSeconds: '30' },
    false,
  );
  assert.deepEqual(body, {
    provider: null,
    model: null,
    embeddingModel: null,
    endpoint: null,
    autoApplyThreshold: null,
    timeoutSeconds: 30,
    apiKeyRef: null,
  });
  const filled = buildAiBody(aiFormOf(view()).form, false)!;
  assert.equal(filled.autoApplyThreshold, 0.8);
  assert.equal(filled.timeoutSeconds, 60);
  assert.equal(filled.endpoint, 'https://api.exemple.test/v1');
});

test('référence de clé masquée par le serveur : jamais ré-affichée ni renvoyée sans saisie', () => {
  const state = aiFormOf(view({ apiKeyRef: '••••••••' }));
  assert.equal(state.apiKeyRefHidden, true);
  assert.equal(state.form.apiKeyRef, '');
  const untouched = buildAiBody(state.form, true)!;
  assert.ok(!('apiKeyRef' in untouched));
  const replaced = buildAiBody({ ...state.form, apiKeyRef: 'GED_AI_PROD' }, true)!;
  assert.equal(replaced.apiKeyRef, 'GED_AI_PROD');
  // Sans référence enregistrée, un champ vide efface (null).
  const none = aiFormOf(view({ apiKeyRef: null }));
  assert.equal(none.apiKeyRefHidden, false);
  assert.equal(buildAiBody(none.form, false)!.apiKeyRef, null);
});

test('référence de clé : nom de variable de la liste blanche, jamais une clé', () => {
  for (const ok of ['OPENAI_API_KEY', 'GED_AI_PROD', 'GED_AI_X1']) assert.equal(isApiKeyRef(ok), true, ok);
  for (const bad of ['sk-abcdef1234567890', 'openai_api_key', 'GED_AI_', 'PATH', 'GED_AI_a', ' OPENAI_API_KEY']) {
    assert.equal(isApiKeyRef(bad), false, bad);
  }
  const errors = validateAiForm({ ...aiFormOf(view()).form, apiKeyRef: 'sk-abcdef1234567890' });
  assert.ok(errors.apiKeyRef);
  assert.equal(buildAiBody({ ...aiFormOf(view()).form, apiKeyRef: 'sk-abcdef1234567890' }, false), null);
});

test('point d’accès : http ou https sans identifiants', () => {
  assert.equal(isValidEndpoint(''), true);
  assert.equal(isValidEndpoint('https://api.exemple.test/v1'), true);
  assert.equal(isValidEndpoint('http://localhost:11434'), true);
  for (const bad of ['ftp://hote', 'hote', 'https://u:p@hote', 'https://u@hote', 'javascript:alert(1)']) {
    assert.equal(isValidEndpoint(bad), false, bad);
  }
});

test('seuil et délai : bornes du serveur', () => {
  assert.equal(parseThreshold(''), null);
  assert.equal(parseThreshold('0'), 0);
  assert.equal(parseThreshold('1'), 1);
  assert.equal(parseThreshold('0,75'), 0.75);
  for (const bad of ['1.01', '-0.1', 'abc', '0.5.1', '1e-1']) assert.equal(parseThreshold(bad), undefined, bad);
  assert.equal(parseTimeout('1'), 1);
  assert.equal(parseTimeout('600'), 600);
  for (const bad of ['', '0', '601', '1.5', '-5', 'x', '99999']) assert.equal(parseTimeout(bad), undefined, bad);
});

test('validation : longueurs maximales', () => {
  const base = aiFormOf(view()).form;
  assert.deepEqual(validateAiForm(base), {});
  const errors = validateAiForm({
    ...base,
    provider: 'x'.repeat(51),
    model: 'x'.repeat(201),
    embeddingModel: 'x'.repeat(201),
    endpoint: `https://${'a'.repeat(500)}.fr`,
  });
  assert.deepEqual(Object.keys(errors).sort(), ['embeddingModel', 'endpoint', 'model', 'provider']);
});

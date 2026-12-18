import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { SemanticApiError, errorMessage } from './semantic-api';

test('messages d’erreur traduits en anglais puis en arabe', () => {
  const en = createTranslator('en').t;
  assert.equal(errorMessage(new SemanticApiError('forbidden'), en), 'You do not have access to AI search.');
  assert.equal(
    errorMessage(new SemanticApiError('rate_limited', 12), en),
    'Too many requests in a short time. Try again in 12 s.',
  );
  assert.equal(
    errorMessage(new SemanticApiError('rate_limited'), en),
    'Too many requests in a short time. Try again in a few moments.',
  );
  assert.equal(errorMessage(new SemanticApiError('unavailable'), en), 'The AI service is temporarily unavailable.');
  assert.equal(errorMessage(new SemanticApiError('generic'), en), 'An error occurred. Try again in a moment.');
  const ar = createTranslator('ar').t;
  assert.equal(errorMessage(new SemanticApiError('rate_limited', 12), ar), 'طلبات كثيرة في وقت قصير. أعد المحاولة بعد 12 ث.');
  assert.equal(errorMessage(new SemanticApiError('invalid'), ar), 'تعذّرت معالجة سؤالك. أعد صياغته وحاول مرة أخرى.');
});

test('sans traducteur : français inchangé', () => {
  assert.equal(
    errorMessage(new SemanticApiError('rate_limited', 5)),
    'Trop de demandes en peu de temps. Réessayez dans 5 s.',
  );
  assert.equal(errorMessage(new SemanticApiError('forbidden')), 'Vous n’avez pas accès à la recherche IA.');
});

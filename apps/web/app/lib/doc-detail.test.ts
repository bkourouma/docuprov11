import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ApiError } from './api';
import { classifyDetailError } from './doc-detail';

test('classifyDetailError : 404 introuvable, 403 refusé, le reste est une panne', () => {
  assert.equal(classifyDetailError(new ApiError(404)), 'not-found');
  assert.equal(classifyDetailError(new ApiError(403)), 'forbidden');
  assert.equal(classifyDetailError(new ApiError(500)), 'failed');
  assert.equal(classifyDetailError(new ApiError(0)), 'failed');
  assert.equal(classifyDetailError(new Error('404 Not Found')), 'failed');
  assert.equal(classifyDetailError(undefined), 'failed');
});

test('classifyDetailError : le texte du message ne décide jamais', () => {
  assert.equal(
    classifyDetailError(new ApiError(500, { message: 'Document introuvable.' })),
    'failed',
  );
  assert.equal(
    classifyDetailError(new ApiError(404, { message: 'Erreur interne.' })),
    'not-found',
  );
});

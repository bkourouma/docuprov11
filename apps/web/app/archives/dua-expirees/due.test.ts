import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { ApiError, errorMessage } from '../../lib/api';
import { dueSelection, isDuaDue, PURGE_REFUSED_MESSAGE, purgeFailure } from './due';

const now = new Date('2026-12-26T23:30:00Z');

test('isDuaDue : le jour même (UTC) est échu, le lendemain ne l’est pas', () => {
  assert.equal(isDuaDue('2026-12-25', now), true);
  assert.equal(isDuaDue('2026-12-26', now), true);
  assert.equal(isDuaDue('2026-12-27', now), false);
  assert.equal(isDuaDue(null, now), false);
});

test('dueSelection : écarte les lignes non échues et celles qui ne sont plus affichées', () => {
  const rows = [
    { documentId: 1, usefulnessLifespan: '2026-01-01' },
    { documentId: 2, usefulnessLifespan: '2027-01-01' },
    { documentId: 3, usefulnessLifespan: null },
  ];
  assert.deepEqual(dueSelection([1, 2, 3, 9], rows, now), [1]);
});

test('purgeFailure : le message français du serveur est affiché tel quel', () => {
  const e = new ApiError(409, {
    message: 'Document(s) dont la DUA n’est pas échue : A. Aucun document n’a été épuré.',
  });
  assert.equal(purgeFailure(e), e);
  assert.match(errorMessage(purgeFailure(e)), /pas échue : A\./);
});

test('purgeFailure : message non affichable, la raison est redite dans la langue', () => {
  const e = new ApiError(409, { message: 'x'.repeat(400) });
  for (const locale of ['fr', 'en', 'es', 'ar'] as const) {
    const { t } = createTranslator(locale);
    assert.equal(errorMessage(purgeFailure(e), undefined, t), t(PURGE_REFUSED_MESSAGE));
  }
});

test('purgeFailure : les autres erreurs passent', () => {
  const e = new ApiError(403, {});
  assert.equal(purgeFailure(e), e);
});

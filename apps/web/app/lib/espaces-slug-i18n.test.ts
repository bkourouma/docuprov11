import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../i18n/translate';
import { slugCollisionMessage, validateSlug as validateSlugT } from './espaces-logic';

test('messages d’adresse traduits en anglais puis en arabe', () => {
  const en = createTranslator('en').t;
  assert.equal(validateSlugT('ab', en), 'The address must be at least 3 characters long.');
  assert.equal(validateSlugT('a'.repeat(121), en), 'The address cannot exceed 120 characters.');
  assert.equal(
    validateSlugT('Mon Espace', en),
    'Use lowercase letters, digits and hyphens between words (e.g. annual-report-2026).',
  );
  assert.equal(slugCollisionMessage(en), 'This address is already used by another publication. Choose another one.');
  assert.equal(validateSlugT('', en), null);
  const ar = createTranslator('ar').t;
  assert.equal(validateSlugT('ab', ar), 'يجب ألا يقل العنوان عن 3 أحرف.');
  assert.equal(slugCollisionMessage(ar), 'هذا العنوان مستخدم بالفعل في منشور آخر. اختر عنوانًا آخر.');
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validateSlug } from '../../lib/espaces-logic';
import { validateSlugT } from './slug-validation';

test('validateSlugT rend, sans traducteur, exactement les messages de validateSlug', () => {
  for (const raw of ['', '  ', 'ab', 'a'.repeat(121), 'Mon Espace', 'rapport-annuel-2026']) {
    assert.equal(validateSlugT(raw), validateSlug(raw));
  }
});

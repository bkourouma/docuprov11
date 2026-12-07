import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIFE_CYCLE_MESSAGES, saveBlockReason, validateLifeCycle } from './lifecycle-form';

test('formulaire complet → aucune erreur, enregistrement possible', () => {
  const e = validateLifeCycle({
    documentTypeId: 4,
    complianceLifespanYears: 10,
    usefulnessLifespanYears: 5,
  });
  assert.deepEqual(e, {});
  assert.equal(saveBlockReason(e), null);
});

test('0 an est une valeur valide (immédiat), pas un champ vide', () => {
  const e = validateLifeCycle({
    documentTypeId: 4,
    complianceLifespanYears: 0,
    usefulnessLifespanYears: 0,
  });
  assert.deepEqual(e, {});
});

test('champ obligatoire vidé → erreur sous le champ, jamais converti en 0', () => {
  const e = validateLifeCycle({
    documentTypeId: 4,
    complianceLifespanYears: null,
    usefulnessLifespanYears: 5,
  });
  assert.equal(e.compliance, LIFE_CYCLE_MESSAGES.compliance);
  assert.equal(e.usefulness, undefined);
  assert.equal(saveBlockReason(e), LIFE_CYCLE_MESSAGES.compliance);

  const f = validateLifeCycle({
    documentTypeId: 4,
    complianceLifespanYears: 10,
    usefulnessLifespanYears: Number.NaN,
  });
  assert.equal(f.usefulness, LIFE_CYCLE_MESSAGES.usefulness);
});

test('type absent → raison en premier, dans l’ordre des champs', () => {
  const e = validateLifeCycle({
    documentTypeId: null,
    complianceLifespanYears: null,
    usefulnessLifespanYears: null,
  });
  assert.equal(saveBlockReason(e), LIFE_CYCLE_MESSAGES.documentType);
  assert.ok(e.compliance && e.usefulness);
});

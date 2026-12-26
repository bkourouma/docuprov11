// Bilan d'une imputation à plusieurs destinataires (messages en français, langue source).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ApiError } from '../../lib/api';
import { getTranslator } from '../../i18n/translate';
import { imputationOutcomeMessage, summarizeImputations } from './mailErrors';

const ok = (value: unknown = {}): PromiseFulfilledResult<unknown> => ({
  status: 'fulfilled',
  value,
});
const ko = (reason: unknown): PromiseRejectedResult => ({ status: 'rejected', reason });

describe('summarizeImputations', () => {
  it('tout réussi : aucun échec', () => {
    assert.deepEqual(summarizeImputations([4, 5], [ok(), ok()]), {
      created: 2,
      failedIds: [],
      reasons: [],
    });
  });

  it('échec partiel : garde les destinataires en échec et leurs raisons distinctes', () => {
    const o = summarizeImputations(
      [4, 5, 6, 7],
      [ok(), ko(new Error('Déjà imputé.')), ok(), ko(new Error('Déjà imputé.'))],
    );
    assert.deepEqual(o, { created: 2, failedIds: [5, 7], reasons: ['Déjà imputé.'] });
  });

  it('ne montre jamais un code technique dans les raisons', () => {
    const o = summarizeImputations([4, 5], [ko(new ApiError(403)), ko(new Error('HTTP 400'))]);
    assert.equal(o.reasons.length, 2);
    assert.ok(o.reasons.every((r) => !r.includes('HTTP')));
  });

  it('refuse des résultats non alignés sur les destinataires', () => {
    assert.throws(() => summarizeImputations([4, 5], [ok()]));
  });
});

describe('imputationOutcomeMessage', () => {
  it('null quand tout a réussi', () => {
    assert.equal(imputationOutcomeMessage({ created: 3, failedIds: [], reasons: [] }), null);
  });

  it('échec partiel : avertissement avec le nombre créé et en échec', () => {
    assert.deepEqual(
      imputationOutcomeMessage({ created: 2, failedIds: [7], reasons: ['Déjà imputé.'] }),
      { level: 'warning', text: '2 imputation(s) créée(s), 1 en échec : Déjà imputé.' },
    );
  });

  it('échec total : erreur, raisons jointes', () => {
    assert.deepEqual(
      imputationOutcomeMessage({ created: 0, failedIds: [4, 5], reasons: ['A', 'B'] }),
      { level: 'error', text: 'Aucune imputation créée, 2 en échec : A ; B' },
    );
    assert.deepEqual(imputationOutcomeMessage({ created: 0, failedIds: [4], reasons: ['A'] }), {
      level: 'error',
      text: 'Imputation non créée : A',
    });
  });

  it('traduit le bilan', () => {
    const m = imputationOutcomeMessage(
      { created: 1, failedIds: [4], reasons: ['A'] },
      getTranslator('en').t,
    );
    assert.equal(m?.text, '1 assignment(s) created, 1 failed: A');
  });
});

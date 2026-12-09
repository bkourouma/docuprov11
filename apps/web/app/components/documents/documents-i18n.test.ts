// Traduction de la logique des onglets de la fiche document (indexationState) et cohérence du
// dictionnaire temporaire documents.part.ts. Lancer : cd apps/web && pnpm test -- app/components/documents/documents-i18n.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTranslator, variablesOf } from '../../i18n/translate';
import documentsPart from '../../i18n/messages/documents';
import { labelError, saveBlockReason } from './indexationState';

const registry = { ...documentsPart };
const en = createTranslator('en', registry);
const ar = createTranslator('ar', registry);

const ok = { refsFailed: false, fieldsLoading: false, fieldsFailed: false };

describe('indexationState traduit', () => {
  it('labelError suit la langue', () => {
    assert.equal(labelError('', true, en.t), 'The label is required.');
    assert.equal(labelError('', true, ar.t), 'التسمية إلزامية.');
    assert.equal(labelError('Facture', true, en.t), undefined);
  });
  it('saveBlockReason suit la langue', () => {
    assert.equal(saveBlockReason({ ...ok, refsFailed: true }, en.t), 'The selection lists could not be loaded.');
    assert.equal(saveBlockReason({ ...ok, fieldsFailed: true }, ar.t), 'تعذّر تحميل حقول النوع.');
    assert.equal(saveBlockReason({ ...ok, fieldsLoading: true }, en.t), 'Loading the type’s fields.');
    assert.equal(saveBlockReason(ok, en.t), null);
  });
});

describe('documents.part : formes et variables', () => {
  it('événements : pluriels en/ar', () => {
    const one = 'x';
    assert.equal(en.tn(1, one, '{count} événements'), '1 event');
    assert.equal(en.tn(5, one, '{count} événements'), '5 events');
    assert.equal(ar.tn(2, one, '{count} événements'), 'حدثان');
    assert.equal(ar.tn(0, one, '{count} événements'), 'لا أحداث');
  });
  it('variables identiques entre la clé française et chaque traduction', () => {
    for (const [key, entry] of Object.entries(documentsPart)) {
      for (const lang of ['en', 'es', 'ar'] as const) {
        const v = entry[lang];
        const texts = typeof v === 'string' ? [v] : Object.values(v);
        for (const text of texts) {
          if (key === '{count} événements') continue; // {count} absent des formes « un » arabes
          assert.deepEqual(variablesOf(text), variablesOf(key), `${lang} : ${key}`);
        }
      }
    }
  });
  it('interpolation avec variables', () => {
    assert.equal(en.t('Version {n} créée', { n: 3 }), 'Version 3 created');
    assert.equal(ar.t('Restaurer la version {n}', { n: 2 }), 'استعادة الإصدار 2');
  });
});

// Traduction du compteur de recherche de la visionneuse PDF et cohérence de viewer.part.ts.
// Lancer : cd apps/web && pnpm test -- app/components/viewer/viewer-i18n.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createTranslator, variablesOf } from '../../i18n/translate';
import viewerPart from '../../i18n/messages/viewer';
import { searchStatusLabel } from './pdf-viewer-logic';

const registry = { ...viewerPart };
const en = createTranslator('en', registry);
const ar = createTranslator('ar', registry);
const base = { query: 'facture', indexState: 'ready', hasText: true, total: 0, position: 0 } as const;

describe('searchStatusLabel traduit', () => {
  it('états en anglais', () => {
    assert.equal(searchStatusLabel({ ...base, indexState: 'extracting' }, en.t), 'Search in progress…');
    assert.equal(searchStatusLabel({ ...base, hasText: false }, en.t), 'This PDF has no searchable text (scanned document)');
    assert.equal(searchStatusLabel(base, en.t), 'no results');
    assert.equal(searchStatusLabel({ ...base, total: 4, position: 1 }, en.t), '2 / 4');
  });
  it('arabe : « 2 من 4 », chiffres formatés par la langue', () => {
    assert.equal(searchStatusLabel({ ...base, total: 4, position: 1 }, ar.t), '2 من 4');
    assert.equal(searchStatusLabel({ ...base, total: 4, position: 1 }, ar.t, ar.format.number), `${ar.format.number(2)} من ${ar.format.number(4)}`);
    assert.equal(searchStatusLabel(base, ar.t), 'لا توجد نتائج');
  });
  it('requête vide : rien, quelle que soit la langue', () => {
    assert.equal(searchStatusLabel({ ...base, query: ' ' }, ar.t), null);
  });
});

describe('viewer.part : variables', () => {
  it('variables identiques entre la clé française et chaque traduction', () => {
    for (const [key, entry] of Object.entries(viewerPart)) {
      for (const lang of ['en', 'es', 'ar'] as const) {
        const v = entry[lang];
        assert.equal(typeof v, 'string', `${lang} : ${key}`);
        assert.deepEqual(variablesOf(v as string), variablesOf(key), `${lang} : ${key}`);
      }
    }
  });
  it('titre accessible du compteur de page', () => {
    assert.equal(ar.t('Page {page} sur {total}', { page: 2, total: 9 }), 'الصفحة 2 من 9');
    assert.equal(en.t('Page {page} sur {total}', { page: 2, total: 9 }), 'Page 2 of 9');
  });
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { getTranslator } from '../i18n/translate';
import { batchFinalized, hiddenDocumentCount } from './hidden-documents';

test('documents masqués : écart entre le compte du lot et les documents reçus, lot prêt seulement', () => {
  assert.equal(hiddenDocumentCount({ status: 1, documentCount: 3 }, 1), 2);
  assert.equal(hiddenDocumentCount({ status: 1, documentCount: 3 }, 3), 0);
  assert.equal(hiddenDocumentCount({ status: 1, documentCount: 0 }, 1), 0);
  assert.equal(hiddenDocumentCount({ status: 0, documentCount: 3 }, 0), 0);
  assert.equal(hiddenDocumentCount(null, 0), 0);
});

test('le lot n’est pas annoncé terminé tant que des documents restent masqués', () => {
  assert.equal(batchFinalized({ ready: true, visible: 2, validated: 2, hidden: 0 }), true);
  assert.equal(batchFinalized({ ready: true, visible: 2, validated: 2, hidden: 1 }), false);
  assert.equal(batchFinalized({ ready: true, visible: 2, validated: 1, hidden: 0 }), false);
  assert.equal(batchFinalized({ ready: true, visible: 0, validated: 0, hidden: 0 }), false);
  assert.equal(batchFinalized({ ready: false, visible: 2, validated: 2, hidden: 0 }), false);
});

test('les messages sont traduits en en, es et ar', () => {
  for (const langue of ['en', 'es', 'ar'] as const) {
    const { t } = getTranslator(langue);
    for (const cle of [
      'Les documents affichés seront archivés. Continuer ?',
      'Valider les documents affichés',
      'Documents validés.',
    ]) {
      assert.notEqual(t(cle), cle, `${langue} : ${cle}`);
    }
  }
});

test('accord du nombre de documents masqués', () => {
  const dire = (langue: 'fr' | 'en', n: number) =>
    getTranslator(langue).tn(
      n,
      '{count} document du lot ne vous est pas accessible',
      '{count} documents du lot ne vous sont pas accessibles',
    );
  assert.equal(dire('fr', 1), '1 document du lot ne vous est pas accessible');
  assert.equal(dire('fr', 2), '2 documents du lot ne vous sont pas accessibles');
  assert.equal(dire('en', 1), '1 document in the batch is not accessible to you');
  assert.equal(dire('en', 2), '2 documents in the batch are not accessible to you');
});

// Règles pures de l'onglet « Indexation » (erreur du libellé, raison d'un enregistrement bloqué).
// Lancer : cd apps/web && npx tsx --test app/components/documents/indexationState.test.ts
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { labelError, saveBlockReason } from './indexationState';

describe('labelError', () => {
  it('ne dit rien avant la première tentative d’envoi', () => {
    assert.equal(labelError('', false), undefined);
  });
  it('signale un libellé vide ou blanc après envoi', () => {
    assert.equal(labelError('', true), 'Le libellé est obligatoire.');
    assert.equal(labelError('   ', true), 'Le libellé est obligatoire.');
  });
  it('ne dit rien pour un libellé renseigné', () => {
    assert.equal(labelError('Facture', true), undefined);
  });
});

describe('saveBlockReason', () => {
  const ok = { refsFailed: false, fieldsLoading: false, fieldsFailed: false };
  it('laisse enregistrer quand tout est chargé', () => {
    assert.equal(saveBlockReason(ok), null);
  });
  it('bloque sur un échec des listes de choix', () => {
    assert.match(saveBlockReason({ ...ok, refsFailed: true }) ?? '', /listes de choix/);
  });
  it('distingue un échec des champs d’un type sans champ', () => {
    assert.match(saveBlockReason({ ...ok, fieldsFailed: true }) ?? '', /champs du type/);
  });
  it('bloque pendant le chargement des champs', () => {
    assert.match(saveBlockReason({ ...ok, fieldsLoading: true }) ?? '', /en cours/);
  });
});

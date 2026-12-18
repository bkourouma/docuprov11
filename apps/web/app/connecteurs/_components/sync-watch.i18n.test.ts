import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { GedSyncRunStatus } from '../../lib/connecteurs';
import { SYNC_WATCH_INTERRUPTED_TEXT, syncOutcome } from './sync-watch';

test('syncOutcome : phrases traduites en anglais', () => {
  const t = createTranslator('en').t;
  assert.equal(
    syncOutcome(GedSyncRunStatus.Reussie, 'Compta', t).text,
    'Synchronization of “Compta” completed.',
  );
  assert.equal(
    syncOutcome(GedSyncRunStatus.Partielle, 'Compta', t).text,
    'Synchronization of “Compta” completed with errors.',
  );
  assert.equal(
    syncOutcome(GedSyncRunStatus.Echouee, 'Compta', t).text,
    'Synchronization of “Compta” failed.',
  );
});

test('syncOutcome et texte de suivi interrompu en arabe', () => {
  const t = createTranslator('ar').t;
  assert.equal(syncOutcome(GedSyncRunStatus.Echouee, 'Compta', t).text, 'فشلت مزامنة «Compta».');
  assert.equal(syncOutcome(GedSyncRunStatus.Echouee, 'Compta', t).kind, 'error');
  assert.equal(t(SYNC_WATCH_INTERRUPTED_TEXT), 'تم إيقاف تتبّع المزامنة.');
});

test('sans traducteur : français inchangé', () => {
  assert.equal(
    syncOutcome(GedSyncRunStatus.Reussie, 'Compta').text,
    'Synchronisation de « Compta » terminée.',
  );
});

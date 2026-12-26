import assert from 'node:assert/strict';
import { test } from 'node:test';
import { awaitsAcknowledgement, saveKind, savedLabel, shouldStampSaved } from './editeur-ui';

test('shouldStampSaved : heure posée seulement après de vraies modifications', () => {
  // Ouverture ou reconnexion sans modification : pas d'heure.
  assert.equal(shouldStampSaved('saving', 'saved', false), false);
  assert.equal(shouldStampSaved('pending', 'saved', false), false);
  // Modifications locales puis enregistrement : heure posée.
  assert.equal(shouldStampSaved('saving', 'saved', true), true);
  assert.equal(shouldStampSaved('pending', 'saved', true), true);
  // Pas de transition vers « saved » : jamais.
  assert.equal(shouldStampSaved('saved', 'saved', true), false);
  assert.equal(shouldStampSaved('saving', 'pending', true), false);
  assert.equal(shouldStampSaved(null, 'saved', true), false);
});

test('saveKind : lecture seule, connecté, hors ligne', () => {
  assert.equal(saveKind({ readOnly: true, conn: 'connected', synced: true, unsynced: 0 }), null);
  assert.equal(saveKind({ readOnly: false, conn: 'connected', synced: true, unsynced: 0 }), 'saved');
  assert.equal(saveKind({ readOnly: false, conn: 'connected', synced: false, unsynced: 0 }), 'saving');
  assert.equal(saveKind({ readOnly: false, conn: 'connected', synced: true, unsynced: 2 }), 'saving');
  assert.equal(saveKind({ readOnly: false, conn: 'disconnected', synced: true, unsynced: 3 }), 'pending');
  assert.equal(saveKind({ readOnly: false, conn: 'connecting', synced: false, unsynced: 0 }), null);
});

test('savedLabel : heure sur deux chiffres, repli sans heure', () => {
  assert.equal(savedLabel(new Date(2026, 11, 6, 9, 5)), 'Enregistré à 09:05');
  assert.equal(savedLabel(new Date(2026, 11, 6, 14, 32)), 'Enregistré à 14:32');
  assert.equal(savedLabel(null), 'Enregistré');
  assert.equal(savedLabel(new Date('invalide')), 'Enregistré');
});

test('awaitsAcknowledgement : seulement connecté, en écriture, avec des modifications en attente', () => {
  assert.equal(awaitsAcknowledgement({ readOnly: false, conn: 'connected', unsynced: 2 }), true);
  assert.equal(awaitsAcknowledgement({ readOnly: false, conn: 'connected', unsynced: 0 }), false);
  assert.equal(awaitsAcknowledgement({ readOnly: false, conn: 'disconnected', unsynced: 2 }), false);
  assert.equal(awaitsAcknowledgement({ readOnly: true, conn: 'connected', unsynced: 2 }), false);
});

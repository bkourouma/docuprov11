// Tests de l'état d'affichage du cachet serveur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { DocumentSealView } from '../../lib/archives';
import { sealBadge, sealView } from './seal-view';

const INTACT: DocumentSealView = {
  sealed: true,
  algorithm: 'Ed25519',
  sealedAt: '2026-11-22T10:00:00.000Z',
  keyFingerprint: 'abcdef0123456789abcdef0123456789',
  knownKey: true,
  signatureValid: true,
  contentMatches: true,
  timestampMatches: true,
};

test('lecture du cachet en échec : ni « Non scellé », ni geste proposé', () => {
  assert.deepEqual(sealView({ seal: null, integrityOk: true, sealFailed: true }), {
    verdict: null,
    action: null,
  });
  // L'échec l'emporte sur un état de cachet resté en mémoire.
  assert.deepEqual(sealView({ seal: INTACT, integrityOk: true, sealFailed: true }), {
    verdict: null,
    action: null,
  });
});

test('non scellé : verdict neutre, geste « apposer »', () => {
  assert.deepEqual(sealView({ seal: { sealed: false }, integrityOk: null, sealFailed: false }), {
    verdict: { label: 'Non scellé', tone: 'neutral' },
    action: 'apply',
  });
});

test('scellé intact : « Scellé et intact », geste « renouveler »', () => {
  assert.deepEqual(sealView({ seal: INTACT, integrityOk: null, sealFailed: false }), {
    verdict: { label: 'Scellé et intact', tone: 'success' },
    action: 'renew',
  });
});

test('ordre de priorité des autres états', () => {
  const label = (seal: DocumentSealView, ok: boolean) => sealBadge(seal, ok).label;
  assert.equal(label({ ...INTACT, knownKey: false }, false), 'Clé inconnue');
  assert.equal(label({ ...INTACT, signatureValid: false, timestampMatches: false }, true), 'Cachet invalide');
  assert.equal(label({ ...INTACT, timestampMatches: false, contentMatches: false }, false), 'Horodatage altéré');
  assert.equal(label({ ...INTACT, contentMatches: false }, false), 'Contenu du coffre altéré');
  assert.equal(label({ ...INTACT, contentMatches: false }, true), 'Contenu modifié depuis');
});

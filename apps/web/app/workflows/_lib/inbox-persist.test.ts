// Tests de la mémoire de session de la boîte de tâches Docu-Flow.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DEFAULT_MEMORY,
  INBOX_MEMORY_MAX_LOADED,
  isDefaultMemory,
  parseInboxMemory,
  serializeInboxMemory,
  type InboxMemory,
} from './inbox-persist';

const custom: InboxMemory = {
  group: 'all',
  filters: { nature: 'agent', due: 'overdue', text: 'bail' },
  sort: 'priority',
  loaded: 150,
};

test('aller-retour : ce qui est écrit est relu à l’identique', () => {
  const raw = serializeInboxMemory(custom);
  assert.ok(raw);
  assert.deepEqual(parseInboxMemory(raw), custom);
});

test('état par défaut : rien à stocker', () => {
  assert.equal(isDefaultMemory(DEFAULT_MEMORY), true);
  assert.equal(serializeInboxMemory(DEFAULT_MEMORY), null);
  assert.equal(serializeInboxMemory({ ...DEFAULT_MEMORY, sort: 'recent' }) === null, false);
  assert.equal(serializeInboxMemory({ ...DEFAULT_MEMORY, loaded: 100 }) === null, false);
});

test('absent, vide, JSON invalide ou non objet : défauts', () => {
  for (const raw of [null, undefined, '', '{pas du json', 'null', '[]', '12', '"x"']) {
    assert.deepEqual(parseInboxMemory(raw), DEFAULT_MEMORY);
  }
});

test('valeurs inconnues : chaque champ retombe sur son défaut, les autres sont gardés', () => {
  const m = parseInboxMemory(JSON.stringify({ group: 'zzz', nature: 'agent', due: 3, sort: 'priority', text: 42, loaded: 'beaucoup' }));
  assert.equal(m.group, 'open');
  assert.equal(m.filters.nature, 'agent');
  assert.equal(m.filters.due, 'all');
  assert.equal(m.filters.text, '');
  assert.equal(m.sort, 'priority');
  assert.equal(m.loaded, 50);
});

test('quantité chargée : bornée entre une page et le plafond, arrondie', () => {
  assert.equal(parseInboxMemory(JSON.stringify({ loaded: -5 })).loaded, 50);
  assert.equal(parseInboxMemory(JSON.stringify({ loaded: 120.9 })).loaded, 120);
  assert.equal(parseInboxMemory(JSON.stringify({ loaded: 1e9 })).loaded, INBOX_MEMORY_MAX_LOADED);
});

test('texte de recherche : tronqué', () => {
  const m = parseInboxMemory(JSON.stringify({ text: 'a'.repeat(1000) }));
  assert.equal(m.filters.text.length, 200);
});

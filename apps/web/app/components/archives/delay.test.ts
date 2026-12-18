import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { daysUntil, formatDelay, formatDuaDelay, lateLabel } from './delay';

const NOW = new Date(2026, 11, 6, 15, 30); // 6 décembre 2026, 15 h 30 (heure locale)

test('formatDelay : échéance dépassée → « échue depuis n j », rouge', () => {
  assert.deepEqual(formatDelay('2026-12-03', NOW), {
    kind: 'overdue',
    days: -3,
    text: 'échue depuis 3 j',
    tone: 'danger',
  });
  assert.equal(formatDelay('2026-12-05', NOW)?.text, 'échue depuis 1 j');
  assert.equal(formatDelay('2026-12-05T23:59:00', NOW)?.kind, 'overdue');
});

test('formatDelay : le jour même → « aujourd’hui », ambre, jamais rouge', () => {
  assert.deepEqual(formatDelay('2026-12-06', NOW), {
    kind: 'today',
    days: 0,
    text: 'aujourd’hui',
    tone: 'warning',
  });
  // L’heure ne compte pas : 23 h 59 ou 0 h 01 le même jour restent « aujourd’hui ».
  assert.equal(formatDelay('2026-12-06T23:59:00', NOW)?.kind, 'today');
  assert.equal(formatDelay('2026-12-06T00:01:00', NOW)?.kind, 'today');
});

test('formatDelay : à venir → « dans n j », ambre à trois jours ou moins, neutre au-delà', () => {
  assert.equal(formatDelay('2026-12-07', NOW)?.text, 'dans 1 j');
  assert.equal(formatDelay('2026-12-08', NOW)?.text, 'dans 2 j');
  assert.equal(formatDelay('2026-12-09', NOW)?.tone, 'warning');
  assert.equal(formatDelay('2026-12-10', NOW)?.tone, 'neutral');
  assert.equal(formatDelay('2027-01-05', NOW)?.text, 'dans 30 j');
});

test('formatDelay : date absente ou invalide → null', () => {
  assert.equal(formatDelay(null, NOW), null);
  assert.equal(formatDelay(undefined, NOW), null);
  assert.equal(formatDelay('', NOW), null);
  assert.equal(formatDelay('pas une date', NOW), null);
  assert.equal(formatDelay('2026-12-06', 'invalide'), null);
});

test('formatDelay : franchit un changement d’heure sans décaler d’un jour', () => {
  const avantBascule = new Date(2026, 9, 20, 10, 0);
  assert.equal(formatDelay('2026-10-27', avantBascule)?.text, 'dans 7 j');
  assert.equal(formatDelay('2026-10-13', avantBascule)?.text, 'échue depuis 7 j');
});

test('daysUntil : écart signé en jours calendaires', () => {
  assert.equal(daysUntil('2026-12-06', NOW), 0);
  assert.equal(daysUntil('2026-12-16', NOW), 10);
  assert.equal(daysUntil('2026-11-26', NOW), -10);
  assert.equal(daysUntil(null, NOW), null);
});

test('lateLabel : « retard n j », ou « retard » seul quand le chiffre serait faux', () => {
  assert.equal(lateLabel('2026-12-03', NOW), 'retard 3 j');
  assert.equal(lateLabel('2026-12-05', NOW), 'retard 1 j');
  // Le serveur dit « en retard » mais la date manque, est invalide ou n’est pas dépassée.
  assert.equal(lateLabel(null, NOW), 'retard');
  assert.equal(lateLabel('n’importe quoi', NOW), 'retard');
  assert.equal(lateLabel('2026-12-06', NOW), 'retard');
  assert.equal(lateLabel('2026-12-09', NOW), 'retard');
});

test('formatDuaDelay : l’échéance du jour est « échue aujourd’hui », en rouge', () => {
  assert.deepEqual(formatDuaDelay('2026-12-06', NOW), {
    kind: 'overdue',
    days: 0,
    text: 'échue aujourd’hui',
    tone: 'danger',
  });
  // formatDelay garde l’ambre du jour pour les autres écrans.
  assert.equal(formatDelay('2026-12-06', NOW)?.tone, 'warning');
});

test('formatDuaDelay : les autres cas suivent formatDelay', () => {
  assert.deepEqual(formatDuaDelay('2026-12-03', NOW), formatDelay('2026-12-03', NOW));
  assert.deepEqual(formatDuaDelay('2026-12-08', NOW), formatDelay('2026-12-08', NOW));
  assert.equal(formatDuaDelay(null, NOW), null);
});

test('formatDelay : dans la langue du traducteur (en, es, ar)', () => {
  const en = createTranslator('en').t;
  assert.equal(formatDelay('2026-12-03', NOW, en)?.text, 'overdue by 3 d');
  assert.equal(formatDelay('2026-12-06', NOW, en)?.text, 'today');
  assert.equal(formatDelay('2026-12-08', NOW, en)?.text, 'in 2 d');
  assert.equal(formatDuaDelay('2026-12-06', NOW, en)?.text, 'overdue today');
  assert.equal(lateLabel('2026-12-03', NOW, en), 'late by 3 d');
  assert.equal(lateLabel(null, NOW, en), 'late');
  assert.equal(formatDelay('2026-12-08', NOW, createTranslator('es').t)?.text, 'en 2 d');
  assert.equal(formatDelay('2026-12-08', NOW, createTranslator('ar').t)?.text, 'خلال 2 يوم');
});

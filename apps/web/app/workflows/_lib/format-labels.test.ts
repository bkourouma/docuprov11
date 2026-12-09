// Libellés et formats des workflows : français par défaut, autres langues via le traducteur.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { dueInfo, formatConfidence } from './format';
import { inboxStatusLabel, instanceStatusLabel, priorityLabel, stepTypeLabel, taskTypeLabel } from './labels';

const fr = createTranslator('fr').t;
const en = createTranslator('en').t;

test('libellés : français par défaut (traduction en sur demande)', () => {
  assert.equal(instanceStatusLabel(0), 'En cours');
  assert.equal(instanceStatusLabel(0, en), 'In progress');
  assert.equal(inboxStatusLabel(0, en), 'Open');
  assert.equal(priorityLabel(2, en), 'High');
  assert.equal(taskTypeLabel(6, en), 'Agent');
  assert.equal(stepTypeLabel('formulaire', fr), 'Formulaire');
  assert.equal(stepTypeLabel('formulaire', en), 'Form');
  assert.equal(stepTypeLabel('inconnu', en), 'inconnu');
});

test('dueInfo et formatConfidence (traduction en)', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  assert.equal(dueInfo(null, now, 24, en).label, 'No due date');
  assert.equal(dueInfo('2026-01-10T14:00:00Z', now, 24, en).label, 'In 2 h');
  assert.equal(dueInfo('2026-01-10T10:00:00Z', now, 24, en).label, 'Overdue by 2 h');
  assert.equal(formatConfidence(0.85), '85 %');
  assert.equal(formatConfidence(0.85, 'en'), '85%');
});

// Tests du délai d'échéance écrit sur la fiche d'un courrier (même formulation que les listes).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import dayjs from 'dayjs';
import React from 'react';
import { deadlineDelay, imputationHistory } from './mailFormat';
import type { MailInputationView } from '../../lib/courriers';

// Texte de l'élément « Échéance » de la chronologie (children d'un Typography.Text).
function echeanceText(deadline: string): string {
  // Le lanceur de tests compile le JSX en mode classique (React.createElement) sans import React.
  (globalThis as { React?: unknown }).React = React;
  const imp = { createdAt: '2026-12-01T08:00:00', deadline, dateTreated: null } as MailInputationView;
  const el = imputationHistory(imp, () => '')[1]!.children as { props: { children: unknown } };
  return (el.props.children as unknown[]).flat().join('');
}

test('chronologie : l’échéance horodatée affiche l’heure', () => {
  assert.match(echeanceText('2026-12-20T14:30:00'), /Échéance 20\/12\/2026 14:30/);
});

const now = dayjs('2026-12-06T10:00:00');

test('échéance dépassée : retard en jours, ton rouge', () => {
  assert.deepEqual(deadlineDelay('2026-12-03T00:00:00', now), {
    days: -3,
    label: 'retard 3 j',
    tone: 'late',
  });
});

test('échéance du jour : aujourd’hui, même en fin de journée', () => {
  const d = deadlineDelay('2026-12-06T23:59:59', now);
  assert.equal(d?.label, 'aujourd’hui');
  assert.equal(d?.tone, 'soon');
});

test('dans 2 jours : ambre ; dans 10 jours : neutre', () => {
  assert.equal(deadlineDelay('2026-12-08T00:00:00', now)?.label, 'dans 2 j');
  assert.equal(deadlineDelay('2026-12-08T00:00:00', now)?.tone, 'soon');
  assert.equal(deadlineDelay('2026-12-16T00:00:00', now)?.tone, 'normal');
});

test('date invalide : rien', () => {
  assert.equal(deadlineDelay('pas une date', now), null);
});

// Tests du délai d'échéance écrit sur la fiche d'un courrier (même formulation que les listes).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import dayjs from 'dayjs';
import React from 'react';
import { deadlineDelay, fmt, fmtDt, imputationHistory } from './mailFormat';
import { formatDate } from '../../i18n/format';
import { createTranslator } from '../../i18n/translate';
import mailPart from '../../i18n/messages/mail';
import type { Messages } from '../../i18n/types';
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

// --- Traduction (en / ar) : registre = entrées de ce lot + clés partagées utilisées par deadlineDelay ---

const shared: Messages = {
  'retard {n} j': { en: 'late by {n} d', es: 'retraso de {n} d', ar: 'متأخر {n} يوم' },
  'dans {n} j': { en: 'in {n} d', es: 'en {n} d', ar: 'خلال {n} يوم' },
  'aujourd’hui': { en: 'today', es: 'hoy', ar: 'اليوم' },
};
const registry: Messages = { ...mailPart, ...shared };

test('deadlineDelay : libellés traduits (en, ar), ton inchangé', () => {
  const en = createTranslator('en', registry);
  const ar = createTranslator('ar', registry);
  assert.equal(deadlineDelay('2026-12-03T00:00:00', now, en.t)?.label, 'late by 3 d');
  assert.equal(deadlineDelay('2026-12-06T23:59:59', now, en.t)?.label, 'today');
  assert.equal(deadlineDelay('2026-12-08T00:00:00', now, ar.t)?.label, 'خلال 2 يوم');
  assert.equal(deadlineDelay('2026-12-03T00:00:00', now, ar.t)?.tone, 'late');
});

test('fmt / fmtDt : français par défaut, langue demandée sinon, tiret si absent', () => {
  assert.equal(fmt('2026-12-20T14:30:00'), '20/12/2026');
  assert.equal(fmt('2026-12-20T14:30:00', 'es'), formatDate('es', '2026-12-20T14:30:00'));
  assert.equal(fmt(null), '—');
  assert.equal(fmtDt(null, 'ar'), '—');
  assert.match(fmtDt('2026-12-20T14:30:00', 'ar'), /14:30|٢:٣٠|2:30/);
});

test('imputationHistory : textes traduits (en, ar)', () => {
  (globalThis as { React?: unknown }).React = React;
  const imp = { createdAt: '2026-12-01T08:00:00', createdBy: 7, deadline: '2020-01-02T10:00:00', dateTreated: null } as MailInputationView;
  const text = (tr: ReturnType<typeof createTranslator>, index: number) => {
    const el = imputationHistory(imp, () => 'Awa', tr)[index]!.children as { props: { children: unknown } };
    return [el.props.children].flat(2).join('');
  };
  const en = createTranslator('en', registry);
  const ar = createTranslator('ar', registry);
  assert.match(text(en, 0), /^Created on .+ by Awa$/);
  assert.match(text(en, 1), /^Due .+ — overdue$/);
  assert.match(text(ar, 0), /^أُنشئ في .+ بواسطة Awa$/);
  assert.match(text(ar, 1), /^تاريخ الاستحقاق .+ — تجاوز الموعد$/);
});

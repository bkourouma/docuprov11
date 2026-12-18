// Pluriels (tn) : les formes plurielles des textes de logique suivent la langue, y compris l'arabe.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { issueCountLabel } from '../conception/_components/canvas/canvas-logic';
import { summarizeIssues } from './graph-issues';
import { statusSummary } from './budget-logic';
import { countSummary } from './inbox-logic';
import { describeGrantsDiff } from './guardrails-logic';
import type { WfInboxEntry } from '../../lib/workflows-api';

const en = createTranslator('en');
const ar = createTranslator('ar');
const es = createTranslator('es');

test('issueCountLabel : formes plurielles fr / en / ar', () => {
  assert.equal(issueCountLabel(1), '1 problème');
  assert.equal(issueCountLabel(3), '3 problèmes');
  assert.equal(issueCountLabel(1, en.tn), '1 issue');
  assert.equal(issueCountLabel(4, en.tn), '4 issues');
  assert.equal(issueCountLabel(1, ar.tn), 'مشكلة واحدة');
  assert.equal(issueCountLabel(2, ar.tn), 'مشكلتان');
  assert.equal(issueCountLabel(5, ar.tn), '5 مشكلات');
  assert.equal(issueCountLabel(12, ar.tn), '12 مشكلة');
  assert.equal(issueCountLabel(2, es.tn), '2 problemas');
});

test('summarizeIssues : le pluriel suit le nombre d’étapes', () => {
  const issue = (stepKey: string) => ({ code: 'SELF_LOOP', message: 'm', stepKey }) as never;
  const list = [issue('a'), issue('a'), issue('b')];
  assert.equal(summarizeIssues(list), '3 problèmes sur 2 étapes');
  assert.equal(summarizeIssues(list, en.t, en.tn), '3 issues on 2 steps');
  assert.equal(summarizeIssues([issue('a'), issue('a')], en.t, en.tn), '2 issues on 1 step');
  assert.equal(summarizeIssues(list, ar.t, ar.tn), 'المشكلات: 3، في خطوتين');
});

test('describeGrantsDiff : singulier / pluriel', () => {
  const one = { added: ['a'], removed: [], changedLimit: [] };
  const two = { added: ['a', 'b'], removed: ['c'], changedLimit: ['d', 'e'] };
  assert.equal(describeGrantsDiff(one), 'Outil ajouté : a.');
  assert.equal(describeGrantsDiff(two), 'Outils ajoutés : a, b. Outil retiré : c. Limites modifiées pour : d, e.');
  assert.equal(describeGrantsDiff(two, en.t, en.tn), 'Tools added: a, b. Tool removed: c. Limits changed for: d, e.');
});

test('statusSummary : workflows à l’arrêt', () => {
  const status = { aiEnabled: true, emergencyStopGlobal: false };
  const ov = (n: number) => ({ global: {}, workflows: Array.from({ length: n }, () => ({ emergencyStop: true })) });
  assert.match(statusSummary(status, ov(1)), /1 workflow est à l’arrêt\./);
  assert.match(statusSummary(status, ov(3)), /3 workflows sont à l’arrêt\./);
  assert.match(statusSummary(status, ov(3), en.t, en.tn), /3 workflows are stopped\./);
  assert.match(statusSummary(status, ov(1), en.t, en.tn), /1 workflow is stopped\./);
});

test('countSummary : éléments et retards', () => {
  const now = new Date('2026-01-10T12:00:00Z');
  const entry = (due: string | null) => ({ item: { dueAt: due, status: 0 }, task: { dueAt: due, status: 0 } }) as unknown as WfInboxEntry;
  const late = '2026-01-01T00:00:00Z';
  assert.equal(countSummary([], now).text, 'Aucun élément');
  assert.equal(countSummary([entry(null)], now).text, '1 élément');
  assert.equal(countSummary([entry(null), entry(null)], now).text, '2 éléments');
  assert.equal(countSummary([entry(late), entry(null)], now, en.t, en.tn).text, '2 items, 1 overdue');
  assert.equal(countSummary([entry(null)], now, en.t, en.tn).text, '1 item');
});

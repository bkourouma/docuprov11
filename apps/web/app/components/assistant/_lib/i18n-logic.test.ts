// Traduction de la logique pure de l'assistant (en, ar) avec le registre.
// Lancer : cd apps/web && npx tsx --test app/components/assistant/_lib/i18n-logic.test.ts
import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { AsstConversationDto, AsstProposedAction } from '@archivage/types';
import { AssistantApiError } from '../../../lib/assistant-api';
import { createTranslator, variablesOf } from '../../../i18n/translate';
import assistantPart from '../../../i18n/messages/assistant';
import editeurPart from '../../../i18n/messages/editeur';
import { conversationTitle, formatDateTimeFr, formatTimeFr, relativePurgeLabel } from './conversation-logic';
import { describePageContext } from './page-context';
import {
  cardWarnings,
  describeAction,
  describeEffect,
  formatCountdown,
  resolveProposalError,
} from './proposal-logic';
import { RELOAD_NEEDED, reloadNeededNotice } from './proposal-actions';
import { toUiError } from './ui-error';

// Clés d'autres zones (shell/shared…) utilisées par la logique : recopiées ici pour que le test soit autonome.
const others = {
  'Courrier': { en: 'Mail', es: 'Correo', ar: 'بريد' },
  'Motif': { en: 'Reason', es: 'Motivo', ar: 'السبب' },
  'Effet': { en: 'Effect', es: 'Efecto', ar: 'الأثر' },
};
const registry = { ...assistantPart, ...editeurPart, ...others };
const en = createTranslator('en', registry);
const ar = createTranslator('ar', registry);
const es = createTranslator('es', registry);

const DAY = 86_400_000;
const NOW = Date.parse('2026-11-22T12:00:00Z');

function conv(over: Partial<AsstConversationDto> = {}): AsstConversationDto {
  return {
    conversationId: '1',
    title: null,
    pageContext: null,
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-11-20T10:00:00Z',
    lastMessageAt: '2026-11-20T10:00:00Z',
    purgeAt: '2027-02-20T10:00:00Z',
    messageCount: 1,
    ...over,
  };
}

const brouillon = {
  tool: 'preparer_brouillon_reponse',
  args: { templateId: 'tpl-1', label: 'Réponse', draftHtml: '<p>Bonjour</p>', mailId: 5 },
} as unknown as AsstProposedAction;
const imputation = {
  tool: 'proposer_imputation_courrier',
  args: { mailId: 4321, recipients: [{ userGroupId: 17, mailInputationTypeId: 2, delayDays: 3 }], rationale: 'Urgent' },
} as unknown as AsstProposedAction;

test('formatCountdown : unités traduites', () => {
  assert.equal(formatCountdown(872, en), '14 min 32 s');
  assert.equal(formatCountdown(872, ar), '14 د 32 ث');
  assert.equal(formatCountdown(45, ar), '45 ث');
  assert.equal(formatCountdown(60, ar), '1 د');
  assert.equal(formatCountdown(0, en), 'Expirée', 'clé « Expirée » absente du registre de test : repli français');
});

test('relativePurgeLabel : pluriels de la langue', () => {
  const at = (days: number) => new Date(NOW + days * DAY).toISOString();
  assert.equal(relativePurgeLabel(at(1), NOW, en), 'Automatically deleted in 1 day');
  assert.equal(relativePurgeLabel(at(10), NOW, en), 'Automatically deleted in 10 days');
  assert.equal(relativePurgeLabel(at(2), NOW, ar), 'سيُحذف تلقائيًا خلال يومين');
  assert.equal(relativePurgeLabel(at(5), NOW, ar), 'سيُحذف تلقائيًا خلال 5 أيام');
  assert.equal(relativePurgeLabel(at(30), NOW, ar), 'سيُحذف تلقائيًا خلال 30 يومًا');
  assert.equal(relativePurgeLabel(at(-1), NOW, en), 'Deletion imminent');
  assert.equal(relativePurgeLabel('invalide', NOW, es), 'Eliminación automática programada');
});

test('conversationTitle et formats de date selon la langue', () => {
  assert.match(conversationTitle(conv(), en), /^Conversation of \d/);
  assert.match(conversationTitle(conv(), ar), /^محادثة بتاريخ \d/);
  assert.equal(conversationTitle(conv({ title: 'Mon titre' }), ar), 'Mon titre', 'le titre serveur n’est pas traduit');
  assert.equal(formatDateTimeFr('invalide', en), '—');
  assert.equal(formatTimeFr('', ar), '—');
  assert.notEqual(formatDateTimeFr('2026-11-22T12:30:00Z', en), '');
  // Le français par défaut reste jj/mm/aaaa HH:mm.
  assert.match(formatDateTimeFr('2026-11-22T12:30:00Z'), /^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/);
});

test('describePageContext traduit', () => {
  const ctx = { route: '/courriers/controle', subjectType: 'mail', subjectId: '4321' };
  assert.equal(describePageContext(ctx, en), 'mail no. 4321');
  assert.equal(describePageContext(ctx, ar), 'البريد رقم 4321');
  assert.equal(describePageContext(ctx), 'courrier n° 4321');
});

test('describeAction : libellés, notes et pluriels traduits', () => {
  const v = describeAction(imputation, en);
  assert.equal(v.title, 'Mail assignment');
  assert.equal(v.rows[1]!.label, 'Reason');
  assert.deepEqual(v.items?.[0]?.rows[2], { label: 'Time limit', value: '3 days' });
  assert.equal(v.items?.[0]?.title, 'Recipient 1');
  assert.equal(describeAction(imputation, ar).items?.[0]?.rows[2]?.value, '3 أيام');

  const b = describeAction(brouillon, en);
  assert.equal(b.title, 'Draft reply');
  assert.equal(b.note, 'A draft document will be created.');
  assert.equal(b.rows.find((r) => r.label === 'Size')?.value, '(14 characters)');
  assert.equal(describeAction(brouillon, ar).rows.at(-1)?.value, '(14 حرفًا)');
  assert.equal(describeAction({ tool: 'x', args: {} } as unknown as AsstProposedAction, en).title, 'Unrecognized action');
});

test('cardWarnings et describeEffect traduits', () => {
  assert.deepEqual(cardWarnings([imputation, brouillon], { remainingSec: 30 }, en), [
    'This action writes to the application and cannot be undone automatically.',
    'Several actions will be applied with a single confirmation (2).',
    'This proposal expires in less than a minute.',
  ]);
  const e = describeEffect({ tool: 'proposer_relance', summary: { mailId: 12, inputationsCreees: 2, autre: 'x' } }, ar);
  assert.equal(e.title, 'تذكير');
  assert.deepEqual(e.rows.map((r) => r.label), ['بريد', 'الإسنادات المنشأة', 'autre']);
  assert.equal(e.rows[0]!.value, 'رقم 12');
});

test('resolveProposalError et avis « à recharger » traduits', () => {
  const out = resolveProposalError('confirm', { status: 409, errorCode: 'conflict', message: '' }, en);
  assert.equal(out.kind, 'reload');
  assert.equal(
    out.kind === 'reload' ? out.notice.message : '',
    'The proposal has changed. Review it, then confirm again if it suits you.',
  );
  const generic = resolveProposalError('refuse', { status: 400, errorCode: null, message: '' }, ar);
  assert.equal(generic.kind === 'notice' ? generic.notice.message : '', 'حدث خطأ. أعد المحاولة لاحقًا.');
  assert.equal(reloadNeededNotice(en).message, 'Unable to re-read the proposal. Reload it before continuing.');
  assert.equal(reloadNeededNotice(en).kind, 'reload-needed');
  assert.equal(RELOAD_NEEDED.message, 'Impossible de relire la proposition. Rechargez-la avant de continuer.');
});

test('toUiError : message générique traduit, messages du client API traduits par clé quand connus', () => {
  // « Une erreur est survenue. Réessayez dans un instant. » est dans une autre zone (lib) : repli français ici.
  assert.equal(toUiError(new Error('x'), en).message, 'Une erreur est survenue. Réessayez dans un instant.');
  const fromLib = createTranslator('en', {
    'Une erreur est survenue. Réessayez dans un instant.': { en: 'An error occurred.', es: '.', ar: '.' },
  });
  assert.equal(toUiError(new Error('x'), fromLib).message, 'An error occurred.');
  const e = new AssistantApiError({ status: 404, errorCode: null });
  assert.equal(toUiError(e).kind, 'not_found');
});

test('dictionnaires du lot 6 : en/es/ar non vides, mêmes variables que le français', () => {
  const problems: string[] = [];
  for (const [zone, dict] of [['assistant', assistantPart], ['editeur', editeurPart]] as const) {
    for (const [key, entry] of Object.entries(dict)) {
      const keyVars = variablesOf(key).join();
      for (const loc of ['en', 'es', 'ar'] as const) {
        const value = (entry as Record<string, string | { other: string }>)[loc];
        const forms = typeof value === 'string' ? [value] : value ? Object.values(value) : [];
        if (forms.length === 0 || forms.some((f) => !f.trim())) problems.push(`${zone} « ${key} » ${loc} vide`);
        if (typeof value === 'string' && variablesOf(value).join() !== keyVars) problems.push(`${zone} « ${key} » ${loc} variables`);
        if (typeof value === 'object' && value && variablesOf(value.other).join() !== keyVars)
          problems.push(`${zone} « ${key} » ${loc}.other variables`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

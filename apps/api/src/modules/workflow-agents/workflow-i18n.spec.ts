import { LOCALES, runWithLocale, translateKey, type Locale } from '../../i18n';
import { parseTriggerConditions } from '../workflow-triggers/domain/conditions';
import { WF_EVENT_CATALOG } from '../workflow-triggers/domain/event-catalog';
import { WorkflowTriggersService } from '../workflow-triggers/triggers.service';
import { AgentBlockedError } from './agent.contracts';
import { AgentGateService } from './budget/agent-gate.service';
import { AutonomyEligibilityService } from './eval/autonomy-eligibility.service';
import { createBaseTools } from './tools/base-tools';

// Textes visibles par l'utilisateur final : agents de workflow et déclencheurs (fr/en/es/ar).

const TRANSLATED: Locale[] = LOCALES.filter((l) => l !== 'fr');

describe('i18n des agents de workflow et des déclencheurs', () => {
  it('conditions invalides : problèmes rendus dans la langue de la requête, français inchangé', () => {
    const bad = { match: [{ field: 'mailType', op: 'eq', value: 1 }] };
    const issuesOf = () => {
      const res = parseTriggerConditions('mail.arrived', bad);
      return res.ok ? [] : res.issues;
    };
    expect(issuesOf()).toEqual(['match.0 : le champ doit commencer par « subject. ».']);
    expect(runWithLocale('fr', issuesOf)).toEqual(['match.0 : le champ doit commencer par « subject. ».']);
    expect(runWithLocale('en', issuesOf)).toEqual(['match.0: the field must start with “subject.”.']);
    expect(runWithLocale('es', issuesOf)).toEqual(['match.0: el campo debe empezar por «subject.».']);
    expect(runWithLocale('ar', issuesOf)[0]).toContain('subject.');
    expect(runWithLocale('ar', issuesOf)[0]).not.toContain('le champ');
  });

  it('catalogue des déclencheurs : libellés traduits, français identique', () => {
    const service = new WorkflowTriggersService({} as never, {} as never, {} as never);
    const mail = (locale: Locale) =>
      runWithLocale(locale, () => service.catalog().eventTypes.find((e) => e.type === 'mail.arrived')!);
    expect(mail('fr').label).toBe('Courrier arrivé (enregistré)');
    expect(mail('fr').fields.find((f) => f.name === 'hasDeadline')?.label).toBe('Une date butoir est posée');
    expect(mail('en').label).toBe('Mail arrived (registered)');
    expect(mail('es').fields.find((f) => f.name === 'hasDeadline')?.label).toBe('Se ha fijado una fecha límite');
    expect(mail('ar').label).not.toBe(mail('fr').label);
  });

  it('chaque libellé du catalogue et chaque outil de base a une traduction en, es et ar', () => {
    const keys: string[] = [];
    for (const spec of Object.values(WF_EVENT_CATALOG)) {
      keys.push(spec.label, ...Object.values(spec.fields).map((f) => f.label));
    }
    for (const tool of createBaseTools({} as never)) keys.push(tool.label, tool.description);
    for (const key of keys) {
      for (const locale of TRANSLATED) expect(translateKey(locale, key)).not.toBeNull();
    }
  });

  it('erreurs statiques : une traduction existe dans les trois langues (filtre global)', () => {
    const keys = [
      'Workflow introuvable.',
      'Déclencheur introuvable.',
      'Conditions invalides.',
      'Cas introuvable.',
      'Run introuvable.',
      'Action réservée à un utilisateur identifié.',
      'Le compte lanceur doit être actif et posséder le menu Lancer.',
      'Ce workflow est archivé : aucun déclencheur ne peut lui être associé ni être activé.',
    ];
    for (const key of keys) {
      for (const locale of TRANSLATED) expect(translateKey(locale, key)).not.toBeNull();
    }
    expect(translateKey('en', 'Workflow introuvable.')).toBe('Workflow not found.');
  });

  it('garde des agents : message traduit selon la requête, raison inchangée', async () => {
    const prisma = { wfBudget: { findMany: jest.fn().mockResolvedValue([]) } };
    const ai = { getEffectiveConfig: jest.fn().mockResolvedValue({ mode: 1 }) };
    const gate = new AgentGateService(prisma as never, ai as never);
    const fail = async (locale: Locale): Promise<AgentBlockedError> =>
      runWithLocale(locale, async () => {
        try {
          await gate.assertRunnable({ definitionId: 1 });
        } catch (err) {
          return err as AgentBlockedError;
        }
        throw new Error('une erreur était attendue');
      });
    const fr = await fail('fr');
    const en = await fail('en');
    expect(fr.reason).toBe('budget_unavailable');
    expect(en.reason).toBe('budget_unavailable');
    expect(fr.message).toBe('Ligne budgétaire globale introuvable : exécution refusée.');
    expect(en.message).toBe('The global budget line was not found: execution refused.');
  });

  it('éligibilité à l’autonomie : motif de refus traduit', async () => {
    const prisma = { wfDefinitionVersion: { findUnique: jest.fn().mockResolvedValue(null) } };
    const service = new AutonomyEligibilityService(prisma as never, {} as never);
    const reason = (locale: Locale) =>
      runWithLocale(locale, async () => (await service.check(1, 'step')).reason);
    expect(await reason('fr')).toBe('Version introuvable.');
    expect(await reason('en')).toBe('Version not found.');
    expect(await reason('es')).toBe('Versión no encontrada.');
    expect(await reason('ar')).toBe('الإصدار غير موجود.');
  });
});

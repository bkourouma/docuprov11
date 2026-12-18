import { HttpException, type ExecutionContext } from '@nestjs/common';
import type { WfGraph } from '@archivage/types';
import { runWithLocale, t, tn, type Locale } from '../../i18n';
import { AuthoringRateLimitGuard } from './authoring.rate-limit.guard';
import { extractFigures } from './authoring.assumptions';
import { generateAuthoringSchema } from './authoring.dto';
import { explainGraph } from './authoring.explain';
import { applyGuardrails } from './authoring.guardrails';
import { AUTHORING_MSG } from './authoring.service';
import { suggestTrigger } from './authoring.trigger';

// Chantier i18n API : les textes affichés à l'utilisateur suivent la langue de la requête ; le français reste inchangé.

const LOCALES: Locale[] = ['en', 'es', 'ar'];
const ARABIC = /[؀-ۿ]/;

const graph: WfGraph = {
  schemaVersion: 1,
  start: 'saisie',
  steps: [
    {
      key: 'saisie',
      name: 'Saisie',
      type: 'formulaire',
      config: { fields: [{ key: 'montant' }] },
      next: [{ to: 'valid', condition: { field: 'values.montant', op: 'gt', value: 5000 } }, { to: 'fin', isDefault: true }],
    },
    { key: 'valid', name: 'Visa', type: 'validation', dueInHours: 48, next: [{ to: 'fin' }] },
    { key: 'fin', name: 'Fin', type: 'checklist', next: [] },
  ],
} as unknown as WfGraph;

const META = { definitionId: 3, versionNumber: 2, name: 'Circuit' };

describe('i18n — explication d’un workflow', () => {
  it('le français reste identique au caractère près', () => {
    const out = explainGraph(graph, META);
    expect(out.summary).toContain('Workflow « Circuit » (version 2).');
    expect(out.summary).toContain('Ce workflow démarre par « Saisie », puis se poursuit selon les cas.');
    expect(out.summary).toContain('Il comporte 3 étapes (1 point de branchement).');
    expect(out.steps[0]?.text).toContain('Si le montant est supérieur à 5 000, on passe à « Visa ».');
    expect(out.steps[1]?.text).toContain('Délai prévu : 2 jours (48 heures).');
  });

  it.each(LOCALES)('rend l’explication en %s sans reste de français', (locale) => {
    const out = runWithLocale(locale, () => explainGraph(graph, META));
    expect(out.summary).not.toContain('Ce workflow démarre');
    expect(out.summary).not.toContain('Il comporte');
    expect(out.steps[0]?.text).not.toContain("À l'étape");
    expect(out.steps[0]?.text).not.toContain('on passe à');
    if (locale === 'ar') expect(out.summary).toMatch(ARABIC);
  });

  it('en anglais : phrases attendues et pluriel', () => {
    const out = runWithLocale('en', () => explainGraph(graph, META));
    expect(out.summary).toContain('Workflow “Circuit” (version 2).');
    expect(out.summary).toContain('It has 3 steps (1 branching point).');
    expect(out.steps[0]?.text).toContain('If the “montant” field is greater than 5 000, we move on to “Visa”.');
    expect(out.steps[1]?.text).toContain('Planned time limit: 2 days (48 hours).');
  });
});

describe('i18n — hypothèses et garde-fous', () => {
  it('extractFigures : français inchangé, en/es/ar traduits', () => {
    const description = 'Au-delà de 5 000 000 FCFA, la direction valide sous 3 jours, avec une remise de 10 %.';
    const fr = extractFigures(description);
    expect(fr[0]).toBe('Seuil lu dans la description : « 5 000 000 FCFA » — à vérifier avant publication.');
    expect(fr).toContain('Délai lu dans la description : « 3 jours » — à vérifier avant publication.');
    for (const locale of LOCALES) {
      const lines = runWithLocale(locale, () => extractFigures(description));
      expect(lines).toHaveLength(fr.length);
      for (const line of lines) expect(line).not.toContain('lu dans la description');
    }
    expect(runWithLocale('en', () => extractFigures(description))[0]).toBe(
      'Threshold read in the description: “5 000 000 FCFA” — to be checked before publication.',
    );
  });

  it('applyGuardrails : notes traduites, français identique', () => {
    const raw = {
      schemaVersion: 1,
      start: 'a',
      steps: [{ key: 'a', name: 'A', type: 'agent', agent: { objective: 'x', tools: ['inconnu'] }, next: [] }],
    };
    const ctx = { allowedTools: new Set<string>() };
    const fr = applyGuardrails(raw, ctx).notes;
    expect(fr).toContain('Étape « a » : outil « inconnu » retiré, il n’est pas dans le catalogue des outils actifs.');
    const en = runWithLocale('en', () => applyGuardrails(raw, ctx).notes);
    expect(en).toContain('Step “a”: tool “inconnu” removed, it is not in the catalog of active tools.');
  });

  it('suggestTrigger : motif et éléments à compléter traduits', () => {
    const fr = suggestTrigger({ description: 'Quand une facture dépasse le seuil de 500 000 FCFA', modelTrigger: null });
    expect(fr?.incomplete).toContain('threshold.metaDataId : à choisir');
    const es = runWithLocale('es', () => suggestTrigger({ description: 'Quand une facture dépasse le seuil de 500 000 FCFA', modelTrigger: null }));
    expect(es?.incomplete).toContain('threshold.metaDataId: por elegir');
    expect(es?.reason).toBe('La descripción menciona la superación de un umbral en un documento.');
  });
});

describe('i18n — messages d’erreur', () => {
  it('chaque message AUTHORING_MSG est traduit en en/es/ar', () => {
    for (const message of Object.values(AUTHORING_MSG)) {
      const french = t(message);
      expect(french).toBe(message);
      for (const locale of LOCALES) {
        const translated = runWithLocale(locale, () => t(message));
        expect(translated).not.toBe(message);
        expect(translated.trim()).not.toBe('');
      }
    }
  });

  it('messages de validation du DTO (clés alignées sur les constantes de @archivage/types)', () => {
    const tooShort = generateAuthoringSchema.safeParse({ description: 'court' });
    const tooLong = generateAuthoringSchema.safeParse({ description: 'x'.repeat(9000) });
    for (const result of [tooShort, tooLong]) {
      expect(result.success).toBe(false);
      const message = result.success ? '' : (result.error.issues[0]?.message ?? '');
      expect(runWithLocale('en', () => t(message))).not.toBe(message);
      expect(runWithLocale('ar', () => t(message))).toMatch(ARABIC);
    }
  });

  it('garde de débit : message paramétré traduit', () => {
    const guard = new AuthoringRateLimitGuard();
    guard.clock = () => 1_000_000;
    const http = {
      switchToHttp: () => ({
        getRequest: () => ({ user: { userId: 1, username: 'u', isAdmin: false, userGroupId: 1, tenantId: 1 } }),
        getResponse: () => ({ setHeader: jest.fn() }),
      }),
    } as unknown as ExecutionContext;
    for (let i = 0; i < 5; i++) guard.canActivate(http);
    const message = (locale?: Locale): string => {
      const run = (): string => {
        try {
          guard.canActivate(http);
        } catch (e) {
          return (e as HttpException).message;
        }
        return '';
      };
      return locale ? runWithLocale(locale, run) : run();
    };
    expect(message()).toBe('Trop de requêtes : limite de 5 générations par minute atteinte. Réessayez dans 60 s.');
    expect(message('en')).toBe('Too many requests: limit of 5 generations per minute reached. Try again in 60 s.');
    expect(message('es')).toContain('Demasiadas solicitudes');
  });

  it('pluriel arabe (six formes) et français singulier', () => {
    expect(tn('{count} heures', 1)).toBe('1 heure');
    expect(tn('{count} heures', 5)).toBe('5 heures');
    expect(runWithLocale('ar', () => tn('{count} heures', 2))).toBe('ساعتان');
  });
});

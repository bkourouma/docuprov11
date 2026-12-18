// Campagne d'étanchéité — modules `ai` (paramétrage, statut, décisions, analyse en file) et `drafting`
// (modèles, contexte de rédaction, création de document depuis un modèle).
// Dépendances externes : file de l'IA (doublure) ; aucun fournisseur d'IA n'est configuré (IA désactivée).
import { runAsTenant } from '@archivage/db';

// Le vrai convertisseur HTML de l'éditeur (ESM pur) n'est pas chargeable sous jest : doublure du dépôt.
jest.mock('@archivage/editor/server', () => jest.requireActual('../../modules/collab/persistence/editor-server.fake'));

import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { AiModule } from '../../modules/ai/ai.module';
import { AiDecisionService } from '../../modules/ai/ai-decision.service';
import { AiSettingsService } from '../../modules/ai/ai-settings.service';
import { DraftingContextService } from '../../modules/drafting/drafting-context.service';
import { DraftingModule } from '../../modules/drafting/drafting.module';
import { SpacesModule } from '../../modules/spaces/spaces.module';
import { SpacesService } from '../../modules/spaces/spaces.service';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
} from './harness/index.fake';
import { createQueueDouble } from './helpers-c.fake';

const aiQueue = createQueueDouble(GED_AI_QUEUE_TOKEN, 'ged-ai');

interface AiSeed {
  decisionId: number;
  spaceId: number;
}
const seeds = new Map<number, AiSeed>();

describeCampaign(
  {
    module: 'ai',
    title: 'IA (paramétrage, décisions) et rédaction assistée',
    modules: [AiModule, DraftingModule, SpacesModule],
    overrides: [{ provide: GED_AI_QUEUE_TOKEN, useValue: aiQueue.queue }],
  },
  (c) => {
    const seed = async (s: Scenario, t: TenantWorld): Promise<AiSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const prisma = s.capp.prisma;
      const decision = await s.asTenant(t, () =>
        prisma.gedAiDecision.create({
          data: { documentId: t.docs.alpha.documentId, task: 0, mode: 1, model: 'modele-commun', status: 0, output: { propose: 'valeur commune' }, inputExcerpt: 'extrait commun' },
        }),
      );
      const space = await s.asTenant(t, () => s.get(SpacesService).create({ label: 'Espace de rédaction', kind: 1 }, t.users.admin.auth));
      const out = { decisionId: Number(decision.gedAiDecisionId), spaceId: space.gedSpaceId };
      seeds.set(t.tenantId, out);
      return out;
    };
    const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
    const sd = (t: TenantWorld): AiSeed => seeds.get(t.tenantId) as AiSeed;

    // ── ai ────────────────────────────────────────────────────────────────────────────────────
    c.scenario('lecture', 'décisions : liste, filtre par document et détail', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/ged/ai/decisions', token).expect(200);
        s.noLeak(list.body, other, 'liste des décisions');
        s.check();
        expect((list.body as { items: Array<{ decisionId?: number; gedAiDecisionId?: number }> }).items.length).toBeGreaterThan(0);
        // un filtre sur un document d'un autre tenant ne retourne rien
        const filtered = await s.http.get(`/ged/ai/decisions?documentId=${other.docs.alpha.documentId}`, token).expect(200);
        s.check();
        expect((filtered.body as { total: number }).total).toBe(0);
        const own = await s.http.get(`/ged/ai/decisions/${sd(self).decisionId}`, token).expect(200);
        s.noLeak(own.body, other, 'détail de la décision');
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/ai/decisions/${id}`, token), sd(other).decisionId);
        const nonAdmin = await s.http.get('/ged/ai/decisions', s.token(self, 'member'));
        s.check();
        expect(nonAdmin.status).toBe(403);
      });
    }, 'http');

    c.scenario('ecriture', 'décisions : validation et rejet d’une décision d’un autre tenant', async (s) => {
      await both(s);
      const decisions = s.get(AiDecisionService);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other).decisionId;
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/ai/decisions/${id}/validate`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/ai/decisions/${id}/reject`, token), o);
        await expectIndistinguishable((id) => s.asTenant(self, () => decisions.validate(id, self.users.admin.auth)), o);
        const intact = await s.asTenant(other, () => s.capp.prisma.gedAiDecision.findUniqueOrThrow({ where: { gedAiDecisionId: BigInt(o) } }));
        s.check();
        expect(intact.status).toBe(0);
        const doc = await s.asTenant(other, () => s.capp.prisma.document.findUniqueOrThrow({ where: { documentId: other.docs.alpha.documentId } }));
        s.noLeak(doc.label, self, 'document de l’autre tenant');
      });
    }, 'http');

    c.scenario('ecriture', 'paramétrage : la modification d’un tenant ne change pas l’autre', async (s) => {
      await both(s);
      const settings = s.get(AiSettingsService);
      const { A, B } = s.world;
      const viewB = await s.asTenant(B, () => settings.getView());
      const before = JSON.stringify(viewB);
      const toggled = !viewB.maskingEnabled;
      const res = await s.http.put('/ged/ai/settings', s.token(A)).send({ maskingEnabled: toggled });
      s.check(3);
      expect([200, 400]).toContain(res.status);
      const afterB = await s.asTenant(B, () => settings.getView());
      expect(JSON.stringify(afterB)).toBe(before);
      const viewA = await s.http.get('/ged/ai/settings', s.token(A)).expect(200);
      s.noLeak(viewA.body, B, 'paramétrage');
      // un champ réservé à l'exploitant reste refusé et n'écrit rien
      const reserved = await s.http.put('/ged/ai/settings', s.token(B)).send({ provider: 'x' });
      s.check();
      expect(reserved.status).toBeGreaterThanOrEqual(400);
      expect(JSON.stringify(await s.asTenant(B, () => settings.getView()))).toBe(before);
      // règles de masquage et statut : propres au tenant
      for (const [path] of [['/ged/ai/status'], ['/ged/ai/masking-rules']] as const) {
        const out = await s.http.get(path, s.token(B)).expect(200);
        s.noLeak(out.body, A, path);
      }
      // retour à l'état initial du tenant A
      await s.http.put('/ged/ai/settings', s.token(A)).send({ maskingEnabled: !toggled });
    }, 'http');

    c.scenario('job', 'analyse en file : un document d’un autre tenant n’est jamais mis en file', async (s) => {
      await both(s);
      aiQueue.clear();
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/ai/documents/${id}/analyze`, token), other.docs.alpha.documentId);
        s.check();
        expect(aiQueue.jobs.length).toBe(0);
        // document du tenant : IA désactivée, réponse explicite et toujours rien en file
        const own = await s.http.post(`/ged/ai/documents/${self.docs.alpha.documentId}/analyze`, token).expect(200);
        s.noLeak(own.body, other, 'analyse');
        s.check();
        expect(aiQueue.jobs.length).toBe(0);
      });
    }, 'http');

    c.scenario('job', 'file de l’IA : chaque job porte le tenant du contexte', async (s) => {
      await both(s);
      aiQueue.clear();
      const { A, B } = s.world;
      await runAsTenant(A.tenantId, () => aiQueue.queue.add('pipeline', { documentId: A.docs.alpha.documentId }));
      await runAsTenant(B.tenantId, () => aiQueue.queue.add('pipeline', { documentId: B.docs.alpha.documentId }));
      s.check(3);
      expect(aiQueue.jobs.map((j) => (j.data as { tenantId: number }).tenantId)).toEqual([A.tenantId, B.tenantId]);
      await expect(Promise.resolve().then(() => aiQueue.queue.add('pipeline', { documentId: 1 }))).rejects.toBeDefined();
      expect(aiQueue.jobs.length).toBe(2);
      aiQueue.clear();
    });

    // ── drafting ──────────────────────────────────────────────────────────────────────────────
    c.scenario('lecture', 'rédaction : modèles et génération sans fuite', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/drafting/templates', token).expect(200);
        s.noLeak(list.body, other, 'modèles');
        const first = (list.body as { templates: Array<{ id: string }> }).templates[0];
        s.check();
        expect(first).toBeDefined();
        const detail = await s.http.get(`/drafting/templates/${first.id}`, token).expect(200);
        s.noLeak(detail.body, other, 'modèle');
        // IA désactivée : réponse explicite, jamais de contenu de l'autre tenant
        const draft = await s.http.post('/drafting/draft', token).send({ templateId: first.id, instruction: 'Rédiger une réponse courte.', contextDocumentIds: [other.docs.alpha.documentId] });
        s.noLeak(draft.body, other, 'génération');
        s.check();
        expect(draft.status).toBeLessThan(500);
      });
    }, 'http');

    c.scenario('lecture', 'rédaction : contexte avec un document ou un dossier d’un autre tenant', async (s) => {
      await both(s);
      const context = s.get(DraftingContextService);
      await s.bothWays(async ({ self, other }) => {
        const user = self.users.admin.auth;
        await expectIndistinguishable((id) => s.asTenant(self, () => context.load({ contextDocumentIds: [id] }, user)), other.docs.alpha.documentId);
        await expectIndistinguishable((id) => s.asTenant(self, () => context.load({ dossierId: id }, user)), other.dossier.dossierId);
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => context.load({ contextDocumentIds: [self.docs.alpha.documentId, id] }, user)),
          other.docs.alpha.documentId,
        );
        const own = await s.asTenant(self, () => context.load({ contextDocumentIds: [self.docs.alpha.documentId] }, user));
        s.noLeak(own, other, 'contexte de rédaction');
        s.check();
        expect(own.length).toBe(1);
      });
    });

    c.scenario('ecriture', 'rédaction : création d’un document dans l’espace d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const templates = await s.http.get('/drafting/templates', token).expect(200);
        const id = (templates.body as { templates: Array<{ id: string }> }).templates[0].id;
        await expectIndistinguishableHttp(
          (spaceId) => s.http.post('/drafting/documents', token).send({ spaceId, templateId: id, label: 'Intrus' }),
          sd(other).spaceId,
        );
        const created = await s.http.post('/drafting/documents', token).send({ spaceId: sd(self).spaceId, templateId: id, label: `Brouillon ${self.key}-${s.world.tag}` });
        s.noLeak(created.body, other, 'création');
        s.check();
        expect(created.status).toBeLessThan(500);
        const stray = await s.asTenant(other, () => s.capp.prisma.document.count({ where: { label: `Brouillon ${self.key}-${s.world.tag}` } }));
        s.check();
        expect(stray).toBe(0);
      });
    }, 'http');
  },
);

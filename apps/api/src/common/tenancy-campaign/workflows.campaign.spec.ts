// Campagne d'étanchéité — modules `workflows`, `workflow-agents`, `workflow-agent-catalog`,
// `workflow-authoring` et `workflow-triggers` : définitions, instances, boîte de tâches, budget et arrêt
// d'urgence, jeux d'évaluation, déclencheurs, répartition d'événements, consommation des jobs.
// Dépendances externes : file de l'IA (doublure) ; aucun fournisseur d'IA n'est configuré.
import { runAsPlatform } from '@archivage/db';

// Le vrai convertisseur HTML de l'éditeur (ESM pur) n'est pas chargeable sous jest : doublure du dépôt.
jest.mock('@archivage/editor/server', () => jest.requireActual('../../modules/collab/persistence/editor-server.fake'));

import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { GED_EMBEDDING_QUEUE_TOKEN } from '../../modules/semantic-search/embedding-queue.provider';
import { AgentAdminService } from '../../modules/workflow-agents/budget/agent-admin.service';
import { EvalService } from '../../modules/workflow-agents/eval/eval.service';
import { CatalogDataAdapter } from '../../modules/workflow-agent-catalog/tools/catalog-data.adapter';
import { WorkflowAgentCatalogModule } from '../../modules/workflow-agent-catalog/workflow-agent-catalog.module';
import { WorkflowAgentsModule } from '../../modules/workflow-agents/workflow-agents.module';
import { WorkflowAuthoringModule } from '../../modules/workflow-authoring/workflow-authoring.module';
import { WorkflowEventsConsumer } from '../../modules/workflow-triggers/dispatch/workflow-events.consumer';
import { WorkflowTriggerDispatcher } from '../../modules/workflow-triggers/dispatch/triggers.dispatcher';
import { WorkflowTriggersModule } from '../../modules/workflow-triggers/workflow-triggers.module';
import { WorkflowTriggersService } from '../../modules/workflow-triggers/triggers.service';
import { WorkflowsModule } from '../../modules/workflows/workflows.module';
import { WF_ENGINE } from '../../modules/workflows/workflows.tokens';
import type { WorkflowEngineApi } from '../../modules/workflows/engine/engine.types';
import { InstancesService } from '../../modules/workflows/instances.service';
import { InboxService } from '../../modules/workflows/inbox.service';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  expectNoLeak,
  responseBody,
} from './harness/index.fake';
import { createQueueDouble } from './helpers-c.fake';

const aiQueue = createQueueDouble(GED_AI_QUEUE_TOKEN, 'ged-ai');
const embeddingQueue = createQueueDouble(GED_EMBEDDING_QUEUE_TOKEN, 'ged-embedding');

interface WfSeed {
  definitionId: number;
  draftId: number;
  instanceId: string;
  taskId: string;
  inboxItemId: number;
  triggerId: number;
  evalSetId: number;
  evalCaseId: number;
  mailId: number;
}
const seeds = new Map<number, WfSeed>();

const graphFor = (reviewer: number) => ({
  schemaVersion: 1,
  start: 'saisie',
  steps: [
    { key: 'saisie', name: 'Saisie', type: 'formulaire', assignee: { kind: 'initiator' }, config: { fields: [{ key: 'montant', required: true }] }, next: [{ to: 'controle' }] },
    { key: 'controle', name: 'Contrôle', type: 'validation', assignee: { kind: 'user', id: reviewer }, next: [{ to: 'archivage' }] },
    { key: 'archivage', name: 'Archivage', type: 'checklist', config: { items: [{ key: 'classe', required: true }] }, next: [] },
  ],
});

describeCampaign(
  {
    module: 'workflows',
    title: 'workflows, agents, catalogue, rédaction et déclencheurs',
    modules: [WorkflowsModule, WorkflowTriggersModule, WorkflowAgentsModule, WorkflowAgentCatalogModule, WorkflowAuthoringModule],
    overrides: [
      { provide: GED_AI_QUEUE_TOKEN, useValue: aiQueue.queue },
      { provide: GED_EMBEDDING_QUEUE_TOKEN, useValue: embeddingQueue.queue },
    ],
  },
  (c) => {
    const seed = async (s: Scenario, t: TenantWorld): Promise<WfSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const prisma = s.capp.prisma;
      const engine = s.get<WorkflowEngineApi>(WF_ENGINE);
      const admin = t.users.admin.auth;
      const base = await s.asTenant(t, async () => {
        const def = await prisma.wfDefinition.create({ data: { name: 'Circuit commun', status: 1 } });
        await prisma.wfDefinitionVersion.create({
          data: { definitionId: def.wfDefinitionId, versionNumber: 1, status: 1, graph: graphFor(t.users.member.userGroupId) as object, publishedAt: new Date(), publishedBy: t.users.admin.userGroupId },
        });
        const draft = await prisma.wfDefinition.create({ data: { name: 'Brouillon commun' } });
        const mail = await prisma.mail.create({ data: { title: 'Courrier de déclenchement', date: new Date(), mailType: 0, status: 1, destinataireRoleId: t.role.roleId } });
        return { def, draft, mail };
      });
      const started = await s.asTenant(t, () => engine.startInstance({ definitionId: base.def.wfDefinitionId, startedBy: t.users.admin.userGroupId }));
      const task = started.openedTasks[0];
      const item = await s.asTenant(t, () => prisma.wfInboxItem.findFirstOrThrow({ where: { instanceId: BigInt(started.instance.wfInstanceId) } }));
      const trigger = await s.asTenant(t, () =>
        s.get(WorkflowTriggersService).create(admin, { name: 'Sur courrier', eventType: 'mail.arrived', definitionId: base.def.wfDefinitionId, conditions: {}, runAsUserGroupId: t.users.admin.userGroupId, isActive: true }),
      );
      const evalSet = await s.asTenant(t, () => s.get(EvalService).createSet({ definitionId: base.def.wfDefinitionId, name: 'Jeu commun' }, admin));
      const evalCase = await s.asTenant(t, () => prisma.wfEvalCase.create({ data: { evalSetId: evalSet.wfEvalSetId, label: 'Cas commun', input: { a: 1 }, expected: { b: 1 } } as never }).catch(() => ({ wfEvalCaseId: 0 })));
      await s.asTenant(t, () => s.get(AgentAdminService).updateBudget({ capAmount: 5 }, admin));
      const out: WfSeed = {
        definitionId: base.def.wfDefinitionId,
        draftId: base.draft.wfDefinitionId,
        instanceId: started.instance.wfInstanceId,
        taskId: task?.wfTaskId ?? '0',
        inboxItemId: Number(item.wfInboxItemId),
        triggerId: trigger.wfTriggerId,
        evalSetId: evalSet.wfEvalSetId,
        evalCaseId: (evalCase as { wfEvalCaseId: number }).wfEvalCaseId,
        mailId: base.mail.mailId,
      };
      seeds.set(t.tenantId, out);
      return out;
    };
    const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
    const sd = (t: TenantWorld): WfSeed => seeds.get(t.tenantId) as WfSeed;
    const instanceNo = (t: TenantWorld) => Number(sd(t).instanceId);

    // ── workflows : définitions ───────────────────────────────────────────────────────────────
    c.scenario('lecture', 'définitions : liste, détail et versions', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/workflows/definitions', token).expect(200);
        s.noLeak(list.body, other, 'liste des définitions');
        s.check();
        expect((list.body as Array<{ wfDefinitionId: number }>).map((d) => d.wfDefinitionId)).toContain(sd(self).definitionId);
        const launchable = await s.http.get('/workflows/definitions/launchable', token).expect(200);
        s.noLeak(launchable.body, other, 'définitions à lancer');
        const one = await s.http.get(`/workflows/definitions/${sd(self).definitionId}`, token).expect(200);
        s.noLeak(one.body, other, 'définition');
        const version = await s.http.get(`/workflows/definitions/${sd(self).definitionId}/versions/1`, token).expect(200);
        s.noLeak(version.body, other, 'version');
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/definitions/${id}`, token), sd(other).definitionId);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/definitions/${id}/versions/1`, token), sd(other).definitionId);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/definitions/${id}/draft/agents`, token), sd(other).definitionId);
      });
    }, 'http');

    c.scenario('ecriture', 'définitions : brouillon, validation, publication, archivage d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other);
        await expectIndistinguishableHttp((id) => s.http.put(`/workflows/definitions/${id}/draft`, token).send({ graph: graphFor(self.users.member.userGroupId) }), o.draftId);
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/definitions/${id}/validate`, token), o.draftId);
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/definitions/${id}/publish`, token), o.draftId);
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/definitions/${id}/archive`, token), o.definitionId);
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/definitions/${id}/low-risk`, token).send({ isLowRisk: true }), o.definitionId);
        await expectIndistinguishableHttp((id) => s.http.put(`/workflows/definitions/${id}/draft/agents/saisie`, token).send({}), o.definitionId, { status: '4xx' });
        const intact = await s.asTenant(other, () => s.capp.prisma.wfDefinition.findUniqueOrThrow({ where: { wfDefinitionId: o.definitionId } }));
        s.check();
        expect(intact.status).toBe(1);
        // même nom de définition dans les deux tenants
        const created = await s.http.post('/workflows/definitions', token).send({ name: `Nouveau commun ${s.world.tag}`, graph: graphFor(self.users.member.userGroupId) }).expect(201);
        s.noLeak(created.body, other, 'création de définition');
      });
    }, 'http');

    // ── workflows : instances et boîte de tâches ──────────────────────────────────────────────
    c.scenario('lecture', 'instances : liste et détail', async (s) => {
      await both(s);
      const instances = s.get(InstancesService);
      await s.bothWays(async ({ self, other }) => {
        const admin = self.users.admin.auth;
        const list = await s.asTenant(self, () => instances.list(admin, { limit: 50, offset: 0 } as never));
        s.noLeak(list, other, 'liste des instances');
        s.check();
        expect(list.items.map((i) => i.wfInstanceId)).toContain(sd(self).instanceId);
        expect(list.items.map((i) => i.wfInstanceId)).not.toContain(sd(other).instanceId);
        const detail = await s.asTenant(self, () => instances.detail(admin, sd(self).instanceId));
        s.noLeak(detail, other, 'détail de l’instance');
        await expectIndistinguishable((id) => s.asTenant(self, () => instances.detail(admin, String(id))), instanceNo(other));
      });
    });

    c.scenario('ecriture', 'instances HTTP : lancement, annulation, suspension et reprise croisés', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/instances/${id}`, token), instanceNo(other));
        for (const action of ['cancel', 'suspend', 'resume']) {
          await expectIndistinguishableHttp((id) => s.http.post(`/workflows/instances/${id}/${action}`, token).send({}), instanceNo(other));
        }
        await expectIndistinguishableHttp((id) => s.http.post('/workflows/instances', token).send({ definitionId: id }), sd(other).definitionId, { status: '4xx' });
        await expectIndistinguishableHttp((id) => s.http.post('/workflows/instances', token).send({ definitionId: sd(self).definitionId, subjectType: 'mail', subjectId: String(id) }), sd(other).mailId, { status: '4xx' });
        const intact = await s.asTenant(other, () => s.capp.prisma.wfInstance.findUniqueOrThrow({ where: { wfInstanceId: BigInt(sd(other).instanceId) } }));
        s.check();
        expect(intact.status).toBe(1);
        const launched = await s.http.post('/workflows/instances', token).send({ definitionId: sd(self).definitionId, idempotencyKey: `camp-${s.world.tag}` }).expect(201);
        s.noLeak(launched.body, other, 'lancement');
        const again = await s.http.post('/workflows/instances', token).send({ definitionId: sd(self).definitionId, idempotencyKey: `camp-${s.world.tag}` }).expect(200);
        s.check();
        expect((again.body as { wfInstanceId: string }).wfInstanceId).toBe((launched.body as { wfInstanceId: string }).wfInstanceId);
      });
    }, 'http');

    c.scenario('ecriture', 'minuteries retenues : liste et validation cloisonnées, une seule fois', async (s) => {
      await both(s);
      const prisma = s.capp.prisma;
      const hold = (t: TenantWorld) =>
        s.asTenant(t, async () => {
          const timer = await prisma.wfTimer.create({
            data: {
              instanceId: BigInt(sd(t).instanceId),
              stepKey: 'saisie',
              kind: 0,
              fireAt: new Date(Date.now() - 1000),
              payload: { overdueDuringSuspension: true, heldForValidation: true, heldAt: new Date().toISOString() },
            },
          });
          return timer.wfTimerId.toString();
        });
      const held = new Map<number, string>();
      for (const t of [s.world.A, s.world.B]) held.set(t.tenantId, await hold(t));
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const mine = sd(self).instanceId;
        const mineTimer = held.get(self.tenantId)!;
        const otherTimer = Number(held.get(other.tenantId));
        const list = await s.http.get(`/workflows/instances/${mine}/held-timers`, token).expect(200);
        s.noLeak(list.body, other, 'minuteries retenues');
        s.check();
        expect((list.body as { items: Array<{ timerId: string }> }).items.map((i) => i.timerId)).toEqual([mineTimer]);
        // au second sens, la minuterie de l'autre tenant est déjà validée : on compare avant / après
        const before = await s.asTenant(other, () => prisma.wfTimer.findUniqueOrThrow({ where: { wfTimerId: BigInt(otherTimer) } }));
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/instances/${id}/held-timers`, token), instanceNo(other));
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/instances/${id}/held-timers/${otherTimer}/release`, token), instanceNo(other));
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/instances/${mine}/held-timers/${id}/release`, token), otherTimer);
        const intact = await s.asTenant(other, () => prisma.wfTimer.findUniqueOrThrow({ where: { wfTimerId: BigInt(otherTimer) } }));
        s.check();
        expect(intact.payload).toEqual(before.payload);

        const url = `/workflows/instances/${mine}/held-timers/${mineTimer}/release`;
        const both2 = await Promise.all([s.http.post(url, token), s.http.post(url, token)]);
        s.check(3);
        expect(both2.map((r) => r.status)).toEqual([200, 200]);
        expect(both2.map((r) => (r.body as { released: boolean }).released).sort()).toEqual([false, true]);
        expect(
          await s.asTenant(self, () => prisma.wfEventLog.count({ where: { instanceId: BigInt(mine), eventType: 'timer.released' } })),
        ).toBe(1);
      });
    }, 'http');

    c.scenario('ecriture', 'boîte de tâches : prise, clôture, rejet et délégation d’un élément d’un autre tenant', async (s) => {
      await both(s);
      const inbox = s.get(InboxService);
      await s.bothWays(async ({ self, other }) => {
        const admin = self.users.admin.auth;
        const list = await s.asTenant(self, () => inbox.list(admin, { limit: 50, offset: 0 } as never));
        s.noLeak(list, other, 'boîte de tâches');
        const o = sd(other).inboxItemId;
        const run = (fn: (id: string) => Promise<unknown>) => expectIndistinguishable((id) => s.asTenant(self, () => fn(String(id))), o);
        await run((id) => inbox.claim(admin, id));
        await run((id) => inbox.complete(admin, id, { result: { montant: 1 } } as never));
        await run((id) => inbox.reject(admin, id, {} as never));
        await run((id) => inbox.delegate(admin, id, { toUserGroupId: self.users.reader.userGroupId } as never));
        // délégation d'un élément du tenant vers une personne d'un autre tenant
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => inbox.delegate(admin, String(sd(self).inboxItemId), { toUserGroupId: id } as never)),
          other.users.reader.userGroupId,
          { status: 422 },
        );
        const intact = await s.asTenant(other, () => s.capp.prisma.wfTask.findUniqueOrThrow({ where: { wfTaskId: BigInt(sd(other).taskId) } }));
        s.check();
        expect(intact.status).toBe(0);
      });
    });

    c.scenario('lecture', 'boîte de tâches HTTP', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/workflows/inbox', token).expect(200);
        s.noLeak(list.body, other, 'boîte HTTP');
        const o = sd(other).inboxItemId;
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/inbox/${id}/claim`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/workflows/inbox/${id}/complete`, token).send({ result: {} }), o);
      });
    }, 'http');

    // ── agents : budget, arrêt d'urgence, outils, évaluation ──────────────────────────────────
    c.scenario('ecriture', 'budget et arrêt d’urgence propres à chaque tenant', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const before = await s.http.get('/workflows/agents/budget', s.token(B)).expect(200);
      await s.http.post('/workflows/agents/emergency-stop', s.token(A)).send({ active: true, reason: 'essai' }).expect(200);
      const statusA = await s.http.get('/workflows/agents/status', s.token(A)).expect(200);
      const statusB = await s.http.get('/workflows/agents/status', s.token(B)).expect(200);
      const afterB = await s.http.get('/workflows/agents/budget', s.token(B)).expect(200);
      s.check(3);
      expect((statusA.body as { emergencyStopGlobal: boolean }).emergencyStopGlobal).toBe(true);
      expect((statusB.body as { emergencyStopGlobal: boolean }).emergencyStopGlobal).toBe(false);
      expect(afterB.body).toEqual(before.body);
      s.noLeak(statusA.body, B);
      await s.http.post('/workflows/agents/emergency-stop', s.token(A)).send({ active: false }).expect(200);
      // budget d'un workflow d'un autre tenant
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        await expectIndistinguishableHttp((id) => s.http.put('/workflows/agents/budget', token).send({ definitionId: id, capAmount: 1 }), sd(other).definitionId, { status: '4xx' });
        const budgets = await s.http.get('/workflows/agents/budget', token).expect(200);
        s.noLeak(budgets.body, other, 'budgets');
        const nonAdmin = await s.http.get('/workflows/agents/budget', s.token(self, 'reader'));
        s.check();
        expect(nonAdmin.status).toBe(403);
      });
    }, 'http');

    c.scenario('ecriture', 'outils et jeux d’évaluation d’un autre tenant', async (s) => {
      await both(s);
      const evals = s.get(EvalService);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const admin = self.users.admin.auth;
        const o = sd(other);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/agents/definitions/${id}/tool-grants`, token), o.definitionId);
        await expectIndistinguishableHttp((id) => s.http.put(`/workflows/agents/definitions/${id}/tool-grants`, token).send({ grants: [] }), o.definitionId, { status: '4xx' });
        const catalog = await s.http.get('/workflows/agents/tools', token).expect(200);
        s.noLeak(catalog.body, other, 'catalogue d’outils');
        const sets = await s.http.get('/workflows/agents/eval-sets', token).expect(200);
        s.noLeak(sets.body, other, 'jeux d’évaluation');
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/agents/eval-sets/${id}`, token), o.evalSetId);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/agents/eval-sets/${id}/cases`, token), o.evalSetId);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/agents/eval-sets/${id}/runs`, token), o.evalSetId);
        await expectIndistinguishableHttp((id) => s.http.patch(`/workflows/agents/eval-sets/${id}`, token).send({ name: 'X' }), o.evalSetId);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/agents/eval-status?definitionId=${id}`, token), o.definitionId, { status: '4xx' });
        await expectIndistinguishable((id) => s.asTenant(self, () => evals.createSet({ definitionId: id, name: 'Croisé' }, admin)), o.definitionId);
        await expectIndistinguishable((id) => s.asTenant(self, () => evals.addCase(id, { label: 'x', input: {}, expected: {} } as never, admin)), o.evalSetId);
        await expectIndistinguishable((id) => s.asTenant(self, () => evals.runSet(id, {}, admin)), o.evalSetId);
        const intact = await s.asTenant(other, () => s.capp.prisma.wfEvalSet.findUniqueOrThrow({ where: { wfEvalSetId: o.evalSetId } }));
        s.check();
        expect(intact.name).toBe('Jeu commun');
      });
    }, 'http');

    // ── catalogue de modèles et rédaction ─────────────────────────────────────────────────────
    c.scenario('ecriture', 'modèles du catalogue : l’instanciation reste dans le tenant', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const list = await s.http.get('/workflows/templates', s.token(A)).expect(200);
      const first = (list.body as Array<{ key: string }>)[0];
      s.check();
      expect(first).toBeDefined();
      const countB = () => s.asTenant(B, () => s.capp.prisma.wfDefinition.count());
      const before = await countB();
      const res = await s.http.post(`/workflows/templates/${first.key}/instantiate`, s.token(A)).send({ name: `Modèle ${s.world.tag}` });
      s.check(2);
      expect(res.status).toBe(201);
      expect(await countB()).toBe(before);
      const own = await s.asTenant(A, () => s.capp.prisma.wfDefinition.findUnique({ where: { wfDefinitionId: (res.body as { definitionId: number }).definitionId } }));
      expect(own).not.toBeNull();
      await expectIndistinguishableHttp((id) => s.http.post(`/workflows/authoring/explain/${id}`, s.token(A)), sd(B).definitionId);
      const generated = await s.http.post('/workflows/authoring/generate', s.token(A)).send({ description: 'Un circuit de validation de factures en deux étapes.' });
      s.check();
      expect(generated.status).toBeLessThan(500);
      expectNoLeak(responseBody(generated), B.forbidden, 'génération');
    }, 'http');


    // ── catalogue d'agents : accès aux données au nom du lanceur ──────────────────────────────
    c.scenario('lecture', 'outils du catalogue : courrier, pièces, imputation et relances d’un autre tenant', async (s) => {
      await both(s);
      const data = s.get(CatalogDataAdapter);
      const prisma = s.capp.prisma;
      await s.bothWays(async ({ self, other }) => {
        const user = self.users.admin.auth;
        const o = sd(other);
        // une relance appliquée dans l'instance de l'autre tenant ne compte jamais chez soi (le journal est en ajout seul : nettoyé en fin de campagne)
        await s.asTenant(other, () =>
          prisma.wfEventLog.create({
            data: { instanceId: BigInt(o.instanceId), eventType: 'agent.acted', actorKind: 2, decision: { kind: 'effects_applied', effects: [{ tool: 'proposer_relance' }] } },
          }),
        );
        const foreign = await s.asTenant(self, () => data.countRelances(sd(self).mailId, self.users.member.userGroupId, o.instanceId, new Date()));
        const own = await s.asTenant(other, () => data.countRelances(o.mailId, other.users.member.userGroupId, o.instanceId, new Date()));
        s.check(2);
        expect(foreign.instance).toBe(0);
        expect(own.instance).toBe(1);
        await expectIndistinguishable((id) => s.asTenant(self, () => data.readMail(user, id)), o.mailId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.findSimilarMails(user, id, 5)), o.mailId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.listPieces(user, { mailId: id }, 10)), o.mailId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.listPieces(user, { documentId: id }, 10)), other.docs.alpha.documentId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.listPieces(user, { dossierId: id }, 10)), other.dossier.dossierId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.readPieceFields(user, [id])), other.docs.alpha.documentId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.readInputation(user, id, 1)), o.mailId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.resolveActiveActor(id)), other.users.member.userGroupId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.resolveImputableActor(user, id)), other.users.member.userGroupId, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.getActiveInputationType(id)), 1, { status: 'ok' });
        await expectIndistinguishable((id) => s.asTenant(self, () => data.readDeclaredDelegates(String(id), 'saisie')), instanceNo(other), { status: 'ok' });
        s.noLeak(await s.asTenant(self, () => data.readImputables(user, { limit: 50 })), other, 'acteurs imputables');
      });
    });

    // ── déclencheurs ──────────────────────────────────────────────────────────────────────────
    c.scenario('lecture', 'déclencheurs : liste et détail', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/workflows/triggers', token).expect(200);
        s.noLeak(list.body, other, 'liste des déclencheurs');
        s.check();
        expect((list.body as Array<{ wfTriggerId: number }>).map((x) => x.wfTriggerId)).toEqual([sd(self).triggerId]);
        await expectIndistinguishableHttp((id) => s.http.get(`/workflows/triggers/${id}`, token), sd(other).triggerId);
        const catalog = await s.http.get('/workflows/triggers/catalog', token).expect(200);
        s.noLeak(catalog.body, other, 'catalogue d’événements');
      });
    }, 'http');

    c.scenario('ecriture', 'déclencheurs : modification, suppression et références d’un autre tenant', async (s) => {
      await both(s);
      const triggers = s.get(WorkflowTriggersService);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const admin = self.users.admin.auth;
        const o = sd(other);
        await expectIndistinguishableHttp((id) => s.http.put(`/workflows/triggers/${id}`, token).send({ name: 'X' }), o.triggerId);
        await expectIndistinguishableHttp((id) => s.http.delete(`/workflows/triggers/${id}`, token), o.triggerId);
        const body = { name: 'Croisé', eventType: 'mail.arrived', conditions: {}, runAsUserGroupId: self.users.admin.userGroupId, isActive: true };
        await expectIndistinguishable((id) => s.asTenant(self, () => triggers.create(admin, { ...body, definitionId: id } as never)), o.definitionId);
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => triggers.create(admin, { ...body, definitionId: sd(self).definitionId, runAsUserGroupId: id } as never)),
          other.users.admin.userGroupId,
          { status: '4xx' },
        );
        const intact = await s.asTenant(other, () => s.capp.prisma.wfTrigger.findUniqueOrThrow({ where: { wfTriggerId: o.triggerId } }));
        s.check();
        expect(intact.name).toBe('Sur courrier');
      });
    });

    c.scenario('job', 'répartition d’un événement : seuls les déclencheurs du tenant de l’événement se déclenchent', async (s) => {
      await both(s);
      const dispatcher = s.get(WorkflowTriggerDispatcher);
      const prisma = s.capp.prisma;
      const count = (t: TenantWorld) => s.asTenant(t, () => prisma.wfInstance.count({ where: { triggerId: { not: null } } }));
      const event = (t: TenantWorld, key: string) => ({
        type: 'mail.arrived' as const,
        subjectType: 'mail' as const,
        subjectId: String(sd(t).mailId),
        occurredAt: new Date().toISOString(),
        occurrenceKey: key,
        tenantId: t.tenantId,
        fields: { mailType: 0, status: 1, hasDocument: false, hasDeadline: false },
      });
      await s.bothWays(async ({ self, other }) => {
        const beforeSelf = await count(self);
        const beforeOther = await count(other);
        const outcomes = await dispatcher.handle(event(self, `camp-${s.world.tag}-${self.key}`) as never);
        s.check(3);
        expect(outcomes.length).toBe(1);
        expect(await count(self)).toBe(beforeSelf + 1);
        expect(await count(other)).toBe(beforeOther);
        s.noLeak(outcomes, other, 'issues de répartition');
        // l'objet d'un autre tenant désigné par l'événement : aucun lancement
        const crossed = { ...event(self, `camp-x-${s.world.tag}-${self.key}`), subjectId: String(sd(other).mailId) };
        const before = await count(self);
        await dispatcher.handle(crossed as never);
        s.check();
        expect(await count(self)).toBe(before);
      });
    });

    c.scenario('job', 'consommateur de la file d’événements : tenant du job, job sans tenant, tenant suspendu', async (s) => {
      await both(s);
      const consumer = s.get(WorkflowEventsConsumer);
      const { A, B } = s.world;
      const job = (t: TenantWorld | null) => ({
        type: 'document.deposited',
        subjectType: 'document',
        subjectId: String(t ? t.docs.alpha.documentId : 1),
        occurredAt: new Date().toISOString(),
        fields: {},
        ...(t ? { tenantId: t.tenantId } : {}),
      });
      const ok = await consumer.processJob(job(A));
      const without = await consumer.processJob(job(null));
      const foreignType = await consumer.processJob({ ...job(A), type: 'mail.arrived', subjectType: 'mail' });
      s.check(3);
      expect(ok).toEqual({ accepted: true });
      expect(without).toEqual({ accepted: false });
      expect(foreignType).toEqual({ accepted: false });
      const unscoped = { unscoped: true, reason: 'campagne : suspension d’un tenant de test' } as const;
      await runAsPlatform(() => s.capp.prisma.tenant.update({ where: { tenantId: B.tenantId }, data: { status: 'suspended' } }), unscoped);
      try {
        const suspended = await consumer.processJob(job(B));
        const stillA = await consumer.processJob(job(A));
        s.check(2);
        expect(suspended).toEqual({ accepted: false });
        expect(stillA).toEqual({ accepted: true });
      } finally {
        await runAsPlatform(() => s.capp.prisma.tenant.update({ where: { tenantId: B.tenantId }, data: { status: 'active' } }), unscoped);
      }
    });
  },
);

// Campagne d'étanchéité — module `governance` : propositions de gouvernance (doublons, sensibilité),
// tableau de bord, validation, rejet, analyse. Les files de jobs sont remplacées par des doublures
// qui enregistrent ce qui est enfilé ; le reste (requêtes SQL, droits, services) est réel.
import { GED_GOVERNANCE_PROMPT_VERSION, GovernanceKind } from '@archivage/types';
import type { Queue } from 'bullmq';
import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { GED_GOVERNANCE_QUEUE_TOKEN } from '../../modules/governance/governance-queue.provider';
import { GovernanceController } from '../../modules/governance/governance.controller';
import { GovernanceModule } from '../../modules/governance/governance.module';
import { withTenantStamp } from '../../modules/queue/tenant-queue';
import {
  describeCampaign,
  expectIndistinguishableHttp,
  MISSING_ID,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { probeForeignRoutes } from './helpers-b.fake';

const jobs: Array<{ name: string; data: unknown }> = [];
const rawQueue = {
  add: async (name: string, data: unknown) => {
    jobs.push({ name, data });
    return { id: String(jobs.length) };
  },
  addBulk: async () => [],
  close: async () => undefined,
};
const governanceQueue = withTenantStamp(rawQueue as unknown as Queue);
const MARK = 'campagne-gouvernance';

describeCampaign(
  {
    module: 'governance',
    title: 'gouvernance (propositions, tableau de bord, analyse)',
    modules: [GovernanceModule],
    overrides: [
      { provide: GED_GOVERNANCE_QUEUE_TOKEN, useValue: governanceQueue },
      { provide: GED_AI_QUEUE_TOKEN, useValue: { add: async () => ({}), close: async () => undefined } },
    ],
  },
  (c) => {
    /** Proposition de sensibilité sur le document `alpha` du tenant ; renvoie son identifiant. */
    const seedSensitivity = async (s: Scenario, t: TenantWorld): Promise<number> => {
      const row = await s.asTenant(t, () =>
        s.capp.prisma.gedAiDecision.create({
          data: {
            documentId: t.docs.alpha.documentId,
            task: 7,
            mode: 1,
            model: MARK,
            promptVersion: GED_GOVERNANCE_PROMPT_VERSION,
            inputExcerpt: `Extrait ${t.marker}`,
            status: 0,
            confidence: 0.9,
            output: {
              schemaVersion: 1,
              kind: GovernanceKind.Sensibilite,
              score: 2,
              currentConfidentialiteId: null,
              currentRank: null,
              proposedConfidentialiteId: t.confidentialite.confidentialiteId,
              proposedRank: 1,
              direction: 'raise',
              reasons: ['keyword_secret'],
              detection: { deterministic: true, ai: false },
            },
          },
          select: { gedAiDecisionId: true },
        }),
      );
      return Number(row.gedAiDecisionId);
    };
    /** Proposition de doublon (beta est le doublon de alpha). */
    const seedDuplicate = async (s: Scenario, t: TenantWorld): Promise<number> => {
      const row = await s.asTenant(t, () =>
        s.capp.prisma.gedAiDecision.create({
          data: {
            documentId: t.docs.beta.documentId,
            task: 5,
            mode: 1,
            model: MARK,
            promptVersion: GED_GOVERNANCE_PROMPT_VERSION,
            inputExcerpt: `Doublon ${t.marker}`,
            status: 0,
            confidence: 1,
            output: {
              schemaVersion: 1,
              kind: GovernanceKind.DoublonExact,
              method: 'file_hash',
              similarity: 1,
              groupKey: `dup:${t.docs.alpha.documentId}`,
              originalDocumentId: t.docs.alpha.documentId,
              duplicateDocumentId: t.docs.beta.documentId,
              proposedAction: 'archive_duplicate',
            },
          },
          select: { gedAiDecisionId: true },
        }),
      );
      return Number(row.gedAiDecisionId);
    };
    const statusOf = async (s: Scenario, t: TenantWorld, id: number): Promise<number | undefined> =>
      (
        await s.asTenant(t, () =>
          s.capp.prisma.gedAiDecision.findFirst({ where: { gedAiDecisionId: BigInt(id) }, select: { status: true } }),
        )
      )?.status;
    const withDecisions = async (s: Scenario, fn: () => Promise<void>): Promise<void> => {
      try {
        await fn();
      } finally {
        for (const t of [s.world.A, s.world.B]) {
          await s.asTenant(t, () => s.capp.prisma.gedAiDecision.deleteMany({ where: { model: MARK } }));
        }
        jobs.length = 0;
      }
    };
    const against = (other: TenantWorld, ids: number[]): ForbiddenSet => ({
      ids: { ...other.forbidden.ids, gedAiDecisionId: ids },
      strings: [...other.forbidden.strings, `Extrait ${other.marker}`, `Doublon ${other.marker}`],
    });

    c.scenario('liste', 'HTTP : propositions listées et tableau de bord limités au tenant', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const mine = [await seedSensitivity(s, self), await seedDuplicate(s, self)];
          const dashBefore = await s.http.get('/governance/dashboard', s.token(self, 'admin'));
          const theirs = [await seedSensitivity(s, other), await seedDuplicate(s, other), await seedSensitivity(s, other)];
          const list = await s.http.get('/governance/proposals?pageSize=100', s.token(self, 'admin'));
          const dashAfter = await s.http.get('/governance/dashboard', s.token(self, 'admin'));
          const ids = (list.body as { items: Array<{ id: string }> }).items.map((i) => Number(i.id));
          s.check(5);
          expect(list.status).toBe(200);
          expect(ids).toEqual(expect.arrayContaining(mine));
          expect(ids.some((id) => theirs.includes(id))).toBe(false);
          s.noLeak(responseBody(list), against(other, theirs), 'GET /governance/proposals');
          // Les propositions de l'autre tenant ne bougent aucun compteur.
          expect((responseBody(dashAfter) as { totals: unknown }).totals).toEqual((responseBody(dashBefore) as { totals: unknown }).totals);
          s.noLeak(responseBody(dashAfter), against(other, theirs), 'GET /governance/dashboard');
        });
      });
    }, 'http');

    c.scenario('lecture', 'HTTP : proposition de l’autre tenant = réponse d’une proposition inexistante', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await seedDuplicate(s, other);
          const token = s.token(self, 'admin');
          await expectIndistinguishableHttp((id) => s.http.get(`/governance/proposals/${id}`, token), theirs);
          await expectIndistinguishableHttp((id) => s.http.get(`/governance/proposals?documentId=${id}`, token), other.docs.beta.documentId, { status: 'ok' });
          s.check();
          const own = await s.http.get(`/governance/proposals/${await seedSensitivity(s, self)}`, token);
          expect(own.status).toBe(200);
        });
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : valider ou rejeter la proposition de l’autre tenant = réponse d’une proposition inexistante, sans effet', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirsDup = await seedDuplicate(s, other);
          const theirsSens = await seedSensitivity(s, other);
          const token = s.token(self, 'admin');
          for (const id of [theirsDup, theirsSens]) {
            await expectIndistinguishableHttp((x) => s.http.post(`/governance/proposals/${x}/validate`, token).send({}), id);
            await expectIndistinguishableHttp((x) => s.http.post(`/governance/proposals/${x}/reject`, token).send({}), id);
          }
          s.check(4);
          expect(await statusOf(s, other, theirsDup)).toBe(0);
          expect(await statusOf(s, other, theirsSens)).toBe(0);
          // Le document de l'autre tenant n'a pas bougé : même niveau de confidentialité.
          const doc = await s.asTenant(other, () =>
            s.capp.prisma.document.findFirst({ where: { documentId: other.docs.alpha.documentId }, select: { confidentialiteId: true, isArchived: true } }),
          );
          expect(doc?.confidentialiteId ?? null).not.toBe(self.confidentialite.confidentialiteId);
          const beta = await s.asTenant(other, () =>
            s.capp.prisma.document.findFirst({ where: { documentId: other.docs.beta.documentId }, select: { isArchived: true } }),
          );
          expect(beta).not.toBeNull();
        });
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : analyse demandée sur des documents de l’autre tenant = documents inexistants, rien d’enfilé pour lui', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const token = s.token(self, 'admin');
          await expectIndistinguishableHttp(
            (id) => s.http.post('/governance/analyze', token).send({ documentId: id }),
            other.docs.alpha.documentId,
          );
          jobs.length = 0;
          const mixed = await s.http
            .post('/governance/analyze', token)
            .send({ documentIds: [self.docs.alpha.documentId, other.docs.alpha.documentId, other.docs.beta.documentId, MISSING_ID] });
          const queuedIds = JSON.stringify(jobs.map((j) => j.data));
          s.check(5);
          expect(mixed.status).toBe(202);
          expect((mixed.body as { queued: number; ignored: number }).queued).toBe(1);
          expect((mixed.body as { ignored: number }).ignored).toBe(3);
          expect(queuedIds).toContain(String(self.docs.alpha.documentId));
          // Aucun document de l'autre tenant n'est enfilé.
          s.noLeak(JSON.parse(queuedIds), { ids: { documentId: [other.docs.alpha.documentId, other.docs.beta.documentId] }, strings: [] }, 'jobs enfilés');
        });
      });
    }, 'http');

    c.scenario('ecriture', 'HTTP : « tout analyser » réservé à l’administrateur et limité à son tenant', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self }) => {
          const admin = await s.http.post('/governance/analyze', s.token(self, 'admin')).send({ all: true });
          s.check(3);
          expect(admin.status).toBe(202);
          const job = jobs[jobs.length - 1];
          expect(JSON.stringify(job?.data)).toContain(`"tenantId":${self.tenantId}`);
          // Sans le menu, le rôle membre est refusé avant toute lecture.
          const denied = await s.http.post('/governance/analyze', s.token(self, 'member')).send({ all: true });
          expect(denied.status).toBe(403);
        });
      });
    }, 'http');

    c.scenario('lecture', 'HTTP : sans le menu « Gouvernance », toutes les routes sont refusées', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await seedSensitivity(s, other);
          for (const token of [s.token(self, 'member'), s.token(self, 'reader')]) {
            for (const path of ['/governance/dashboard', '/governance/proposals', `/governance/proposals/${theirs}`]) {
              const res = await s.http.get(path, token);
              s.check(2);
              expect(res.status).toBe(403);
              s.noLeak(responseBody(res), against(other, [theirs]), `GET ${path}`);
            }
          }
        });
      });
    }, 'http');

    c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’une proposition de l’autre tenant', async (s) => {
      await withDecisions(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await seedDuplicate(s, other);
          const played = await probeForeignRoutes(s, [GovernanceController], {
            token: s.token(self, 'admin'),
            foreignId: theirs,
            other,
            bodies: { 'POST /governance/proposals/:id/validate': {}, 'POST /governance/proposals/:id/reject': {} },
          });
          s.check(2);
          expect(played).toBeGreaterThanOrEqual(4);
          expect(await statusOf(s, other, theirs)).toBe(0);
        });
      });
    }, 'http');
  },
);

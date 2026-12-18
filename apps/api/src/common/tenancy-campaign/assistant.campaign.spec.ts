// Campagne d'étanchéité — module `assistant` : échanges, messages, propositions d'actions (confirmation, refus),
// jobs d'expiration et de reprise, purge. Dépendances externes : files de l'IA et des vecteurs (doublures) ;
// aucun fournisseur d'IA n'est configuré (les messages ne sont pas envoyés au modèle).
import { AsstActionTool, AsstMessageRole, AsstProposalStatus, type AsstProposedAction } from '@archivage/types';

// Le vrai convertisseur HTML de l'éditeur (ESM pur) n'est pas chargeable sous jest : doublure du dépôt.
jest.mock('@archivage/editor/server', () => jest.requireActual('../../modules/collab/persistence/editor-server.fake'));

import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { AssistantModule } from '../../modules/assistant/assistant.module';
import {
  ASST_CONVERSATIONS,
  ASST_IDENTITY,
  ASST_PROPOSAL_STORE,
  type AsstConversationsPort,
  type AsstIdentityPort,
  type AsstProposalStore,
} from '../../modules/assistant/assistant.contracts';
import { AsstExecutorService } from '../../modules/assistant/executor/asst-executor.service';
import { AsstPurgeService } from '../../modules/assistant/store/asst-purge.service';
import { asstArgsHash } from '../../modules/assistant/store/asst-proposal-hash';
import { GED_EMBEDDING_QUEUE_TOKEN } from '../../modules/semantic-search/embedding-queue.provider';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishableHttp,
} from './harness/index.fake';
import { createQueueDouble } from './helpers-c.fake';

const aiQueue = createQueueDouble(GED_AI_QUEUE_TOKEN, 'ged-ai');
const embeddingQueue = createQueueDouble(GED_EMBEDDING_QUEUE_TOKEN, 'ged-embedding');
const HOUR = 3_600_000;

interface AsstSeed {
  conversationId: string;
  messageId: string;
  proposalId: string;
  proposalHash: string;
  expiredProposalId: string;
  expiredHash: string;
  purgeConversationId: string;
}
const seeds = new Map<number, AsstSeed>();
const num = (id: string): number => Number(id);

const actionsFor = (mailId: number): AsstProposedAction[] => [
  { tool: AsstActionTool.Relance, args: { mailId, mailInputationId: 1, recipientUserGroupId: 1, message: 'Relance commune' } },
];

describeCampaign(
  {
    module: 'assistant',
    title: 'assistant (échanges, propositions, jobs)',
    modules: [AssistantModule],
    overrides: [
      { provide: GED_AI_QUEUE_TOKEN, useValue: aiQueue.queue },
      { provide: GED_EMBEDDING_QUEUE_TOKEN, useValue: embeddingQueue.queue },
    ],
  },
  (c) => {
    const store = (s: Scenario) => s.get<AsstProposalStore>(ASST_PROPOSAL_STORE);

    const seed = async (s: Scenario, t: TenantWorld): Promise<AsstSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const st = store(s);
      const userId = t.users.admin.userId;
      const userGroupId = t.users.admin.userGroupId;
      const out = await s.asTenant(t, async () => {
        const now = new Date();
        const past = new Date(now.getTime() - 2 * HOUR);
        const conv = await st.createConversation({ userId, userGroupId, title: 'Échange commun', now });
        const msg = await st.appendMessage(userId, { conversationId: conv.conversationId, role: AsstMessageRole.User, content: 'Question commune' }, now);
        const actions = actionsFor(1);
        const live = await st.createProposal(
          { conversationId: conv.conversationId, messageId: (msg as { messageId: string }).messageId, userId, userGroupId, actions, summary: 'Résumé commun', argsHash: asstArgsHash(actions), expiresAt: new Date(now.getTime() + 10 * 60_000) },
          now,
        );
        const stale = await st.createProposal(
          { conversationId: conv.conversationId, messageId: (msg as { messageId: string }).messageId, userId, userGroupId, actions, summary: 'Résumé échu', argsHash: asstArgsHash(actions), expiresAt: new Date(past.getTime() + 5 * 60_000) },
          past,
        );
        const toPurge = await st.createConversation({ userId, userGroupId, title: 'À purger', now: past });
        return { conv, msg, live, stale, toPurge };
      });
      const res: AsstSeed = {
        conversationId: out.conv.conversationId,
        messageId: (out.msg as { messageId: string }).messageId,
        proposalId: out.live.proposalId,
        proposalHash: out.live.argsHash,
        expiredProposalId: out.stale.proposalId,
        expiredHash: out.stale.argsHash,
        purgeConversationId: out.toPurge.conversationId,
      };
      seeds.set(t.tenantId, res);
      return res;
    };
    const both = async (s: Scenario) => ({ a: await seed(s, s.world.A), b: await seed(s, s.world.B) });
    const sd = (t: TenantWorld): AsstSeed => seeds.get(t.tenantId) as AsstSeed;

    c.scenario('lecture', 'échanges : liste et détail', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/assistant/conversations?limit=50&offset=0', token).expect(200);
        s.noLeak(list.body, other, 'liste des échanges');
        s.check();
        const ids = (list.body as { items: Array<{ conversationId: string }> }).items.map((i) => i.conversationId);
        expect(ids).toContain(sd(self).conversationId);
        expect(ids).not.toContain(sd(other).conversationId);
        const detail = await s.http.get(`/assistant/conversations/${sd(self).conversationId}`, token).expect(200);
        s.noLeak(detail.body, other, 'détail de l’échange');
        await expectIndistinguishableHttp((id) => s.http.get(`/assistant/conversations/${id}`, token), num(sd(other).conversationId));
        await expectIndistinguishableHttp((id) => s.http.get(`/assistant/proposals/${id}`, token), num(sd(other).proposalId));
        // Les menus restent exigés : un utilisateur sans droit n'obtient rien.
        const reader = await s.http.get('/assistant/conversations?limit=5&offset=0', s.token(self, 'reader'));
        s.check();
        expect(reader.status).toBe(403);
      });
    }, 'http');

    c.scenario('ecriture', 'échanges : message, suppression, confirmation et refus croisés', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other);
        await expectIndistinguishableHttp((id) => s.http.post(`/assistant/conversations/${id}/messages`, token).send({ content: 'Bonjour' }), num(o.conversationId));
        await expectIndistinguishableHttp((id) => s.http.delete(`/assistant/conversations/${id}`, token), num(o.conversationId));
        await expectIndistinguishableHttp((id) => s.http.post(`/assistant/proposals/${id}/confirm`, token).send({ argsHash: o.proposalHash }), num(o.proposalId));
        await expectIndistinguishableHttp((id) => s.http.post(`/assistant/proposals/${id}/refuse`, token).send({ reason: 'non' }), num(o.proposalId));
        const intact = await s.asTenant(other, () => s.capp.prisma.asstProposal.findUniqueOrThrow({ where: { asstProposalId: BigInt(o.proposalId) } }));
        const conv = await s.asTenant(other, () => s.capp.prisma.asstConversation.findUniqueOrThrow({ where: { asstConversationId: BigInt(o.conversationId) } }));
        s.check(2);
        expect(intact.status).toBe(AsstProposalStatus.Proposed);
        expect(conv.deletedAt).toBeNull();
      });
    }, 'http');

    c.scenario('ecriture', 'magasin : écritures sur un échange, un message ou une proposition d’un autre tenant', async (s) => {
      await both(s);
      const st = store(s);
      await s.bothWays(async ({ self, other }) => {
        const o = sd(other);
        const userId = self.users.admin.userId;
        const userGroupId = self.users.admin.userGroupId;
        const now = new Date();
        const actions = actionsFor(1);
        s.check(6);
        // lecture
        expect(await s.asTenant(self, () => st.getConversation(userId, o.conversationId))).toBeNull();
        expect(await s.asTenant(self, () => st.getProposal(userId, o.proposalId))).toBeNull();
        expect(await s.asTenant(self, () => st.getProposalActor(userId, o.proposalId))).toBeNull();
        // ajout d'un message dans l'échange d'un autre tenant
        expect(await s.asTenant(self, () => st.appendMessage(userId, { conversationId: o.conversationId, role: AsstMessageRole.User, content: 'Intrus' }, now))).toBeNull();
        // proposition rattachée au message d'un autre tenant : refusée comme un message inconnu
        await expect(
          s.asTenant(self, () =>
            st.createProposal(
              { conversationId: o.conversationId, messageId: o.messageId, userId, userGroupId, actions, summary: 'Intrus', argsHash: asstArgsHash(actions), expiresAt: new Date(now.getTime() + 60_000) },
              now,
            ),
          ),
        ).rejects.toMatchObject({ errorCode: 'not_found' });
        // transition sur la proposition d'un autre tenant : sans effet
        expect(
          await s.asTenant(self, () =>
            st.transitionProposal({ proposalId: o.proposalId, expectedRowVersion: 0, expectedStatus: AsstProposalStatus.Proposed, to: AsstProposalStatus.Refused, now }),
          ),
        ).toBeNull();
        expect(await s.asTenant(self, () => st.deleteConversation(userId, o.conversationId, now))).toBe(false);
        const intact = await s.asTenant(other, () => s.capp.prisma.asstProposal.findUniqueOrThrow({ where: { asstProposalId: BigInt(o.proposalId) } }));
        expect(intact.status).toBe(AsstProposalStatus.Proposed);
      });
    });

    c.scenario('job', 'expiration des propositions : chaque tenant n’expire que les siennes', async (s) => {
      await both(s);
      const executor = s.get(AsstExecutorService);
      const st = store(s);
      const statusOf = (t: TenantWorld, id: string) =>
        s.asTenant(t, async () => (await s.capp.prisma.asstProposal.findUniqueOrThrow({ where: { asstProposalId: BigInt(id) } })).status);
      const { A, B } = s.world;
      const dueA = await s.asTenant(A, () => st.listExpirableProposals(new Date(), 50));
      s.noLeak(dueA, B, 'propositions échues');
      s.check(2);
      expect(dueA.map((p) => p.proposalId)).toContain(sd(A).expiredProposalId);
      expect(dueA.map((p) => p.proposalId)).not.toContain(sd(B).expiredProposalId);
      const expiredA = await s.asTenant(A, () => executor.expireDue(new Date(), 50));
      s.check(3);
      expect(expiredA).toBeGreaterThanOrEqual(1);
      expect(await statusOf(A, sd(A).expiredProposalId)).toBe(AsstProposalStatus.Expired);
      // le tenant B n'a pas été touché par le passage dans le contexte A
      expect(await statusOf(B, sd(B).expiredProposalId)).toBe(AsstProposalStatus.Proposed);
      const expiredB = await s.asTenant(B, () => executor.expireDue(new Date(), 50));
      s.check(2);
      expect(expiredB).toBeGreaterThanOrEqual(1);
      expect(await statusOf(B, sd(B).expiredProposalId)).toBe(AsstProposalStatus.Expired);
      // la proposition en cours de validité reste intacte dans les deux tenants
      expect(await statusOf(A, sd(A).proposalId)).toBe(AsstProposalStatus.Proposed);
      // reprise des propositions interrompues : sans effet chez l'autre tenant
      const recovered = await s.asTenant(A, () => executor.recoverInterrupted(new Date(), 50));
      s.check();
      expect(recovered).toBe(0);
    });

    c.scenario('job', 'purge des échanges : le passage d’un tenant ne supprime que ses échanges', async (s) => {
      await both(s);
      const purge = s.get(AsstPurgeService);
      const { A, B } = s.world;
      const exists = (t: TenantWorld, id: string) =>
        s.asTenant(t, () => s.capp.prisma.asstConversation.count({ where: { asstConversationId: BigInt(id) } }));
      // on avance l'échéance de purge de l'échange A seulement
      await s.asTenant(A, () => s.capp.prisma.asstConversation.update({ where: { asstConversationId: BigInt(sd(A).purgeConversationId) }, data: { purgeAt: new Date(Date.now() - HOUR) } }));
      const done = await s.asTenant(A, () => purge.purgeDue(new Date()));
      s.check(4);
      expect(done.purged).toBeGreaterThanOrEqual(1);
      expect(await exists(A, sd(A).purgeConversationId)).toBe(0);
      expect(await exists(B, sd(B).purgeConversationId)).toBe(1);
      expect(await exists(A, sd(A).conversationId)).toBe(1);
    });

    c.scenario('lecture', 'identité : un jeton d’un autre tenant est refusé et les services restent dans leur contexte', async (s) => {
      await both(s);
      const identity = s.get<AsstIdentityPort>(ASST_IDENTITY);
      const conversations = s.get<AsstConversationsPort>(ASST_CONVERSATIONS);
      const { A, B } = s.world;
      // jeton de B présenté dans le contexte A : identité refusée
      await expect(s.asTenant(A, () => identity.resolve(B.users.admin.auth))).rejects.toMatchObject({ errorCode: 'identity_refused' });
      // même utilisateur, bon contexte : accepté, et la liste ne montre que ses échanges
      const idA = await s.asTenant(A, () => identity.resolve(A.users.admin.auth));
      const list = await s.asTenant(A, () => conversations.list(idA, { limit: 50, offset: 0 }));
      s.check(2);
      s.noLeak(list, B, 'liste de l’assistant');
      expect(list.items.some((i) => i.conversationId === sd(A).conversationId)).toBe(true);
    });
  },
);

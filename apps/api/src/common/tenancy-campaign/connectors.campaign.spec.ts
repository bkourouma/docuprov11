// Campagne d'étanchéité — modules `connectors` (administration, synchronisation, éléments, webhook public)
// et `connector-roots` (racines et hôtes autorisés par tenant, réservés à l'exploitant).
// Dépendances externes : files de synchronisation et du webhook (doublures), magasin d'état OAuth (mémoire).
// Aucun accès réseau : les connecteurs sont de type dossier partagé, sous des dossiers temporaires.
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TenantForeignKeyError, runAsPlatform } from '@archivage/db';
import { ConnectorRootsModule } from '../../modules/connector-roots/connector-roots.module';
import { ConnectorRootsService } from '../../modules/connector-roots/connector-roots.service';
import { ConnectorsModule } from '../../modules/connectors/connectors.module';
import { GED_CONNECTOR_QUEUE_TOKEN } from '../../modules/connectors/connectors-queue.provider';
import { PlatformAuditModule } from '../../modules/platform/platform-audit.module';
import { GED_OAUTH_STATE_STORE, type OAuthStateStore } from '../../modules/connectors/oauth-state.store';
import { GED_WHATSAPP_QUEUE_TOKEN } from '../../modules/connectors/whatsapp-queue.provider';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishableHttp,
} from './harness/index.fake';
import { createQueueDouble } from './helpers-c.fake';

const syncQueue = createQueueDouble(GED_CONNECTOR_QUEUE_TOKEN, 'ged-connector');
const whatsappQueue = createQueueDouble(GED_WHATSAPP_QUEUE_TOKEN, 'ged-whatsapp');
const memoryOAuthStore: OAuthStateStore = (() => {
  const map = new Map<string, Parameters<OAuthStateStore['put']>[1]>();
  return {
    put: async (nonce, record) => void map.set(nonce, record),
    take: async (nonce) => {
      const r = map.get(nonce) ?? null;
      map.delete(nonce);
      return r;
    },
  };
})();

interface ConnSeed {
  connectorId: number;
  runId: number;
  itemId: number;
  crossItemId: number;
  whatsappId: number;
  rootDir: string;
}
const seeds = new Map<number, ConnSeed>();
const baseDir = mkdtempSync(join(tmpdir(), 'mtc-connectors-'));
const OPERATOR = { accountId: 1, label: 'Exploitant de campagne' };

afterAll(() => rmSync(baseDir, { recursive: true, force: true }));

describeCampaign(
  {
    module: 'connectors',
    title: 'connecteurs de sources et racines autorisées',
    modules: [ConnectorsModule, ConnectorRootsModule, PlatformAuditModule],
    overrides: [
      { provide: GED_CONNECTOR_QUEUE_TOKEN, useValue: syncQueue.queue },
      { provide: GED_WHATSAPP_QUEUE_TOKEN, useValue: whatsappQueue.queue },
      { provide: GED_OAUTH_STATE_STORE, useValue: memoryOAuthStore },
    ],
  },
  (c) => {
    const rights = (t: TenantWorld) => ({ principalMap: {}, fallbackUserGroupIds: [t.users.admin.userGroupId] });

    const seed = async (s: Scenario, t: TenantWorld, other: TenantWorld): Promise<ConnSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const prisma = s.capp.prisma;
      const rootDir = join(baseDir, `racine-${t.key}`);
      mkdirSync(rootDir, { recursive: true });
      await s.get(ConnectorRootsService).create({ tenantId: t.tenantId, kind: 'folder', value: rootDir, label: 'Racine de campagne' }, OPERATOR);
      const created = await s.asTenant(t, async () => {
        const connector = await prisma.gedSourceConnector.create({
          data: { label: 'Connecteur commun', connectorType: 'filesystem', mode: 0, status: 0, isActive: true, config: { rootPath: rootDir, rights: rights(t) } },
        });
        const run = await prisma.gedSourceSyncRun.create({ data: { connectorId: connector.gedSourceConnectorId, status: 1 } });
        const item = await prisma.gedSourceItem.create({
          data: { connectorId: connector.gedSourceConnectorId, externalId: 'element-commun', name: 'Élément commun', originPath: '/commun/element.pdf', contentHash: 'ab'.repeat(32) },
        });
        const whatsapp = await prisma.gedSourceConnector.create({
          data: { label: 'WhatsApp commun', connectorType: 'whatsapp', mode: 1, status: 0, isActive: true, config: { rights: rights(t) } },
        });
        return { connector, run, item, whatsapp };
      });
      const out: ConnSeed = {
        connectorId: created.connector.gedSourceConnectorId,
        runId: Number(created.run.gedSourceSyncRunId),
        itemId: Number(created.item.gedSourceItemId),
        crossItemId: 0,
        whatsappId: created.whatsapp.gedSourceConnectorId,
        rootDir,
      };
      seeds.set(t.tenantId, out);
      void other;
      return out;
    };
    const both = async (s: Scenario) => ({
      a: await seed(s, s.world.A, s.world.B),
      b: await seed(s, s.world.B, s.world.A),
    });
    const sd = (t: TenantWorld): ConnSeed => seeds.get(t.tenantId) as ConnSeed;

    c.scenario('lecture', 'connecteurs : liste, détail, historique et éléments', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const list = await s.http.get('/ged/connectors', token).expect(200);
        s.noLeak(list.body, other, 'liste des connecteurs');
        s.check();
        const ids = (list.body as Array<{ id?: number; gedSourceConnectorId?: number }>).map((r) => r.id ?? r.gedSourceConnectorId);
        expect(ids).toContain(sd(self).connectorId);
        expect(ids).not.toContain(sd(other).connectorId);
        const own = await s.http.get(`/ged/connectors/${sd(self).connectorId}`, token).expect(200);
        s.noLeak(own.body, other, 'détail');
        const runs = await s.http.get(`/ged/connectors/${sd(self).connectorId}/runs`, token).expect(200);
        s.noLeak(runs.body, other, 'historique');
        const items = await s.http.get(`/ged/connectors/${sd(self).connectorId}/items?q=commun`, token).expect(200);
        s.noLeak(items.body, other, 'éléments');
        s.check();
        expect((items.body as { total: number }).total).toBe(1);
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/connectors/${id}`, token), sd(other).connectorId);
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/connectors/${id}/runs`, token), sd(other).connectorId);
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/connectors/${id}/items`, token), sd(other).connectorId);
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/connectors/${sd(self).connectorId}/items/${id}`, token), sd(other).itemId);
        await expectIndistinguishableHttp((id) => s.http.get(`/ged/connectors/${id}/items/${sd(self).itemId}`, token), sd(other).connectorId);
        const member = await s.http.get('/ged/connectors', s.token(self, 'member'));
        s.check();
        expect(member.status).toBe(403);
      });
    }, 'http');

    c.scenario('lecture', 'éléments : le doublon d’un élément d’un autre tenant n’est pas exposé', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const prisma = s.capp.prisma;
      // élément de A qui désigne un élément de B comme original (clé étrangère scalaire non vérifiée par le client)
      const cross = await s.asTenant(A, () =>
        prisma.gedSourceItem.create({
          data: { connectorId: sd(A).connectorId, externalId: `doublon-${s.world.tag}`, name: 'Doublon croisé', state: 3, duplicateOfId: BigInt(sd(B).itemId) },
        }).catch((e: unknown) => {
          // le client refuse la référence vers un élément d'un autre tenant : garde-fou en amont, attendu
          if (e instanceof TenantForeignKeyError) return null;
          throw e;
        }),
      );
      if (!cross) {
        s.check();
        return;
      }
      const res = await s.http.get(`/ged/connectors/${sd(A).connectorId}/items/${Number(cross.gedSourceItemId)}`, s.token(A)).expect(200);
      s.noLeak(res.body, B, 'doublon croisé');
      s.check();
      expect((res.body as { duplicateOf: unknown }).duplicateOf).toBeNull();
    }, 'http');

    c.scenario('ecriture', 'connecteurs : modification, activation, test et synchronisation d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const o = sd(other).connectorId;
        await expectIndistinguishableHttp((id) => s.http.put(`/ged/connectors/${id}`, token).send({ label: 'Intrus' }), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/deactivate`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/activate`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/test`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/sync`, token), o);
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/oauth/start`, token).send({}), o, { status: '4xx' });
        const intact = await s.asTenant(other, () => s.capp.prisma.gedSourceConnector.findUniqueOrThrow({ where: { gedSourceConnectorId: o } }));
        s.check(2);
        expect(intact.label).toBe('Connecteur commun');
        expect(intact.isActive).toBe(true);
      });
    }, 'http');

    c.scenario('ecriture', 'création : dossier cible, groupe de droits et racine d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const create = (over: Record<string, unknown>) =>
          s.http.post('/ged/connectors', token).send({
            label: `Création ${self.key}`,
            connectorType: 'filesystem',
            mode: 0,
            config: { rootPath: sd(self).rootDir, rights: rights(self) },
            ...over,
          });
        // dossier cible d'un autre tenant : même refus qu'un dossier inexistant
        await expectIndistinguishableHttp((id) => create({ targetDossierId: id }), other.dossier.dossierId, { status: 400 });
        // groupe de droits d'un autre tenant : même refus qu'un groupe inexistant
        await expectIndistinguishableHttp(
          (id) => create({ config: { rootPath: sd(self).rootDir, rights: { principalMap: {}, fallbackUserGroupIds: [id] } } }),
          other.users.admin.userGroupId,
          { status: 400 },
        );
        // dossier partagé recouvrant la racine d'un autre tenant : même refus qu'un dossier hors des racines
        const outside = join(baseDir, 'hors-racines');
        mkdirSync(outside, { recursive: true });
        await expectIndistinguishableHttp(
          (id) => create({ config: { rootPath: id === 1 ? sd(other).rootDir : outside, rights: rights(self) } }),
          1,
          { status: 400, missingId: 2 },
        );
        // création conforme : visible chez soi seulement
        const ok = await create({ label: `Conforme ${self.key}-${s.world.tag}` });
        s.check();
        expect(ok.status).toBe(201);
        s.noLeak(ok.body, other, 'création');
        const stray = await s.asTenant(other, () => s.capp.prisma.gedSourceConnector.count({ where: { label: `Conforme ${self.key}-${s.world.tag}` } }));
        s.check();
        expect(stray).toBe(0);
      });
    }, 'http');

    c.scenario('job', 'synchronisation : le job porte le tenant, rien n’est mis en file pour un autre tenant', async (s) => {
      await both(s);
      syncQueue.clear();
      await s.bothWays(async ({ self, other }) => {
        await expectIndistinguishableHttp((id) => s.http.post(`/ged/connectors/${id}/sync`, s.token(self)), sd(other).connectorId);
        s.check();
        expect(syncQueue.jobs.length).toBe(0);
        const ok = await s.http.post(`/ged/connectors/${sd(self).connectorId}/sync`, s.token(self)).expect(200);
        s.noLeak(ok.body, other, 'synchronisation');
        s.check(2);
        expect(syncQueue.jobs.length).toBe(1);
        expect((syncQueue.jobs[0].data as { tenantId: number }).tenantId).toBe(self.tenantId);
        syncQueue.clear();
      });
    }, 'http');

    c.scenario('ecriture', 'rotation des clés : jamais d’effet sur les connecteurs de l’autre tenant', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const before = await s.asTenant(B, () => s.capp.prisma.gedSourceConnector.findMany({ orderBy: { gedSourceConnectorId: 'asc' } }));
      const res = await s.http.post('/ged/connectors/rotate-keys', s.token(A));
      s.check(2);
      expect([200, 503]).toContain(res.status);
      s.noLeak(res.body, B, 'rotation');
      const after = await s.asTenant(B, () => s.capp.prisma.gedSourceConnector.findMany({ orderBy: { gedSourceConnectorId: 'asc' } }));
      expect(JSON.stringify(after)).toBe(JSON.stringify(before));
    }, 'http');

    c.scenario('lecture', 'webhook public : un connecteur d’un tenant suspendu répond comme un connecteur inconnu', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const unscoped = { unscoped: true, reason: 'campagne : suspension d’un tenant de test' } as const;
      const url = (id: number) => `/ged/webhooks/whatsapp/${id}?hub.mode=subscribe&hub.verify_token=jeton-de-campagne&hub.challenge=123`;
      const own = await s.http.get(url(sd(A).whatsappId));
      s.check();
      expect(own.status).toBe(403);
      await runAsPlatform(() => s.capp.prisma.tenant.update({ where: { tenantId: B.tenantId }, data: { status: 'suspended' } }), unscoped);
      try {
        await expectIndistinguishableHttp((id) => s.http.get(url(id)), sd(B).whatsappId, { status: 403 });
      } finally {
        await runAsPlatform(() => s.capp.prisma.tenant.update({ where: { tenantId: B.tenantId }, data: { status: 'active' } }), unscoped);
      }
      // aucune file alimentée par ces requêtes de vérification
      s.check();
      expect(whatsappQueue.jobs.length).toBe(0);
    }, 'http');

    // ── connector-roots ───────────────────────────────────────────────────────────────────────
    c.scenario('lecture', 'racines : consultation limitée au tenant courant', async (s) => {
      await both(s);
      const roots = s.get(ConnectorRootsService);
      await s.bothWays(async ({ self, other }) => {
        const own = await s.asTenant(self, () => roots.isFolderAllowed(sd(self).rootDir));
        const sub = await s.asTenant(self, () => roots.isFolderAllowed(join(sd(self).rootDir, 'sous-dossier')));
        const foreign = await s.asTenant(self, () => roots.isFolderAllowed(sd(other).rootDir));
        const foreignSub = await s.asTenant(self, () => roots.isFolderAllowed(join(sd(other).rootDir, 'sous-dossier')));
        s.check(4);
        expect(own).toBe(true);
        expect(sub).toBe(true);
        expect(foreign).toBe(false);
        expect(foreignSub).toBe(false);
        // hôte autorisé pour l'autre tenant : refusé chez soi
        await s.asTenant(other, () => s.capp.prisma.connectorRoot.create({ data: { kind: 'host', value: `interne-${other.key}-${s.world.tag}.test` } as never }).catch(() => null));
        s.check();
        expect(await s.asTenant(self, () => roots.isHostAllowed(`interne-${other.key}-${s.world.tag}.test`))).toBe(false);
      });
    });

    c.scenario('ecriture', 'racines : attribution à l’exploitant seulement, recouvrement refusé, routes fermées au tenant', async (s) => {
      await both(s);
      const roots = s.get(ConnectorRootsService);
      const { A, B } = s.world;
      // recouvrement de la racine de l'autre tenant : refusé, rien n'est créé
      const before = await runAsPlatform(() => s.capp.prisma.connectorRoot.count({ where: { tenantId: A.tenantId } }), { unscoped: true, reason: 'campagne : comptage' });
      await expect(roots.create({ tenantId: A.tenantId, kind: 'folder', value: sd(B).rootDir }, OPERATOR)).rejects.toMatchObject({ status: 409 });
      await expect(roots.create({ tenantId: A.tenantId, kind: 'folder', value: join(sd(B).rootDir, 'sous') }, OPERATOR)).rejects.toMatchObject({ status: 409 });
      const after = await runAsPlatform(() => s.capp.prisma.connectorRoot.count({ where: { tenantId: A.tenantId } }), { unscoped: true, reason: 'campagne : comptage' });
      s.check(3);
      expect(after).toBe(before);
      // routes d'exploitant : fermées à un administrateur de tenant, dans les deux sens
      await s.bothWays(async ({ self }) => {
        const token = s.token(self);
        const list = await s.http.get('/platform/connector-roots', token);
        const create = await s.http.post('/platform/connector-roots', token).send({ tenantId: self.tenantId, kind: 'host', value: 'intrus.test' });
        const remove = await s.http.delete('/platform/connector-roots/1', token);
        s.check(3);
        expect([list.status, create.status, remove.status].every((st) => st === 401 || st === 403 || st === 404)).toBe(true);
      });
    }, 'http');
  },
);

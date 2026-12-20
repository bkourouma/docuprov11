// Campagne d'étanchéité — module `scan-agent-keys` : clés d'agent de numérisation. Gestion réservée
// à l'administrateur du tenant ; la clé en clair n'est renvoyée qu'à l'émission ; une clé ne donne
// accès qu'à son tenant, une clé révoquée est refusée, une clé ne gère jamais les clés.
// Une route d'essai déclarée ici (`@AllowScanAgentKey()`) lit le tenant courant et ses données pour
// observer ce que voit une clé : la seule route réelle ouverte aux clés est dans `courriers`.
import { currentTenantId } from '@archivage/db';
import { Controller, Get } from '@nestjs/common';
import { AllowScanAgentKey } from '../../modules/auth/scan-agent-key.decorator';
import { invalidateAuthCache } from '../../modules/auth/auth-cache';
import { PrismaService } from '../../modules/prisma/prisma.service';
import { ScanAgentKeysController } from '../../modules/scan-agent-keys/scan-agent-keys.controller';
import { ScanAgentKeysModule } from '../../modules/scan-agent-keys/scan-agent-keys.module';
import {
  describeCampaign,
  expectIndistinguishableHttp,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { probeForeignRoutes } from './helpers-b.fake';

/** Route d'essai ouverte aux clés d'agent : renvoie le tenant du contexte et les libellés qu'il y voit. */
@Controller('campagne-cles')
class KeyProbeController {
  constructor(private readonly prisma: PrismaService) {}

  @AllowScanAgentKey()
  @Get('vue')
  async view() {
    const documents = await this.prisma.document.findMany({ select: { documentId: true, label: true }, take: 50 });
    return { tenantId: currentTenantId(), documents };
  }
}

const contentOf = (t: TenantWorld): ForbiddenSet => ({ ids: t.forbidden.ids, strings: t.forbidden.strings });

describeCampaign(
  {
    module: 'scan-agent-keys',
    title: 'clés d’agent de numérisation',
    modules: [ScanAgentKeysModule],
    controllers: [KeyProbeController],
  },
  (c) => {
    const issue = async (s: Scenario, tenant: TenantWorld, name: string) => {
      const res = await s.http.post('/scan-agent-keys', s.token(tenant, 'admin')).send({ name });
      const body = res.body as { id: number; key: string; keyPrefix: string };
      expect(res.status).toBe(201);
      return { ...body, tenant };
    };
    /** Les clés émises par ce scénario sont supprimées en fin de scénario. */
    const withKeys = async (s: Scenario, fn: () => Promise<void>): Promise<void> => {
      try {
        await fn();
      } finally {
        for (const t of [s.world.A, s.world.B]) {
          await s.asTenant(t, () => s.capp.prisma.scanAgentKey.deleteMany({ where: { name: { startsWith: 'campagne-' } } }));
        }
        invalidateAuthCache();
      }
    };
    const withKey = (key: string) => ({ 'X-Api-Key': key });
    const getView = (s: Scenario, key: string) => s.http.get('/campagne-cles/vue', undefined).set(withKey(key));

    c.scenario('ecriture', 'émission : la clé en clair n’apparaît qu’à l’émission, jamais ensuite ni en base', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self }) => {
          const issued = await issue(s, self, `campagne-${self.key}`);
          const list = await s.http.get('/scan-agent-keys', s.token(self, 'admin'));
          const stored = await s.asTenant(self, () => s.capp.prisma.scanAgentKey.findMany({ where: { scanAgentKeyId: issued.id } }));
          s.check(5);
          expect(issued.key.startsWith(issued.keyPrefix)).toBe(true);
          expect(JSON.stringify(list.body)).not.toContain(issued.key);
          expect(JSON.stringify(stored)).not.toContain(issued.key);
          expect(Object.keys((list.body as { items: object[] }).items[0] ?? {})).not.toContain('keyHash');
          expect((list.body as { items: Array<{ id: number }> }).items.map((k) => k.id)).toContain(issued.id);
        });
      });
    }, 'http');

    c.scenario('liste', 'liste : seulement les clés du tenant', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const mine = await issue(s, self, `campagne-${self.key}-liste`);
          const theirs = await issue(s, other, `campagne-${other.key}-liste`);
          const list = await s.http.get('/scan-agent-keys', s.token(self, 'admin'));
          const ids = (list.body as { items: Array<{ id: number }> }).items.map((k) => k.id);
          s.check(4);
          expect(ids).toContain(mine.id);
          expect(ids).not.toContain(theirs.id);
          s.noLeak(responseBody(list), { ids: { scanAgentKeyId: [theirs.id] }, strings: [theirs.key, theirs.keyPrefix] }, 'GET /scan-agent-keys');
          // Un membre non administrateur n'y accède pas.
          expect((await s.http.get('/scan-agent-keys', s.token(self, 'member'))).status).toBe(403);
        });
      });
    }, 'http');

    c.scenario('ecriture', 'renouvellement et révocation d’une clé de l’autre tenant = réponse d’une clé inexistante', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await issue(s, other, `campagne-${other.key}-etranger`);
          const token = s.token(self, 'admin');
          await expectIndistinguishableHttp((id) => s.http.post(`/scan-agent-keys/${id}/renew`, token), theirs.id);
          await expectIndistinguishableHttp((id) => s.http.delete(`/scan-agent-keys/${id}`, token), theirs.id);
          // La clé de l'autre tenant est intacte et fonctionne encore.
          const view = await getView(s, theirs.key);
          s.check(2);
          expect(view.status).toBe(200);
          expect((view.body as { tenantId: number }).tenantId).toBe(other.tenantId);
        });
      });
    }, 'http');

    c.scenario('lecture', 'une clé ne donne accès qu’à son tenant : ni le contenu, ni l’identité de l’autre', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const key = await issue(s, self, `campagne-${self.key}-acces`);
          const view = await getView(s, key.key);
          s.check(4);
          expect(view.status).toBe(200);
          expect((view.body as { tenantId: number }).tenantId).toBe(self.tenantId);
          const titles = (view.body as { documents: Array<{ documentId: number }> }).documents.map((d) => d.documentId);
          expect(titles.length).toBeGreaterThan(0);
          s.noLeak(responseBody(view), contentOf(other), 'vue d’une clé d’agent');
        });
      });
    }, 'http');

    c.scenario('lecture', 'une clé ne gère pas les clés, ne remplace pas une session et ne passe que sur les routes qui l’admettent', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const key = await issue(s, self, `campagne-${self.key}-gestion`);
          for (const path of ['/scan-agent-keys', '/auth/me', '/auth/tenants']) {
            const res = await s.http.get(path, undefined).set(withKey(key.key));
            s.check(2);
            expect([401, 403]).toContain(res.status);
            s.noLeak(responseBody(res), other, `GET ${path} par clé`);
          }
          const create = await s.http.post('/scan-agent-keys', undefined).set(withKey(key.key)).send({ name: 'campagne-interdite' });
          s.check();
          expect([401, 403]).toContain(create.status);
        });
      });
    }, 'http');

    c.scenario('lecture', 'clé inconnue, mal formée ou vide : refus sans indication', async (s) => {
      const bodies: unknown[] = [];
      for (const key of ['', 'sk-inconnue', 'x'.repeat(200), 'scan_00000000000000000000000000000000']) {
        const res = await getView(s, key);
        bodies.push(res.body);
        s.check(1);
        expect([401, 403]).toContain(res.status);
      }
      // Même réponse quelle que soit la forme de la clé présentée.
      s.check();
      expect(new Set(bodies.map((b) => JSON.stringify(b))).size).toBeLessThanOrEqual(2);
    }, 'http');

    c.scenario('suppression', 'une clé révoquée est refusée ; l’autre clé du tenant et celles de l’autre tenant continuent', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const revoked = await issue(s, self, `campagne-${self.key}-revoquee`);
          const kept = await issue(s, self, `campagne-${self.key}-gardee`);
          const foreign = await issue(s, other, `campagne-${other.key}-gardee`);
          s.check(3);
          expect((await getView(s, revoked.key)).status).toBe(200);
          const del = await s.http.delete(`/scan-agent-keys/${revoked.id}`, s.token(self, 'admin'));
          expect(del.status).toBe(204);
          // Effet immédiat sur cette instance (le cache d'authentification est invalidé).
          const after = await getView(s, revoked.key);
          s.check(3);
          expect([401, 403]).toContain(after.status);
          expect((await getView(s, kept.key)).status).toBe(200);
          expect((await getView(s, foreign.key)).status).toBe(200);
          // Révoquer deux fois ne change rien.
          expect((await s.http.delete(`/scan-agent-keys/${revoked.id}`, s.token(self, 'admin'))).status).toBe(204);
        });
      });
    }, 'http');

    c.scenario('ecriture', 'renouvellement : l’ancienne clé cesse de valoir, la nouvelle reste dans le tenant', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self }) => {
          const old = await issue(s, self, `campagne-${self.key}-renouvelee`);
          const renewed = await s.http.post(`/scan-agent-keys/${old.id}/renew`, s.token(self, 'admin'));
          const fresh = renewed.body as { key: string; id: number };
          s.check(5);
          expect(renewed.status).toBe(201);
          expect(fresh.key).not.toBe(old.key);
          expect([401, 403]).toContain((await getView(s, old.key)).status);
          const view = await getView(s, fresh.key);
          expect(view.status).toBe(200);
          expect((view.body as { tenantId: number }).tenantId).toBe(self.tenantId);
        });
      });
    }, 'http');

    c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’une clé de l’autre tenant', async (s) => {
      await withKeys(s, async () => {
        await s.bothWays(async ({ self, other }) => {
          const theirs = await issue(s, other, `campagne-${other.key}-sonde`);
          const played = await probeForeignRoutes(s, [ScanAgentKeysController], {
            token: s.token(self, 'admin'),
            foreignId: theirs.id,
            other,
          });
          s.check();
          expect(played).toBeGreaterThanOrEqual(3);
          expect((await getView(s, theirs.key)).status).toBe(200);
        });
      });
    }, 'http');
  },
);

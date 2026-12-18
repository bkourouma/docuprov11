// Campagne d'étanchéité — module `analytics` : indicateurs (vue d'ensemble), objectifs (cibles), export et
// agencement personnalisé du tableau de bord. Aucune dépendance externe.
import { AnalyticsModule } from '../../modules/analytics/analytics.module';
import { type Scenario, type TenantWorld, describeCampaign, expectIndistinguishableHttp } from './harness/index.fake';

interface AnalyticsSeed {
  targetId: number;
  crossTargetId: number;
}
const seeds = new Map<number, AnalyticsSeed>();

const monthStart = (): Date => {
  const d = new Date();
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1));
};

describeCampaign(
  {
    module: 'analytics',
    title: 'tableaux de bord (indicateurs, objectifs, agencement)',
    modules: [AnalyticsModule],
  },
  (c) => {
    const seed = async (s: Scenario, t: TenantWorld, other: TenantWorld): Promise<AnalyticsSeed> => {
      const hit = seeds.get(t.tenantId);
      if (hit) return hit;
      const prisma = s.capp.prisma;
      const own = await s.asTenant(t, () =>
        prisma.analyticsTarget.create({ data: { scope: 'global', periodKind: 'month', periodStart: monthStart(), metric: 'documents', targetValue: t.key === 'A' ? 111 : 222, note: 'Objectif commun' } }),
      );
      // cible « programme » dont la référence désigne un dossier de l'autre tenant (clé étrangère scalaire non vérifiée en base)
      const cross = await s.asTenant(t, () =>
        prisma.analyticsTarget.create({ data: { scope: 'programme', scopeRefId: other.dossier.dossierId, periodKind: 'month', periodStart: monthStart(), metric: 'documents', targetValue: 5 } }),
      );
      const out = { targetId: own.targetId, crossTargetId: cross.targetId };
      seeds.set(t.tenantId, out);
      return out;
    };
    const both = async (s: Scenario) => ({
      a: await seed(s, s.world.A, s.world.B),
      b: await seed(s, s.world.B, s.world.A),
    });

    c.scenario('lecture', 'vue d’ensemble : indicateurs et objectif du tenant seulement', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const res = await s.http.post('/analytics/overview', token).send({}).expect(200);
        s.noLeak(res.body, other, 'vue d’ensemble');
        const objective = (res.body as { objective?: { target: number; hasTarget: boolean } }).objective;
        s.check(2);
        expect(objective?.hasTarget).toBe(true);
        expect(objective?.target).toBe(self.key === 'A' ? 111 : 222);
      });
    }, 'http');

    c.scenario('recherche', 'vue d’ensemble : filtres par dossier, type ou emplacement d’un autre tenant', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const post = (body: Record<string, unknown>) => s.http.post('/analytics/overview', token).send(body);
        await expectIndistinguishableHttp((id) => post({ dossierId: id }), other.dossier.dossierId, { status: 'ok' });
        await expectIndistinguishableHttp((id) => post({ documentTypeId: id }), other.documentType.documentTypeId, { status: 'ok' });
        await expectIndistinguishableHttp((id) => post({ locationId: id }), other.location.locationId, { status: 'ok' });
        const filtered = await post({ dossierId: other.dossier.dossierId }).expect(200);
        s.noLeak(filtered.body, other, 'filtre étranger');
      });
    }, 'http');

    c.scenario('lecture', 'objectifs : liste de la période, références d’un autre tenant non résolues', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const res = await s.http.post('/analytics/targets', token).send({ periodKind: 'month' }).expect(200);
        s.noLeak(res.body, other, 'objectifs');
        const rows = res.body as Array<{ targetId: number; scope: string; scopeLabel: string }>;
        s.check(3);
        expect(rows.map((r) => r.targetId)).toContain(seeds.get(self.tenantId)?.targetId);
        expect(rows.map((r) => r.targetId)).not.toContain(seeds.get(other.tenantId)?.targetId);
        // le libellé d'un dossier d'un autre tenant n'est jamais résolu
        const crossRow = rows.find((r) => r.targetId === seeds.get(self.tenantId)?.crossTargetId);
        expect(crossRow?.scopeLabel).toBe(`Programme #${other.dossier.dossierId}`);
        const filtered = await s.http.post('/analytics/targets', token).send({ periodKind: 'month', scope: 'programme' }).expect(200);
        s.noLeak(filtered.body, other, 'objectifs filtrés');
      });
    }, 'http');

    c.scenario('export', 'export de la synthèse : fichier du tenant seulement', async (s) => {
      await both(s);
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const res = await s.http.post('/analytics/export', token).send({ format: 'csv' }).buffer(true).parse((r, cb) => {
          const chunks: Buffer[] = [];
          r.on('data', (d: Buffer) => chunks.push(d));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        });
        s.check();
        expect(res.status).toBe(200);
        s.noLeak((res.body as Buffer).toString('utf8'), other, 'export CSV');
        const filtered = await s.http.post('/analytics/export', token).send({ format: 'csv', dossierId: other.dossier.dossierId }).buffer(true).parse((r, cb) => {
          const chunks: Buffer[] = [];
          r.on('data', (d: Buffer) => chunks.push(d));
          r.on('end', () => cb(null, Buffer.concat(chunks)));
        });
        s.noLeak((filtered.body as Buffer).toString('utf8'), other, 'export filtré par un dossier étranger');
      });
    }, 'http');

    c.scenario('ecriture', 'agencement : enregistrement, relecture et réinitialisation propres à l’utilisateur', async (s) => {
      await both(s);
      const { A, B } = s.world;
      const layoutB = await s.http.get('/analytics/layout', s.token(B)).expect(200);
      const first = (layoutB.body as { disponibles: Array<{ id: string }>; widgets: Array<{ id: string }> });
      const catalogue = [...first.widgets.map((w) => w.id), ...first.disponibles.map((w) => w.id)];
      s.check();
      expect(catalogue.length).toBeGreaterThan(0);
      const before = JSON.stringify(layoutB.body);
      // le tenant A enregistre un agencement réduit à un widget
      const saved = await s.http.put('/analytics/layout', s.token(A)).send({ widgets: [{ id: catalogue[0], x: 0, y: 0, w: 12, h: 4 }] });
      s.check();
      expect(saved.status).toBe(200);
      s.noLeak(saved.body, B, 'agencement enregistré');
      // le tenant B retrouve son agencement inchangé
      const afterB = await s.http.get('/analytics/layout', s.token(B)).expect(200);
      s.check();
      expect(JSON.stringify(afterB.body)).toBe(before);
      // réinitialisation de A : sans effet chez B
      await s.http.delete('/analytics/layout', s.token(A)).expect(200);
      const afterReset = await s.http.get('/analytics/layout', s.token(B)).expect(200);
      s.check();
      expect(JSON.stringify(afterReset.body)).toBe(before);
    }, 'http');

    c.scenario('lecture', 'droits : un utilisateur sans accès à l’écran n’obtient pas l’agencement', async (s) => {
      await both(s);
      await s.bothWays(async ({ self }) => {
        const res = await s.http.get('/analytics/layout', s.token(self, 'reader'));
        s.check();
        expect(res.status).toBe(403);
      });
    }, 'http');
  },
);

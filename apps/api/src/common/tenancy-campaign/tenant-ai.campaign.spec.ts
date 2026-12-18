// Campagne d'étanchéité — module `tenant-ai` : réglages d'IA par tenant (part de l'exploitant). Une
// ligne par tenant ; la valeur d'une clé d'API n'est jamais lue ni renvoyée (seul le nom de la
// variable circule) ; un jeton de tenant est refusé sur ces routes ; la part réservée à
// l'exploitant ne peut pas être écrite par l'administrateur d'un tenant.
import { ForbiddenException } from '@nestjs/common';
import { PlatformModule } from '../../modules/platform/platform.module';
import { assertTenantAdminAiUpdate } from '../../modules/tenant-ai/tenant-ai-policy';
import { TenantAiOperatorService } from '../../modules/tenant-ai/tenant-ai-operator.service';
import { describeCampaign, outcomeOf, responseBody, type Scenario, type TenantWorld } from './harness/index.fake';
import { withExtras } from './helpers-b.fake';

const KEY_VARIABLE = 'GED_AI_CAMPAIGN_KEY';
const KEY_VALUE = 'valeur-de-cle-de-test-ne-jamais-renvoyer';

describeCampaign({ module: 'tenant-ai', title: 'réglages d’IA par tenant', modules: [PlatformModule] }, (c) => {
  const rowOf = (s: Scenario, tenant: TenantWorld) =>
    s.asTenant(tenant, () => s.capp.prisma.gedAiSetting.findMany({ select: { tenantId: true, provider: true, model: true, apiKeyRef: true } }));

  c.scenario('ecriture', 'réglages exploitant : la mise à jour d’un tenant ne touche pas la ligne de l’autre', async (s) => {
    await withExtras(s, async (x) => {
      process.env[KEY_VARIABLE] = KEY_VALUE;
      try {
        const operator = await x.operator();
        await s.bothWays(async ({ self, other }) => {
          const otherBefore = await s.http.get(`/platform/tenants/${other.tenantId}/ai-settings`, operator.token);
          const put = await s.http
            .put(`/platform/tenants/${self.tenantId}/ai-settings`, operator.token)
            .send({ provider: `fournisseur-${self.key}`, model: `modele-${self.key}`, apiKeyRef: KEY_VARIABLE, timeoutSeconds: 30 });
          const otherAfter = await s.http.get(`/platform/tenants/${other.tenantId}/ai-settings`, operator.token);
          const mine = await rowOf(s, self);
          const theirs = await rowOf(s, other);
          s.check(7);
          expect(put.status).toBe(200);
          expect((put.body as { tenantId: number }).tenantId).toBe(self.tenantId);
          expect(otherAfter.body).toEqual(otherBefore.body);
          // Chaque tenant ne voit que sa ligne.
          expect(mine.every((r) => r.tenantId === self.tenantId)).toBe(true);
          expect(mine.map((r) => r.provider)).toEqual([`fournisseur-${self.key}`]);
          expect(theirs.every((r) => r.tenantId === other.tenantId)).toBe(true);
          expect(theirs.map((r) => r.provider)).not.toContain(`fournisseur-${self.key}`);
        });
      } finally {
        delete process.env[KEY_VARIABLE];
      }
    });
  }, 'http');

  c.scenario('lecture', 'la valeur d’une clé d’API n’est ni renvoyée ni écrite au journal', async (s) => {
    await withExtras(s, async (x) => {
      process.env[KEY_VARIABLE] = KEY_VALUE;
      try {
        const operator = await x.operator();
        await s.bothWays(async ({ self }) => {
          const put = await s.http
            .put(`/platform/tenants/${self.tenantId}/ai-settings`, operator.token)
            .send({ provider: 'fournisseur', apiKeyRef: KEY_VARIABLE });
          const get = await s.http.get(`/platform/tenants/${self.tenantId}/ai-settings`, operator.token);
          const audit = await s.http.get(`/platform/audit?tenantId=${self.tenantId}`, operator.token);
          s.check(5);
          expect(put.status).toBe(200);
          expect((get.body as { apiKeyRef: string }).apiKeyRef).toBe(KEY_VARIABLE);
          for (const res of [put, get, audit]) expect(JSON.stringify(responseBody(res))).not.toContain(KEY_VALUE);
          expect(Object.keys(get.body as object).some((k) => /^(apiKey|key|secret)$/i.test(k))).toBe(false);
          // Une valeur de clé à la place d'un nom de variable est refusée, jamais conservée.
          const refused = await s.http
            .put(`/platform/tenants/${self.tenantId}/ai-settings`, operator.token)
            .send({ apiKeyRef: 'sk-valeur-brute-de-test' });
          expect(refused.status).toBe(400);
        });
      } finally {
        delete process.env[KEY_VARIABLE];
      }
    });
  }, 'http');

  c.scenario('lecture', 'un jeton de tenant ne lit ni n’écrit les réglages d’aucun tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self, 'admin');
      for (const id of [self.tenantId, other.tenantId, 2_000_000_000]) {
        const get = await s.http.get(`/platform/tenants/${id}/ai-settings`, token);
        const put = await s.http.put(`/platform/tenants/${id}/ai-settings`, token).send({ provider: 'x' });
        s.check(4);
        // Même refus pour son propre tenant, un autre tenant et un tenant inexistant.
        expect([get.status, put.status]).toEqual([403, 403]);
        s.noLeak(responseBody(get), other, 'réglages vus par un jeton de tenant');
        expect(JSON.stringify(put.body)).not.toContain('"provider"');
      }
    });
  }, 'http');

  c.scenario('lecture', 'service : un tenant inexistant donne 404 à l’exploitant, jamais les réglages d’un autre', async (s) => {
    const service = s.get(TenantAiOperatorService);
    await s.bothWays(async ({ self, other }) => {
      const view = await service.get(self.tenantId);
      s.noLeak(view, other, 'réglages d’un tenant');
      s.check(2);
      expect(view.tenantId).toBe(self.tenantId);
      const missing = await outcomeOf(() => service.get(2_000_000_000));
      expect(missing.status).toBe(404);
    });
  });

  c.scenario('ecriture', 'part réservée à l’exploitant : l’administrateur d’un tenant ne peut pas l’écrire', async (s) => {
    await s.bothWays(async () => {
      for (const field of ['provider', 'model', 'embeddingModel', 'embeddingDimension', 'endpoint', 'apiKeyRef', 'autoApplyThreshold', 'timeoutSeconds']) {
        const refused = await outcomeOf(() => {
          assertTenantAdminAiUpdate({ [field]: 'x' });
        });
        s.check(2);
        expect(refused.status).toBe(403);
        expect(refused.name).toBe(ForbiddenException.name);
      }
      // La part de l'administrateur, elle, passe.
      s.check();
      expect(() => assertTenantAdminAiUpdate({ mode: 0, maskingEnabled: true })).not.toThrow();
    });
  });
});

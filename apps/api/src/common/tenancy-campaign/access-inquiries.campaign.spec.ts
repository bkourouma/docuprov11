// Campagne d'étanchéité — module `access-inquiries` : soumission, liste et traitement des demandes
// d'accès à un document. Une demande ne vise qu'un document du tenant du demandeur ; son traitement
// ne crée un droit que dans ce tenant.
import { AccessInquiriesController } from '../../modules/access-inquiries/access-inquiries.controller';
import { AccessInquiriesModule } from '../../modules/access-inquiries/access-inquiries.module';
import { AccessInquiriesService } from '../../modules/access-inquiries/access-inquiries.service';
import {
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  responseBody,
  type ForbiddenSet,
  type Scenario,
  type TenantWorld,
} from './harness/index.fake';
import { probeForeignRoutes } from './helpers-b.fake';

/** Ce que `other` ne doit jamais faire apparaître, y compris les identifiants de demandes. */
const forbiddenWith = (other: TenantWorld, inquiryIds: number[]): ForbiddenSet => ({
  ids: { ...other.forbidden.ids, documentAccessInquiryId: inquiryIds },
  strings: other.forbidden.strings,
});

describeCampaign({ module: 'access-inquiries', title: 'demandes d’accès', modules: [AccessInquiriesModule] }, (c) => {
  /** Soumet une demande du collaborateur `reader` sur le document `beta` ; renvoie son identifiant. */
  const submit = async (s: Scenario, tenant: TenantWorld): Promise<number> => {
    const service = s.get(AccessInquiriesService);
    const row = await s.asTenant(
      tenant,
      () =>
        service.create(
          { documentId: tenant.docs.beta.documentId, permissionLevelId: 2, motive: `Motif ${tenant.marker}` },
          tenant.users.reader.auth,
        ),
      'reader',
    );
    return row.documentAccessInquiryId;
  };

  const grantsOn = (s: Scenario, tenant: TenantWorld, documentId: number) =>
    s.asTenant(tenant, () =>
      s.capp.prisma.documentPermission.findMany({ where: { documentId }, select: { documentPermissionId: true, userGroupId: true } }),
    );

  c.scenario('ecriture', 'soumission : document d’un autre tenant introuvable', async (s) => {
    const service = s.get(AccessInquiriesService);
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable(
        (id) =>
          s.asTenant(
            self,
            () => service.create({ documentId: id, permissionLevelId: 2, motive: 'Test' }, self.users.reader.auth),
            'reader',
          ),
        other.docs.beta.documentId,
      );
      // Soumission légitime : la demande naît dans le tenant du demandeur et dans lui seul.
      const id = await submit(s, self);
      const mine = await s.asTenant(self, () => service.list());
      const theirs = await s.asTenant(other, () => service.list());
      s.check(2);
      expect(mine.map((r) => r.documentAccessInquiryId)).toContain(id);
      expect(theirs.map((r) => r.documentAccessInquiryId)).not.toContain(id);
    });
  });

  c.scenario('liste', 'liste des demandes : uniquement celles du tenant', async (s) => {
    const service = s.get(AccessInquiriesService);
    await s.bothWays(async ({ self, other }) => {
      const mineId = await submit(s, self);
      const theirId = await submit(s, other);
      const rows = await s.asTenant(self, () => service.list());
      s.noLeak(rows, forbiddenWith(other, [theirId]), 'liste des demandes');
      s.check(2);
      expect(rows.map((r) => r.documentAccessInquiryId)).toContain(mineId);
      expect(rows.map((r) => r.documentAccessInquiryId)).not.toContain(theirId);
    });
  });

  c.scenario('ecriture', 'traitement d’une demande d’un autre tenant : introuvable, aucun droit créé', async (s) => {
    const service = s.get(AccessInquiriesService);
    await s.bothWays(async ({ self, other }) => {
      const theirId = await submit(s, other);
      const grantsBefore = await grantsOn(s, other, other.docs.beta.documentId);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => service.decide(id, true, self.users.admin.auth)),
        theirId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => service.decide(id, false, self.users.admin.auth)),
        theirId,
      );
      const after = await s.asTenant(other, () => service.list());
      s.check(2);
      expect(after.find((r) => r.documentAccessInquiryId === theirId)?.status).toBe(0);
      expect(await grantsOn(s, other, other.docs.beta.documentId)).toEqual(grantsBefore);
    });
  });

  c.scenario('ecriture', 'acceptation : le droit naît dans le tenant de la demande seulement', async (s) => {
    const service = s.get(AccessInquiriesService);
    await s.bothWays(async ({ self, other }) => {
      const id = await submit(s, self);
      const otherBefore = await grantsOn(s, other, other.docs.beta.documentId);
      await s.asTenant(self, () => service.decide(id, true, self.users.admin.auth));
      const mineGrants = await grantsOn(s, self, self.docs.beta.documentId);
      s.check(2);
      expect(mineGrants.map((g) => g.userGroupId)).toContain(self.users.reader.userGroupId);
      expect(await grantsOn(s, other, other.docs.beta.documentId)).toEqual(otherBefore);
    });
  });

  // ── HTTP ──────────────────────────────────────────────────────────────────────────────────
  c.scenario('liste', 'HTTP : liste et droits de menu', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const theirId = await submit(s, other);
      const res = await s.http.get('/access-inquiries', s.token(self, 'admin'));
      s.check();
      expect(res.status).toBe(200);
      s.noLeak(responseBody(res), forbiddenWith(other, [theirId]), 'GET /access-inquiries');
      const denied = await s.http.get('/access-inquiries', s.token(self, 'member'));
      s.check();
      expect(denied.status).toBe(403);
    });
  }, 'http');

  c.scenario('ecriture', 'HTTP : soumission et traitement visant l’autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const reader = s.token(self, 'reader');
      await expectIndistinguishableHttp(
        (id) => s.http.post('/access-inquiries', reader).send({ documentId: id, permissionLevelId: 2, motive: 'Test' }),
        other.docs.beta.documentId,
      );
      const theirId = await submit(s, other);
      const admin = s.token(self, 'admin');
      await expectIndistinguishableHttp((id) => s.http.patch(`/access-inquiries/${id}/decide`, admin).send({ accept: true }), theirId);
    });
  }, 'http');

  c.scenario('lecture', 'toutes les routes du module avec l’identifiant d’une demande de l’autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const theirId = await submit(s, other);
      const played = await probeForeignRoutes(s, [AccessInquiriesController], {
        token: s.token(self, 'admin'),
        foreignId: theirId,
        other,
        bodies: { 'PATCH /access-inquiries/:id/decide': { accept: true } },
      });
      s.check();
      expect(played).toBeGreaterThanOrEqual(2);
    });
  }, 'http');
});

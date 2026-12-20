// Campagne d'étanchéité — module `referentials` : types de document, types de fichier, plans,
// localisations, dossiers, confidentialités, droits par type et par document ; listes, exports,
// écritures (références d'un autre tenant), désactivations.
import { ReferentialsModule } from '../../modules/referentials/referentials.module';
import { ReferentialsService } from '../../modules/referentials/referentials.service';
import { binaryParser, describeCampaign, expectIndistinguishable, expectIndistinguishableHttp } from './harness/index.fake';

describeCampaign({ module: 'referentials', title: 'référentiels', modules: [ReferentialsModule] }, (c) => {
  c.scenario('liste', 'référentiels : listes du tenant', async (s) => {
    const ref = s.get(ReferentialsService);
    await s.bothWays(async ({ self, other }) => {
      const lists: Array<[string, () => Promise<unknown> | unknown, number]> = [
        ['types de document', () => ref.listDocumentTypes(), 2],
        ['types de fichier', () => ref.listFileTypes(), 1],
        ['confidentialités', () => ref.listConfidentialites(), 1],
        ['plans', () => ref.listPlans(), 1],
        ['localisations', () => ref.listLocations(), 1],
        ['dossiers', () => ref.listDossiers(), 2],
        ['auteurs', () => ref.listAuthors(), 1],
        ['droits par type', () => ref.listTypePermissions(), 1],
        ['plans avec types', () => ref.listPlansWithDocumentTypes(), 0],
      ];
      for (const [name, read, count] of lists) {
        const res = (await s.asTenant(self, async () => read())) as unknown[];
        s.noLeak(res, other, name);
        s.check();
        expect(res.length).toBe(count);
      }
      const levels = await s.asTenant(self, async () => ref.listPermissionLevels());
      s.noLeak(levels, other, 'niveaux de droit');
    });
  });

  c.scenario('export', 'exports des référentiels (CSV)', async (s) => {
    const ref = s.get(ReferentialsService);
    await s.bothWays(async ({ self, other }) => {
      const exports: Array<[string, () => Promise<{ buffer: Buffer }>, number]> = [
        ['types', () => ref.exportDocumentTypes('csv'), 2],
        ['plans', () => ref.exportPlans('csv'), 1],
        ['localisations', () => ref.exportLocations('csv'), 1],
        ['dossiers', () => ref.exportDossiers('csv'), 2],
      ];
      for (const [name, run, rows] of exports) {
        const res = await s.asTenant(self, run);
        s.noLeak(res.buffer, other, `export ${name}`);
        const lines = Buffer.from(res.buffer).toString('utf8').split(/\r?\n/).filter((l) => l.trim());
        s.check();
        expect(lines.length).toBe(1 + rows);
      }
    });
  });

  c.scenario('export', 'exports HTTP des référentiels', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      for (const path of ['document-types', 'plans', 'locations', 'dossiers']) {
        const res = await s.http.get(`/referentials/${path}/export?format=csv`, token).buffer(true).parse(binaryParser).expect(200);
        s.noLeak(res.body, other, `export ${path}`);
      }
    });
  }, 'http');

  c.scenario('ecriture', 'création : un libellé déjà utilisé par l’autre tenant est accepté', async (s) => {
    const ref = s.get(ReferentialsService);
    await s.bothWays(async ({ self, other }) => {
      const node = await s.asTenant(self, () => ref.createDocumentType({ label: `Nouveau type ${s.world.tag} ${self.key}` }));
      s.noLeak(node, other);
      const same = await s.asTenant(other, () => ref.createDocumentType({ label: `Nouveau type ${s.world.tag} ${self.key}` }));
      s.check();
      expect(same.documentTypeId).not.toBe(node.documentTypeId);
      // à l'intérieur d'un tenant, l'unicité s'applique toujours
      await expectIndistinguishable(
        () => s.asTenant(self, () => ref.createDocumentType({ label: self.documentType.label })),
        0,
        { status: 409 },
      );
      for (const [tenant, row] of [[self, node], [other, same]] as const) {
        await s.asTenant(tenant, () => ref.deactivateDocumentType(row.documentTypeId));
      }
    });
  });

  c.scenario('ecriture', 'modification et désactivation par identifiant d’un autre tenant', async (s) => {
    const ref = s.get(ReferentialsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const run = <T>(fn: () => Promise<T>) => s.asTenant(self, fn);
      await expectIndistinguishable((id) => run(() => ref.updateDocumentType(id, { label: 'Autre' })), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => run(() => ref.deactivateDocumentType(id)), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => run(() => ref.updatePlan(id, { label: 'Autre' })), other.plan.planId);
      await expectIndistinguishable((id) => run(() => ref.deactivatePlan(id)), other.plan.planId);
      await expectIndistinguishable((id) => run(() => ref.updateLocation(id, { label: 'Autre' })), other.location.locationId);
      await expectIndistinguishable((id) => run(() => ref.deactivateLocation(id)), other.location.locationId);
      await expectIndistinguishable((id) => run(() => ref.updateDossier(id, { label: 'Autre' })), other.dossier.dossierId);
      await expectIndistinguishable((id) => run(() => ref.deactivateDossier(id)), other.dossier.dossierId);
      await expectIndistinguishable((id) => run(() => ref.reparentDossier(id, null)), other.subDossier.dossierId);
      await expectIndistinguishable((id) => run(() => ref.reparentDossier(self.subDossier.dossierId, id)), other.dossier.dossierId, { status: '4xx' });
      await expectIndistinguishable((id) => run(() => ref.createDossier({ label: `Enfant ${s.world.tag}`, parentId: id })), other.dossier.dossierId, { status: '4xx' });
      await expectIndistinguishable((id) => run(() => ref.createPlan({ label: `Enfant ${s.world.tag}`, parentId: id })), other.plan.planId, { status: '4xx' });
      await expectIndistinguishable((id) => run(() => ref.createLocation({ label: `Enfant ${s.world.tag}`, code: 'X', parentId: id })), other.location.locationId, { status: '4xx' });
      await expectIndistinguishable((id) => run(() => ref.updateConfidentialite(id, { label: 'Autre' })), other.confidentialite.confidentialiteId, { status: '4xx' });
      await expectIndistinguishable((id) => run(() => ref.deactivateConfidentialite(id)), other.confidentialite.confidentialiteId, { status: '4xx' });
      const intact = await s.asTenant(other, async () => ({
        types: await prisma.documentType.count({ where: { isActive: true } }),
        plans: await prisma.classificationPlan.count({ where: { isActive: true } }),
        locations: await prisma.location.count({ where: { isActive: true } }),
        dossiers: await prisma.dossier.count({ where: { isActive: true } }),
        labels: await prisma.dossier.findMany({ select: { label: true, parentId: true }, orderBy: { dossierId: 'asc' } }),
      }));
      s.check();
      expect(intact.types).toBe(2);
      expect(intact.plans).toBe(1);
      expect(intact.locations).toBe(1);
      expect(intact.dossiers).toBe(2);
      expect(intact.labels.map((d) => d.label)).toEqual(['Marchés 2026', 'Marchés 2026 - Lot 1']);
    });
  });

  c.scenario('ecriture', 'droits par type et par document : références d’un autre tenant', async (s) => {
    const ref = s.get(ReferentialsService);
    await s.bothWays(async ({ self, other }) => {
      const run = <T>(fn: () => Promise<T>) => s.asTenant(self, fn);
      const level = 2;
      await expectIndistinguishable((id) => run(() => ref.grantDocumentPermission({ documentId: id, userGroupId: self.users.member.userGroupId, permissionLevelId: level })), other.docs.beta.documentId);
      await expectIndistinguishable((id) => run(() => ref.grantDocumentPermission({ documentId: self.docs.beta.documentId, userGroupId: id, permissionLevelId: level })), other.users.member.userGroupId);
      await expectIndistinguishable((id) => run(() => ref.grantTypePermission({ documentTypeId: id, roleId: self.role.roleId, permissionLevelId: level })), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => run(() => ref.grantTypePermission({ documentTypeId: self.documentType.documentTypeId, roleId: id, permissionLevelId: level })), other.role.roleId);
      await expectIndistinguishable((id) => run(() => ref.grantTypePermission({ documentTypeId: self.documentType.documentTypeId, userGroupId: id, permissionLevelId: level })), other.users.member.userGroupId);
      const theirs = await s.asTenant(other, () => ref.listTypePermissions());
      await expectIndistinguishable((id) => run(() => ref.revokeTypePermission(id)), theirs[0].documentTypePermissionId);
      const still = await s.asTenant(other, () => ref.listTypePermissions());
      s.check();
      expect(still.length).toBe(theirs.length);
      const mine = await run(() => ref.listTypePermissions());
      s.noLeak(mine, other, 'droits par type');
    });
  });

  c.scenario('lecture', 'référentiels par HTTP : listes, écritures croisées', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      for (const path of ['document-types', 'file-types', 'authors', 'permission-levels', 'confidentialites', 'plans', 'locations', 'dossiers', 'document-type-permissions', 'plans-with-document-types']) {
        const res = await s.http.get(`/referentials/${path}`, token).expect(200);
        s.noLeak(res.body, other, path);
      }
      await expectIndistinguishableHttp((id) => s.http.patch(`/referentials/dossiers/${id}`, token).send({ label: 'Autre' }), other.dossier.dossierId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/referentials/dossiers/${id}`, token), other.dossier.dossierId);
      await expectIndistinguishableHttp((id) => s.http.patch(`/referentials/dossiers/${id}/parent`, token).send({ parentId: null }), other.subDossier.dossierId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/referentials/plans/${id}`, token), other.plan.planId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/referentials/locations/${id}`, token), other.location.locationId);
      await expectIndistinguishableHttp((id) => s.http.delete(`/referentials/document-types/${id}`, token), other.documentType.documentTypeId);
      await expectIndistinguishableHttp(
        (id) => s.http.post('/referentials/document-permissions', token).send({ documentId: id, userGroupId: self.users.member.userGroupId, permissionLevelId: 2 }),
        other.docs.beta.documentId,
      );
      const member = await s.http.patch(`/referentials/dossiers/${self.dossier.dossierId}`, s.token(self, 'member')).send({ label: 'Autre' });
      s.check();
      expect(member.status).toBe(403);
    });
  }, 'http');
});

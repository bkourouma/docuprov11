// Campagne d'étanchéité — module `archives` : échéances (DUA), épuration, communications (prêts),
// paramétrage (référentiels, cycles de vie, métadonnées). Service pour l'ensemble, HTTP en échantillon.
import { ArchivesModule } from '../../modules/archives/archives.module';
import { ArchivesComplianceService } from '../../modules/archives/archives-compliance.service';
import { ArchivesLendingService } from '../../modules/archives/archives-lending.service';
import { ArchivesSettingsService } from '../../modules/archives/archives-settings.service';
import { describeCampaign, expectIndistinguishable, expectIndistinguishableHttp } from './harness/index.fake';

const LIST = { page: 1, pageSize: 50, sortDirection: 'asc' as const };

describeCampaign({ module: 'archives', title: 'archives', modules: [ArchivesModule] }, (c) => {
  c.scenario('liste', 'documents à échéance et documents épurés', async (s) => {
    const compliance = s.get(ArchivesComplianceService);
    await s.bothWays(async ({ self, other }) => {
      const expired = await s.asTenant(self, () => compliance.listExpired({ ...LIST, sorting: 'usefulnessLifespan', monthsAhead: 0 }));
      s.noLeak(expired, other, 'documents à échéance');
      s.check();
      expect(expired.rows.every((r) => Object.values(self.docs).some((d) => d.documentId === r.documentId))).toBe(true);
      const purged = await s.asTenant(self, () => compliance.listPurged({ ...LIST, sorting: 'label' }));
      s.noLeak(purged, other, 'documents épurés');
      s.check();
      expect(purged.rows.map((r) => r.documentId)).toEqual([self.docs.epsilon.documentId]);
    });
  });

  c.scenario('recherche', 'recherche dans les échéances', async (s) => {
    const compliance = s.get(ArchivesComplianceService);
    await s.bothWays(async ({ self, other }) => {
      for (const search of [self.docs.alpha.label, self.docs.alpha.cote!, '%', self.documentType.label]) {
        const res = await s.asTenant(self, () => compliance.listExpired({ ...LIST, sorting: 'label', monthsAhead: 120, search }));
        s.noLeak(res, other, `recherche « ${search} »`);
      }
    });
  });

  c.scenario('suppression', 'épuration de documents d’un autre tenant', async (s) => {
    const compliance = s.get(ArchivesComplianceService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => compliance.purge([id])),
        other.docs.alpha.documentId,
        { status: 'ok' },
      );
      const state = await s.asTenant(other, () => prisma.document.findUnique({ where: { documentId: other.docs.alpha.documentId }, select: { documentState: true } }));
      s.check();
      expect(state?.documentState).toBe(1);
    });
  });

  c.scenario('liste', 'communications : en cours, miennes, historique', async (s) => {
    const lending = s.get(ArchivesLendingService);
    await s.bothWays(async ({ self, other }) => {
      const out = await s.asTenant(self, () => lending.listOut({ ...LIST, sorting: 'startDate' }));
      s.noLeak(out, other, 'prêts en cours');
      s.check();
      expect(out.total).toBe(1);
      const mine = await s.asTenant(self, () => lending.listMine({ ...LIST, sorting: 'startDate' }, self.users.member.userId));
      s.noLeak(mine, other, 'mes prêts');
      const foreignUser = await s.asTenant(self, () => lending.listMine({ ...LIST, sorting: 'startDate' }, other.users.member.userId));
      s.check();
      expect(foreignUser.total).toBe(0);
      const history = await s.asTenant(self, () => lending.listHistory({ ...LIST, sorting: 'startDate' }));
      s.noLeak(history, other, 'historique');
      const lendable = await s.asTenant(self, () => lending.listLendableDocuments(self.dossier.dossierId));
      s.noLeak(lendable, other, 'documents communicables');
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => lending.listLendableDocuments(id)),
        other.dossier.dossierId,
        { status: 'ok' },
      );
    });
  });

  c.scenario('recherche', 'recherche dans les communications', async (s) => {
    const lending = s.get(ArchivesLendingService);
    await s.bothWays(async ({ self, other }) => {
      for (const search of [self.docs.delta.label, self.archives && 'Consultation', 'Test']) {
        const res = await s.asTenant(self, () => lending.listOut({ ...LIST, sorting: 'startDate', search }));
        s.noLeak(res, other, `recherche « ${search} »`);
      }
    });
  });

  c.scenario('lecture', 'lecture d’un prêt et de ses commentaires', async (s) => {
    const lending = s.get(ArchivesLendingService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => lending.getLending(self.archives.lendingDocumentId));
      s.noLeak(own, other, 'prêt');
      await expectIndistinguishable((id) => s.asTenant(self, () => lending.getLending(id)), other.archives.lendingDocumentId);
    });
  });

  c.scenario('ecriture', 'retour, commentaire et création de prêt avec des références d’un autre tenant', async (s) => {
    const lending = s.get(ArchivesLendingService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const ug = self.users.admin.userGroupId;
      await expectIndistinguishable((id) => s.asTenant(self, () => lending.returnDetail(id)), other.archives.lendingDetailId);
      await expectIndistinguishable((id) => s.asTenant(self, () => lending.addComment(id, 'x', ug)), other.archives.lendingDocumentId);
      const base = { startDate: '2026-05-01', projectedReturnDate: '2026-06-01' };
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => lending.createLending({ ...base, documentIds: [self.docs.beta.documentId], userGroupId: id, lendingMotiveId: self.archives.lendingMotiveId }, ug)),
        other.users.member.userGroupId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => lending.createLending({ ...base, documentIds: [self.docs.beta.documentId], userGroupId: self.users.member.userGroupId, lendingMotiveId: id }, ug)),
        other.archives.lendingMotiveId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => lending.createLending({ ...base, documentIds: [id], userGroupId: self.users.member.userGroupId, lendingMotiveId: self.archives.lendingMotiveId }, ug)),
        other.docs.beta.documentId,
      );
      const untouched = await s.asTenant(other, () => prisma.lendingDocumentDetail.findUnique({ where: { lendingDocumentDetailId: other.archives.lendingDetailId }, select: { returnedDate: true } }));
      s.check();
      expect(untouched?.returnedDate).toBeNull();
      const created = await s.asTenant(self, () =>
        lending.createLending({ ...base, documentIds: [self.docs.beta.documentId], userGroupId: self.users.member.userGroupId, lendingMotiveId: self.archives.lendingMotiveId }, ug),
      );
      s.noLeak(created, other, 'prêt créé');
      await s.asTenant(self, () => prisma.lendingDocument.delete({ where: { lendingDocumentId: created.lendingDocumentId } }));
    });
  });

  c.scenario('lecture', 'référentiels et paramétrage : listes', async (s) => {
    const settings = s.get(ArchivesSettingsService);
    await s.bothWays(async ({ self, other }) => {
      const lists: Array<[string, () => Promise<unknown> | unknown]> = [
        ['modes de destruction', () => settings.listDestructionModes()],
        ['sorts finaux', () => settings.listFinalFates()],
        ['motifs de prêt', () => settings.listLendingMotives()],
        ['paramétrage des types', () => settings.listDocumentTypeSettings()],
        ['cycles de vie des types', () => settings.listDocumentTypeLifeCycles()],
        ['métadonnées', () => settings.listMetaDatas()],
        ['éléments de liste', () => settings.listMetaDataListItems()],
        ['métadonnées par type', () => settings.listMetaDataDocumentTypes()],
        ['synthèse par type', () => settings.summaryByDocumentType()],
      ];
      for (const [name, read] of lists) {
        const res = await s.asTenant(self, async () => read());
        s.noLeak(res, other, name);
        s.check();
        expect(res).toBeDefined();
      }
      const own = await s.asTenant(self, () => settings.getDocumentLifeCycle(self.docs.beta.documentId));
      s.noLeak(own, other, 'cycle de vie du document');
      await expectIndistinguishable((id) => s.asTenant(self, async () => settings.getDocumentLifeCycle(id)), other.docs.beta.documentId, { status: 'ok' });
      await expectIndistinguishable((id) => s.asTenant(self, async () => settings.getDefaultsForDocumentType(id)), other.documentType.documentTypeId, { status: 'ok' });
      await expectIndistinguishable((id) => s.asTenant(self, async () => settings.formFieldsForDocumentType(id)), other.documentType.documentTypeId, { status: 'ok' });
      await expectIndistinguishable((id) => s.asTenant(self, async () => settings.listMetaDataListItems(id)), other.archives.metaDataId, { status: 'ok' });
    });
  });

  c.scenario('ecriture', 'paramétrage : modification et références d’un autre tenant', async (s) => {
    const settings = s.get(ArchivesSettingsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const doIt = <T>(fn: () => Promise<T>) => s.asTenant(self, fn);
      await expectIndistinguishable((id) => doIt(() => settings.updateDestructionMode(id, 'Autre')), other.archives.destructionModeId);
      await expectIndistinguishable((id) => doIt(() => settings.updateFinalFate(id, 'Autre')), other.archives.finalFateId);
      await expectIndistinguishable((id) => doIt(() => settings.updateLendingMotive(id, 'Autre')), other.archives.lendingMotiveId);
      await expectIndistinguishable((id) => doIt(() => settings.updateMetaDataListItem(id, { label: 'Autre' })), other.archives.metaDataListItemId);
      await expectIndistinguishable((id) => doIt(() => settings.updateMetaData(id, { label: 'Autre' })), other.archives.metaDataId);
      await expectIndistinguishable((id) => doIt(() => settings.createMetaDataListItems({ metaDataId: id, labels: ['Valeur'] })), other.archives.metaDataId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeSetting({ documentTypeId: id })), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeSetting({ documentTypeId: self.documentType.documentTypeId, dossierId: id })), other.dossier.dossierId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeSetting({ documentTypeId: self.documentType.documentTypeId, planId: id })), other.plan.planId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeSetting({ documentTypeId: self.documentType.documentTypeId, confidentialiteId: id })), other.confidentialite.confidentialiteId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeLifeCycle({ documentTypeId: id, usefulnessLifespan: 1, complianceLifespan: 2 })), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeLifeCycle({ documentTypeId: self.documentType.documentTypeId, usefulnessLifespan: 1, complianceLifespan: 2, finalFateId: id })), other.archives.finalFateId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentTypeLifeCycle({ documentTypeId: self.documentType.documentTypeId, usefulnessLifespan: 1, complianceLifespan: 2, destructionModeId: id })), other.archives.destructionModeId);
      const lc = { usefulnessLifespan: '2027-01-01', complianceLifespan: '2028-01-01' };
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentLifeCycle({ ...lc, documentId: id }, self.users.admin.userGroupId)), other.docs.beta.documentId);
      await expectIndistinguishable((id) => doIt(() => settings.saveDocumentLifeCycle({ ...lc, documentId: self.docs.beta.documentId, finalFateId: id }, null)), other.archives.finalFateId);
      await expectIndistinguishable((id) => doIt(() => settings.linkMetaDataDocumentTypes({ documentTypeIds: [id], metaDataIds: [self.archives.metaDataId] })), other.documentType.documentTypeId);
      await expectIndistinguishable((id) => doIt(() => settings.linkMetaDataDocumentTypes({ documentTypeIds: [self.documentType.documentTypeId], metaDataIds: [id] })), other.archives.metaDataId);
      await expectIndistinguishable((id) => doIt(() => settings.setMetaDatasForType({ documentTypeId: id, metaDataIds: [] })), other.documentType.documentTypeId);
      // suppressions et désactivations par identifiants d'un autre tenant : aucun effet
      for (const call of [
        (id: number) => settings.deactivateDestructionModes([id]),
        (id: number) => settings.deactivateFinalFates([id]),
        (id: number) => settings.deactivateLendingMotives([id]),
        (id: number) => settings.deactivateMetaDatas([id]),
        (id: number) => settings.deactivateMetaDataListItems([id]),
        (id: number) => settings.deleteDocumentTypeSettings([id]),
        (id: number) => settings.deleteDocumentTypeLifeCycles([id]),
        (id: number) => settings.unlinkMetaDataDocumentTypes([id]),
      ]) {
        const ids = [other.archives.destructionModeId, other.archives.finalFateId, other.archives.lendingMotiveId, other.archives.metaDataId, other.archives.metaDataListItemId, other.archives.typeLifeCycleId];
        for (const id of ids) {
          const out = await doIt(async () => call(id));
          s.noLeak(out, other);
        }
      }
      const intact = await s.asTenant(other, async () => ({
        modes: await prisma.destructionMode.count({ where: { isActive: true } }),
        fates: await prisma.finalFate.count({ where: { isActive: true } }),
        motives: await prisma.lendingMotive.count({ where: { isActive: true } }),
        metas: await prisma.metaData.count({ where: { isActive: true } }),
        cycles: await prisma.documentTypeLifeCycle.count(),
      }));
      s.check();
      expect(intact).toEqual({ modes: 1, fates: 1, motives: 1, metas: 1, cycles: 1 });
    });
  });

  c.scenario('ecriture', 'paramétrage : création propre au tenant, libellé déjà utilisé par l’autre', async (s) => {
    const settings = s.get(ArchivesSettingsService);
    await s.bothWays(async ({ self, other }) => {
      const label = `Mode ${s.world.tag} ${self.key}`;
      for (const tenant of [other, self]) {
        const res = await s.asTenant(tenant, () => settings.createDestructionModes([label]));
        s.check();
        expect(res.created).toBe(1);
      }
      const list = await s.asTenant(self, () => settings.listDestructionModes());
      s.noLeak(list, other, 'modes de destruction');
      await s.asTenant(self, async () => settings.deactivateDestructionModes(list.filter((m) => m.label === label).map((m) => m.destructionModeId)));
      await s.asTenant(other, async () => {
        const o = await settings.listDestructionModes();
        await settings.deactivateDestructionModes(o.filter((m) => m.label === label).map((m) => m.destructionModeId));
      });
    });
  });

  c.scenario('lecture', 'communications et échéances par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      for (const path of ['/archives/dua-expired', '/archives/purged', '/archives/lendings/out', '/archives/lendings/history', '/archives/lendings/mine', '/archives/settings/destruction-modes', '/archives/settings/metadatas', '/archives/settings/life-cycles']) {
        const res = await s.http.get(path, token).expect(200);
        s.noLeak(res.body, other, path);
      }
      await expectIndistinguishableHttp((id) => s.http.get(`/archives/lendings/${id}`, token), other.archives.lendingDocumentId);
      await expectIndistinguishableHttp((id) => s.http.post(`/archives/lendings/details/${id}/return`, token), other.archives.lendingDetailId);
      await expectIndistinguishableHttp((id) => s.http.get(`/archives/settings/document-life-cycles/${id}`, token), other.docs.beta.documentId, { status: 'ok' });
      const purge = await s.http.post('/archives/dua-expired/purge', token).send({ documentIds: [other.docs.alpha.documentId] }).expect(200);
      s.noLeak(purge.body, other, 'épuration HTTP');
      const refused = await s.http.get('/archives/dua-expired', s.token(self, 'reader'));
      s.check();
      expect(refused.status).toBe(403);
    });
  }, 'http');
});

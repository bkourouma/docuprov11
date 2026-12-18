// Campagne d'étanchéité — module `documents` : lecture, liste, recherche (plein texte et filtres),
// écriture, suppression, téléchargement du fichier, export, contrôles d'intégrité et scellés.
// Niveau SERVICE pour l'ensemble, niveau HTTP pour un échantillon critique (jetons réels).
import { DocumentsModule } from '../../modules/documents/documents.module';
import { DocumentsService } from '../../modules/documents/documents.service';
import { DocumentTabsService } from '../../modules/documents/document-tabs.service';
import { SealingKeyService } from '../../modules/documents/sealing-key.service';
import { SearchService } from '../../modules/search/search.service';
import {
  binaryParser,
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
  expectNoLeak,
  responseBody,
} from './harness/index.fake';

const SEARCH = { page: 1, pageSize: 50 } as const;

describeCampaign({ module: 'documents', title: 'documents', modules: [DocumentsModule] }, (c) => {
  /** Identifiants des documents archivés du tenant, lus en base (robuste à l'ordre des scénarios). */
  const archivedIds = async (s: Scenario, tenant: TenantWorld): Promise<number[]> =>
    (
      await s.asTenant(tenant, () =>
        s.capp.prisma.document.findMany({ where: { isArchived: true }, select: { documentId: true } }),
      )
    )
      .map((d) => d.documentId)
      .sort((a, b) => a - b);

  // ── Lecture ───────────────────────────────────────────────────────────────────────────────
  c.scenario('lecture', 'détail par identifiant', async (s) => {
    const documents = s.get(DocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => documents.getDetail(self.docs.alpha.documentId, self.users.admin.auth));
      s.noLeak(own, other, 'détail du document');
      s.check();
      expect(own.documentId).toBe(self.docs.alpha.documentId);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.getDetail(id, self.users.admin.auth)),
        other.docs.alpha.documentId,
      );
    });
  });

  c.scenario('lecture', 'détail par identifiant avec un utilisateur non administrateur', async (s) => {
    const documents = s.get(DocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const user = self.users.member.auth;
      const own = await s.asTenant(self, () => documents.getDetail(self.docs.beta.documentId, user), 'member');
      s.noLeak(own, other, 'détail du document (membre)');
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.getDetail(id, user), 'member'),
        other.docs.beta.documentId,
      );
    });
  });

  c.scenario('lecture', 'onglets de consultation d’un document', async (s) => {
    const tabs = s.get(DocumentTabsService);
    const key = await s.get(SealingKeyService).get();
    await s.bothWays(async ({ self, other }) => {
      const reads: Array<[string, (id: number) => Promise<unknown>]> = [
        ['cycle de vie', (id) => tabs.getLifeCycle(id)],
        ['droits', (id) => tabs.listPermissions(id)],
        ['confidentialité', (id) => tabs.getConfidentialite(id)],
        ['prêts', (id) => tabs.listLendings(id)],
        ['intégrité', (id) => tabs.getIntegrity(id)],
        ['consigne de numérisation', (id) => tabs.getScanningSettings(id)],
        ['historique', (id) => tabs.listHistory(id)],
        ['cachet', (id) => tabs.verifySeal(id, key)],
      ];
      for (const [name, read] of reads) {
        const own = await s.asTenant(self, () => read(self.docs.alpha.documentId));
        s.noLeak(own, other, `onglet ${name}`);
        await expectIndistinguishable((id) => s.asTenant(self, () => read(id)), other.docs.alpha.documentId);
      }
    });
  });

  // ── Liste et recherche ────────────────────────────────────────────────────────────────────
  c.scenario('liste', 'résultats de la recherche multicritère sans filtre', async (s) => {
    const search = s.get(SearchService);
    await s.bothWays(async ({ self, other }) => {
      for (const user of [self.users.admin.auth, self.users.member.auth]) {
        const res = await s.asTenant(self, () => search.search({ ...SEARCH }, user), user.isAdmin ? 'admin' : 'member');
        s.noLeak(res, other, 'liste des documents');
        const expected = await archivedIds(s, self);
        s.check(2);
        expect(res.total).toBe(expected.length);
        expect(res.rows.map((r) => r.documentId).sort((a, b) => a - b)).toEqual(expected);
      }
    });
  });

  c.scenario('recherche', 'plein texte : un terme présent seulement chez l’autre tenant ne donne rien', async (s) => {
    const search = s.get(SearchService);
    await s.bothWays(async ({ self, other }) => {
      const mine = await s.asTenant(self, () => search.search({ ...SEARCH, fullText: self.searchTerm }, self.users.admin.auth));
      s.check(2);
      expect(mine.total).toBe((await archivedIds(s, self)).length);
      s.noLeak(mine, other);
      const theirs = await s.asTenant(self, () => search.search({ ...SEARCH, fullText: other.searchTerm }, self.users.admin.auth));
      s.check(2);
      expect(theirs.total).toBe(0);
      expect(theirs.rows).toEqual([]);
    });
  });

  c.scenario('recherche', 'plein texte : libellé et cote identiques dans les deux tenants', async (s) => {
    const search = s.get(SearchService);
    await s.bothWays(async ({ self, other }) => {
      for (const text of [self.docs.alpha.label, self.docs.alpha.cote!, '%']) {
        const res = await s.asTenant(self, () => search.search({ ...SEARCH, fullText: text }, self.users.admin.auth));
        s.noLeak(res, other, `recherche « ${text} »`);
        for (const row of res.rows) {
          s.check();
          expect(await archivedIds(s, self)).toContain(row.documentId);
        }
      }
    });
  });

  c.scenario('recherche', 'filtres par identifiant d’un autre tenant', async (s) => {
    const search = s.get(SearchService);
    await s.bothWays(async ({ self, other }) => {
      const filters: Array<[string, (id: number) => Record<string, number>, number]> = [
        ['dossier', (id) => ({ dossierId: id }), other.dossier.dossierId],
        ['type de document', (id) => ({ documentTypeId: id }), other.documentType.documentTypeId],
        ['plan', (id) => ({ planId: id }), other.plan.planId],
        ['localisation', (id) => ({ locationId: id }), other.location.locationId],
        ['type de fichier', (id) => ({ fileTypeId: id }), other.fileType.fileTypeId],
        ['auteur', (id) => ({ createdByUserId: id }), other.users.admin.userId],
      ];
      for (const [, build, foreignId] of filters) {
        const out = await expectIndistinguishable(
          (id) => s.asTenant(self, () => search.search({ ...SEARCH, ...build(id) }, self.users.admin.auth)),
          foreignId,
          { status: 'ok' },
        );
        s.noLeak(out.value, other);
        s.check();
        expect((out.value as { total: number }).total).toBe(0);
      }
    });
  });

  c.scenario('recherche', 'recherche HTTP : liste, plein texte et filtre croisé', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const all = await s.http.post('/documents/search', token).send({ page: 1, pageSize: 50 }).expect(200);
      s.noLeak(all.body, other, 'recherche HTTP');
      s.check();
      expect((all.body as { total: number }).total).toBe((await archivedIds(s, self)).length);
      const text = await s.http.post('/documents/search', token).send({ page: 1, pageSize: 50, fullText: other.searchTerm }).expect(200);
      s.check();
      expect((text.body as { total: number }).total).toBe(0);
      await expectIndistinguishableHttp(
        (id) => s.http.post('/documents/search', token).send({ page: 1, pageSize: 50, dossierId: id }),
        other.dossier.dossierId,
        { status: 'ok' },
      );
    });
  }, 'http');

  c.scenario('liste', 'recherche d’un membre sans droit sur le type, avec droits et confidentialité', async (s) => {
    const search = s.get(SearchService);
    await s.bothWays(async ({ self, other }) => {
      const res = await s.asTenant(self, () => search.search({ ...SEARCH }, self.users.reader.auth), 'reader');
      s.noLeak(res, other, 'liste du lecteur');
      s.check();
      // Le type de document porte un droit réservé au rôle : le lecteur sans rôle ne voit rien.
      expect(res.total).toBe(0);
    });
  });

  c.scenario('recherche', 'doublons de cote : seules les cotes du tenant comptent', async (s) => {
    const documents = s.get(DocumentsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const exclusive = `ONLY-${other.key}-${s.world.tag}`;
      const created = await s.asTenant(other, () => prisma.document.create({ data: { label: 'Cote exclusive', cote: exclusive } }));
      try {
        const own = await s.asTenant(self, () => documents.findDuplicateCotes([self.docs.alpha.cote!, exclusive, 'ABSENTE']));
        s.check(2);
        expect(own).toEqual([self.docs.alpha.cote]);
        s.noLeak(own, other);
      } finally {
        await s.asTenant(other, () => prisma.document.delete({ where: { documentId: created.documentId } }));
      }
    });
  });

  // ── Export ────────────────────────────────────────────────────────────────────────────────
  c.scenario('export', 'export CSV et XLSX de la recherche', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const csv = await s.http
        .post('/documents/export', token)
        .send({ format: 'csv', page: 1, pageSize: 50 })
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      const body = csv.body as Buffer;
      s.noLeak(body, other, 'export CSV');
      const lines = body.toString('utf8').split(/\r?\n/).filter((l) => l.trim().length > 0);
      s.check();
      expect(lines.length).toBe(1 + (await archivedIds(s, self)).length); // en-tête + les documents du tenant
      const xlsx = await s.http
        .post('/documents/export', token)
        .send({ format: 'xlsx', page: 1, pageSize: 50, fullText: other.searchTerm })
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      s.check();
      expect(Buffer.isBuffer(xlsx.body)).toBe(true);
    });
  }, 'http');

  // ── Écriture ──────────────────────────────────────────────────────────────────────────────
  c.scenario('ecriture', 'indexation : document, type, plan et dossier d’un autre tenant', async (s) => {
    const documents = s.get(DocumentsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      // document d'un autre tenant
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.indexDocument(id, { label: 'Modifié' }, admin)),
        other.docs.beta.documentId,
      );
      // classement d'un autre tenant fourni sur un document du tenant
      const refs: Array<[string, (id: number) => Record<string, number>, number]> = [
        ['type', (id) => ({ documentTypeId: id }), other.secondDocumentType.documentTypeId],
        ['plan', (id) => ({ planId: id }), other.plan.planId],
        ['dossier', (id) => ({ dossierId: id }), other.subDossier.dossierId],
      ];
      for (const [, build, foreignId] of refs) {
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => documents.indexDocument(self.docs.beta.documentId, build(id), admin)),
          foreignId,
        );
      }
      // Aucune écriture partielle, ni chez soi ni chez l'autre.
      const mine = await s.asTenant(self, () => prisma.document.findUnique({ where: { documentId: self.docs.beta.documentId } }));
      const theirs = await s.asTenant(other, () => prisma.document.findUnique({ where: { documentId: other.docs.beta.documentId } }));
      s.check(4);
      expect(mine?.dossierId).toBe(self.dossier.dossierId);
      expect(mine?.documentTypeId).toBe(self.documentType.documentTypeId);
      expect(mine?.label).toBe(self.docs.beta.label);
      expect(theirs?.label).toBe(other.docs.beta.label);
    });
  });

  c.scenario('ecriture', 'indexation valide d’un document du tenant', async (s) => {
    const documents = s.get(DocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const out = await s.asTenant(self, () =>
        documents.indexDocument(self.docs.beta.documentId, { documentTypeId: self.secondDocumentType.documentTypeId, dossierId: self.subDossier.dossierId }, self.users.admin.auth),
      );
      s.noLeak(out, other);
      s.check();
      expect(out.documentId).toBe(self.docs.beta.documentId);
    });
  });

  c.scenario('ecriture', 'cycle de vie, confidentialité et droits d’un document', async (s) => {
    const tabs = s.get(DocumentTabsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const life = { usefulnessLifespan: '2027-01-01', complianceLifespan: '2028-01-01' };
      // sur un document d'un autre tenant
      await expectIndistinguishable((id) => s.asTenant(self, () => tabs.saveLifeCycle(id, life, admin)), other.docs.beta.documentId);
      await expectIndistinguishable((id) => s.asTenant(self, () => tabs.setConfidentialite(id, null, admin)), other.docs.beta.documentId);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.grantPermission(id, { userGroupId: self.users.member.userGroupId, permissionLevelId: 2 }, admin)),
        other.docs.beta.documentId,
      );
      // références d'un autre tenant sur un document du tenant
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.saveLifeCycle(self.docs.beta.documentId, { ...life, finalFateId: id }, admin)),
        other.archives.finalFateId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.saveLifeCycle(self.docs.beta.documentId, { ...life, destructionModeId: id }, admin)),
        other.archives.destructionModeId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.setConfidentialite(self.docs.beta.documentId, id, admin)),
        other.confidentialite.confidentialiteId,
        { status: 400 },
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.grantPermission(self.docs.beta.documentId, { userGroupId: id, permissionLevelId: 2 }, admin)),
        other.users.member.userGroupId,
        { status: 400 },
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.grantPermission(self.docs.beta.documentId, { groupId: id, permissionLevelId: 2 }, admin)),
        other.group.groupId,
        { status: 400 },
      );
      // droit d'un autre tenant, désigné par son identifiant
      const foreignGrant = await s.asTenant(other, () =>
        tabs.grantPermission(other.docs.beta.documentId, { userGroupId: other.users.member.userGroupId, permissionLevelId: 2 }, other.users.admin.auth),
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.revokePermission(self.docs.beta.documentId, id)),
        foreignGrant.documentPermissionId,
      );
      const still = await s.asTenant(other, () => prisma.documentPermission.count({ where: { documentId: other.docs.beta.documentId } }));
      s.check();
      expect(still).toBe(1);
      await s.asTenant(other, () => tabs.revokePermission(other.docs.beta.documentId, foreignGrant.documentPermissionId));
      // écriture propre au tenant : réussit, sans effet chez l'autre
      const saved = await s.asTenant(self, () => tabs.saveLifeCycle(self.docs.beta.documentId, life, admin));
      s.noLeak(saved, other);
    });
  });

  // ── Suppression ───────────────────────────────────────────────────────────────────────────
  c.scenario('suppression', 'suppression d’un document : refusée chez l’autre, effective chez soi', async (s) => {
    const documents = s.get(DocumentsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.deleteDocument(id, self.users.admin.auth)),
        other.docs.gamma.documentId,
      );
      const intact = await s.asTenant(other, () => prisma.document.count({ where: { documentId: other.docs.gamma.documentId } }));
      s.check(2);
      expect(intact).toBe(1);
      expect(await other.store.exists(other.docs.gamma.fileId, '.pdf')).toBe(true);
    });
    // Seconde phase : chaque tenant supprime SON document, sans effet sur l'autre.
    const { A, B } = s.world;
    for (const [self, other] of [[A, B], [B, A]] as const) {
      const res = await s.asTenant(self, () => documents.deleteDocument(self.docs.gamma.documentId, self.users.admin.auth));
      s.noLeak(res, other);
      s.check(2);
      expect(await self.store.exists(self.docs.gamma.fileId, '.pdf')).toBe(false);
      expect(await s.asTenant(self, () => prisma.document.count({ where: { documentId: self.docs.gamma.documentId } }))).toBe(0);
    }
    // La suppression de A n'a pas touché au document de B avant la sienne : contrôlé ci-dessus.
  });

  c.scenario('suppression', 'suppression HTTP : jeton du tenant, document d’un autre tenant', async (s) => {
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      await expectIndistinguishableHttp((id) => s.http.delete(`/documents/${id}`, token), other.docs.delta.documentId);
      const intact = await s.asTenant(other, () => prisma.document.count({ where: { documentId: other.docs.delta.documentId } }));
      s.check();
      expect(intact).toBe(1);
      // un utilisateur sans droit d'administration est refusé avant toute lecture
      const member = s.token(self, 'member');
      const refused = await s.http.delete(`/documents/${self.docs.delta.documentId}`, member);
      s.check();
      expect(refused.status).toBe(403);
    });
  }, 'http');

  // ── Téléchargement ────────────────────────────────────────────────────────────────────────
  c.scenario('telechargement', 'fichier d’un document', async (s) => {
    const documents = s.get(DocumentsService);
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const own = await s.asTenant(self, () => documents.getFileForDownload(self.docs.alpha.documentId, self.docs.alpha.fileId, admin));
      s.noLeak(own, other);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.getFileForDownload(id, other.docs.alpha.fileId, admin)),
        other.docs.alpha.documentId,
      );
      // fichier d'un autre tenant demandé sous un document du tenant
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => documents.getFileForDownload(self.docs.alpha.documentId, id, admin)),
        other.docs.alpha.fileId,
      );
    });
  });

  c.scenario('telechargement', 'contenu du fichier par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const d = self.docs.alpha;
      const res = await s.http
        .get(`/documents/${d.documentId}/files/${d.fileId}/content`, token)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      const bytes = res.body as Buffer;
      s.noLeak(bytes, other, 'contenu du fichier');
      s.check();
      expect(bytes.equals(d.content)).toBe(true);
      // document d'un autre tenant (avec son propre fichier), puis fichier d'un autre tenant sous son document
      const get = (docId: number, fileId: number) =>
        s.http.get(`/documents/${docId}/files/${fileId}/content`, token).buffer(true).parse(binaryParser);
      await expectIndistinguishableHttp((id) => get(id, other.docs.alpha.fileId), other.docs.alpha.documentId);
      await expectIndistinguishableHttp((id) => get(d.documentId, id), other.docs.alpha.fileId);
      // sans jeton : refusé
      const anonymous = await s.http.get(`/documents/${d.documentId}/files/${d.fileId}/content`);
      s.check();
      expect(anonymous.status).toBe(401);
    });
  }, 'http');

  // ── Intégrité, balayage et scellés ────────────────────────────────────────────────────────
  c.scenario('job', 'vérification et balayage d’intégrité du fonds', async (s) => {
    const tabs = s.get(DocumentTabsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const own = await s.asTenant(self, () => tabs.verifyIntegrity(self.docs.alpha.documentId, self.store, admin));
      s.noLeak(own, other, 'vérification d’intégrité');
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.verifyIntegrity(id, self.store, admin)),
        other.docs.alpha.documentId,
      );
      const before = await s.asTenant(other, () => prisma.document.findUnique({ where: { documentId: other.docs.beta.documentId }, select: { dateLastVerified: true } }));
      const sweep = await s.asTenant(self, () => tabs.sweepIntegrity(self.store, admin, 50));
      s.noLeak(sweep, other, 'balayage d’intégrité');
      const after = await s.asTenant(other, () => prisma.document.findUnique({ where: { documentId: other.docs.beta.documentId }, select: { dateLastVerified: true } }));
      s.check();
      expect(after?.dateLastVerified).toEqual(before?.dateLastVerified);
      const coverage = await s.asTenant(self, () => tabs.integrityCoverage());
      s.noLeak(coverage, other, 'couverture du fonds');
      const measurable = await s.asTenant(self, () => prisma.document.count({ where: { versions: { some: { isCurrent: true } } } }));
      s.check();
      expect((coverage as { documents: number }).documents).toBe(measurable);
      const nonCompliant = await s.asTenant(self, () => tabs.listNonCompliant());
      s.noLeak(nonCompliant, other, 'documents non conformes');
    });
  });

  c.scenario('job', 'scellement : document d’un autre tenant, balayage du fonds', async (s) => {
    const tabs = s.get(DocumentTabsService);
    const prisma = s.capp.prisma;
    const key = await s.get(SealingKeyService).get();
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.sealDocument(id, key, admin)),
        other.docs.alpha.documentId,
      );
      const sealed = await s.asTenant(self, () => tabs.sealDocument(self.docs.alpha.documentId, key, admin));
      s.noLeak(sealed, other, 'scellement');
      const seals = await s.asTenant(other, () => prisma.documentSeal.count({ where: { documentId: other.docs.alpha.documentId } }));
      s.check();
      // le tenant `other` n'est scellé que par son propre passage (sens inverse) : jamais par `self`
      expect(seals).toBe(other.key === 'B' ? 0 : 1);
      const verified = await s.asTenant(self, () => tabs.verifySeal(self.docs.alpha.documentId, key));
      s.noLeak(verified, other, 'vérification du cachet');
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => tabs.verifySeal(id, key)),
        other.docs.alpha.documentId,
      );
    });
  });

  c.scenario('job', 'intégrité et scellés par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const verify = await s.http.post(`/documents/${self.docs.beta.documentId}/integrity/verify`, token).expect(200);
      s.noLeak(verify.body, other, 'vérification HTTP');
      await expectIndistinguishableHttp((id) => s.http.post(`/documents/${id}/integrity/verify`, token), other.docs.beta.documentId);
      await expectIndistinguishableHttp((id) => s.http.get(`/documents/${id}/seal`, token), other.docs.beta.documentId);
      await expectIndistinguishableHttp((id) => s.http.post(`/documents/${id}/seal`, token), other.docs.beta.documentId);
      const sweep = await s.http.post('/documents/integrity/sweep', token).send({ limit: 50 }).expect(200);
      s.noLeak(sweep.body, other, 'balayage HTTP');
      const coverage = await s.http.get('/documents/integrity/coverage', token).expect(200);
      s.noLeak(coverage.body, other, 'couverture HTTP');
      const list = await s.http.get('/documents/integrity/non-compliant', token).expect(200);
      s.noLeak(list.body, other, 'non conformes HTTP');
      const body = responseBody(list);
      s.check();
      expect(Array.isArray(body) || typeof body === 'object').toBe(true);
    });
  }, 'http');

  c.scenario('lecture', 'lecture HTTP des onglets d’un document d’un autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      for (const path of ['life-cycle', 'permissions', 'confidentialite', 'lendings', 'integrity', 'scanning', 'history']) {
        const own = await s.http.get(`/documents/${self.docs.alpha.documentId}/${path}`, token).expect(200);
        s.noLeak(own.body, other, `onglet ${path}`);
        await expectIndistinguishableHttp((id) => s.http.get(`/documents/${id}/${path}`, token), other.docs.alpha.documentId);
      }
      expectNoLeak(await s.http.get('/documents/sealing/public-key', token).then((r) => r.body), other.forbidden);
    });
  }, 'http');
});

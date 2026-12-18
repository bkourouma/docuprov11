// Campagne d'étanchéité — module `doc-versions` : liste des versions, téléchargement du fichier d'une
// version, création et restauration d'une version (service et HTTP).
import { DocVersionsModule } from '../../modules/doc-versions/doc-versions.module';
import { DocVersionsService } from '../../modules/doc-versions/doc-versions.service';
import { binaryParser, describeCampaign, expectIndistinguishable, expectIndistinguishableHttp } from './harness/index.fake';

describeCampaign({ module: 'doc-versions', title: 'versions de documents', modules: [DocVersionsModule] }, (c) => {
  c.scenario('liste', 'versions d’un document', async (s) => {
    const versions = s.get(DocVersionsService);
    await s.bothWays(async ({ self, other }) => {
      const own = await s.asTenant(self, () => versions.list(self.docs.alpha.documentId, self.users.admin.auth));
      s.noLeak(own, other, 'versions');
      s.check();
      expect(own.map((v) => v.versionNumber)).toEqual([2, 1]);
      // Un administrateur obtient une liste VIDE, identique pour un identifiant inexistant.
      const out = await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.list(id, self.users.admin.auth)),
        other.docs.alpha.documentId,
        { status: 'ok' },
      );
      s.check();
      expect(out.value).toEqual([]);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.list(id, self.users.member.auth), 'member'),
        other.docs.alpha.documentId,
      );
      const asMember = await s.asTenant(self, () => versions.list(self.docs.alpha.documentId, self.users.member.auth), 'member');
      s.noLeak(asMember, other, 'versions (membre)');
    });
  });

  c.scenario('telechargement', 'fichier d’une version', async (s) => {
    const versions = s.get(DocVersionsService);
    await s.bothWays(async ({ self, other }) => {
      const d = self.docs.alpha;
      const admin = self.users.admin.auth;
      const file = await s.asTenant(self, () => versions.openFileContent(d.documentId, d.versionId, d.fileId, admin));
      s.check();
      expect(file).toBeDefined();
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.openFileContent(id, other.docs.alpha.versionId, other.docs.alpha.fileId, admin)),
        other.docs.alpha.documentId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.openFileContent(d.documentId, id, d.fileId, admin)),
        other.docs.alpha.versionId,
      );
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.openFileContent(d.documentId, d.versionId, id, admin)),
        other.docs.alpha.fileId,
      );
    });
  });

  c.scenario('telechargement', 'contenu d’une version par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const d = self.docs.alpha;
      const res = await s.http
        .get(`/documents/${d.documentId}/versions/${d.previousVersionId}/files/${d.previousFileId}/content`, token)
        .buffer(true)
        .parse(binaryParser)
        .expect(200);
      s.noLeak(res.body, other, 'contenu de la version');
      s.check();
      expect((res.body as Buffer).equals(d.previousContent!)).toBe(true);
      const get = (docId: number, vId: number, fId: number) =>
        s.http.get(`/documents/${docId}/versions/${vId}/files/${fId}/content`, token).buffer(true).parse(binaryParser);
      await expectIndistinguishableHttp((id) => get(id, other.docs.alpha.versionId, other.docs.alpha.fileId), other.docs.alpha.documentId);
      await expectIndistinguishableHttp((id) => get(d.documentId, id, d.fileId), other.docs.alpha.versionId);
      await expectIndistinguishableHttp((id) => get(d.documentId, d.versionId, id), other.docs.alpha.fileId);
    });
  }, 'http');

  c.scenario('ecriture', 'création et restauration d’une version', async (s) => {
    const versions = s.get(DocVersionsService);
    const prisma = s.capp.prisma;
    await s.bothWays(async ({ self, other }) => {
      const admin = self.users.admin.auth;
      const countOther = () => s.asTenant(other, () => prisma.documentVersion.count({ where: { documentId: other.docs.alpha.documentId } }));
      const before = await countOther();
      const upload = { originalname: 'nouvelle.pdf', buffer: Buffer.from(`%PDF-1.4\n% ${self.marker} nouvelle ${s.world.tag}\n%%EOF\n`, 'latin1'), size: 60 };
      // document, version et fichier d'un autre tenant
      await expectIndistinguishable((id) => s.asTenant(self, () => versions.create(id, upload, {}, admin)), other.docs.beta.documentId);
      await expectIndistinguishable((id) => s.asTenant(self, () => versions.restore(id, other.docs.alpha.previousVersionId!, {}, admin)), other.docs.alpha.documentId);
      await expectIndistinguishable(
        (id) => s.asTenant(self, () => versions.restore(self.docs.alpha.documentId, id, {}, admin)),
        other.docs.alpha.previousVersionId!,
      );
      s.check();
      expect(await countOther()).toBe(before);
      // écritures légitimes
      const created = await s.asTenant(self, () => versions.create(self.docs.beta.documentId, upload, { changeSummary: 'campagne' }, admin));
      s.noLeak(created, other, 'version créée');
      s.check();
      expect(created.versionNumber).toBe(2);
      const restored = await s.asTenant(self, () => versions.restore(self.docs.alpha.documentId, self.docs.alpha.previousVersionId!, {}, admin));
      s.noLeak(restored, other, 'version restaurée');
      s.check();
      expect(restored.files[0].fileId).not.toBe(self.docs.alpha.fileId);
    });
  });

  c.scenario('ecriture', 'dépôt d’une version par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const token = s.token(self);
      const pdf = Buffer.from(`%PDF-1.4\n% http ${self.marker} ${s.world.tag}\n%%EOF\n`, 'latin1');
      await expectIndistinguishableHttp(
        (id) => s.http.post(`/documents/${id}/versions`, token).attach('file', pdf, 'v.pdf'),
        other.docs.gamma.documentId,
      );
      const list = await s.http.get(`/documents/${self.docs.alpha.documentId}/versions`, token).expect(200);
      s.noLeak(list.body, other, 'versions HTTP');
    });
  }, 'http');
});

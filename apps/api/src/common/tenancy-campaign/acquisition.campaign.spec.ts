// Campagne d'étanchéité — modules `acquisition` et `queue` : lots, dépôt de fichiers par tenant
// (ARCHIVES/<tenantId>/_incoming), état du lot, rapport qrReport (FR-061), jobs estampillés.
// La file de jobs est une doublure en mémoire enveloppée par l'estampille de tenant réelle.
import { join } from 'node:path';
import { runAsPlatform, runAsTenant } from '@archivage/db';
import { AcquisitionModule } from '../../modules/acquisition/acquisition.module';
import { AcquisitionService } from '../../modules/acquisition/acquisition.service';
import { ACQUISITION_QUEUE, ACQUISITION_QUEUE_TOKEN } from '../../modules/queue/queue.constants';
import {
  type Scenario,
  type TenantWorld,
  describeCampaign,
  expectIndistinguishable,
  expectIndistinguishableHttp,
} from './harness/index.fake';
import { createQueueDouble, incomingDir, listDir } from './helpers-c.fake';

const double = createQueueDouble(ACQUISITION_QUEUE_TOKEN, ACQUISITION_QUEUE);
const pdf = (name: string, marker: string) => ({ originalname: name, buffer: Buffer.from(`%PDF-1.4 ${marker}`) });

describeCampaign({ module: 'acquisition', title: 'acquisition et file de jobs', modules: [double.module, AcquisitionModule] }, (c) => {
  const newBatch = async (s: Scenario, t: TenantWorld, extra: Record<string, unknown> = {}) =>
    s.asTenant(t, () =>
      s.capp.prisma.acquisitionBatch.create({ data: { status: 0, sourceLabel: `Lot ${t.key}`, ...extra } }),
    );

  c.scenario('lecture', 'état du lot et rapport des QR rejetés', async (s) => {
    const svc = s.get(AcquisitionService);
    await s.bothWays(async ({ self, other }) => {
      const report = { version: 1, rejectedQr: [{ file: 1, page: 2, targetKind: 'dossier', reason: 'cible inconnue', recordedAt: '2026-01-01', targetId: other.dossier.dossierId }] };
      const mine = await newBatch(s, self, { qrReport: report });
      const theirs = await newBatch(s, other);
      const st = await s.asTenant(self, () => svc.getStatus(mine.batchId));
      s.noLeak(st, other, 'état du lot');
      s.check(2);
      expect(st.qrIncidentCount).toBe(1);
      expect(JSON.stringify(st.qrReport)).not.toContain('targetId');
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.getStatus(id)), theirs.batchId);
    });
  });

  c.scenario('lecture', 'état du lot par HTTP', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      const mine = await newBatch(s, self);
      const theirs = await newBatch(s, other);
      const token = s.token(self);
      const res = await s.http.get(`/batches/${mine.batchId}`, token).expect(200);
      s.noLeak(res.body, other, 'état HTTP');
      await expectIndistinguishableHttp((id) => s.http.get(`/batches/${id}`, token), theirs.batchId);
      await expectIndistinguishableHttp((id) => s.http.get(`/batches/${id}/documents`, token), theirs.batchId);
      const anon = await s.http.get(`/batches/${mine.batchId}`);
      s.check();
      expect(anon.status).toBe(401);
    });
  }, 'http');

  c.scenario('liste', 'documents produits par un lot', async (s) => {
    const svc = s.get(AcquisitionService);
    await s.bothWays(async ({ self, other }) => {
      const mine = await newBatch(s, self);
      const theirs = await newBatch(s, other);
      await s.asTenant(self, () => s.capp.prisma.document.update({ where: { documentId: self.docs.beta.documentId }, data: { batchId: mine.batchId } }));
      await s.asTenant(other, () => s.capp.prisma.document.update({ where: { documentId: other.docs.beta.documentId }, data: { batchId: theirs.batchId } }));
      const own = await s.asTenant(self, () => svc.listBatchDocuments(mine.batchId));
      s.noLeak(own, other, 'documents du lot');
      s.check();
      expect(own.map((d) => d.documentId)).toEqual([self.docs.beta.documentId]);
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.listBatchDocuments(id)), theirs.batchId);
      await s.asTenant(self, () => s.capp.prisma.document.update({ where: { documentId: self.docs.beta.documentId }, data: { batchId: null } }));
      await s.asTenant(other, () => s.capp.prisma.document.update({ where: { documentId: other.docs.beta.documentId }, data: { batchId: null } }));
    });
  });

  c.scenario('ecriture', 'ouverture d’un lot : références d’un autre tenant refusées', async (s) => {
    const svc = s.get(AcquisitionService);
    await s.bothWays(async ({ self, other }) => {
      const user = self.users.admin.auth;
      const refs: Array<[(id: number) => Record<string, number>, number]> = [
        [(id) => ({ dossierId: id }), other.dossier.dossierId],
        [(id) => ({ documentTypeId: id }), other.documentType.documentTypeId],
        [(id) => ({ planId: id }), other.plan.planId],
        [(id) => ({ confidentialiteId: id }), other.confidentialite.confidentialiteId],
      ];
      for (const [build, foreign] of refs) {
        await expectIndistinguishable((id) => s.asTenant(self, () => svc.createBatch(build(id), user.userGroupId)), foreign, { status: 400 });
      }
      const label = `Nouveau dossier ${self.key} ${s.world.tag}`;
      const ok = await s.asTenant(self, () => svc.createBatch({ newDossier: { label } }, user.userGroupId));
      s.noLeak(ok, other);
      const count = await s.asTenant(other, () => s.capp.prisma.dossier.count({ where: { label } }));
      s.check();
      expect(count).toBe(0);
    });
  });

  c.scenario('ecriture', 'ouverture HTTP d’un lot, même libellé de dossier dans les deux tenants', async (s) => {
    const label = `Dossier commun ${s.world.tag}`;
    await s.bothWays(async ({ self, other }) => {
      const res = await s.http.post('/batches', s.token(self)).send({ newDossier: { label } }).expect(201);
      s.noLeak(res.body, other, 'ouverture du lot');
      const dup = await s.http.post('/batches', s.token(self)).send({ newDossier: { label } });
      s.check();
      expect(dup.status).toBe(409);
    });
  }, 'http');

  c.scenario('ecriture', 'dépôt de fichiers sous <tenantId>/_incoming et numérotation par tenant', async (s) => {
    const svc = s.get(AcquisitionService);
    await s.bothWays(async ({ self, other }) => {
      double.clear();
      const mine = await newBatch(s, self);
      const theirs = await newBatch(s, other);
      await s.asTenant(self, () => svc.ingestUpload(mine.batchId, [pdf('a b.pdf', self.marker)], false));
      await s.asTenant(other, () => svc.ingestUpload(theirs.batchId, [pdf('z.pdf', other.marker)], false));
      await s.asTenant(self, () => svc.ingestUpload(mine.batchId, [pdf('c.pdf', self.marker)], true));
      s.check(3);
      expect(listDir(incomingDir(self, mine.batchId))).toEqual(['0000_a_b.pdf', '0001_c.pdf']);
      expect(listDir(incomingDir(other, theirs.batchId))).toEqual(['0000_z.pdf']);
      expect(double.jobs.filter((j) => j.data.tenantId === other.tenantId)).toEqual([]);
      // le dossier du tenant ne contient que ses lots
      expect(listDir(join(self.vaultDir, '_incoming'))).not.toContain(String(theirs.batchId));
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.ingestUpload(id, [pdf('x.pdf', 'x')], true)), theirs.batchId);
      expect(listDir(incomingDir(other, theirs.batchId))).toEqual(['0000_z.pdf']);
      s.check();
    });
  });

  c.scenario('ecriture', 'dépôt HTTP de fichiers : lot d’un autre tenant', async (s) => {
    await s.bothWays(async ({ self, other }) => {
      double.clear();
      const mine = await newBatch(s, self);
      const theirs = await newBatch(s, other);
      const token = s.token(self);
      const res = await s.http.post(`/batches/${mine.batchId}/files`, token).attach('files', Buffer.from(`%PDF ${self.marker}`), 'x.pdf').expect(201);
      s.noLeak(res.body, other, 'dépôt');
      await expectIndistinguishableHttp(
        (id) => s.http.post(`/batches/${id}/files`, token).attach('files', Buffer.from('%PDF'), 'y.pdf'),
        theirs.batchId,
      );
      s.check();
      expect(listDir(incomingDir(other, theirs.batchId))).toEqual([]);
    });
  }, 'http');

  c.scenario('job', 'retraitement et jobs : le tenant du contexte est porté par chaque job', async (s) => {
    const svc = s.get(AcquisitionService);
    await s.bothWays(async ({ self, other }) => {
      double.clear();
      const mine = await newBatch(s, self);
      const theirs = await newBatch(s, other);
      await s.asTenant(self, () => svc.reprocess(mine.batchId));
      await expectIndistinguishable((id) => s.asTenant(self, () => svc.reprocess(id)), theirs.batchId);
      s.check(2);
      expect(double.jobs).toHaveLength(1);
      expect(double.jobs[0].data).toMatchObject({ batchId: mine.batchId, tenantId: self.tenantId, reprocess: true });
    });
  });

  c.scenario('job', 'file : estampille du tenant, refus hors contexte et tenant discordant', async (s) => {
    double.clear();
    const { A, B } = s.world;
    await runAsTenant(A.tenantId, () => double.queue.add('process', { batchId: 1 }));
    await runAsTenant(B.tenantId, () => double.queue.addBulk([{ name: 'process', data: { batchId: 2 } }]));
    s.check(3);
    expect(double.jobs.map((j) => j.data.tenantId)).toEqual([A.tenantId, B.tenantId]);
    expect(() => double.queue.add('process', { batchId: 3 })).toThrow();
    expect(() => runAsPlatform(() => double.queue.add('process', { batchId: 3 }))).toThrow();
    expect(() => runAsTenant(A.tenantId, () => double.queue.add('process', { batchId: 3, tenantId: B.tenantId }))).toThrow();
    s.check(3);
    expect(double.jobs).toHaveLength(2);
  });
});

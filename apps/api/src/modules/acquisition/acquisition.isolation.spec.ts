import { existsSync } from 'node:fs';
import { mkdtempSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { requireTenantContext, runAsTenant } from '@archivage/db';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { AcquisitionService, readQrReport } from './acquisition.service';

type Row = Record<string, unknown>;

const PKS: Record<string, string> = {
  acquisitionBatch: 'batchId',
  dossier: 'dossierId',
  documentType: 'documentTypeId',
  classificationPlan: 'planId',
  confidentialite: 'confidentialiteId',
  document: 'documentId',
};

/** Faux client minimal : lectures/écritures limitées au tenant du contexte, tenantId posé à la création. */
function makeFake() {
  const tables: Record<string, Row[]> = {};
  let seq = 100;
  const rows = (m: string) => (tables[m] ??= []);
  const matches = (r: Row, where: Row = {}) =>
    Object.entries(where).every(([k, v]) => r[k] === v);
  const visible = (m: string, where?: Row) => {
    const { tenantId } = requireTenantContext();
    return rows(m).filter((r) => r.tenantId === tenantId && matches(r, where));
  };
  const delegate = (m: string) => ({
    findUnique: async (a: { where: Row }) => visible(m, a.where)[0] ?? null,
    findFirst: async (a: { where: Row }) => visible(m, a.where)[0] ?? null,
    findMany: async (a: { where: Row }) => visible(m, a.where).map((r) => ({ ...r })),
    create: async (a: { data: Row }) => {
      const row: Row = { [PKS[m]]: ++seq, tenantId: requireTenantContext().tenantId, ...a.data };
      if (m === 'dossier') row.isActive ??= true;
      if (m === 'acquisitionBatch') Object.assign(row, { batchGuid: `g${seq}`, scanDate: new Date(), fileCount: 0, documentCount: 0, processedFiles: 0 });
      rows(m).push(row);
      return { ...row };
    },
    update: async (a: { where: Row; data: Row }) => {
      const row = visible(m, a.where)[0];
      if (!row) throw new Error('P2025');
      Object.assign(row, a.data);
      return { ...row };
    },
  });
  const client: Record<string, unknown> = {};
  for (const m of Object.keys(PKS)) client[m] = delegate(m);
  const seed = (m: string, tenantId: number, row: Row) => {
    const full = { [PKS[m]]: ++seq, tenantId, ...row };
    rows(m).push(full);
    return full;
  };
  return { client, seed, rows };
}

describe('AcquisitionService : cloisonnement par tenant', () => {
  let root: string;
  let fake: ReturnType<typeof makeFake>;
  let queue: { add: jest.Mock };
  let service: AcquisitionService;
  let batchA: Row;
  let batchB: Row;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'acq-iso-'));
    fake = makeFake();
    queue = { add: jest.fn(async () => undefined) };
    const config = { getOrThrow: () => root };
    const audit = { dataChange: jest.fn(async () => undefined) };
    const hierarchy = { childPath: (p: string | null, id: number) => `${p ?? ''}/${id}/` };
    service = new AcquisitionService(
      fake.client as never,
      hierarchy as never,
      audit as never,
      config as never,
      queue as never,
    );
    batchA = fake.seed('acquisitionBatch', 1, { status: 0, useIntercalaires: false, dossierId: null });
    batchB = fake.seed('acquisitionBatch', 2, { status: 0, useIntercalaires: false, dossierId: null });
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const pdf = (name = 'a.pdf') => ({ originalname: name, buffer: Buffer.from('%PDF') });
  const ghost = async (fn: () => Promise<unknown>) => {
    await expect(fn()).rejects.toThrow(NotFoundException);
    await expect(fn()).rejects.toThrow('Lot introuvable');
  };

  it('un lot d un autre tenant est introuvable pour toutes les opérations, comme un lot inexistant', async () => {
    const id = batchB.batchId as number;
    for (const call of [
      () => service.getStatus(id),
      () => service.listBatchDocuments(id),
      () => service.reprocess(id),
      () => service.ingestUpload(id, [pdf()], true),
    ]) {
      await runAsTenant(1, () => ghost(call));
    }
    await runAsTenant(1, () => ghost(() => service.getStatus(999999)));
    expect(queue.add).not.toHaveBeenCalled();
    expect(readdirSync(root)).toEqual([]);
  });

  it('le dépôt se fait sous <tenantId>/_incoming/<lot> et la tâche porte le tenantId', async () => {
    const res = await runAsTenant(2, () => service.ingestUpload(batchB.batchId as number, [pdf('x y.pdf')], true));
    expect(res.queued).toBe(true);
    const dir = join(root, '2', '_incoming', String(batchB.batchId));
    expect(readdirSync(dir)).toEqual(['0000_x_y.pdf']);
    expect(existsSync(join(root, '_incoming'))).toBe(false);
    expect(queue.add).toHaveBeenCalledWith('process', { batchId: batchB.batchId, tenantId: 2 });
  });

  it('la numérotation des fichiers ne compte que le dossier du tenant', async () => {
    await runAsTenant(1, () => service.ingestUpload(batchA.batchId as number, [pdf('1.pdf')], false));
    await runAsTenant(2, () => service.ingestUpload(batchB.batchId as number, [pdf('2.pdf')], false));
    await runAsTenant(1, () => service.ingestUpload(batchA.batchId as number, [pdf('3.pdf')], false));
    expect(readdirSync(join(root, '1', '_incoming', String(batchA.batchId)))).toEqual(['0000_1.pdf', '0001_3.pdf']);
    expect(readdirSync(join(root, '2', '_incoming', String(batchB.batchId)))).toEqual(['0000_2.pdf']);
    expect(queue.add).not.toHaveBeenCalled();
  });

  it('reprocess enfile le tenantId du contexte', async () => {
    await runAsTenant(1, () => service.reprocess(batchA.batchId as number));
    expect(queue.add).toHaveBeenCalledWith('process', {
      batchId: batchA.batchId,
      tenantId: 1,
      reprocess: true,
    });
  });

  it('getStatus expose le rapport de QR rejetés du lot du tenant, sans identifiant de cible', async () => {
    const withReport = fake.seed('acquisitionBatch', 1, {
      status: 1,
      qrReport: {
        version: 1,
        rejectedQr: [
          { file: 1, page: 3, reason: 'target_not_found', targetKind: 'DOSSIER', recordedAt: '2026-12-18T10:00:00.000Z', targetId: 42 },
        ],
      },
    });
    const res = await runAsTenant(1, () => service.getStatus(withReport.batchId as number));
    expect(res.qrIncidentCount).toBe(1);
    expect(res.qrReport.rejectedQr).toEqual([
      { file: 1, page: 3, reason: 'target_not_found', targetKind: 'DOSSIER', recordedAt: '2026-12-18T10:00:00.000Z' },
    ]);
    expect(JSON.stringify(res)).not.toContain('42');
    // Sans rapport (null/absent) : zéro incident.
    const none = await runAsTenant(1, () => service.getStatus(batchA.batchId as number));
    expect(none.qrIncidentCount).toBe(0);
    expect(none.qrReport.rejectedQr).toEqual([]);
  });

  it('le rapport de QR d un lot n est pas lisible depuis un autre tenant', async () => {
    const other = fake.seed('acquisitionBatch', 2, {
      status: 1,
      qrReport: { version: 1, rejectedQr: [{ file: 1, page: 2, reason: 'target_not_found', targetKind: 'DOSSIER', recordedAt: 'x' }] },
    });
    await runAsTenant(1, () => ghost(() => service.getStatus(other.batchId as number)));
    const own = await runAsTenant(2, () => service.getStatus(other.batchId as number));
    expect(own.qrIncidentCount).toBe(1);
  });

  it('un rapport de forme inattendue est lu comme vide', () => {
    expect(readQrReport('x').rejectedQr).toEqual([]);
    expect(readQrReport({ rejectedQr: [null, { file: 'a' }, 3] }).rejectedQr).toEqual([]);
  });

  it('getStatus et listBatchDocuments répondent pour le lot du tenant', async () => {
    await expect(runAsTenant(1, () => service.getStatus(batchA.batchId as number))).resolves.toMatchObject({
      batchId: batchA.batchId,
    });
    await expect(runAsTenant(1, () => service.listBatchDocuments(batchA.batchId as number))).resolves.toEqual([]);
  });

  describe('createBatch', () => {
    const refs = (tenantId: number) => ({
      dossier: fake.seed('dossier', tenantId, { label: `D${tenantId}`, isActive: true, path: '/1/', depth: 0 }),
      type: fake.seed('documentType', tenantId, { label: 'T' }),
      plan: fake.seed('classificationPlan', tenantId, { label: 'P' }),
      conf: fake.seed('confidentialite', tenantId, { label: 'C' }),
    });

    it('accepte les références du tenant et enregistre scannedBy de la session', async () => {
      const r = refs(1);
      const out = await runAsTenant(1, () =>
        service.createBatch(
          {
            dossierId: r.dossier.dossierId as number,
            documentTypeId: r.type.documentTypeId as number,
            planId: r.plan.planId as number,
            confidentialiteId: r.conf.confidentialiteId as number,
          },
          42,
        ),
      );
      const stored = fake.rows('acquisitionBatch').find((b) => b.batchId === out.batchId)!;
      expect(stored).toMatchObject({ tenantId: 1, scannedBy: 42 });
    });

    it.each([
      ['dossier', (r: ReturnType<typeof refs>) => ({ dossierId: r.dossier.dossierId }), 'Dossier cible introuvable'],
      ['type', (r: ReturnType<typeof refs>) => ({ documentTypeId: r.type.documentTypeId }), 'Type de document introuvable'],
      ['plan', (r: ReturnType<typeof refs>) => ({ planId: r.plan.planId }), 'Plan de classement introuvable'],
      [
        'confidentialité',
        (r: ReturnType<typeof refs>) => ({ confidentialiteId: r.conf.confidentialiteId }),
        'Confidentialité introuvable',
      ],
      [
        'dossier parent',
        (r: ReturnType<typeof refs>) => ({ newDossier: { label: 'Nouveau', parentId: r.dossier.dossierId } }),
        'Dossier parent introuvable',
      ],
    ])('référence %s d un autre tenant : même erreur qu un id inexistant', async (_n, pick, message) => {
      const other = refs(2);
      const before = fake.rows('acquisitionBatch').length;
      const crossed = () => runAsTenant(1, () => service.createBatch(pick(other) as never, 1));
      await expect(crossed()).rejects.toThrow(BadRequestException);
      await expect(crossed()).rejects.toThrow(message);
      const missing = () =>
        runAsTenant(1, () =>
          service.createBatch(
            Object.fromEntries(Object.entries(pick(other)).map(([k, v]) =>
              [k, typeof v === 'object' ? { ...(v as object), parentId: 999999 } : 999999])) as never,
            1,
          ),
        );
      await expect(missing()).rejects.toThrow(message);
      expect(fake.rows('acquisitionBatch').length).toBe(before);
    });

    it('l anti-doublon de libellé de dossier est propre au tenant', async () => {
      fake.seed('dossier', 2, { label: 'Commun', isActive: true, path: '/1/', depth: 0 });
      await expect(
        runAsTenant(1, () => service.createBatch({ newDossier: { label: 'Commun' } }, 1)),
      ).resolves.toBeDefined();
      await expect(
        runAsTenant(1, () => service.createBatch({ newDossier: { label: 'Commun' } }, 1)),
      ).rejects.toThrow(ConflictException);
      const created = fake.rows('dossier').filter((d) => d.label === 'Commun' && d.tenantId === 1);
      expect(created).toHaveLength(1);
    });
  });
});

// Le worker relit l'état des documents au moment de les remplacer, sur une base PostgreSQL JETABLE
// et MIGRÉE (MT_TEST_DATABASE_URL ; sans elle la suite est ignorée). PDF et ingestion simulés.
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL = process.env.MT_TEST_DATABASE_URL || undefined;
const describeDb = URL ? describe : describe.skip;

jest.mock('../db', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createPrismaClient } = require('@archivage/db');
  return { prisma: createPrismaClient({ datasourceUrl: process.env.MT_TEST_DATABASE_URL }) };
});
jest.mock('../logger', () => ({ logger: { info: jest.fn(), warn: jest.fn(), error: jest.fn() } }));
jest.mock('@archivage/ocr', () => ({ shouldOcr: () => false }));
jest.mock('./ingestion', () => ({
  hasReadablePage: jest.fn(async () => true),
  persistDocument: jest.fn(),
  persistMergedDocument: jest.fn(async (o: { batchId: number }) => {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { prisma } = require('../db');
    await prisma.document.create({ data: { label: 'produit', batchId: o.batchId } });
  }),
}));

import { createPrismaClient, runAsPlatform, runAsTenant } from '@archivage/db';
import { incomingDir, LockedBatchError, processAcquisitionJob } from './acquisition.processor';

describeDb('remplacement des documents d’un lot (PostgreSQL)', () => {
  jest.setTimeout(60_000);
  const db = createPrismaClient({ datasourceUrl: URL });
  const TAG = `lock-${Date.now().toString(36)}`;
  let root: string;
  let tenantId = 0;
  let userGroupId = 0;
  let fileTypeId = 0;
  const inTenant = <T>(fn: () => Promise<T>) => runAsTenant(tenantId, fn);

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'acq-lock-'));
    const [tenant, account] = await runAsPlatform(async () => [
      await db.tenant.create({ data: { name: TAG, slug: TAG } }),
      await db.account.create({ data: { login: TAG, firstName: 'a', lastName: 'b' } }),
    ]);
    tenantId = (tenant as { tenantId: number }).tenantId;
    await inTenant(async () => {
      const group = await db.appGroup.create({ data: { name: TAG } });
      const user = await db.appUser.create({
        data: {
          accountId: (account as { accountId: number }).accountId,
          username: TAG,
          firstName: 'a',
          lastName: 'b',
        },
      });
      userGroupId = (
        await db.appUserGroup.create({ data: { userId: user.userId, groupId: group.groupId } })
      ).userGroupId;
      fileTypeId = (await db.fileType.create({ data: { extension: 'pdf', friendlyName: 'PDF' } }))
        .fileTypeId;
    });
  });
  afterAll(async () => {
    rmSync(root, { recursive: true, force: true });
    await db.$disconnect();
  });

  /** Un lot avec son dépôt et un document dont le fichier est au coffre. */
  async function mkBatch(state: { frozen?: boolean; purged?: boolean; lent?: boolean } = {}) {
    return inTenant(async () => {
      const { batchId } = await db.acquisitionBatch.create({ data: {} });
      const doc = await db.document.create({
        data: {
          label: 'avant',
          batchId,
          isFrozen: !!state.frozen,
          documentState: state.purged ? 3 : 1,
        },
      });
      const version = await db.documentVersion.create({
        data: { documentId: doc.documentId, isCurrent: true },
      });
      const file = await db.documentFile.create({
        data: { documentVersionId: version.documentVersionId, fileTypeId, fileExtension: '.pdf' },
      });
      if (state.lent) {
        const header = await db.lendingDocument.create({
          data: { startDate: new Date(), userGroupId },
        });
        await db.lendingDocumentDetail.create({
          data: { lendingDocumentId: header.lendingDocumentId, documentId: doc.documentId },
        });
      }
      const dir = incomingDir(root, batchId, tenantId);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, '0001_a.pdf'), Buffer.from('%PDF'));
      const vault = join(root, String(tenantId), `${file.fileId}.pdf`);
      writeFileSync(vault, Buffer.from('%PDF'));
      return { batchId, documentId: doc.documentId, vault };
    });
  }

  const job = (batchId: number) =>
    processAcquisitionJob({ batchId, tenantId }, { archivesPath: root, tesseractLang: 'eng' });
  const batchOf = (batchId: number) =>
    inTenant(() => db.acquisitionBatch.findUniqueOrThrow({ where: { batchId } }));
  const documentsOf = (batchId: number) =>
    inTenant(() => db.document.findMany({ where: { batchId }, select: { documentId: true } }));

  async function expectKept(batch: { batchId: number; documentId: number; vault: string }) {
    expect(await documentsOf(batch.batchId)).toEqual([{ documentId: batch.documentId }]);
    expect(existsSync(batch.vault)).toBe(true);
    const row = await batchOf(batch.batchId);
    expect(row.status).toBe(2);
    expect(row.qrReport).toMatchObject({ failure: 'locked-documents' });
  }

  it('lot libre : les documents sont remplacés et l’ancien fichier retiré', async () => {
    const batch = await mkBatch();
    await job(batch.batchId);
    const docs = await documentsOf(batch.batchId);
    expect(docs).toHaveLength(1);
    expect(docs[0]!.documentId).not.toBe(batch.documentId);
    expect(existsSync(batch.vault)).toBe(false);
    expect((await batchOf(batch.batchId)).status).toBe(1);
  });

  it.each([
    ['gelé', { frozen: true }],
    ['épuré', { purged: true }],
    ['en prêt', { lent: true }],
  ] as const)(
    'document %s : lot en échec avec son motif, rien n’est détruit',
    async (_n, state) => {
      const batch = await mkBatch(state);
      await expect(job(batch.batchId)).rejects.toBeInstanceOf(LockedBatchError);
      await expectKept(batch);
    },
  );

  it('un gel en cours d’écriture au moment du remplacement est attendu puis respecté', async () => {
    const batch = await mkBatch();
    let release!: () => void;
    let locked!: () => void;
    const held = new Promise<void>((r) => (release = r));
    const started = new Promise<void>((r) => (locked = r));
    const freeze = inTenant(() =>
      db.$transaction(
        async (tx) => {
          await tx.document.update({
            where: { documentId: batch.documentId },
            data: { isFrozen: true },
          });
          locked();
          await held;
        },
        { timeout: 30_000 },
      ),
    );
    await started;
    const running = job(batch.batchId).then(
      () => null,
      (e: unknown) => e,
    );
    await new Promise((r) => setTimeout(r, 1_500));
    release();
    await freeze;
    expect(await running).toBeInstanceOf(LockedBatchError);
    await expectKept(batch);
  });
});

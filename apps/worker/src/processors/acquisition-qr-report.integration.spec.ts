// Rapport de QR rejetés d'un lot (FR-061) sur PostgreSQL RÉEL, schéma migré complet.
// Exécuté seulement si MT_TEST_DATABASE_URL pointe une base JETABLE. PDF, QR et ingestion sont simulés ;
// le client Prisma est le client étendu (cloisonnement actif) et le coffre est un dossier temporaire.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const URL = process.env.MT_TEST_DATABASE_URL || undefined;
const describeDb = URL ? describe : describe.skip;

jest.mock('../logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('../db', () => {
  const { createPrismaClient } = jest.requireActual('@archivage/db');
  return { prisma: createPrismaClient({ datasourceUrl: process.env.MT_TEST_DATABASE_URL }) };
});
jest.mock('@archivage/pdf', () => ({
  loadPdf: jest.fn(async () => ({})),
  loadPdfForRender: jest.fn(async () => ({ numPages: 3 })),
  renderPage: jest.fn(async (_d: unknown, n: number) => ({
    data: new Uint8Array([n]),
    width: 1,
    height: 1,
    png: Buffer.from([n]),
  })),
  extractPageText: jest.fn(async (_d: unknown, n: number) => `texte ${n}`),
}));
const QR: Record<number, string> = {};
jest.mock('@archivage/qr', () => ({
  ...jest.requireActual<Record<string, unknown>>('@archivage/qr'),
  decodeQrFromImage: jest.fn(async (img: { data: Uint8Array }) =>
    QR[img.data[0]!] ? [QR[img.data[0]!]] : [],
  ),
}));
jest.mock('@archivage/ocr', () => ({
  TesseractOcr: class {
    recognize = jest.fn(async () => '');
    dispose = jest.fn(async () => undefined);
  },
  shouldOcr: () => false,
}));
const persisted: Array<{ batchId: number; plan: { pages: unknown[] } }> = [];
jest.mock('./ingestion', () => ({
  persistDocument: jest.fn(async (o: { batchId: number; plan: { pages: unknown[] } }) => {
    persisted.push({ batchId: o.batchId, plan: o.plan });
  }),
  persistMergedDocument: jest.fn(async () => undefined),
}));

import { createPrismaClient, runAsPlatform, runAsTenant } from '@archivage/db';
import { formatPayload } from '@archivage/qr';
import { incomingDir, processBatch } from './acquisition.processor';

describeDb('rapport de QR rejetés sur PostgreSQL (multi-tenant)', () => {
  const db = createPrismaClient({ datasourceUrl: URL });
  const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  let root: string;
  let tenantA = 0;
  let tenantB = 0;
  let dossierOfB = 0;

  async function mkTenant(tag: string): Promise<number> {
    return runAsPlatform(async () => {
      const t = await db.tenant.create({
        data: { name: `qr ${tag} ${RUN}`, slug: `qr-${tag}-${RUN}`.toLowerCase() },
        select: { tenantId: true },
      });
      return t.tenantId;
    });
  }
  const mkDossier = (tenantId: number, label: string) =>
    runAsTenant(tenantId, () =>
      db.dossier.create({ data: { label, path: `/${label}/` }, select: { dossierId: true } }),
    );
  const mkBatch = (tenantId: number) =>
    runAsTenant(tenantId, () =>
      db.acquisitionBatch.create({ data: { useIntercalaires: true }, select: { batchId: true } }),
    );

  beforeAll(async () => {
    root = mkdtempSync(join(tmpdir(), 'acq-qr-report-'));
    tenantA = await mkTenant('a');
    tenantB = await mkTenant('b');
    dossierOfB = (await mkDossier(tenantB, `dossier-b-${RUN}`)).dossierId;
  });
  afterAll(async () => {
    rmSync(root, { recursive: true, force: true });
    await db.$disconnect();
  });
  beforeEach(() => {
    persisted.length = 0;
    for (const k of Object.keys(QR)) delete QR[Number(k)];
  });

  function deposit(batchId: number, tenantId: number): void {
    const dir = incomingDir(root, batchId, tenantId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '0001_scan.pdf'), Buffer.from([1]));
  }

  it('cible d un autre tenant : page traitée comme page sans QR, rapport renseigné, rien de visible pour B', async () => {
    const own = (await mkDossier(tenantA, `dossier-a-${RUN}`)).dossierId;
    QR[1] = formatPayload('DOSSIER', own); // valide dans A
    QR[2] = formatPayload('DOSSIER', dossierOfB); // existe seulement dans B
    const { batchId } = await mkBatch(tenantA);
    deposit(batchId, tenantA);

    await processBatch(batchId, { archivesPath: root, tesseractLang: 'eng' }, tenantA);

    // Une seule ouverture honorée ; la page rejetée est une page de contenu (2 pages de contenu : pages 2 et 3).
    expect(persisted).toHaveLength(1);
    expect(persisted[0]!.plan.pages).toHaveLength(2);

    const batch = await runAsTenant(tenantA, () =>
      db.acquisitionBatch.findUnique({ where: { batchId } }),
    );
    expect(batch?.status).toBe(1);
    const report = batch?.qrReport as { version: number; rejectedQr: Array<Record<string, unknown>> };
    expect(report.version).toBe(1);
    expect(report.rejectedQr).toHaveLength(1);
    expect(report.rejectedQr[0]).toMatchObject({
      file: 1,
      page: 2,
      targetKind: 'DOSSIER',
      reason: 'target_not_found',
    });
    expect(JSON.stringify(report)).not.toContain(String(dossierOfB) + ',');
    expect(Object.keys(report.rejectedQr[0]!)).not.toContain('targetId');

    // Le tenant B ne voit pas le lot de A.
    const seenByB = await runAsTenant(tenantB, () =>
      db.acquisitionBatch.findUnique({ where: { batchId } }),
    );
    expect(seenByB).toBeNull();

    // Rejeu : même rapport, sans doublon.
    await processBatch(batchId, { archivesPath: root, tesseractLang: 'eng' }, tenantA);
    const again = await runAsTenant(tenantA, () =>
      db.acquisitionBatch.findUnique({ where: { batchId } }),
    );
    expect((again?.qrReport as { rejectedQr: unknown[] }).rejectedQr).toHaveLength(1);
  });

  it('lot sans incident : qr_report reste null', async () => {
    const own = (await mkDossier(tenantA, `dossier-a2-${RUN}`)).dossierId;
    QR[1] = formatPayload('DOSSIER', own);
    const { batchId } = await mkBatch(tenantA);
    deposit(batchId, tenantA);
    await processBatch(batchId, { archivesPath: root, tesseractLang: 'eng' }, tenantA);
    const batch = await runAsTenant(tenantA, () =>
      db.acquisitionBatch.findUnique({ where: { batchId } }),
    );
    expect(batch?.qrReport).toBeNull();
  });
});

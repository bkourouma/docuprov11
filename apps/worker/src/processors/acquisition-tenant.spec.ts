// Acquisition cloisonnée par tenant : client Prisma, PDF, QR et ingestion simulés ; coffre sur disque temporaire.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Répertoire temporaire hors dépôt (jamais le coffre réel).
const SCRATCH = process.env.TEST_SCRATCH_DIR ?? tmpdir();

jest.mock('../logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));

// --- Faux PDF : le premier octet d'un fichier est son « tag », qui désigne son script de pages. ---
const PAGES: Record<number, number> = {};
const QR: Record<string, string> = {};
jest.mock('@archivage/pdf', () => ({
  loadPdf: jest.fn(async () => ({})),
  loadPdfForRender: jest.fn(async (bytes: Uint8Array) => ({
    tag: bytes[0],
    numPages: PAGES[bytes[0]!],
  })),
  renderPage: jest.fn(async (doc: { tag: number }, n: number) => ({
    data: new Uint8Array([doc.tag, n]),
    width: 1,
    height: 1,
    png: Buffer.from([doc.tag, n]),
  })),
  extractPageText: jest.fn(async (doc: { tag: number }, n: number) => `texte ${doc.tag}-${n}`),
}));
jest.mock('@archivage/qr', () => ({
  ...jest.requireActual<Record<string, unknown>>('@archivage/qr'),
  decodeQrFromImage: jest.fn(async (img: { data: Uint8Array }) => {
    const found = QR[`${img.data[0]}:${img.data[1]}`];
    return found ? [found] : [];
  }),
}));
jest.mock('@archivage/ocr', () => ({
  TesseractOcr: class {
    recognize = jest.fn(async () => '');
    dispose = jest.fn(async () => undefined);
  },
  shouldOcr: () => false,
}));

// --- Faux Prisma sensible au tenant (comme l'extension : un autre tenant = introuvable). ---
import { currentTenantId } from '@archivage/db';
import { formatPayload } from '@archivage/qr';

interface Row {
  tenantId: number;
  [k: string]: unknown;
}
const db = {
  batches: [] as Row[],
  dossiers: [] as Row[],
  locations: [] as Row[],
  plans: [] as Row[],
  types: [] as Row[],
  docs: [] as Row[],
};
const calls = {
  persist: [] as Array<{ tenant: number; plan: any; pageText: Map<string, string> }>,
  tenantsSeen: new Set<number>(),
};
let nextFileId = 100;

function mine(rows: Row[]): Row[] {
  calls.tenantsSeen.add(currentTenantId());
  return rows.filter((r) => r.tenantId === currentTenantId());
}
function finder(table: () => Row[], key: string) {
  return {
    findUnique: jest.fn(
      async ({ where }: any) => mine(table()).find((r) => r[key] === where[key]) ?? null,
    ),
  };
}

jest.mock('../db', () => {
  const prisma: Record<string, unknown> = {
    // Suppression des sorties : une transaction, les lignes du lot verrouillées puis relues.
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    $queryRaw: jest.fn(async () => []),
    acquisitionBatch: {
      ...finder(() => db.batches, 'batchId'),
      update: jest.fn(async ({ where, data }: any) => {
        const row = mine(db.batches).find((r) => r.batchId === where.batchId);
        if (!row) throw new Error('introuvable');
        Object.assign(row, data);
        return row;
      }),
    },
    dossier: finder(() => db.dossiers, 'dossierId'),
    location: finder(() => db.locations, 'locationId'),
    classificationPlan: finder(() => db.plans, 'planId'),
    documentType: finder(() => db.types, 'documentTypeId'),
    documentTypeSetting: { findMany: jest.fn(async () => []) },
    documentFile: {
      findMany: jest.fn(async ({ where }: any) =>
        mine(db.docs)
          .filter((d) => d.batchId === where.version.document.batchId)
          .flatMap((d) => d.files as Array<{ fileId: number; fileExtension: string }>),
      ),
    },
    document: {
      // Aucun document du faux n'est gelé, épuré ni en prêt.
      count: jest.fn(async () => 0),
      deleteMany: jest.fn(async ({ where }: any) => {
        const own = mine(db.docs).filter((d) => d.batchId === where.batchId);
        db.docs = db.docs.filter((d) => !own.includes(d));
        return { count: own.length };
      }),
    },
  };
  return { prisma };
});

jest.mock('./ingestion', () => ({
  persistDocument: jest.fn(async (opts: any) => {
    calls.persist.push({ tenant: currentTenantId(), plan: opts.plan, pageText: opts.pageText });
    const fileId = nextFileId++;
    await opts.fileStore.write(fileId, '.pdf', Buffer.from('pdf'));
    db.docs.push({
      tenantId: currentTenantId(),
      batchId: opts.batchId,
      files: [{ fileId, fileExtension: '.pdf' }],
    });
  }),
  hasReadablePage: jest.fn(async () => true),
  persistMergedDocument: jest.fn(async (opts: any) => {
    const fileId = nextFileId++;
    await opts.fileStore.write(fileId, '.pdf', Buffer.from('pdf'));
    db.docs.push({
      tenantId: currentTenantId(),
      batchId: opts.batchId,
      dossierId: opts.dossierId,
      files: [{ fileId, fileExtension: '.pdf' }],
    });
  }),
}));

import { Prisma } from '@prisma/client';
import { hasReadablePage } from './ingestion';
import { buildPageStream } from './page-source';
import { processAcquisitionJob, processBatch, incomingDir } from './acquisition.processor';
import { runAsTenant } from '@archivage/db';

// Prisma.DbNull (écriture de NULL) ou absence de valeur.
function isNullReport(v: unknown): boolean {
  return v === undefined || v === null || v === Prisma.DbNull;
}

const ENV = (archivesPath: string) => ({ archivesPath, tesseractLang: 'eng' });
let root: string;

function deposit(dir: string, tag: number): void {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, '0001_scan.pdf'), Buffer.from([tag]));
}

beforeEach(() => {
  root = mkdtempSync(join(SCRATCH, 'acq-tenant-'));
  db.batches = [];
  db.dossiers = [
    { tenantId: 1, dossierId: 5 },
    { tenantId: 2, dossierId: 9 },
  ];
  db.locations = [];
  db.plans = [];
  db.types = [];
  db.docs = [];
  calls.persist.length = 0;
  calls.tenantsSeen.clear();
  nextFileId = 100;
  for (const k of Object.keys(QR)) delete QR[k];
  for (const k of Object.keys(PAGES)) delete PAGES[Number(k)];
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

describe('QR dont la cible est absente du tenant', () => {
  it('buildPageStream : page traitée comme sans QR, texte extrait, incident collecté', async () => {
    PAGES[1] = 4;
    QR['1:1'] = formatPayload('DOSSIER', 5);
    QR['1:2'] = formatPayload('DOSSIER', 9);
    QR['1:3'] = formatPayload('BLANK', 0);
    const asked: string[] = [];
    const out = await buildPageStream(
      [{ bytes: Uint8Array.from([1]) }],
      'eng',
      undefined,
      undefined,
      {
        targetExists: async (category, id) => {
          asked.push(`${category}:${id}`);
          return id === 5;
        },
      },
    );
    expect(out.classifications.map((c) => c.kind)).toEqual([
      'opening',
      'content',
      'blank',
      'content',
    ]);
    expect(out.rejectedQr).toEqual([
      { fileIndex: 0, pageIndex: 1, category: 'DOSSIER', reason: 'target_not_found' },
    ]);
    expect(out.pageText.get('0:1')).toBe('texte 1-2');
    // Les séparateurs vierges ne sont pas vérifiés.
    expect(asked).toEqual(['DOSSIER:5', 'DOSSIER:9']);
  });

  it('sans option, toutes les cibles sont acceptées (appels existants inchangés)', async () => {
    PAGES[1] = 1;
    QR['1:1'] = formatPayload('DOSSIER', 12345);
    const out = await buildPageStream([{ bytes: Uint8Array.from([1]) }], 'eng');
    expect(out.classifications[0]?.kind).toBe('opening');
    expect(out.rejectedQr).toEqual([]);
  });

  it('processBatch : QR valide honoré, cible inexistante ou d’un autre tenant rejetée et rapportée', async () => {
    PAGES[1] = 5;
    QR['1:1'] = formatPayload('DOSSIER', 5); // tenant 1
    QR['1:3'] = formatPayload('DOSSIER', 9); // dossier du tenant 2
    QR['1:4'] = formatPayload('TYPE_DOCUMENT', 777); // inexistant
    db.batches.push({
      tenantId: 1,
      batchId: 10,
      useIntercalaires: true,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(incomingDir(root, 10, 1), 1);

    const report = await processBatch(10, ENV(root), 1);

    expect(report.rejectedQr).toEqual([
      { fileIndex: 0, pageIndex: 2, category: 'DOSSIER', reason: 'target_not_found' },
      { fileIndex: 0, pageIndex: 3, category: 'TYPE_DOCUMENT', reason: 'target_not_found' },
    ]);
    expect(calls.persist).toHaveLength(1);
    const { plan, pageText } = calls.persist[0]!;
    expect(plan.dossierId).toBe(5);
    expect(plan.documentTypeId).toBeNull();
    // Pages 1, 2, 3, 4 (index) = contenu ; les deux pages rejetées gardent leur texte.
    expect(plan.pages.map((p: { pageIndex: number }) => p.pageIndex)).toEqual([1, 2, 3, 4]);
    expect(pageText.get('0:2')).toBe('texte 1-3');
    expect(pageText.get('0:3')).toBe('texte 1-4');

    // Rapport persisté : pages (1-based), type de cible, raison générique, aucun identifiant de cible.
    const stored = db.batches[0]!.qrReport as any;
    expect(stored.version).toBe(1);
    expect(stored.rejectedQr.map((i: any) => [i.file, i.page, i.targetKind, i.reason])).toEqual([
      [1, 3, 'DOSSIER', 'target_not_found'],
      [1, 4, 'TYPE_DOCUMENT', 'target_not_found'],
    ]);
    expect(typeof stored.rejectedQr[0].recordedAt).toBe('string');
    expect(JSON.stringify(stored)).not.toMatch(/777|targetId/);

    // Rejeu : le rapport est remplacé, sans doublon.
    db.docs = [];
    await processBatch(10, ENV(root), 1);
    expect((db.batches[0]!.qrReport as any).rejectedQr).toHaveLength(2);
  });

  it('rejeu sans incident : le rapport précédent est effacé (null)', async () => {
    PAGES[1] = 2;
    QR['1:1'] = formatPayload('DOSSIER', 9); // dossier du tenant 2 : rejeté pour le tenant 1
    db.batches.push({
      tenantId: 1,
      batchId: 13,
      useIntercalaires: true,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(incomingDir(root, 13, 1), 1);
    await processBatch(13, ENV(root), 1);
    expect((db.batches[0]!.qrReport as any).rejectedQr).toHaveLength(1);

    delete QR['1:1'];
    db.docs = [];
    await processBatch(13, ENV(root), 1);
    expect(isNullReport(db.batches[0]!.qrReport)).toBe(true);
  });

  it('lot sans incident : qr_report reste vide', async () => {
    PAGES[1] = 2;
    QR['1:1'] = formatPayload('DOSSIER', 5);
    db.batches.push({
      tenantId: 1,
      batchId: 14,
      useIntercalaires: true,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(incomingDir(root, 14, 1), 1);
    await processBatch(14, ENV(root), 1);
    expect(isNullReport(db.batches[0]!.qrReport)).toBe(true);
  });

  it('le même identifiant est valide dans son tenant', async () => {
    PAGES[1] = 2;
    QR['1:1'] = formatPayload('DOSSIER', 9);
    db.batches.push({
      tenantId: 2,
      batchId: 11,
      useIntercalaires: true,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(incomingDir(root, 11, 2), 1);
    const report = await processBatch(11, ENV(root), 2);
    expect(report.rejectedQr).toEqual([]);
    expect(calls.persist[0]!.plan.dossierId).toBe(9);
  });

  it('dossier par défaut du lot introuvable dans le tenant : ignoré et signalé', async () => {
    db.batches.push({
      tenantId: 1,
      batchId: 12,
      useIntercalaires: false,
      dossierId: 9,
      scannedBy: null,
      status: 0,
    });
    deposit(incomingDir(root, 12, 1), 1);
    const report = await processBatch(12, ENV(root), 1);
    expect(report.defaultDossierIgnored).toBe(true);
    expect(db.docs[0]!.dossierId).toBeNull();
  });
});

describe('fichiers par tenant', () => {
  it('binaires sous <tenantId>/ et dépôt lu sous <tenantId>/_incoming/<lot>', async () => {
    db.batches.push({
      tenantId: 2,
      batchId: 20,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '2', '_incoming', '20'), 1);

    await processBatch(20, ENV(root), 2);

    expect(existsSync(join(root, '2', '100.pdf'))).toBe(true);
    expect(existsSync(join(root, '100.pdf'))).toBe(false);
    expect(db.batches[0]!.status).toBe(1);
  });

  it('un tenant autre que le premier ne lit pas l’ancien dépôt à plat', async () => {
    db.batches.push({
      tenantId: 2,
      batchId: 21,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '_incoming', '21'), 1);
    await expect(processBatch(21, ENV(root), 2)).rejects.toThrow(/dépôt introuvable/);
    expect(db.docs).toHaveLength(0);
  });

  it('le premier tenant relit l’ancien dépôt à plat si le sien est absent', async () => {
    db.batches.push({
      tenantId: 1,
      batchId: 22,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '_incoming', '22'), 1);
    await processBatch(22, ENV(root), 1);
    expect(existsSync(join(root, '1', '100.pdf'))).toBe(true);
  });

  it('un lot d’un autre tenant est introuvable', async () => {
    db.batches.push({
      tenantId: 1,
      batchId: 23,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '2', '_incoming', '23'), 1);
    await expect(processBatch(23, ENV(root), 2)).rejects.toThrow(/not found/);
  });
});

describe('retraitement d’un lot devenu inexploitable (ANO-ARC-T1-02)', () => {
  function previousOutput(batchId: number, useIntercalaires: boolean): void {
    db.batches.push({
      tenantId: 1,
      batchId,
      useIntercalaires,
      dossierId: null,
      scannedBy: null,
      status: 1,
      documentCount: 1,
    });
    db.docs.push({ tenantId: 1, batchId, files: [{ fileId: 50, fileExtension: '.pdf' }] });
    mkdirSync(join(root, '1'), { recursive: true });
    writeFileSync(join(root, '1', '50.pdf'), 'ancien');
    deposit(incomingDir(root, batchId, 1), 1);
  }

  function expectKept(): void {
    expect(db.docs).toHaveLength(1);
    expect(existsSync(join(root, '1', '50.pdf'))).toBe(true);
    expect(db.batches[0]!.documentCount).toBe(1);
    expect(db.batches[0]!.status).toBe(2);
  }

  it('mode fusion : aucune page lisible, échec et documents conservés', async () => {
    jest.mocked(hasReadablePage).mockResolvedValueOnce(false);
    previousOutput(40, false);
    await expect(processAcquisitionJob({ batchId: 40, tenantId: 1 }, ENV(root))).rejects.toThrow(
      /aucune page lisible/,
    );
    expectKept();
  });

  it('mode intercalaires : aucune page de document, échec et documents conservés', async () => {
    PAGES[1] = 1;
    QR['1:1'] = formatPayload('BLANK', 0);
    previousOutput(41, true);
    await expect(processAcquisitionJob({ batchId: 41, tenantId: 1 }, ENV(root))).rejects.toThrow(
      /aucune page de document/,
    );
    expectKept();
  });
});

describe('tenant obligatoire', () => {
  it('processBatch sans tenantId échoue sans rien toucher', async () => {
    db.batches.push({
      tenantId: 1,
      batchId: 30,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '1', '_incoming', '30'), 1);
    await expect(processBatch(30, ENV(root), undefined as unknown as number)).rejects.toThrow(
      /tenant non établi/,
    );
    await expect(processBatch(30, ENV(root), 0)).rejects.toThrow(/tenant non établi/);
    expect(db.docs).toHaveLength(0);
    expect(calls.tenantsSeen.size).toBe(0);
  });

  it('processAcquisitionJob sans tenantId : erreur, aucun traitement, aucun changement de statut', async () => {
    db.batches.push({
      tenantId: 1,
      batchId: 31,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    await expect(processAcquisitionJob({ batchId: 31 } as never, ENV(root))).rejects.toThrow(
      /tenant non établi/,
    );
    expect(db.batches[0]!.status).toBe(0);
    expect(calls.tenantsSeen.size).toBe(0);
  });

  it('échec en cours de traitement : le lot passe en échec dans son tenant puis l’erreur est relancée', async () => {
    db.batches.push({
      tenantId: 2,
      batchId: 32,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    // Aucun dépôt : le traitement échoue.
    await expect(processAcquisitionJob({ batchId: 32, tenantId: 2 }, ENV(root))).rejects.toThrow(
      /dépôt introuvable/,
    );
    expect(db.batches[0]!.status).toBe(2);
  });
});

describe('deux lots de deux tenants, l’un après l’autre', () => {
  it('ne mélangent ni documents, ni binaires, ni nettoyage', async () => {
    db.batches.push(
      {
        tenantId: 1,
        batchId: 40,
        useIntercalaires: false,
        dossierId: null,
        scannedBy: null,
        status: 0,
      },
      {
        tenantId: 2,
        batchId: 40 + 1,
        useIntercalaires: false,
        dossierId: null,
        scannedBy: null,
        status: 0,
      },
    );
    deposit(join(root, '1', '_incoming', '40'), 1);
    deposit(join(root, '2', '_incoming', '41'), 1);

    await processAcquisitionJob({ batchId: 40, tenantId: 1 }, ENV(root));
    await processAcquisitionJob({ batchId: 41, tenantId: 2 }, ENV(root));

    expect(db.docs.map((d) => [d.tenantId, d.batchId])).toEqual([
      [1, 40],
      [2, 41],
    ]);
    expect(readdirSync(join(root, '1')).filter((n) => n.endsWith('.pdf'))).toEqual(['100.pdf']);
    expect(readdirSync(join(root, '2')).filter((n) => n.endsWith('.pdf'))).toEqual(['101.pdf']);

    // Retraitement du lot du tenant 1 : seuls ses documents et ses binaires sont retirés.
    await processAcquisitionJob({ batchId: 40, tenantId: 1, reprocess: true }, ENV(root));
    expect(db.docs.filter((d) => d.tenantId === 2)).toHaveLength(1);
    expect(existsSync(join(root, '2', '101.pdf'))).toBe(true);
    expect(existsSync(join(root, '1', '100.pdf'))).toBe(false);
    expect(existsSync(join(root, '1', '102.pdf'))).toBe(true);
  });

  it('chaque traitement s’exécute dans le contexte de son tenant', async () => {
    db.batches.push({
      tenantId: 2,
      batchId: 50,
      useIntercalaires: false,
      dossierId: null,
      scannedBy: null,
      status: 0,
    });
    deposit(join(root, '2', '_incoming', '50'), 1);
    await runAsTenant(1, async () => {
      await processBatch(50, ENV(root), 2);
    });
    expect([...calls.tenantsSeen]).toEqual([2]);
  });
});

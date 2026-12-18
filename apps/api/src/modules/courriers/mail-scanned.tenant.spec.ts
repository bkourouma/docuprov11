import { BadRequestException, NotFoundException } from '@nestjs/common';
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { MailScannedDocumentsService } from './mail-scanned.service';
import type { AuthUser } from '../auth/auth.types';

// Isolation des tenants : les scans sont rangés sous `<ARCHIVES_PATH>/<tenantId>/_courriers-scans`.
const A = 1;
const B = 2;
const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };

describe('MailScannedDocumentsService — isolation des tenants', () => {
  let archives: string;
  let rows: Map<number, Record<string, unknown>>;
  let prisma: {
    mailScannedDocument: { findUnique: jest.Mock; create: jest.Mock };
    fileType: { findUnique: jest.Mock };
  };
  let service: MailScannedDocumentsService;

  beforeEach(async () => {
    archives = await mkdtemp(join(tmpdir(), 'archives-tenant-'));
    rows = new Map();
    prisma = {
      mailScannedDocument: {
        findUnique: jest.fn(({ where }: { where: { mailScannedDocumentId: number } }) =>
          Promise.resolve(rows.get(where.mailScannedDocumentId) ?? null),
        ),
        create: jest.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve(data)),
      },
      fileType: { findUnique: jest.fn().mockResolvedValue(null) },
    };
    const config = { getOrThrow: jest.fn().mockReturnValue(archives) };
    service = new MailScannedDocumentsService(prisma as never, config as never);
  });

  const pdf = { originalname: 'courrier.pdf', buffer: Buffer.from('%PDF-1.4'), size: 8 };

  it('range le dépôt sous le dossier du tenant courant', async () => {
    const rowA = await runAsTenant(A, () => service.upload(pdf, null, user));
    const rowB = await runAsTenant(B, () => service.upload(pdf, null, user));
    expect(rowA.filePath?.startsWith(join(archives, '1', '_courriers-scans'))).toBe(true);
    expect(rowB.filePath?.startsWith(join(archives, '2', '_courriers-scans'))).toBe(true);
    await expect(readFile(rowA.filePath as string, 'utf8')).resolves.toBe('%PDF-1.4');
  });

  it('refuse le dépôt sans contexte tenant et n’écrit rien', async () => {
    await expect(service.upload(pdf, null, user)).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(prisma.mailScannedDocument.create).not.toHaveBeenCalled();
  });

  it('un scan d’un autre tenant est introuvable (relecture dans le tenant courant)', async () => {
    // La relecture Prisma étendue ne renvoie rien pour une ligne d'un autre tenant.
    await expect(runAsTenant(A, () => service.getContentTarget(500))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(
      runAsTenant(A, () => service.promoteToDocument(500, 'X', user)),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('le téléchargement refuse un chemin situé hors du dossier du tenant', async () => {
    const dirB = join(archives, '2', '_courriers-scans');
    await mkdir(dirB, { recursive: true });
    await writeFile(join(dirB, 'x.pdf'), 'B');
    const dirA = join(archives, '1', '_courriers-scans');
    await mkdir(dirA, { recursive: true });

    const paths: Record<number, string> = {
      1: join(dirB, 'x.pdf'), // dossier d'un autre tenant
      2: join(dirA, '..', '..', '2', '_courriers-scans', 'x.pdf'), // remontée de dossier
      3: join(archives, 'racine.pdf'), // ancien chemin non préfixé
      4: dirA, // le dossier lui-même
      5: join(dirA, 'ok.pdf'),
    };
    for (const [id, filePath] of Object.entries(paths)) {
      rows.set(Number(id), { mailScannedDocumentId: Number(id), fileName: 'f.pdf', filePath });
    }

    for (const id of [1, 2, 3, 4]) {
      await expect(runAsTenant(A, () => service.getContentTarget(id))).rejects.toBeInstanceOf(
        NotFoundException,
      );
      await expect(
        runAsTenant(A, () => service.promoteToDocument(id, 'X', user)),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    const ok = await runAsTenant(A, () => service.getContentTarget(5));
    expect(ok.filePath).toBe(paths[5]);
    expect(prisma.fileType.findUnique).not.toHaveBeenCalled();
  });

  it('relit le type de fichier avec le tenant courant (A puis B)', async () => {
    for (const tenant of [A, B]) {
      const dir = join(archives, String(tenant), '_courriers-scans');
      await mkdir(dir, { recursive: true });
      const filePath = join(dir, 's.pdf');
      await writeFile(filePath, 'x');
      rows.set(tenant, { mailScannedDocumentId: tenant, fileName: 's.pdf', filePath });
      await expect(
        runAsTenant(tenant, () => service.promoteToDocument(tenant, 'L', user)),
      ).rejects.toBeInstanceOf(BadRequestException);
    }
    expect(
      prisma.fileType.findUnique.mock.calls.map((c) => c[0].where.tenantId_extension.tenantId),
    ).toEqual([A, B]);
  });
});

import { ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { MetaDataType } from '@archivage/types';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import type { IndexationDto } from './documents.dto';
import { DocumentsService } from './documents.service';

jest.mock('@archivage/db', () => ({
  ...jest.requireActual('@archivage/db'),
  // Pas de contexte tenant ici : la requête de verrou est elle-même simulée.
  sqlTenantFilter: () => 'TRUE',
}));
jest.mock('../archives/tenant-file-store', () => ({
  tenantFileStore: () => ({ remove: async () => undefined }),
}));

/** Suppression et indexation d'un document gelé ou en prêt (l'ouverture du document est simulée). */

const ADMIN: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 11 };
const FROZEN_DATA =
  'Document gelé : les informations déjà enregistrées ne peuvent pas être modifiées';

function build(
  state: { frozen?: boolean; lent?: boolean; archived?: boolean; typeless?: boolean } = {},
) {
  const row = {
    documentTypeId: state.typeless ? null : 4,
    isFrozen: !!state.frozen,
    isArchived: !!state.archived,
    label: 'Pièce',
    planId: 7,
    dossierId: null,
    documentDate: new Date('2026-05-04'),
  };
  const tx = {
    $queryRaw: jest.fn(async () => []),
    document: {
      findUnique: jest.fn(async () => row),
      update: jest.fn(async (_args: { data: Record<string, unknown> }) => ({ documentId: 100 })),
      deleteMany: jest.fn(async () => ({ count: row.isFrozen ? 0 : 1 })),
    },
    documentVersion: { updateMany: jest.fn(async () => ({ count: 1 })) },
    lendingDocumentDetail: { count: jest.fn(async () => (state.lent ? 1 : 0)) },
    metaDataDocumentType: {
      findMany: jest.fn(async () => [
        { metaData: { metaDataId: 1, dataType: MetaDataType.Texte, label: 'référence' } },
        { metaData: { metaDataId: 2, dataType: MetaDataType.Texte, label: 'note' } },
      ]),
    },
    documentMetadataValue: {
      findMany: jest.fn(async () => [{ metaDataId: 1, value: 'R-1', metaDataListItemId: null }]),
      deleteMany: jest.fn(async () => ({ count: 0 })),
      upsert: jest.fn(async () => ({})),
    },
  };
  const prisma = {
    document: {
      findUnique: jest.fn(async () => ({ documentId: 100, versions: [] })),
    },
    documentType: { findUnique: jest.fn(async () => ({ documentTypeId: 5 })) },
    classificationPlan: { findUnique: jest.fn(async () => ({ planId: 8 })) },
    dossier: { findUnique: jest.fn(async () => ({ dossierId: 9 })) },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { dataChange: jest.fn(async () => undefined) };
  const service = new DocumentsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    {} as ConfigService,
  );
  jest.spyOn(service, 'canAccess').mockResolvedValue(true);
  jest.spyOn(service, 'getEffectivePermissionLevel').mockResolvedValue(5);
  return { service, tx, audit };
}

describe('DocumentsService.deleteDocument : gel et prêt', () => {
  it.each([
    ['gelé', { frozen: true }, 'Document gelé : suppression impossible'],
    ['en prêt', { lent: true }, 'Document en prêt : suppression impossible'],
  ])('document %s => 409, rien au journal', async (_name, state, message) => {
    const { service, audit } = build(state);
    const err = await service.deleteDocument(100, ADMIN).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).message).toBe(message);
    expect(audit.dataChange).not.toHaveBeenCalled();
  });

  it('document libre : ligne verrouillée puis supprimée sous condition de non-gel', async () => {
    const { service, tx } = build();
    await expect(service.deleteDocument(100, ADMIN)).resolves.toEqual({ deleted: true });
    expect(tx.document.deleteMany).toHaveBeenCalledWith({
      where: { documentId: 100, isFrozen: false },
    });
    expect(tx.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
      tx.lendingDocumentDetail.count.mock.invocationCallOrder[0]!,
    );
  });

  it('document disparu entre-temps => 404', async () => {
    const { service, tx } = build();
    tx.document.deleteMany.mockResolvedValue({ count: 0 });
    tx.document.findUnique.mockResolvedValue(null as never);
    await expect(service.deleteDocument(100, ADMIN)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('DocumentsService.indexDocument : document gelé', () => {
  it.each<[string, IndexationDto]>([
    ['changement de type', { documentTypeId: 5 }],
    ['retrait du type', { documentTypeId: null }],
    ['libellé remplacé', { label: 'Autre' }],
    ['plan remplacé', { planId: 8 }],
    ['date effacée', { documentDate: null }],
  ])('%s => 409 avant toute écriture', async (_name, input) => {
    const { service, tx } = build({ frozen: true });
    await expect(service.indexDocument(100, input, ADMIN)).rejects.toThrow(FROZEN_DATA);
    expect(tx.document.update).not.toHaveBeenCalled();
  });

  it.each([
    ['remplacée', 'R-2'],
    ['vidée', ''],
  ])('métadonnée %s => 409', async (_name, value) => {
    const { service, tx } = build({ frozen: true });
    await expect(
      service.indexDocument(100, { metadataValues: [{ metaDataId: 1, value }] }, ADMIN),
    ).rejects.toThrow(FROZEN_DATA);
    expect(tx.documentMetadataValue.upsert).not.toHaveBeenCalled();
    expect(tx.documentMetadataValue.deleteMany).not.toHaveBeenCalled();
  });

  it('valeurs identiques et champ vide renseigné : acceptés, sans purge', async () => {
    const { service, tx } = build({ frozen: true });
    await service.indexDocument(
      100,
      {
        label: 'Pièce',
        documentTypeId: 4,
        planId: 7,
        dossierId: 9,
        documentDate: '2026-05-04',
        metadataValues: [
          { metaDataId: 1, value: 'R-1' },
          { metaDataId: 2, value: 'ajout' },
        ],
      },
      ADMIN,
    );
    expect(tx.documentMetadataValue.upsert).toHaveBeenCalledTimes(1);
    expect(tx.documentMetadataValue.deleteMany).not.toHaveBeenCalled();
    expect(tx.document.update.mock.calls[0]![0].data).not.toHaveProperty('label');
  });

  it('document sans type : le type se renseigne, sans purge', async () => {
    const { service, tx } = build({ frozen: true, typeless: true });
    await service.indexDocument(100, { documentTypeId: 5 }, ADMIN);
    expect(tx.document.update.mock.calls[0]![0].data).toMatchObject({ documentTypeId: 5 });
    expect(tx.documentMetadataValue.deleteMany).not.toHaveBeenCalled();
  });

  it('validation d’un document déjà validé : la trace d’origine n’est pas réécrite', async () => {
    const { service, tx } = build({ frozen: true, archived: true });
    await service.indexDocument(100, { validate: true }, ADMIN);
    const { data } = tx.document.update.mock.calls[0]![0];
    expect(data).not.toHaveProperty('validatedBy');
    expect(data).not.toHaveProperty('validatedAt');
    expect(tx.documentVersion.updateMany).not.toHaveBeenCalled();
  });
});

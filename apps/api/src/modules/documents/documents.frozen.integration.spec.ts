// Suppression et indexation d'un document gelé ou en prêt, sur une base PostgreSQL JETABLE et
// MIGRÉE. Ne s'exécute que si MT_TEST_DATABASE_URL est définie (jamais la base de développement).
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import { MetaDataType } from '@archivage/types';
import { ArchivesLendingService } from '../archives/archives-lending.service';
import type { AuthUser } from '../auth/auth.types';
import { DocumentsService } from './documents.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const TAG = `gel-${Date.now().toString(36)}`;

const DELETE_FROZEN = 'Document gelé : suppression impossible';
const DELETE_LENT = 'Document en prêt : suppression impossible';
type Holder = Pick<ExtendedPrismaClient, 'document' | 'lendingDocument' | 'lendingDocumentDetail'>;

const FROZEN_DATA =
  'Document gelé : les informations déjà enregistrées ne peuvent pas être modifiées';

suite('Documents gelés ou en prêt : suppression et indexation (PostgreSQL)', () => {
  jest.setTimeout(60_000);

  let prisma: ExtendedPrismaClient;
  let root: string;
  let tenantId = 0;
  let admin: AuthUser;
  let service: DocumentsService;
  let typeA = 0;
  let typeB = 0;
  let metaRef = 0;
  let metaNote = 0;
  let seq = 0;

  const inTenant = <T>(fn: () => Promise<T>) => runAsTenant(tenantId, fn);

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    root = mkdtempSync(join(tmpdir(), 'gel-'));
    const tenant = await runAsPlatform(() =>
      prisma.tenant.create({ data: { name: TAG, slug: TAG } }),
    );
    tenantId = tenant.tenantId;
    const account = await runAsPlatform(() =>
      prisma.account.create({ data: { login: TAG, firstName: 'a', lastName: 'x' } }),
    );
    await inTenant(async () => {
      const group = await prisma.appGroup.create({ data: { name: TAG } });
      const user = await prisma.appUser.create({
        data: { accountId: account.accountId, username: TAG, firstName: 'a', lastName: 'x' },
      });
      const ug = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId },
      });
      admin = { userId: user.userId, username: TAG, isAdmin: true, userGroupId: ug.userGroupId };
      typeA = (await prisma.documentType.create({ data: { label: `${TAG} A` } })).documentTypeId;
      typeB = (await prisma.documentType.create({ data: { label: `${TAG} B` } })).documentTypeId;
      for (const label of ['référence', 'note']) {
        const meta = await prisma.metaData.create({
          data: { label: `${TAG} ${label}`, dataType: MetaDataType.Texte },
        });
        await prisma.metaDataDocumentType.create({
          data: { documentTypeId: typeA, metaDataId: meta.metaDataId },
        });
        if (label === 'référence') metaRef = meta.metaDataId;
        else metaNote = meta.metaDataId;
      }
    });
    const config = new ConfigService({ ARCHIVES_PATH: root });
    service = new DocumentsService(
      prisma as never,
      { dataChange: async () => {} } as never,
      config,
    );
  });

  afterAll(async () => {
    rmSync(root, { recursive: true, force: true });
    await prisma.$disconnect();
  });

  const lend = async (documentId: number, returned = false) => {
    const header = await prisma.lendingDocument.create({
      data: { startDate: new Date(), userGroupId: admin.userGroupId! },
    });
    await prisma.lendingDocumentDetail.create({
      data: {
        lendingDocumentId: header.lendingDocumentId,
        documentId,
        returnedDate: returned ? new Date() : null,
      },
    });
  };

  /** Document du type A avec la métadonnée « référence » renseignée et « note » vide. */
  const mkDocument = (state: { frozen?: boolean; archived?: boolean } = {}) =>
    inTenant(async () => {
      const doc = await prisma.document.create({
        data: {
          label: `${TAG} doc ${(seq += 1)}`,
          documentTypeId: typeA,
          documentDate: new Date('2026-05-04'),
          isFrozen: !!state.frozen,
          isArchived: !!state.archived,
          validatedAt: state.archived ? new Date('2026-01-02T03:04:05Z') : null,
        },
      });
      await prisma.documentMetadataValue.create({
        data: { documentId: doc.documentId, metaDataId: metaRef, value: 'R-1' },
      });
      return doc.documentId;
    });

  const exists = (documentId: number) =>
    inTenant(async () => (await prisma.document.count({ where: { documentId } })) === 1);

  const values = (documentId: number) =>
    inTenant(async () =>
      (
        await prisma.documentMetadataValue.findMany({
          where: { documentId },
          orderBy: { metaDataId: 'asc' },
        })
      ).map((v) => [v.metaDataId, v.value]),
    );

  const remove = (id: number) => inTenant(() => service.deleteDocument(id, admin));
  const index = (id: number, input: Parameters<DocumentsService['indexDocument']>[1]) =>
    inTenant(() => service.indexDocument(id, input, admin));

  const refused = async (promise: Promise<unknown>, message: string) => {
    const err = await promise.then(
      () => null,
      (e: unknown) => e,
    );
    expect(err).toBeInstanceOf(ConflictException);
    expect((err as ConflictException).message).toBe(message);
  };

  describe('suppression', () => {
    it('gelé : 409, le document reste', async () => {
      const id = await mkDocument({ frozen: true });
      await refused(remove(id), DELETE_FROZEN);
      expect(await exists(id)).toBe(true);
    });

    it('en prêt : 409 ; après le retour, supprimé', async () => {
      const id = await mkDocument();
      await inTenant(() => lend(id));
      await refused(remove(id), DELETE_LENT);
      expect(await exists(id)).toBe(true);

      await inTenant(() =>
        prisma.lendingDocumentDetail.updateMany({
          where: { documentId: id },
          data: { returnedDate: new Date() },
        }),
      );
      await expect(remove(id)).resolves.toEqual({ deleted: true });
      expect(await exists(id)).toBe(false);
    });

    it('libre : supprimé ; absent : 404', async () => {
      const id = await mkDocument();
      await expect(remove(id)).resolves.toEqual({ deleted: true });
      await expect(remove(id)).rejects.toBeInstanceOf(NotFoundException);
    });

    /** `hold` pose un verrou dans une autre transaction, maintenue ouverte pendant la suppression. */
    const race = async (
      hold: (tx: Holder, documentId: number) => Promise<unknown>,
      message: string,
    ) => {
      const id = await mkDocument();
      let release!: () => void;
      let held!: () => void;
      const released = new Promise<void>((r) => (release = r));
      const holding = new Promise<void>((r) => (held = r));
      const other = inTenant(() =>
        prisma.$transaction(
          async (tx) => {
            await hold(tx as unknown as Holder, id);
            held();
            await released;
          },
          { timeout: 30_000 },
        ),
      );
      await holding;
      const deletion = refused(remove(id), message);
      await new Promise((r) => setTimeout(r, 500));
      release();
      await other;
      await deletion;
      expect(await exists(id)).toBe(true);
    };

    it('gel posé au même moment : le gel gagne', async () => {
      await race(async (tx, documentId) => {
        await tx.document.update({ where: { documentId }, data: { isFrozen: true } });
      }, DELETE_FROZEN);
    });

    it('prêt enregistré au même moment : le prêt gagne', async () => {
      await race(async (tx, documentId) => {
        const header = await tx.lendingDocument.create({
          data: { startDate: new Date(), userGroupId: admin.userGroupId! },
        });
        await tx.lendingDocumentDetail.create({
          data: { lendingDocumentId: header.lendingDocumentId, documentId },
        });
      }, DELETE_LENT);
    });
  });

  it('prêt demandé pendant la suppression : « Document introuvable », aucun prêt', async () => {
    const id = await mkDocument();
    let release!: () => void;
    let held!: () => void;
    const released = new Promise<void>((r) => (release = r));
    const holding = new Promise<void>((r) => (held = r));
    const deletion = inTenant(() =>
      prisma.$transaction(
        async (tx) => {
          await tx.document.delete({ where: { documentId: id } });
          held();
          await released;
        },
        { timeout: 30_000 },
      ),
    );
    await holding;
    const before = await inTenant(() => prisma.lendingDocument.count());
    const lending = new ArchivesLendingService(prisma as never);
    const motive = await inTenant(() => prisma.lendingMotive.create({ data: { label: TAG } }));
    const today = new Date().toISOString().slice(0, 10);
    const attempt = inTenant(() =>
      lending.createLending(
        {
          documentIds: [id],
          userGroupId: admin.userGroupId!,
          lendingMotiveId: motive.lendingMotiveId,
          startDate: today,
          projectedReturnDate: today,
        },
        admin.userGroupId,
      ),
    ).then(
      () => null,
      (e: unknown) => e,
    );
    await new Promise((r) => setTimeout(r, 500));
    release();
    await deletion;
    const err = await attempt;
    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe('Document introuvable');
    expect(await inTenant(() => prisma.lendingDocument.count())).toBe(before);
  });

  describe('indexation d’un document gelé', () => {
    it.each([
      ['changement de type', () => ({ documentTypeId: typeB })],
      ['retrait du type', () => ({ documentTypeId: null })],
      ['libellé remplacé', () => ({ label: 'autre' })],
      ['date effacée', () => ({ documentDate: null })],
      ['métadonnée remplacée', () => ({ metadataValues: [{ metaDataId: metaRef, value: 'R-2' }] })],
      ['métadonnée vidée', () => ({ metadataValues: [{ metaDataId: metaRef, value: '' }] })],
    ])('%s : 409, rien ne change', async (_name, input) => {
      const id = await mkDocument({ frozen: true });
      const before = await inTenant(() =>
        prisma.document.findUnique({ where: { documentId: id } }),
      );
      await refused(index(id, input()), FROZEN_DATA);
      expect(
        await inTenant(() => prisma.document.findUnique({ where: { documentId: id } })),
      ).toEqual(before);
      expect(await values(id)).toEqual([[metaRef, 'R-1']]);
    });

    it('réenregistrement à l’identique et champ vide renseigné : acceptés', async () => {
      const id = await mkDocument({ frozen: true });
      const doc = await inTenant(() => prisma.document.findUnique({ where: { documentId: id } }));
      await index(id, {
        label: doc!.label,
        documentTypeId: typeA,
        planId: null,
        dossierId: null,
        documentDate: '2026-05-04',
        metadataValues: [
          { metaDataId: metaRef, value: 'R-1' },
          { metaDataId: metaNote, value: 'ajout' },
        ],
      });
      expect(await values(id)).toEqual([
        [metaRef, 'R-1'],
        [metaNote, 'ajout'],
      ]);
    });

    it('document sans type : le type se renseigne', async () => {
      const id = await inTenant(
        async () =>
          (await prisma.document.create({ data: { label: `${TAG} sans type`, isFrozen: true } }))
            .documentId,
      );
      await index(id, { documentTypeId: typeA });
      const doc = await inTenant(() => prisma.document.findUnique({ where: { documentId: id } }));
      expect(doc!.documentTypeId).toBe(typeA);
      await refused(index(id, { documentTypeId: typeB }), FROZEN_DATA);
    });

    it('validation d’un document déjà validé : la trace d’origine est conservée', async () => {
      const id = await mkDocument({ frozen: true, archived: true });
      await index(id, { validate: true });
      const doc = await inTenant(() => prisma.document.findUnique({ where: { documentId: id } }));
      expect(doc!.validatedAt).toEqual(new Date('2026-01-02T03:04:05Z'));
      expect(doc!.validatedBy).toBeNull();
    });

    it('document non gelé : type et métadonnées modifiables', async () => {
      const id = await mkDocument();
      await index(id, { metadataValues: [{ metaDataId: metaRef, value: 'R-2' }] });
      expect(await values(id)).toEqual([[metaRef, 'R-2']]);
      await index(id, { documentTypeId: typeB });
      expect(await values(id)).toEqual([]);
    });
  });
});

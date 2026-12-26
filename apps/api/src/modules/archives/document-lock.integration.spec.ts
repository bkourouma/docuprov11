// Gel, épuration et prêt face à l'épuration et au retraitement d'un lot, sur une base PostgreSQL
// JETABLE et MIGRÉE. Ne s'exécute que si MT_TEST_DATABASE_URL est définie (jamais la base de
// développement). À lancer en série (`--runInBand`).
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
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
import { DocumentState } from '@archivage/types';
import { AcquisitionController } from '../acquisition/acquisition.controller';
import { AcquisitionService } from '../acquisition/acquisition.service';
import type { AuthUser } from '../auth/auth.types';
import { DocumentsService } from '../documents/documents.service';
import { ArchivesComplianceService } from './archives-compliance.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const TAG = `verrou-${Date.now().toString(36)}`;
const LIST = {
  page: 1,
  pageSize: 200,
  sorting: 'label',
  sortDirection: 'asc',
  monthsAhead: 0,
} as const;

suite('Documents gelés, épurés ou en prêt (PostgreSQL)', () => {
  jest.setTimeout(60_000);

  let prisma: ExtendedPrismaClient;
  let root: string;
  let tenantId = 0;
  let owner: AuthUser;
  let stranger: AuthUser;
  let secretLevel = 0;
  let compliance: ArchivesComplianceService;
  let controller: AcquisitionController;
  let access: DocumentsService;
  const queued: unknown[] = [];
  let seq = 0;

  const inTenant = <T>(fn: () => Promise<T>) => runAsTenant(tenantId, fn);

  async function mkUser(name: string): Promise<AuthUser> {
    const account = await runAsPlatform(() =>
      prisma.account.create({ data: { login: `${TAG}-${name}`, firstName: name, lastName: 'x' } }),
    );
    return inTenant(async () => {
      const group = await prisma.appGroup.create({ data: { name: `${TAG} ${name}` } });
      const user = await prisma.appUser.create({
        data: {
          accountId: account.accountId,
          username: `${TAG}-${name}`,
          firstName: name,
          lastName: 'x',
        },
      });
      const ug = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId },
      });
      return { userId: user.userId, username: name, isAdmin: false, userGroupId: ug.userGroupId };
    });
  }

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    root = mkdtempSync(join(tmpdir(), 'verrou-'));
    const tenant = await runAsPlatform(() =>
      prisma.tenant.create({ data: { name: TAG, slug: TAG } }),
    );
    tenantId = tenant.tenantId;
    owner = await mkUser('proprietaire');
    stranger = await mkUser('tiers');
    secretLevel = await inTenant(
      async () =>
        (await prisma.confidentialite.create({ data: { label: `${TAG} secret`, rank: 9 } }))
          .confidentialiteId,
    );
    const config = new ConfigService({ ARCHIVES_PATH: root });
    access = new DocumentsService(prisma as never, {} as never, config);
    compliance = new ArchivesComplianceService(prisma as never);
    const acquisition = new AcquisitionService(prisma as never, {} as never, {} as never, config, {
      add: async (_name: string, data: unknown) => void queued.push(data),
    } as never);
    controller = new AcquisitionController(acquisition, access);
  });

  afterAll(async () => {
    rmSync(root, { recursive: true, force: true });
    await prisma.$disconnect();
  });

  const canOpen = (user: AuthUser) => (id: number) => access.canAccess(id, user);

  type State = {
    frozen?: boolean;
    purged?: boolean;
    lent?: boolean;
    secret?: boolean;
    batchId?: number;
  };

  /** Document à DUA échue du propriétaire, dans l'état demandé. */
  async function mkDocument(state: State = {}): Promise<{ documentId: number; label: string }> {
    const label = `${TAG} doc ${(seq += 1)}`;
    return inTenant(async () => {
      const doc = await prisma.document.create({
        data: {
          label,
          createdBy: owner.userGroupId,
          batchId: state.batchId ?? null,
          isFrozen: !!state.frozen,
          documentState: state.purged ? DocumentState.Epure : DocumentState.Archive,
          confidentialiteId: state.secret ? secretLevel : null,
        },
      });
      await prisma.documentLifeCycle.create({
        data: {
          documentId: doc.documentId,
          usefulnessLifespan: new Date('2020-01-01T00:00:00Z'),
          complianceLifespan: new Date('2021-01-01T00:00:00Z'),
        },
      });
      if (state.lent) await lend(doc.documentId);
      return { documentId: doc.documentId, label };
    });
  }

  async function lend(documentId: number): Promise<void> {
    const header = await prisma.lendingDocument.create({
      data: { startDate: new Date(), userGroupId: owner.userGroupId! },
    });
    await prisma.lendingDocumentDetail.create({
      data: { lendingDocumentId: header.lendingDocumentId, documentId },
    });
  }

  const stateOf = (documentId: number) =>
    inTenant(() =>
      prisma.document.findUniqueOrThrow({ where: { documentId }, select: { documentState: true } }),
    ).then((d) => d.documentState);

  const listed = async () =>
    (await inTenant(() => compliance.listExpired({ ...LIST, search: TAG }))).rows.map(
      (r) => r.documentId,
    );

  describe('épuration', () => {
    it('un document échu et libre est listé puis épuré', async () => {
      const doc = await mkDocument();
      expect(await listed()).toContain(doc.documentId);
      const res = await inTenant(() => compliance.purge([doc.documentId], canOpen(owner)));
      expect(res).toEqual({ purged: 1, blocked: [] });
      expect(await stateOf(doc.documentId)).toBe(DocumentState.Epure);
    });

    it('un document gelé n’est pas listé et la demande qui le contient est refusée en bloc', async () => {
      const libre = await mkDocument();
      const gele = await mkDocument({ frozen: true });
      expect(await listed()).not.toContain(gele.documentId);
      const call = inTenant(() =>
        compliance.purge([libre.documentId, gele.documentId], canOpen(owner)),
      );
      await expect(call).rejects.toBeInstanceOf(ConflictException);
      await expect(call).rejects.toThrow(`Document(s) gelé(s) : ${gele.label}.`);
      expect(await stateOf(libre.documentId)).toBe(DocumentState.Archive);
      expect(await stateOf(gele.documentId)).toBe(DocumentState.Archive);
    });

    it('un gel posé entre la liste et l’épuration l’emporte', async () => {
      const doc = await mkDocument();
      expect(await listed()).toContain(doc.documentId);
      await inTenant(() =>
        prisma.document.update({ where: { documentId: doc.documentId }, data: { isFrozen: true } }),
      );
      await expect(
        inTenant(() => compliance.purge([doc.documentId], canOpen(owner))),
      ).rejects.toThrow('gelé');
      expect(await stateOf(doc.documentId)).toBe(DocumentState.Archive);
    });

    it('un gel posé entre le contrôle et l’écriture l’emporte', async () => {
      const doc = await mkDocument();
      const gelAuPassage = new ArchivesComplianceService({
        $queryRaw: (q: never) => prisma.$queryRaw(q),
        lendingDocumentDetail: {
          findMany: async (args: never) => {
            await prisma.document.update({
              where: { documentId: doc.documentId },
              data: { isFrozen: true },
            });
            return prisma.lendingDocumentDetail.findMany(args);
          },
        },
        document: prisma.document,
      } as never);
      const res = await inTenant(() => gelAuPassage.purge([doc.documentId], canOpen(owner)));
      expect(res).toEqual({
        purged: 0,
        blocked: [],
        frozen: [{ documentId: doc.documentId, label: doc.label }],
      });
      expect(await stateOf(doc.documentId)).toBe(DocumentState.Archive);
    });

    it('seuls les documents que l’appelant peut ouvrir sont nommés', async () => {
      const ouvert = await mkDocument({ frozen: true });
      const secret = await mkDocument({ frozen: true, secret: true });
      const call = inTenant(() =>
        compliance.purge([ouvert.documentId, secret.documentId], canOpen(stranger)),
      );
      await expect(call).rejects.toThrow(
        `${ouvert.label}, 1 document(s) auquel(s) vous n’avez pas accès.`,
      );
      await expect(call).rejects.not.toThrow(secret.label);
    });
  });

  describe('nouveau traitement d’un lot', () => {
    const pdf = { originalname: 'a.pdf', buffer: Buffer.from('%PDF-1.4') };
    const mkBatch = () =>
      inTenant(async () => (await prisma.acquisitionBatch.create({ data: {} })).batchId);
    const reprocess = (batchId: number, user: AuthUser) =>
      inTenant(() => controller.reprocess(batchId, user));
    const upload = (batchId: number, user: AuthUser) =>
      inTenant(() => controller.upload(batchId, [pdf], user, 'true'));
    const deposited = (batchId: number) => {
      try {
        return readdirSync(join(root, String(tenantId), '_incoming', String(batchId))).length;
      } catch {
        return 0;
      }
    };

    beforeEach(() => {
      queued.length = 0;
    });

    it('lot non validé et libre : retraitement et dépôt acceptés', async () => {
      const batchId = await mkBatch();
      await mkDocument({ batchId });
      await expect(reprocess(batchId, owner)).resolves.toMatchObject({ requeued: true });
      await expect(upload(batchId, owner)).resolves.toMatchObject({ queued: true });
      expect(queued).toHaveLength(2);
    });

    it.each([
      ['gelé', { frozen: true }],
      ['épuré', { purged: true }],
      ['en prêt', { lent: true }],
    ] as const)(
      'un document %s : 409 sur les deux routes, rien n’est mis en file',
      async (_n, state) => {
        const batchId = await mkBatch();
        await mkDocument({ batchId });
        await mkDocument({ batchId, ...state });
        await expect(reprocess(batchId, owner)).rejects.toBeInstanceOf(ConflictException);
        await expect(upload(batchId, owner)).rejects.toBeInstanceOf(ConflictException);
        expect(queued).toHaveLength(0);
        expect(deposited(batchId)).toBe(0);
      },
    );

    it('un document que l’appelant ne peut pas ouvrir : « Lot introuvable » sur les deux routes', async () => {
      const batchId = await mkBatch();
      await mkDocument({ batchId });
      await mkDocument({ batchId, secret: true, frozen: true });
      for (const route of [reprocess, upload]) {
        const call = route(batchId, stranger);
        await expect(call).rejects.toBeInstanceOf(NotFoundException);
        await expect(call).rejects.toThrow('Lot introuvable');
      }
      expect(queued).toHaveLength(0);
      expect(deposited(batchId)).toBe(0);
    });

    it('lot inexistant : « Lot introuvable »', async () => {
      await expect(reprocess(2_000_000_000, owner)).rejects.toThrow('Lot introuvable');
    });
  });
});

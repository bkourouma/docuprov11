import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import type { AuthUser } from '../auth/auth.types';
import { ArchivesController } from './archives.controller';
import { createLendingSchema } from './archives.dto';
import { ARCHIVES_MENUS } from './archives.menus';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';
import { ArchivesLendingService } from './archives-lending.service';
import { ScopedFake } from './testing/scoped.fake';

const A = 1;
const B = 2;
const ABSENT = 999_999;

type Ids = Record<string, number>;

describe('ArchivesLendingService : cloisonnement par tenant', () => {
  let fake: ScopedFake;
  let service: ArchivesLendingService;
  let ids: Record<number, Ids>;

  const pk = (row: Record<string, unknown>, key: string) => row[key] as number;

  beforeEach(() => {
    fake = new ScopedFake();
    service = new ArchivesLendingService(fake.client() as unknown as PrismaService);
    ids = {};
    for (const t of [A, B]) {
      const dossier = fake.seed('dossier', t, { label: 'D' });
      const document = fake.seed('document', t, {
        label: `Pièce ${t}`,
        cote: null,
        documentState: 1,
        isFrozen: false,
        dossierId: dossier.dossierId,
      });
      const spare = fake.seed('document', t, {
        label: `Libre ${t}`,
        cote: null,
        documentState: 1,
        isFrozen: false,
        dossierId: dossier.dossierId,
      });
      const group = fake.seed('appUserGroup', t, {});
      const motive = fake.seed('lendingMotive', t, { label: 'M', isActive: true });
      const lending = fake.seed('lendingDocument', t, {
        userGroupId: group.userGroupId,
        startDate: new Date('2026-01-01T00:00:00Z'),
        projectedReturnDate: null,
        returnedDate: null,
      });
      const detail = fake.seed('lendingDocumentDetail', t, {
        lendingDocumentId: lending.lendingDocumentId,
        documentId: document.documentId,
        returnedDate: null,
        document: { documentId: document.documentId, label: `Pièce ${t}`, cote: null },
        lending: {
          lendingDocumentId: lending.lendingDocumentId,
          startDate: new Date('2026-01-01T00:00:00Z'),
          projectedReturnDate: null,
          motive: { label: 'M' },
          userGroup: { user: { fullName: `Agent ${t}`, username: `u${t}` } },
        },
      });
      ids[t] = {
        dossier: pk(dossier, 'dossierId'),
        document: pk(document, 'documentId'),
        spare: pk(spare, 'documentId'),
        group: pk(group, 'userGroupId'),
        motive: pk(motive, 'lendingMotiveId'),
        lending: pk(lending, 'lendingDocumentId'),
        detail: pk(detail, 'lendingDocumentDetailId'),
      };
    }
  });

  const asA = <T>(fn: () => T): T => runAsTenant(A, fn);
  const input = (over: Partial<{ documentIds: number[]; userGroupId: number; lendingMotiveId: number }>) => ({
    documentIds: [ids[A].spare],
    userGroupId: ids[A].group,
    lendingMotiveId: ids[A].motive,
    startDate: '2026-02-01',
    projectedReturnDate: '2026-03-01',
    ...over,
  });

  it('hors contexte tenant : lecture refusée', async () => {
    await expect(service.getLending(ids[A].lending)).rejects.toBeInstanceOf(TenantContextMissingError);
  });

  describe('création', () => {
    it('document, bénéficiaire ou motif d’un autre tenant : introuvable, rien d’écrit', async () => {
      const before = fake.rowsOf('lendingDocument').length;
      const crossDoc = asA(() => service.createLending(input({ documentIds: [ids[B].spare] }), null));
      const missingDoc = asA(() => service.createLending(input({ documentIds: [ABSENT] }), null));
      await expect(crossDoc).rejects.toBeInstanceOf(NotFoundException);
      await expect(missingDoc).rejects.toBeInstanceOf(NotFoundException);
      const reason = (p: Promise<unknown>) => p.catch((e: Error) => e.message.replace(/\d+/g, '#'));
      expect(await reason(crossDoc)).toBe(await reason(missingDoc));

      await expect(
        asA(() => service.createLending(input({ userGroupId: ids[B].group }), null)),
      ).rejects.toThrow('Bénéficiaire introuvable');
      await expect(
        asA(() => service.createLending(input({ userGroupId: ABSENT }), null)),
      ).rejects.toThrow('Bénéficiaire introuvable');
      await expect(
        asA(() => service.createLending(input({ lendingMotiveId: ids[B].motive }), null)),
      ).rejects.toThrow('Motif de prêt introuvable');
      await expect(
        asA(() => service.createLending(input({ lendingMotiveId: ABSENT }), null)),
      ).rejects.toThrow('Motif de prêt introuvable');
      expect(fake.rowsOf('lendingDocument')).toHaveLength(before);
    });

    it('avec ses propres identifiants : créé dans le tenant courant', async () => {
      const created = await asA(() => service.createLending(input({}), 5));
      expect(created.tenantId).toBe(A);
      const details = fake.rowsOf('lendingDocumentDetail').filter((d) => d.lendingDocumentId === created.lendingDocumentId);
      expect(details).toHaveLength(1);
      expect(details[0].tenantId).toBe(A);
    });
  });

  describe('lecture et retour', () => {
    it('détail d’un prêt d’un autre tenant : même réponse qu’un prêt inexistant', async () => {
      const cross = asA(() => service.getLending(ids[B].lending));
      const missing = asA(() => service.getLending(ABSENT));
      await expect(cross).rejects.toBeInstanceOf(NotFoundException);
      await expect(cross).rejects.toThrow('Prêt introuvable');
      await expect(missing).rejects.toThrow('Prêt introuvable');
    });

    it('retour d’un détail d’un autre tenant : introuvable, ligne inchangée', async () => {
      await expect(asA(() => service.returnDetail(ids[B].detail))).rejects.toThrow('Prêt introuvable');
      await expect(asA(() => service.returnDetail(ABSENT))).rejects.toThrow('Prêt introuvable');
      const row = fake.rowsOf('lendingDocumentDetail').find((r) => r.tenantId === B);
      expect(row?.returnedDate).toBeNull();
    });

    it('retour dans son propre tenant : clôt l’entête du seul tenant courant', async () => {
      const res = await asA(() => service.returnDetail(ids[A].detail));
      expect(res.lendingClosed).toBe(true);
      const headers = fake.rowsOf('lendingDocument');
      expect(headers.find((r) => r.tenantId === A)?.returnedDate).toBeInstanceOf(Date);
      expect(headers.find((r) => r.tenantId === B)?.returnedDate).toBeNull();
    });

    it('commentaire sur un prêt d’un autre tenant : introuvable, rien d’écrit', async () => {
      await expect(asA(() => service.addComment(ids[B].lending, 'x', ids[A].group))).rejects.toThrow(
        'Prêt introuvable',
      );
      expect(fake.rowsOf('lendingDocumentComment')).toHaveLength(0);
      await asA(() => service.addComment(ids[A].lending, 'ok', ids[A].group));
      expect(fake.rowsOf('lendingDocumentComment')[0].tenantId).toBe(A);
    });
  });

  describe('contrôles de la création', () => {
    const lendings = () => fake.rowsOf('lendingDocument').length;

    it('motif désactivé : 400, rien d’écrit', async () => {
      const motive = fake.seed('lendingMotive', A, { label: 'Ancien', isActive: false });
      const before = lendings();
      await expect(
        asA(() => service.createLending(input({ lendingMotiveId: motive.lendingMotiveId as number }), null)),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(lendings()).toBe(before);
    });

    it('document gelé : 409, rien d’écrit', async () => {
      const frozen = fake.seed('document', A, { label: 'Gelé', documentState: 1, isFrozen: true });
      const before = lendings();
      await expect(
        asA(() => service.createLending(input({ documentIds: [ids[A].spare, frozen.documentId as number] }), null)),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(lendings()).toBe(before);
    });

    it('refus : seuls les documents que l’appelant peut ouvrir sont nommés', async () => {
      const ouvert = fake.seed('document', A, { label: 'Pièce ouverte', documentState: 1, isFrozen: true });
      const ferme = fake.seed('document', A, { label: 'Pièce réservée', documentState: 1, isFrozen: true });
      const documentIds = [ouvert.documentId as number, ferme.documentId as number];
      const refus = await asA(() =>
        service.createLending(input({ documentIds }), null, async (id) => id === ouvert.documentId),
      ).catch((e: Error) => e);
      expect(refus).toBeInstanceOf(ConflictException);
      expect((refus as Error).message).toContain('Pièce ouverte');
      expect((refus as Error).message).toContain('1 document(s) auquel(s) vous n’avez pas accès');
      expect((refus as Error).message).not.toContain('Pièce réservée');
    });

    it('identifiant répété : une seule sortie', async () => {
      const created = await asA(() =>
        service.createLending(input({ documentIds: [ids[A].spare, ids[A].spare] }), null),
      );
      const details = fake
        .rowsOf('lendingDocumentDetail')
        .filter((d) => d.lendingDocumentId === created.lendingDocumentId);
      expect(details).toHaveLength(1);
    });

    it('date de début future : refusée', () => {
      const day = (offset: number) =>
        new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
      const body = (startDate: string) => ({ ...input({}), startDate, projectedReturnDate: day(30) });
      expect(createLendingSchema.safeParse(body(day(0))).success).toBe(true);
      const refused = createLendingSchema.safeParse(body(day(3)));
      expect(refused.success).toBe(false);
      if (!refused.success) expect(refused.error.issues[0]?.path).toEqual(['startDate']);
    });
  });

  describe('périmètre des gestes sur un prêt', () => {
    const ME = 77;
    const userWith = (menuKeys: string[]): AuthUser => {
      fake.seed('appUser', A, {
        userId: ME,
        isAdmin: false,
        role: { isActive: true, isSystem: false, menus: menuKeys.map((menuKey) => ({ menuKey })) },
      });
      return { userId: ME, username: 'agent', isAdmin: false, userGroupId: 5 };
    };

    it('seul menu « Mes documents » : restreint à ses prêts, pour chaque geste', async () => {
      const user = userWith([ARCHIVES_MENUS.myLentDocuments]);
      for (const action of ['read', 'comment', 'return'] as const) {
        expect(await asA(() => service.restrictionFor(user, action))).toBe(ME);
      }
    });

    it('« Documents communiqués » : sans restriction ; aucun menu : refus', async () => {
      const user = userWith([ARCHIVES_MENUS.lentDocuments]);
      expect(await asA(() => service.restrictionFor(user, 'return'))).toBeUndefined();
      fake.tables.set('appUser', []);
      const none = userWith([]);
      await expect(asA(() => service.restrictionFor(none, 'read'))).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    });

    it('la restriction filtre sur le bénéficiaire dans chaque requête', async () => {
      const found = jest.fn().mockResolvedValue(null);
      const restricted = new ArchivesLendingService({
        lendingDocument: { findFirst: found },
        lendingDocumentDetail: { findFirst: found },
      } as unknown as PrismaService);
      const own = { userGroup: { userId: ME } };
      await expect(restricted.getLending(1, ME)).rejects.toBeInstanceOf(NotFoundException);
      expect(found.mock.calls[0][0].where).toEqual({ lendingDocumentId: 1, ...own });
      await expect(restricted.returnDetail(2, ME)).rejects.toBeInstanceOf(NotFoundException);
      expect(found.mock.calls[1][0].where).toEqual({ lendingDocumentDetailId: 2, lending: own });
      await expect(restricted.addComment(3, 'x', 5, ME)).rejects.toBeInstanceOf(NotFoundException);
      expect(found.mock.calls[2][0].where).toEqual({ lendingDocumentId: 3, ...own });
    });

    it('le contrôleur transmet la restriction au service', async () => {
      const lending = {
        restrictionFor: jest.fn().mockResolvedValue(ME),
        getLending: jest.fn(),
        returnDetail: jest.fn(),
        addComment: jest.fn(),
      };
      const controller = new ArchivesController({} as never, lending as never, {} as never);
      const user: AuthUser = { userId: ME, username: 'a', isAdmin: false, userGroupId: 5 };
      await controller.getLending(1, user);
      await controller.returnDetail(2, user);
      await controller.addComment({ lendingDocumentId: 3, comments: 'x' }, user);
      expect(lending.getLending).toHaveBeenCalledWith(1, ME);
      expect(lending.returnDetail).toHaveBeenCalledWith(2, ME);
      expect(lending.addComment).toHaveBeenCalledWith(3, 'x', 5, ME);
      expect(lending.restrictionFor.mock.calls.map((c) => c[1])).toEqual(['read', 'return', 'comment']);
    });
  });

  describe('listes', () => {
    const query = { page: 1, pageSize: 25, sortDirection: 'asc' as const, sorting: 'startDate' as const };

    it('prêts en cours : seul le tenant courant apparaît', async () => {
      const a = await asA(() => service.listOut(query));
      const b = await runAsTenant(B, () => service.listOut(query));
      expect(a.rows.map((r) => r.documentId)).toEqual([ids[A].document]);
      expect(b.rows.map((r) => r.documentId)).toEqual([ids[B].document]);
      expect(a.total).toBe(1);
    });

    it('documents communicables d’un dossier d’un autre tenant : liste vide, comme un dossier inexistant', async () => {
      expect(await asA(() => service.listLendableDocuments(ids[B].dossier))).toEqual([]);
      expect(await asA(() => service.listLendableDocuments(ABSENT))).toEqual([]);
      const own = await asA(() => service.listLendableDocuments(ids[A].dossier));
      expect(own.length).toBeGreaterThan(0);
      expect(own.every((d) => [ids[A].document, ids[A].spare].includes(d.documentId))).toBe(true);
    });
  });
});

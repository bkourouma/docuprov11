import { NotFoundException } from '@nestjs/common';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';
import { ArchivesLendingService } from './archives-lending.service';
import { ScopedFake } from './testing/scoped-fake';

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

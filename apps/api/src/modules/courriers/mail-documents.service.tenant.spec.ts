import { BadRequestException, NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
import { MailType } from '@archivage/types';
import { MailDocumentsService } from './mail-documents.service';
import type { AuthUser } from '../auth/auth.types';

const user: AuthUser = { userId: 1, username: 'op', isAdmin: false, userGroupId: 9 };

/** Isolation des tenants : liaison courrier / document. */
describe('MailDocumentsService : isolation des tenants', () => {
  let seen: Array<number | undefined>;
  let prisma: {
    mail: { findFirst: jest.Mock };
    document: { findFirst: jest.Mock };
    mailDocument: { upsert: jest.Mock; deleteMany: jest.Mock; findMany: jest.Mock };
  };
  let service: MailDocumentsService;
  let canAccess: jest.Mock;

  const spy = <T>(value: T) =>
    jest.fn(async () => {
      seen.push(currentTenantId());
      return value;
    });

  beforeEach(() => {
    seen = [];
    prisma = {
      mail: { findFirst: spy({ mailId: 5, mailType: MailType.Depart }) },
      document: { findFirst: spy({ documentId: 7 }) },
      mailDocument: {
        upsert: spy({ mailDocumentId: 1 }),
        deleteMany: spy({ count: 1 }),
        findMany: spy([]),
      },
    };
    canAccess = jest.fn().mockResolvedValue(true);
    service = new MailDocumentsService(prisma as never, { canAccess } as never);
  });

  it('rattache un document relu dans le tenant courant', async () => {
    await runAsTenant(1, () => service.link(5, 7, false, user));
    expect(prisma.mailDocument.upsert).toHaveBeenCalledTimes(1);
  });

  it('un document absent du tenant courant répond comme un document inexistant, sans écriture', async () => {
    prisma.document.findFirst.mockResolvedValue(null);
    await expect(runAsTenant(1, () => service.link(5, 999, false, user))).rejects.toThrow(
      new NotFoundException('Document introuvable'),
    );
    expect(prisma.mailDocument.upsert).not.toHaveBeenCalled();
  });

  it('un courrier absent du tenant courant répond comme un courrier inexistant, sans écriture', async () => {
    prisma.mail.findFirst.mockResolvedValue(null);
    await expect(runAsTenant(1, () => service.link(999, 7, false, user))).rejects.toThrow(
      new NotFoundException('Courrier introuvable'),
    );
    expect(prisma.mailDocument.upsert).not.toHaveBeenCalled();
  });

  it('un document que l’appelant ne peut pas ouvrir répond comme un document inexistant, sans écriture', async () => {
    canAccess.mockResolvedValue(false);
    await expect(runAsTenant(1, () => service.link(5, 7, false, user))).rejects.toThrow(
      new NotFoundException('Document introuvable'),
    );
    expect(canAccess).toHaveBeenCalledWith(7, user);
    expect(prisma.mailDocument.upsert).not.toHaveBeenCalled();
  });

  describe('lien de décharge', () => {
    const DEPART_SEUL = 'La décharge ne s’intègre que sur un courrier départ';
    const arrivee = () =>
      prisma.mail.findFirst.mockResolvedValue({ mailId: 5, mailType: MailType.Arrivee });

    it('courrier départ : permis', async () => {
      await runAsTenant(1, () => service.link(5, 7, true, user));
      expect(prisma.mailDocument.upsert).toHaveBeenCalledWith(
        expect.objectContaining({ update: { decharge: true } }),
      );
    });

    it('courrier arrivée : refusé (400), sans écriture', async () => {
      arrivee();
      await expect(runAsTenant(1, () => service.link(5, 7, true, user))).rejects.toThrow(
        new BadRequestException(DEPART_SEUL),
      );
      expect(prisma.mailDocument.upsert).not.toHaveBeenCalled();
    });

    it('courrier arrivée, sans décharge : permis', async () => {
      arrivee();
      await runAsTenant(1, () => service.link(5, 7, false, user));
      expect(prisma.mailDocument.upsert).toHaveBeenCalledTimes(1);
    });

    it('courrier ou document introuvable : le 404 passe avant le 400', async () => {
      prisma.mail.findFirst.mockResolvedValue(null);
      await expect(runAsTenant(1, () => service.link(999, 7, true, user))).rejects.toThrow(
        new NotFoundException('Courrier introuvable'),
      );
      arrivee();
      canAccess.mockResolvedValue(false);
      await expect(runAsTenant(1, () => service.link(5, 7, true, user))).rejects.toThrow(
        new NotFoundException('Document introuvable'),
      );
      expect(prisma.mailDocument.upsert).not.toHaveBeenCalled();
    });
  });

  it('retire un lien existant', async () => {
    await expect(runAsTenant(1, () => service.unlink(5, 7))).resolves.toEqual({ unlinked: 1 });
    expect(prisma.mailDocument.deleteMany).toHaveBeenCalledWith({
      where: { mailId: 5, documentId: 7 },
    });
  });

  it('retrait sur un courrier absent : 404, sans écriture', async () => {
    prisma.mail.findFirst.mockResolvedValue(null);
    await expect(runAsTenant(1, () => service.unlink(999, 7))).rejects.toThrow(
      new NotFoundException('Courrier introuvable'),
    );
    expect(prisma.mailDocument.deleteMany).not.toHaveBeenCalled();
  });

  it('retrait sur un courrier supprimé : 404 « Courrier introuvable », sans écriture', async () => {
    prisma.mail.findFirst.mockResolvedValue(null);
    await expect(runAsTenant(1, () => service.unlink(5, 7))).rejects.toThrow(
      new NotFoundException('Courrier introuvable'),
    );
    expect(prisma.mail.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mailId: 5, isDeleted: false } }),
    );
    expect(prisma.mailDocument.deleteMany).not.toHaveBeenCalled();
  });

  it('retrait d’un lien absent : 404', async () => {
    prisma.mailDocument.deleteMany.mockResolvedValue({ count: 0 });
    await expect(runAsTenant(1, () => service.unlink(5, 999))).rejects.toThrow(
      new NotFoundException('Document introuvable'),
    );
  });

  it('les relectures portent sur l’identifiant demandé', async () => {
    await runAsTenant(1, () => service.link(5, 7, true, user));
    expect(prisma.mail.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mailId: 5, isDeleted: false } }),
    );
    expect(prisma.document.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { documentId: 7 } }),
    );
  });

  it('toutes les requêtes s’exécutent dans le contexte du tenant courant (A puis B)', async () => {
    await runAsTenant(1, async () => {
      await service.link(5, 7, false, user);
      await service.listForMail(5);
      await service.unlink(5, 7);
    });
    expect(new Set(seen)).toEqual(new Set([1]));
    seen = [];
    await runAsTenant(2, () => service.link(5, 7, false, user));
    expect(new Set(seen)).toEqual(new Set([2]));
  });
});

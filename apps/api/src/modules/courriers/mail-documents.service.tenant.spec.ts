import { NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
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

  const spy = <T>(value: T) =>
    jest.fn(async () => {
      seen.push(currentTenantId());
      return value;
    });

  beforeEach(() => {
    seen = [];
    prisma = {
      mail: { findFirst: spy({ mailId: 5 }) },
      document: { findFirst: spy({ documentId: 7 }) },
      mailDocument: {
        upsert: spy({ mailDocumentId: 1 }),
        deleteMany: spy({ count: 1 }),
        findMany: spy([]),
      },
    };
    service = new MailDocumentsService(prisma as never);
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

  it('les relectures portent sur l’identifiant demandé', async () => {
    await runAsTenant(1, () => service.link(5, 7, true, user));
    expect(prisma.mail.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({ where: { mailId: 5 } }),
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

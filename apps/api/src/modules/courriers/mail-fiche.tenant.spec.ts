import { NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant, TenantContextMissingError } from '@archivage/db';
import { MailStatus, MailType } from '@archivage/types';
import { MailFicheService } from './mail-fiche.service';

// Isolation des tenants : la fiche d'un courrier d'un autre tenant est introuvable.
const A = 1;
const B = 2;
const now = new Date('2026-07-16T10:00:00.000Z');

const admin = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 1 };
const mailsService = { mailScope: async () => 'all' };

const baseMail = (mailId: number, tenantId: number) => ({
  tenantId,
  mailId,
  isDeleted: false,
  title: `Courrier ${mailId}`,
  reference: null,
  nReference: null,
  date: null,
  dateButoire: null,
  dateDecharge: null,
  dateEnregistrementCourrier: null,
  createdAt: now,
  mailType: MailType.Arrivee,
  status: MailStatus.Traite,
  destinataireExpediteur: null,
  externalEntity: null,
  nature: null,
  confidentialite: null,
  objet: null,
  organigramme: null,
  parent: null,
  destinataire: null,
  destinataireRole: null,
  createdByUser: null,
  description: null,
  inputations: [],
});

describe('MailFicheService — isolation des tenants', () => {
  let seen: number[];
  let prisma: Record<string, Record<string, jest.Mock>>;
  let service: MailFicheService;
  const mails = [baseMail(10, A), baseMail(20, B)];

  const spy = <T>(value: T) =>
    jest.fn(() => {
      seen.push(currentTenantId());
      return Promise.resolve(value);
    });

  beforeEach(() => {
    seen = [];
    prisma = {
      mail: {
        findFirst: jest.fn(({ where }: { where: { mailId: number } }) => {
          const tenant = currentTenantId();
          seen.push(tenant);
          return Promise.resolve(
            mails.find((m) => m.tenantId === tenant && m.mailId === where.mailId) ?? null,
          );
        }),
      },
      mailDocument: { findFirst: spy(null) },
      mailActionLog: { findMany: spy([]) },
      role: { findMany: spy([]) },
      mailInputationType: { findMany: spy([]) },
    };
    service = new MailFicheService(prisma as never, mailsService as never);
  });

  it('getFicheData : un courrier d’un autre tenant est introuvable', async () => {
    await expect(runAsTenant(A, () => service.getFicheData(20))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(runAsTenant(A, () => service.getFicheData(9999))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(runAsTenant(A, () => service.getFicheData(10))).resolves.toMatchObject({
      mailId: 10,
    });
  });

  it('getFicheInputs : aucune lecture n’est émise dans un autre tenant', async () => {
    await runAsTenant(A, () => service.getFicheInputs(10, now, 'fr'));
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.every((t) => t === A)).toBe(true);

    seen = [];
    await expect(
      runAsTenant(B, () => service.getFicheInputs(10, now, 'fr')),
    ).rejects.toBeInstanceOf(NotFoundException);
    await runAsTenant(B, () => service.getFicheInputs(20, now, 'fr'));
    expect(seen.every((t) => t === B)).toBe(true);
  });

  it('renderPdf : courrier d’un autre tenant introuvable avant tout rendu', async () => {
    await expect(runAsTenant(A, () => service.renderPdf(20, now, admin, 'fr'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(runAsTenant(A, () => service.renderDocx(20, now, admin, 'fr'))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('sans contexte tenant, la relecture du courrier refuse (client étendu)', async () => {
    prisma.mail.findFirst.mockImplementation(() => {
      currentTenantId();
      return Promise.resolve(null);
    });
    await expect(service.getFicheData(10)).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});

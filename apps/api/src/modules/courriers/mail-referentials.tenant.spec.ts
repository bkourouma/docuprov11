import { ConflictException, NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
import { MailReferentialsService } from './mail-referentials.service';

// Isolation des tenants : clés étrangères relues dans le tenant courant, unicité propre au tenant.
const A = 1;
const B = 2;

type Row = Record<string, unknown> & { tenantId: number };

describe('MailReferentialsService — isolation des tenants', () => {
  let seen: number[];
  let rows: Record<string, Row[]>;
  let prisma: Record<string, Record<string, jest.Mock>>;
  let service: MailReferentialsService;

  const finder = (table: string) =>
    jest.fn(({ where }: { where: Record<string, unknown> }) => {
      const tenant = currentTenantId();
      seen.push(tenant);
      const row = rows[table].find(
        (r) => r.tenantId === tenant && Object.entries(where).every(([k, v]) => r[k] === v),
      );
      return Promise.resolve(row ?? null);
    });
  const lister = (table: string) =>
    jest.fn(() => {
      const tenant = currentTenantId();
      seen.push(tenant);
      return Promise.resolve(rows[table].filter((r) => r.tenantId === tenant));
    });

  beforeEach(() => {
    seen = [];
    rows = {
      externalEntityType: [
        { tenantId: A, externalEntityTypeId: 1, label: 'Ministère' },
        { tenantId: B, externalEntityTypeId: 10, label: 'Ministère' },
      ],
      externalEntityCustomProperty: [
        { tenantId: A, externalEntityCustomPropertyId: 2, label: 'Code' },
        { tenantId: B, externalEntityCustomPropertyId: 20, label: 'Code' },
      ],
      externalEntity: [
        { tenantId: A, externalEntityId: 3, label: 'Entité A', externalEntityTypeId: 1 },
        { tenantId: B, externalEntityId: 30, label: 'Entité B', externalEntityTypeId: 10 },
      ],
      mailNature: [
        { tenantId: A, mailNatureId: 4, label: 'Officiel', isActive: true },
        { tenantId: B, mailNatureId: 40, label: 'Confidentiel', isActive: true },
      ],
    };
    prisma = {
      externalEntityType: {
        findFirst: finder('externalEntityType'),
        findMany: lister('externalEntityType'),
      },
      externalEntityCustomProperty: { findFirst: finder('externalEntityCustomProperty') },
      externalEntity: {
        findUnique: finder('externalEntity'),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
      externalEntityCustomValue: { upsert: jest.fn().mockResolvedValue({}) },
      mailNature: {
        findMany: lister('mailNature'),
        findUnique: finder('mailNature'),
        create: jest.fn().mockResolvedValue({}),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    service = new MailReferentialsService(prisma as never);
  });

  it('createExternalEntity : un type d’entité d’un autre tenant est introuvable', async () => {
    await expect(
      runAsTenant(A, () => service.createExternalEntity({ label: 'X', externalEntityTypeId: 10 })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.externalEntity.create).not.toHaveBeenCalled();
    await runAsTenant(A, () =>
      service.createExternalEntity({ label: 'X', externalEntityTypeId: 1 }),
    );
    expect(prisma.externalEntity.create).toHaveBeenCalledTimes(1);
  });

  it('updateExternalEntity : type et entité sont relus dans le tenant courant', async () => {
    await expect(
      runAsTenant(A, () => service.updateExternalEntity(3, { externalEntityTypeId: 10 })),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      runAsTenant(A, () => service.updateExternalEntity(30, { label: 'Y' })),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.externalEntity.update).not.toHaveBeenCalled();
  });

  it('setCustomValue : propriété ou entité d’un autre tenant introuvable, aucun upsert', async () => {
    await expect(
      runAsTenant(A, () =>
        service.setCustomValue({
          externalEntityId: 3,
          externalEntityCustomPropertyId: 20,
          value: 'v',
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      runAsTenant(A, () =>
        service.setCustomValue({
          externalEntityId: 30,
          externalEntityCustomPropertyId: 2,
          value: 'v',
        }),
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.externalEntityCustomValue.upsert).not.toHaveBeenCalled();

    await runAsTenant(A, () =>
      service.setCustomValue({
        externalEntityId: 3,
        externalEntityCustomPropertyId: 2,
        value: 'v',
      }),
    );
    expect(prisma.externalEntityCustomValue.upsert).toHaveBeenCalledTimes(1);
    expect(seen.every((t) => t === A)).toBe(true);
  });

  it('l’unicité du libellé ne regarde que le tenant courant', async () => {
    // « Confidentiel » existe chez B uniquement : A peut le créer, mais pas « officiel ».
    await runAsTenant(A, () => service.createNature('Confidentiel'));
    expect(prisma.mailNature.create).toHaveBeenCalledTimes(1);
    await expect(runAsTenant(A, () => service.createNature('officiel'))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(seen.every((t) => t === A)).toBe(true);
  });

  it('P2002 de l’index unique par tenant : même 409 que le contrôle applicatif', async () => {
    prisma.mailNature.create.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    await expect(runAsTenant(A, () => service.createNature('Nouvelle'))).rejects.toThrow(
      new ConflictException('Une nature active porte déjà ce libellé'),
    );
    prisma.mailNature.update.mockRejectedValue(
      Object.assign(new Error('unique'), { code: 'P2002' }),
    );
    await expect(runAsTenant(A, () => service.updateNature(4, 'Nouvelle'))).rejects.toBeInstanceOf(
      ConflictException,
    );
  });

  it('P2025 (ligne absente du tenant courant) : « introuvable » à la désactivation', async () => {
    prisma.mailNature.update.mockRejectedValue(
      Object.assign(new Error('absent'), { code: 'P2025' }),
    );
    await expect(runAsTenant(A, () => service.deactivateNature(40))).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('une erreur Prisma inconnue est propagée telle quelle', async () => {
    const boom = new Error('boom');
    prisma.mailNature.create.mockRejectedValue(boom);
    await expect(runAsTenant(A, () => service.createNature('Autre'))).rejects.toBe(boom);
  });
});

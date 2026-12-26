import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { HierarchyService } from '../../common/hierarchy.service';
import type { PrismaService } from '../prisma/prisma.service';
import { ReferentialsService } from './referentials.service';

const inactiveNode = { path: '/1/', depth: 0, isActive: false };

function setup(overrides: Record<string, unknown>) {
  return new ReferentialsService(overrides as unknown as PrismaService, {} as HierarchyService);
}

describe('ReferentialsService : parent ou type désactivé, niveau Denied', () => {
  it('refuse de créer sous un parent désactivé (plan, lieu)', async () => {
    const create = jest.fn();
    const table = { findUnique: jest.fn().mockResolvedValue(inactiveNode), create };
    const service = setup({ classificationPlan: table, location: table });
    await expect(service.createPlan({ label: 'A', parentId: 1 })).rejects.toThrow(BadRequestException);
    await expect(service.createLocation({ label: 'A', parentId: 1 })).rejects.toThrow(BadRequestException);
    expect(create).not.toHaveBeenCalled();
  });

  it('refuse de déplacer un dossier sous un parent désactivé', async () => {
    const update = jest.fn();
    const findUnique = jest
      .fn()
      .mockResolvedValueOnce({ dossierId: 2, path: '/2/', depth: 0, isActive: true })
      .mockResolvedValueOnce(inactiveNode);
    const service = setup({ dossier: { findUnique, update } });
    await expect(service.reparentDossier(2, 1)).rejects.toThrow(BadRequestException);
    expect(update).not.toHaveBeenCalled();
  });

  it('refuse le niveau Denied et un type de document désactivé', async () => {
    const create = jest.fn();
    const service = setup({
      documentType: { findFirst: jest.fn().mockResolvedValue({ documentTypeId: 1, isActive: false }) },
      documentTypePermission: { create },
    });
    const grant = { documentTypeId: 1, roleId: 3 };
    await expect(service.grantTypePermission({ ...grant, permissionLevelId: 1 })).rejects.toThrow(
      BadRequestException,
    );
    await expect(service.grantTypePermission({ ...grant, permissionLevelId: 2 })).rejects.toThrow(
      NotFoundException,
    );
    expect(create).not.toHaveBeenCalled();
  });
});

import { BadRequestException } from '@nestjs/common';
import { HierarchyService } from '../../common/hierarchy.service';
import { OrganigrammeService } from './organigramme.service';

describe('OrganigrammeService — nœuds désactivés', () => {
  const nodes: Record<number, { organigrammeId: number; path: string; isActive: boolean }> = {
    1: { organigrammeId: 1, path: '/1/', isActive: true },
    2: { organigrammeId: 2, path: '/2/', isActive: false },
  };
  let prisma: {
    organigramme: {
      findUnique: jest.Mock;
      findMany: jest.Mock;
      create: jest.Mock;
      update: jest.Mock;
    };
    role: { findUnique: jest.Mock; update: jest.Mock };
  };
  let service: OrganigrammeService;

  beforeEach(() => {
    prisma = {
      organigramme: {
        findUnique: jest.fn(({ where }: { where: { organigrammeId: number } }) =>
          Promise.resolve(nodes[where.organigrammeId] ?? null),
        ),
        findMany: jest.fn().mockResolvedValue([]),
        create: jest.fn(),
        update: jest.fn(),
      },
      role: {
        findUnique: jest.fn().mockResolvedValue({ roleId: 5 }),
        update: jest.fn().mockResolvedValue({}),
      },
    };
    service = new OrganigrammeService(prisma as never, new HierarchyService());
  });

  it('create : refuse un parent désactivé', async () => {
    await expect(service.create({ label: 'X', parentId: 2 })).rejects.toThrow(
      new BadRequestException('Nœud parent désactivé'),
    );
    expect(prisma.organigramme.create).not.toHaveBeenCalled();
  });

  it('reparent : refuse un nouveau parent désactivé', async () => {
    await expect(service.reparent(1, 2)).rejects.toThrow(
      new BadRequestException('Nœud parent désactivé'),
    );
    expect(prisma.organigramme.update).not.toHaveBeenCalled();
  });

  it('assignRole : refuse un nœud désactivé, accepte le détachement', async () => {
    await expect(service.assignRole(5, 2)).rejects.toThrow(
      new BadRequestException('Nœud d’organigramme désactivé'),
    );
    expect(prisma.role.update).not.toHaveBeenCalled();
    await service.assignRole(5, null);
    expect(prisma.role.update).toHaveBeenCalledWith({
      where: { roleId: 5 },
      data: { organigrammeId: null },
    });
  });
});

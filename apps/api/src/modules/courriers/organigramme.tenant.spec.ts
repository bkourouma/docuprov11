import { BadRequestException, NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
import { HierarchyService } from '../../common/hierarchy.service';
import { OrganigrammeService } from './organigramme.service';

// Isolation des tenants : parent, nœud et rôle sont relus dans le tenant courant.
const A = 1;
const B = 2;

type Row = Record<string, unknown> & { tenantId: number };

describe('OrganigrammeService — isolation des tenants', () => {
  let seen: number[];
  let rows: Record<string, Row[]>;
  let prisma: Record<string, Record<string, jest.Mock>>;
  let service: OrganigrammeService;

  const matches = (r: Row, where: Record<string, unknown>) =>
    r.tenantId === currentTenantId() &&
    Object.entries(where).every(([k, v]) =>
      v !== null && typeof v === 'object' && 'startsWith' in (v as object)
        ? String(r[k]).startsWith((v as { startsWith: string }).startsWith)
        : r[k] === v,
    );
  const find = (table: string) =>
    jest.fn(({ where }: { where: Record<string, unknown> }) => {
      seen.push(currentTenantId());
      return Promise.resolve(rows[table].find((r) => matches(r, where)) ?? null);
    });

  beforeEach(() => {
    seen = [];
    rows = {
      organigramme: [
        { tenantId: A, organigrammeId: 1, label: 'DG A', path: '/1/', isActive: true },
        { tenantId: B, organigrammeId: 2, label: 'DG B', path: '/2/', isActive: true },
      ],
      role: [
        { tenantId: A, roleId: 5, name: 'Role A' },
        { tenantId: B, roleId: 6, name: 'Role B' },
      ],
    };
    prisma = {
      organigramme: {
        findUnique: find('organigramme'),
        findMany: jest.fn(({ where }: { where: Record<string, unknown> }) => {
          seen.push(currentTenantId());
          return Promise.resolve(rows.organigramme.filter((r) => matches(r, where)));
        }),
        create: jest.fn().mockResolvedValue({ organigrammeId: 9 }),
        update: jest.fn().mockResolvedValue({}),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      role: { findUnique: find('role'), update: jest.fn().mockResolvedValue({}) },
    };
    service = new OrganigrammeService(prisma as never, new HierarchyService());
  });

  it('create : un parent d’un autre tenant est introuvable', async () => {
    await expect(runAsTenant(A, () => service.create({ label: 'X', parentId: 2 }))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.organigramme.create).not.toHaveBeenCalled();
  });

  it('reparent : nœud ou nouveau parent d’un autre tenant, rien n’est écrit', async () => {
    await expect(runAsTenant(A, () => service.reparent(2, null))).rejects.toBeInstanceOf(NotFoundException);
    await expect(runAsTenant(A, () => service.reparent(1, 2))).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organigramme.update).not.toHaveBeenCalled();
  });

  it('update et deactivate : nœud d’un autre tenant introuvable', async () => {
    await expect(runAsTenant(A, () => service.update(2, { label: 'Z' }))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(runAsTenant(A, () => service.deactivate(2))).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.organigramme.update).not.toHaveBeenCalled();
    expect(prisma.organigramme.updateMany).not.toHaveBeenCalled();
  });

  it('assignRole : rôle ou organigramme d’un autre tenant introuvable', async () => {
    await expect(runAsTenant(A, () => service.assignRole(6, 1))).rejects.toBeInstanceOf(NotFoundException);
    await expect(runAsTenant(A, () => service.assignRole(5, 2))).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(prisma.role.update).not.toHaveBeenCalled();
    await runAsTenant(A, () => service.assignRole(5, 1));
    expect(prisma.role.update).toHaveBeenCalledWith({ where: { roleId: 5 }, data: { organigrammeId: 1 } });
    expect(seen.every((t) => t === A)).toBe(true);
  });
});

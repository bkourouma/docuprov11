import { ForbiddenException } from '@nestjs/common';
import { getTenantScope } from '@archivage/db';
import { TenantStateService } from './tenant-state.service';
import { TENANT_SUSPENDED_MESSAGE } from '../auth/auth-errors';

function setup(rows: { tenantId: number; status: string }[]) {
  const scopes: (string | undefined)[] = [];
  const tenant = {
    findMany: jest.fn((args: { where: { status: string } }) => {
      scopes.push(getTenantScope()?.kind);
      return Promise.resolve(rows.filter((r) => r.status === args.where.status).map((r) => ({ tenantId: r.tenantId })));
    }),
    findUnique: jest.fn((args: { where: { tenantId: number } }) => {
      scopes.push(getTenantScope()?.kind);
      return Promise.resolve(rows.find((r) => r.tenantId === args.where.tenantId) ?? null);
    }),
  };
  // Seul le modèle `tenant` existe : toute autre lecture lève.
  const prisma = new Proxy({ tenant }, {
    get(target, prop: string) {
      if (prop !== 'tenant') throw new Error(`Lecture d'un modèle hors plateforme : ${prop}`);
      return target.tenant;
    },
  });
  return { service: new TenantStateService(prisma as never), rows, scopes };
}

describe('TenantStateService', () => {
  it('ne liste que les tenants actifs, en contexte plateforme', async () => {
    const { service, scopes } = setup([
      { tenantId: 3, status: 'active' },
      { tenantId: 1, status: 'suspended' },
      { tenantId: 2, status: 'active' },
    ]);
    await expect(service.listActiveTenantIds()).resolves.toEqual([3, 2]);
    expect(scopes).toEqual(['platform']);
  });

  it('voit une suspension immédiatement (aucun cache)', async () => {
    const { service, rows } = setup([{ tenantId: 1, status: 'active' }]);
    await expect(service.isActive(1)).resolves.toBe(true);
    rows[0]!.status = 'suspended';
    await expect(service.isActive(1)).resolves.toBe(false);
    await expect(service.listActiveTenantIds()).resolves.toEqual([]);
  });

  it('un tenant inconnu ou un identifiant invalide n’est jamais actif', async () => {
    const { service } = setup([{ tenantId: 1, status: 'active' }]);
    await expect(service.isActive(99)).resolves.toBe(false);
    await expect(service.isActive(0)).resolves.toBe(false);
    await expect(service.isActive(Number.NaN)).resolves.toBe(false);
  });

  it('assertActive lève TENANT_SUSPENDED pour un tenant suspendu ou inconnu', async () => {
    const { service } = setup([
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'suspended' },
    ]);
    await expect(service.assertActive(1)).resolves.toBeUndefined();
    for (const id of [2, 77]) {
      const error = await service.assertActive(id).catch((e: unknown) => e);
      expect(error).toBeInstanceOf(ForbiddenException);
      expect((error as ForbiddenException).getResponse()).toMatchObject({
        code: 'TENANT_SUSPENDED',
        message: TENANT_SUSPENDED_MESSAGE,
      });
    }
  });
});

import { runAsTenant } from '@archivage/db';
import { ConflictException } from '@nestjs/common';
import { RolesService } from './roles.service';

const unique = () => Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });

describe('RolesService : unicité du nom', () => {
  it('un nom déjà porté par un rôle actif du tenant donne 409 à la création', async () => {
    const prisma = { role: { create: jest.fn().mockRejectedValue(unique()) } };
    const service = new RolesService(prisma as never);
    await expect(
      runAsTenant(1, () => service.createRole({ name: 'Admin', menuKeys: [] } as never)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('un nom déjà porté (ou une réactivation en conflit) donne 409 à la modification', async () => {
    const prisma: Record<string, unknown> = {
      role: {
        findUnique: jest.fn().mockResolvedValue({ roleId: 5, isSystem: false }),
        update: jest.fn().mockRejectedValue(unique()),
      },
      roleMenuPermission: { deleteMany: jest.fn(), createMany: jest.fn() },
      $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(prisma)),
    };
    const service = new RolesService(prisma as never);
    await expect(
      runAsTenant(1, () => service.updateRole(5, { name: 'Admin' } as never)),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("une autre erreur n'est pas transformée", async () => {
    const boom = new Error('base indisponible');
    const prisma = { role: { create: jest.fn().mockRejectedValue(boom) } };
    const service = new RolesService(prisma as never);
    await expect(
      runAsTenant(1, () => service.createRole({ name: 'X', menuKeys: [] } as never)),
    ).rejects.toBe(boom);
  });
});

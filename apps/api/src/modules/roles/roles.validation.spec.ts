import { BadRequestException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { createRoleSchema, updateRoleSchema } from './roles.dto';
import { RolesService } from './roles.service';

describe('rôles : nom et suppression', () => {
  it('refuse un nom vide après rognage ou plus long que la colonne', () => {
    expect(createRoleSchema.safeParse({ name: '   ' }).success).toBe(false);
    expect(updateRoleSchema.safeParse({ name: 'x'.repeat(201) }).success).toBe(false);
    expect(createRoleSchema.parse({ name: '  Agent ' }).name).toBe('Agent');
  });

  it('un rôle destinataire de courriers donne 400 et non une erreur brute', async () => {
    const prisma = {
      role: {
        findUnique: jest.fn().mockResolvedValue({ roleId: 1, isSystem: false }),
        delete: jest.fn().mockRejectedValue({ code: 'P2003' }),
      },
    };
    await expect(new RolesService(prisma as unknown as PrismaService).deleteRole(1)).rejects.toThrow(
      BadRequestException,
    );
  });
});

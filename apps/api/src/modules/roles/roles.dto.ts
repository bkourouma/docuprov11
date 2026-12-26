import { z } from 'zod';

// Rogné avant la vérification (un nom d'espaces était enregistré vide) ; 200 = taille de `role.name`.
const roleName = z.string().trim().min(1, 'Le nom du rôle est obligatoire').max(200);

export const createRoleSchema = z.object({
  name: roleName,
  description: z.string().max(400).optional(),
  menuKeys: z.array(z.string()).default([]),
});

export const updateRoleSchema = z.object({
  name: roleName.optional(),
  description: z.string().max(400).nullable().optional(),
  isActive: z.boolean().optional(),
  menuKeys: z.array(z.string()).optional(),
});

export type CreateRoleDto = z.infer<typeof createRoleSchema>;
export type UpdateRoleDto = z.infer<typeof updateRoleSchema>;

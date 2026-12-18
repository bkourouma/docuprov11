import { z } from 'zod';

export const createConnectorRootSchema = z
  .object({
    tenantId: z.number().int().positive(),
    kind: z.enum(['folder', 'host']),
    value: z.string().min(1).max(1000),
    label: z.string().max(200).optional(),
  })
  .strict();
export type CreateConnectorRootDto = z.infer<typeof createConnectorRootSchema>;

export const listConnectorRootsQuerySchema = z
  .object({ tenantId: z.coerce.number().int().positive().optional() })
  .strict();
export type ListConnectorRootsQuery = z.infer<typeof listConnectorRootsQuerySchema>;

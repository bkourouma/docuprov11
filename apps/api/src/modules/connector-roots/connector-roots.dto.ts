import { z } from 'zod';
import { INT4_MAX } from '../../common/parse-id.pipe';

export const createConnectorRootSchema = z
  .object({
    tenantId: z.number().int().positive().max(INT4_MAX),
    kind: z.enum(['folder', 'host']),
    value: z.string().min(1).max(1000),
    label: z.string().max(200).optional(),
  })
  .strict();
export type CreateConnectorRootDto = z.infer<typeof createConnectorRootSchema>;

export const listConnectorRootsQuerySchema = z
  .object({ tenantId: z.coerce.number().int().positive().max(INT4_MAX).optional() })
  .strict();
export type ListConnectorRootsQuery = z.infer<typeof listConnectorRootsQuerySchema>;

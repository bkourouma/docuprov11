import { z } from 'zod';

export const createScanAgentKeySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
  })
  .strict();

export type CreateScanAgentKeyDto = z.infer<typeof createScanAgentKeySchema>;

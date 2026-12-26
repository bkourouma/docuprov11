import { Controller, Get, Query } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { PlatformRoute } from '../auth/platform-route.decorator';
import { INT4_MAX } from '../../common/parse-id.pipe';
import { PlatformAuditService } from './platform-audit.service';

const auditQuerySchema = z
  .object({
    tenantId: z.coerce.number().int().positive().max(INT4_MAX).optional(),
    actorAccountId: z.coerce.number().int().positive().max(INT4_MAX).optional(),
    action: z.string().trim().min(1).max(80).optional(),
    before: z.string().regex(/^\d{1,18}$/).optional(),
    limit: z.coerce.number().int().min(1).max(200).optional(),
  })
  .strict();
type AuditQuery = z.infer<typeof auditQuerySchema>;

/** Consultation du journal de la plateforme : exploitant seulement, lecture seule. */
@PlatformRoute()
@Controller('platform/audit')
export class PlatformAuditController {
  constructor(private readonly audit: PlatformAuditService) {}

  @Get()
  list(@Query(new ZodValidationPipe(auditQuerySchema)) query: AuditQuery) {
    return this.audit.list(query);
  }
}

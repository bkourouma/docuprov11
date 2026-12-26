import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { CurrentUser } from '../auth/current-user.decorator';
import { PlatformRoute } from '../auth/platform-route.decorator';
import type { AuthUser } from '../auth/auth.types';
import { operatorActorOf } from '../platform/platform-actor';
import {
  updateOperatorAiSettingsSchema,
  type OperatorAiSettingsView,
  type UpdateOperatorAiSettingsDto,
} from './tenant-ai-operator.dto';
import { TenantAiOperatorService } from './tenant-ai-operator.service';

/** Réglages d'IA d'un tenant côté exploitant (FR-016, FR-057). */
@PlatformRoute()
@Controller('platform/tenants/:tenantId/ai-settings')
export class TenantAiOperatorController {
  constructor(private readonly service: TenantAiOperatorService) {}

  @Get()
  get(@Param('tenantId', ParseIdPipe) tenantId: number): Promise<OperatorAiSettingsView> {
    return this.service.get(tenantId);
  }

  @Put()
  update(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(updateOperatorAiSettingsSchema)) dto: UpdateOperatorAiSettingsDto,
    @CurrentUser() user: AuthUser,
  ): Promise<OperatorAiSettingsView> {
    return this.service.update(tenantId, dto, operatorActorOf(user));
  }
}

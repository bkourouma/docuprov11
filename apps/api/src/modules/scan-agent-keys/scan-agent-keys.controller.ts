import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { AdminGuard } from '../auth/admin.guard';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { createScanAgentKeySchema, type CreateScanAgentKeyDto } from './scan-agent-keys.dto';
import { ScanAgentKeysService } from './scan-agent-keys.service';

/**
 * Clés d'agent de numérisation du tenant. Réservé à l'administrateur du tenant, sur jeton de
 * session : volontairement SANS `@AllowScanAgentKey()` (une clé d'agent ne gère jamais les clés).
 */
@UseGuards(AdminGuard)
@Controller('scan-agent-keys')
export class ScanAgentKeysController {
  constructor(private readonly service: ScanAgentKeysService) {}

  @Get()
  list(@CurrentUser() user: AuthUser) {
    return this.service.list(user);
  }

  @Post()
  create(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(createScanAgentKeySchema)) body: CreateScanAgentKeyDto,
  ) {
    return this.service.create(user, body.name);
  }

  @Post(':id/renew')
  renew(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.renew(user, id);
  }

  @Delete(':id')
  @HttpCode(204)
  revoke(@CurrentUser() user: AuthUser, @Param('id', ParseIdPipe) id: number) {
    return this.service.revoke(user, id);
  }
}

import { Body, Controller, Delete, Get, HttpCode, Param, Post, Query } from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { PlatformRoute } from '../auth/platform-route.decorator';
import { operatorActorOf } from '../platform/platform-actor';
import {
  createConnectorRootSchema,
  listConnectorRootsQuerySchema,
  type CreateConnectorRootDto,
  type ListConnectorRootsQuery,
} from './connector-roots.dto';
import { ConnectorRootsService } from './connector-roots.service';

/** Racines de dossiers partagés et hôtes autorisés : exploitant seulement. */
@PlatformRoute()
@Controller('platform/connector-roots')
export class ConnectorRootsController {
  constructor(private readonly roots: ConnectorRootsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(listConnectorRootsQuerySchema)) query: ListConnectorRootsQuery) {
    return this.roots.list(query.tenantId);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createConnectorRootSchema)) dto: CreateConnectorRootDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.roots.create(dto, operatorActorOf(user));
  }

  @Delete(':id')
  @HttpCode(204)
  async remove(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser): Promise<void> {
    await this.roots.remove(id, operatorActorOf(user));
  }
}

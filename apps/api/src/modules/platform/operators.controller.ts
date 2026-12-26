import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { PlatformRoute } from '../auth/platform-route.decorator';
import {
  changeOperatorPasswordSchema,
  createOperatorSchema,
  type ChangeOperatorPasswordDto,
  type CreateOperatorDto,
} from './operators.dto';
import { OperatorsService } from './operators.service';
import { operatorActorOf } from './platform-actor';

/** Comptes exploitants : console de la plateforme seulement (FR-043). */
@PlatformRoute()
@Controller('platform/operators')
export class OperatorsController {
  constructor(private readonly operators: OperatorsService) {}

  @Get()
  list() {
    return this.operators.list();
  }

  @Post()
  create(@Body(new ZodValidationPipe(createOperatorSchema)) body: CreateOperatorDto, @CurrentUser() user: AuthUser) {
    return this.operators.create(body, operatorActorOf(user));
  }

  /** Mot de passe de l'exploitant connecté (jamais celui d'un autre : l'identité vient du jeton). */
  @Post('me/change-password')
  @HttpCode(200)
  changeOwnPassword(
    @Body(new ZodValidationPipe(changeOperatorPasswordSchema)) body: ChangeOperatorPasswordDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.operators.changeOwnPassword(body, operatorActorOf(user));
  }

  @Post(':accountId/deactivate')
  @HttpCode(200)
  deactivate(@Param('accountId', ParseIdPipe) accountId: number, @CurrentUser() user: AuthUser) {
    return this.operators.deactivate(accountId, operatorActorOf(user));
  }

  @Post(':accountId/reactivate')
  @HttpCode(200)
  reactivate(@Param('accountId', ParseIdPipe) accountId: number, @CurrentUser() user: AuthUser) {
    return this.operators.reactivate(accountId, operatorActorOf(user));
  }
}

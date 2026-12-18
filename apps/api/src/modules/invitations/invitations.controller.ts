import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AllowTenantSelection } from '../auth/allow-tenant-selection.decorator';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { PublicRateLimitGuard } from '../account/public-rate-limit.guard';
import { Public } from '../auth/public.decorator';
import { RequireMenu } from '../auth/require-menu.decorator';
import { InvitationAcceptanceService } from './invitation-acceptance.service';
import {
  acceptAuthenticatedSchema,
  acceptInvitationSchema,
  createInvitationSchema,
  inspectInvitationSchema,
  listInvitationsSchema,
  type AcceptAuthenticatedDto,
  type AcceptInvitationDto,
  type CreateInvitationDto,
  type InspectInvitationDto,
  type ListInvitationsDto,
} from './invitations.dto';
import { InvitationsService } from './invitations.service';

/**
 * Invitations émises par l'administrateur du tenant (menu « Utilisateurs », comme les comptes).
 * Inviter un administrateur exige d'être soi-même administrateur.
 */
@UseGuards(MenuPermissionGuard)
@RequireMenu('/admin/users')
@Controller('invitations')
export class InvitationsController {
  constructor(private readonly service: InvitationsService) {}

  @Get()
  list(@Query(new ZodValidationPipe(listInvitationsSchema)) query: ListInvitationsDto) {
    return this.service.list(query);
  }

  @Post()
  create(
    @Body(new ZodValidationPipe(createInvitationSchema)) body: CreateInvitationDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.invite(user, body);
  }

  @Post(':id/resend')
  @HttpCode(200)
  resend(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.service.resend(user, id);
  }

  @Post(':id/revoke')
  @HttpCode(200)
  revoke(@Param('id', ParseIntPipe) id: number, @CurrentUser() user: AuthUser) {
    return this.service.revoke(user, id);
  }
}

/**
 * Acceptation par un compte déjà connecté : jeton de tenant OU de sélection (jamais un jeton
 * d'exploitant). Aucun menu requis : la personne n'est pas encore membre du tenant invitant. Le
 * client appelle ensuite `POST /auth/switch-tenant` pour entrer dans le tenant rejoint.
 */
@AllowTenantSelection()
@Controller('invitations')
export class InvitationAcceptAuthenticatedController {
  constructor(private readonly acceptance: InvitationAcceptanceService) {}

  @Post('accept-authenticated')
  @HttpCode(200)
  accept(
    @Body(new ZodValidationPipe(acceptAuthenticatedSchema)) body: AcceptAuthenticatedDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.acceptance.acceptAuthenticated(user, body);
  }
}

/** Routes publiques : le jeton voyage dans le CORPS (hors des journaux d'accès). */
@Public()
@UseGuards(PublicRateLimitGuard)
@Controller('auth/invitations')
export class PublicInvitationsController {
  constructor(private readonly acceptance: InvitationAcceptanceService) {}

  @Post('inspect')
  @HttpCode(200)
  inspect(@Body(new ZodValidationPipe(inspectInvitationSchema)) body: InspectInvitationDto) {
    return this.acceptance.inspect(body);
  }

  @Post('accept')
  @HttpCode(200)
  accept(@Body(new ZodValidationPipe(acceptInvitationSchema)) body: AcceptInvitationDto) {
    return this.acceptance.acceptNewAccount(body);
  }
}

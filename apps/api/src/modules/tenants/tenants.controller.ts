import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import { PlatformRoute } from '../auth/platform-route.decorator';
import { operatorActorOf } from '../platform/platform-actor';
import {
  createDirectTenantAdminSchema,
  inviteTenantAdminSchema,
  type CreateDirectTenantAdminDto,
  type InviteTenantAdminDto,
} from './admin-invitation/tenant-admins.dto';
import { TenantAdminsService } from './admin-invitation/tenant-admins.service';
import { createTenantSchema, type CreateTenantDto } from './provisioning/create-tenant.dto';
import { TenantProvisioningService } from './provisioning/tenant-provisioning.service';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import {
  listTenantsQuerySchema,
  tenantTransitionSchema,
  updateTenantSchema,
  type ListTenantsQuery,
  type TenantTransitionDto,
  type UpdateTenantDto,
} from './tenants.dto';
import { TenantsService } from './tenants.service';

/**
 * Console de l'exploitant : liste et fiche des tenants, ouverture, identité, suspension,
 * administrateurs. Réservée aux jetons d'exploitant ; aucune route ne donne accès au contenu d'un
 * tenant (FR-040).
 */
@PlatformRoute()
@Controller('platform/tenants')
export class TenantsController {
  constructor(
    private readonly tenants: TenantsService,
    private readonly provisioning: TenantProvisioningService,
    private readonly lifecycle: TenantLifecycleService,
    private readonly admins: TenantAdminsService,
  ) {}

  @Get()
  list(@Query(new ZodValidationPipe(listTenantsQuerySchema)) query: ListTenantsQuery) {
    return this.tenants.list(query);
  }

  /** Ouverture en une opération. `Idempotency-Key` (en-tête) tient lieu de `creationKey` si absent du corps. */
  @Post()
  create(
    @Body(new ZodValidationPipe(createTenantSchema)) body: CreateTenantDto,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    const key = body.creationKey ?? (idempotencyKey && idempotencyKey.length >= 8 ? idempotencyKey.slice(0, 100) : undefined);
    return this.provisioning.create(key ? { ...body, creationKey: key } : body, operatorActorOf(user));
  }

  @Get(':tenantId')
  get(@Param('tenantId', ParseIdPipe) tenantId: number) {
    return this.tenants.get(tenantId);
  }

  @Patch(':tenantId')
  update(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(updateTenantSchema)) body: UpdateTenantDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.tenants.update(tenantId, body, operatorActorOf(user));
  }

  @Post(':tenantId/suspend')
  @HttpCode(200)
  suspend(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(tenantTransitionSchema)) body: TenantTransitionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lifecycle.suspend(tenantId, body.reason, operatorActorOf(user));
  }

  @Post(':tenantId/reactivate')
  @HttpCode(200)
  reactivate(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(tenantTransitionSchema)) body: TenantTransitionDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.lifecycle.reactivate(tenantId, body.reason, operatorActorOf(user));
  }

  // ── Administrateurs et invitations (voie dédiée et étroite) ────────────────────────────────

  @Get(':tenantId/admins')
  listAdmins(@Param('tenantId', ParseIdPipe) tenantId: number) {
    return this.admins.listAdmins(tenantId);
  }

  @Get(':tenantId/invitations')
  listInvitations(@Param('tenantId', ParseIdPipe) tenantId: number) {
    return this.admins.listPendingInvitations(tenantId);
  }

  @Post(':tenantId/invitations')
  invite(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(inviteTenantAdminSchema)) body: InviteTenantAdminDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admins.inviteAdmin(tenantId, body, operatorActorOf(user));
  }

  @Post(':tenantId/invitations/:invitationId/resend')
  @HttpCode(200)
  resend(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Param('invitationId', ParseIdPipe) invitationId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admins.resendInvitation(tenantId, invitationId, operatorActorOf(user));
  }

  @Delete(':tenantId/invitations/:invitationId')
  @HttpCode(204)
  revoke(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Param('invitationId', ParseIdPipe) invitationId: number,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admins.revokeInvitation(tenantId, invitationId, operatorActorOf(user));
  }

  /** Compte direct du premier administrateur d'un tenant jamais utilisé (mot de passe provisoire généré, montré une fois). */
  @Post(':tenantId/first-admin')
  createDirectAdmin(
    @Param('tenantId', ParseIdPipe) tenantId: number,
    @Body(new ZodValidationPipe(createDirectTenantAdminSchema)) body: CreateDirectTenantAdminDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.admins.createDirectAdmin(tenantId, body, operatorActorOf(user));
  }
}

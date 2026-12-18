import { Module } from '@nestjs/common';
import { ensureSystemInputationTypes } from '../courriers/system-inputation-types';
import { InvitationsModule } from '../invitations/invitations.module';
import { TenantAdminInvitationAdapter } from '../invitations/tenant-admin-invitation.adapter';
import { NotificationsModule } from '../notifications/notifications.module';
import { EmailTenantInvitationMailer, TENANT_INVITATION_MAILER } from './admin-invitation/tenant-invitation-mailer';
import { TenantAdminsService } from './admin-invitation/tenant-admins.service';
import { TenantProvisioningService } from './provisioning/tenant-provisioning.service';
import { SYSTEM_INPUTATION_TYPES_PORT, TENANT_ADMIN_INVITATION_PORT } from './tenants.contracts';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantStateService } from './tenant-state.service';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

/**
 * Tenants côté exploitant. `TenantStateService` (tenants actifs) et `TenantLifecycleService`
 * (abonnement aux suspensions/réactivations) sont exportés pour les traitements de fond.
 * Le port d'invitation d'un administrateur est fourni par le module des invitations (lien
 * `/accept-invitation`) ; le port « types d'imputation système » par le module courrier (fonction
 * idempotente appelée dans le tenant neuf).
 */
@Module({
  imports: [NotificationsModule, InvitationsModule],
  controllers: [TenantsController],
  providers: [
    TenantsService,
    TenantProvisioningService,
    TenantLifecycleService,
    TenantStateService,
    TenantAdminsService,
    { provide: TENANT_ADMIN_INVITATION_PORT, useExisting: TenantAdminInvitationAdapter },
    { provide: SYSTEM_INPUTATION_TYPES_PORT, useValue: { ensureSystemInputationTypes } },
    { provide: TENANT_INVITATION_MAILER, useClass: EmailTenantInvitationMailer },
  ],
  exports: [TenantStateService, TenantLifecycleService, TENANT_ADMIN_INVITATION_PORT],
})
export class TenantsModule {}

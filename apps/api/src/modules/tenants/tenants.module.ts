import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProvisionalTenantAdminInvitationAdapter } from './admin-invitation/provisional-tenant-admin-invitation.adapter';
import { EmailTenantInvitationMailer, TENANT_INVITATION_MAILER } from './admin-invitation/tenant-invitation-mailer';
import { TenantAdminsService } from './admin-invitation/tenant-admins.service';
import { TenantProvisioningService } from './provisioning/tenant-provisioning.service';
import { TENANT_ADMIN_INVITATION_PORT } from './tenants.contracts';
import { TenantLifecycleService } from './tenant-lifecycle.service';
import { TenantStateService } from './tenant-state.service';
import { TenantsController } from './tenants.controller';
import { TenantsService } from './tenants.service';

/**
 * Tenants côté exploitant. `TenantStateService` (tenants actifs) et `TenantLifecycleService`
 * (abonnement aux suspensions/réactivations) sont exportés pour les traitements de fond.
 * Le port d'invitation est fourni par l'adaptateur provisoire : le lot « comptes et invitations »
 * le remplace en changeant UNIQUEMENT le `useClass` ci-dessous.
 */
@Module({
  imports: [NotificationsModule],
  controllers: [TenantsController],
  providers: [
    TenantsService,
    TenantProvisioningService,
    TenantLifecycleService,
    TenantStateService,
    TenantAdminsService,
    { provide: TENANT_ADMIN_INVITATION_PORT, useClass: ProvisionalTenantAdminInvitationAdapter },
    { provide: TENANT_INVITATION_MAILER, useClass: EmailTenantInvitationMailer },
  ],
  exports: [TenantStateService, TenantLifecycleService, TENANT_ADMIN_INVITATION_PORT],
})
export class TenantsModule {}

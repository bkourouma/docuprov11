import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { InvitationAcceptanceService } from './invitation-acceptance.service';
import {
  InvitationAcceptAuthenticatedController,
  InvitationsController,
  PublicInvitationsController,
} from './invitations.controller';
import { InvitationsService } from './invitations.service';
import { TenantAdminInvitationAdapter } from './tenant-admin-invitation.adapter';

/**
 * Invitations par e-mail (FR-029 à FR-032) : gestion par l'administrateur du tenant, consultation et
 * acceptation par la personne invitée (routes publiques ou authentifiées).
 */
@Module({
  imports: [AuthModule, NotificationsModule],
  controllers: [
    InvitationsController,
    InvitationAcceptAuthenticatedController,
    PublicInvitationsController,
  ],
  providers: [InvitationsService, InvitationAcceptanceService, TenantAdminInvitationAdapter],
  exports: [InvitationsService, TenantAdminInvitationAdapter],
})
export class InvitationsModule {}

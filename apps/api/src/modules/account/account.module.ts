import { Module } from '@nestjs/common';
import { NotificationsModule } from '../notifications/notifications.module';
import { AccountController, AccountPublicController } from './account.controller';
import { EmailProofService } from './email-proof.service';
import { IdentityService } from './identity.service';
import { PasswordResetService } from './password-reset.service';

/** Comptes : réinitialisation par lien, preuve d'adresse (conversion d'identifiant), identité de la personne. */
@Module({
  imports: [NotificationsModule],
  controllers: [AccountPublicController, AccountController],
  providers: [PasswordResetService, EmailProofService, IdentityService],
  exports: [PasswordResetService],
})
export class AccountModule {}

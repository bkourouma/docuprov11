import { Module } from '@nestjs/common';
import { AuthModule } from '../../auth/auth.module';
import { TenantProfileController } from './tenant-profile.controller';
import { TenantProfileService } from './tenant-profile.service';

/** Profil de l'organisation par son administrateur (le journal du tenant vient du module global d'audit). */
@Module({
  imports: [AuthModule],
  controllers: [TenantProfileController],
  providers: [TenantProfileService],
})
export class TenantProfileModule {}

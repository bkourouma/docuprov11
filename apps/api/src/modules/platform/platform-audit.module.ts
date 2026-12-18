import { Global, Module } from '@nestjs/common';
import { PlatformAuditController } from './platform-audit.controller';
import { PlatformAuditService } from './platform-audit.service';

/** Journal de la plateforme : global, car tout module de la console y inscrit ses actions. */
@Global()
@Module({
  controllers: [PlatformAuditController],
  providers: [PlatformAuditService],
  exports: [PlatformAuditService],
})
export class PlatformAuditModule {}

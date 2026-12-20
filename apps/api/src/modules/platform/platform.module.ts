import { Module } from '@nestjs/common';
import { ConnectorRootsModule } from '../connector-roots/connector-roots.module';
import { ScanAgentKeysModule } from '../scan-agent-keys/scan-agent-keys.module';
import { TenantAiModule } from '../tenant-ai/tenant-ai.module';
import { TenantProfileModule } from '../tenants/profile/tenant-profile.module';
import { TenantsModule } from '../tenants/tenants.module';
import { OperatorsModule } from './operators.module';
import { PlatformAuditModule } from './platform-audit.module';

/** Couche plateforme : console de l'exploitant (tenants, audit, exploitants, racines, IA) et clés d'agent. */
@Module({
  imports: [
    PlatformAuditModule,
    OperatorsModule,
    TenantsModule,
    TenantProfileModule,
    ConnectorRootsModule,
    TenantAiModule,
    ScanAgentKeysModule,
  ],
})
export class PlatformModule {}

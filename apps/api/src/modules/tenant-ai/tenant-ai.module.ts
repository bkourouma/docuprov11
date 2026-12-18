import { Module } from '@nestjs/common';
import { TenantAiOperatorController } from './tenant-ai-operator.controller';
import { TenantAiOperatorService } from './tenant-ai-operator.service';

@Module({
  controllers: [TenantAiOperatorController],
  providers: [TenantAiOperatorService],
  exports: [TenantAiOperatorService],
})
export class TenantAiModule {}

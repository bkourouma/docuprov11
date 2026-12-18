import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ScanAgentKeysController } from './scan-agent-keys.controller';
import { ScanAgentKeysService } from './scan-agent-keys.service';

@Module({
  imports: [AuthModule],
  controllers: [ScanAgentKeysController],
  providers: [ScanAgentKeysService],
})
export class ScanAgentKeysModule {}

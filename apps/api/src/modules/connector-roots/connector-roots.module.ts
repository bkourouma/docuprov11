import { Module } from '@nestjs/common';
import { ConnectorRootsController } from './connector-roots.controller';
import { ConnectorRootsService } from './connector-roots.service';

/** Racines autorisées des connecteurs ; le service de consultation est exporté aux lots connecteurs. */
@Module({
  controllers: [ConnectorRootsController],
  providers: [ConnectorRootsService],
  exports: [ConnectorRootsService],
})
export class ConnectorRootsModule {}

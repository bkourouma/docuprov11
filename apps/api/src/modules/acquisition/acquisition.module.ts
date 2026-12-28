import { Module } from '@nestjs/common';
import { DocumentsService } from '../documents/documents.service';
import { AcquisitionController } from './acquisition.controller';
import { AcquisitionService } from './acquisition.service';

@Module({
  controllers: [AcquisitionController],
  // `DocumentsService` : déclaré ici (`DocumentsModule` ne l'exporte pas), pour la règle d'accès.
  providers: [AcquisitionService, DocumentsService],
})
export class AcquisitionModule {}

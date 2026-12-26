import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DocumentsService } from '../documents/documents.service';
import { ArchivesController } from './archives.controller';
import { ArchivesComplianceService } from './archives-compliance.service';
import { ArchivesLendingService } from './archives-lending.service';
import { ArchivesSettingsController } from './archives-settings.controller';
import { ArchivesSettingsService } from './archives-settings.service';

/**
 * Docu-Archives : cycle de vie documentaire (DUA, sorts finaux, modes de destruction),
 * métadonnées dynamiques et communication / prêt de documents.
 *
 * `ArchivesSettingsService` est EXPORTÉ : le paramétrage par type de document (défauts
 * d'archivage, métadonnées attendues) a vocation à être consommé par l'acquisition et
 * l'indexation, pas seulement par ses propres écrans.
 */
@Module({
  imports: [AuthModule],
  controllers: [ArchivesSettingsController, ArchivesController],
  // `DocumentsService` : déclaré ici (`DocumentsModule` ne l'exporte pas), pour la règle d'accès.
  providers: [
    ArchivesSettingsService,
    ArchivesComplianceService,
    ArchivesLendingService,
    DocumentsService,
  ],
  exports: [ArchivesSettingsService],
})
export class ArchivesModule {}

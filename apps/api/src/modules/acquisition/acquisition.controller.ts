import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { RequireMenu } from '../auth/require-menu.decorator';
import { DocumentsService } from '../documents/documents.service';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AcquisitionService, type UploadedPdf } from './acquisition.service';
import { createBatchSchema, type CreateBatchDto } from './acquisition.dto';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { UTF8_FILENAMES } from '../../common/upload-options';

/** Clé du menu « Acquisition par lot » (déclarée aussi dans `roles/menu-catalog.ts`). */
export const ACQUISITION_MENU = '/acquisition';

/** Contrôles d'accès menés de front, pour ne pas saturer la réserve de connexions. */
const ACCESS_CHECK_BATCH = 5;

/** Lots d'acquisition : toutes les routes exigent le menu. */
@UseGuards(MenuPermissionGuard)
@RequireMenu(ACQUISITION_MENU)
@Controller('batches')
export class AcquisitionController {
  constructor(
    private readonly service: AcquisitionService,
    private readonly access: DocumentsService,
  ) {}

  @Post()
  create(
    @Body(new ZodValidationPipe(createBatchSchema)) body: CreateBatchDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.createBatch(body, user.userGroupId);
  }

  @Post(':id/files')
  @UseInterceptors(FilesInterceptor('files', undefined, UTF8_FILENAMES))
  async upload(
    @Param('id', ParseIdPipe) id: number,
    @UploadedFiles() files: UploadedPdf[],
    @CurrentUser() user: AuthUser,
    @Query('finalize') finalize?: string,
  ) {
    await this.service.assertReplaceable(id, (d) => this.access.canAccess(d, user));
    // Uploads arrive in sequential chunks; only the last one (finalize=true, the default
    // for a single-shot upload) enqueues the processing job.
    return this.service.ingestUpload(id, files ?? [], finalize !== 'false');
  }

  @Get(':id')
  status(@Param('id', ParseIdPipe) id: number) {
    return this.service.getStatus(id);
  }

  @Get(':id/documents')
  async documents(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    const all = await this.service.listBatchDocuments(id);
    // Seuls les documents que l'appelant peut ouvrir (même règle que la fiche), ordre conservé.
    const visible: typeof all = [];
    for (let i = 0; i < all.length; i += ACCESS_CHECK_BATCH) {
      const slice = all.slice(i, i + ACCESS_CHECK_BATCH);
      const allowed = await Promise.all(
        slice.map((d) => this.access.canAccess(d.documentId, user)),
      );
      visible.push(...slice.filter((_, k) => allowed[k]));
    }
    return visible;
  }

  @Post(':id/reprocess')
  async reprocess(@Param('id', ParseIdPipe) id: number, @CurrentUser() user: AuthUser) {
    await this.service.assertReplaceable(id, (d) => this.access.canAccess(d, user));
    return this.service.reprocess(id);
  }
}

import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { GedDocumentVersionRow } from '@archivage/types';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import type { AuthUser } from '../auth/auth.types';
import { CurrentUser } from '../auth/current-user.decorator';
import {
  MAX_VERSION_UPLOAD_BYTES,
  createVersionSchema,
  restoreVersionSchema,
  type CreateVersionDto,
  type RestoreVersionDto,
} from './doc-versions.dto';
import { DocVersionsService, type UploadedVersionFile } from './doc-versions.service';
import { ParseIdPipe } from '../../common/parse-id.pipe';
import { UTF8_FILENAMES } from '../../common/upload-options';

@Controller('documents')
export class DocVersionsController {
  constructor(private readonly versions: DocVersionsService) {}

  @Get(':id/versions')
  list(
    @Param('id', ParseIdPipe) id: number,
    @CurrentUser() user: AuthUser,
  ): Promise<GedDocumentVersionRow[]> {
    return this.versions.list(id, user);
  }

  @Post(':id/versions')
  @UseInterceptors(FileInterceptor('file', {
      ...UTF8_FILENAMES,
      limits: { fileSize: MAX_VERSION_UPLOAD_BYTES },
    }))
  create(
    @Param('id', ParseIdPipe) id: number,
    @UploadedFile() file: UploadedVersionFile | undefined,
    @Body(new ZodValidationPipe(createVersionSchema)) body: CreateVersionDto,
    @CurrentUser() user: AuthUser,
  ): Promise<GedDocumentVersionRow> {
    return this.versions.create(id, file, body, user);
  }

  @Post(':id/versions/:versionId/restore')
  @HttpCode(201)
  restore(
    @Param('id', ParseIdPipe) id: number,
    @Param('versionId', ParseIdPipe) versionId: number,
    @Body(new ZodValidationPipe(restoreVersionSchema)) body: RestoreVersionDto,
    @CurrentUser() user: AuthUser,
  ): Promise<GedDocumentVersionRow> {
    return this.versions.restore(id, versionId, body ?? {}, user);
  }

  @Get(':id/versions/:versionId/files/:fileId/content')
  content(
    @Param('id', ParseIdPipe) id: number,
    @Param('versionId', ParseIdPipe) versionId: number,
    @Param('fileId', ParseIdPipe) fileId: number,
    @CurrentUser() user: AuthUser,
  ): Promise<StreamableFile> {
    return this.versions.openFileContent(id, versionId, fileId, user);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { createReadStream } from 'node:fs';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { RequireMenu } from '../auth/require-menu.decorator';
import { Public } from '../auth/public.decorator';
import { CurrentUser } from '../auth/current-user.decorator';
import type { AuthUser } from '../auth/auth.types';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { EmailTemplateService, type LogoTarget, type UploadedLogo } from './email-template.service';
import { updateEmailTemplateSchema, type UpdateEmailTemplateDto } from './email-template.dto';
import { UTF8_FILENAMES } from '../../common/upload-options';

/**
 * Paramétrage de l'identité des e-mails — menu « /admin/parametres/email ».
 *
 * Les routes du logo sont les seules exceptions : elles sont PUBLIQUES parce qu'un client mail
 * télécharge les images sans jeton. Elles sont donc déclarées en premier, avant que le garde de
 * menu ne s'applique au reste.
 */
@Controller('parametres/email-template')
export class EmailTemplateController {
  constructor(private readonly service: EmailTemplateService) {}

  /**
   * Logo du tenant de la SESSION, pour l'aperçu de l'écran de paramétrage. Sans session (ni
   * identifiant court), 404 générique. Mis en cache une heure côté client.
   */
  @Public()
  @Get('logo')
  @Header('Cache-Control', 'public, max-age=3600')
  async logo(): Promise<StreamableFile> {
    return this.serve(await this.service.getLogoTarget());
  }

  /**
   * Logo public d'un tenant désigné par son identifiant court (lien des e-mails : le client mail
   * n'a pas de session). Identifiant inconnu, tenant suspendu ou sans logo : la même réponse 404.
   * Aucune donnée sensible : c'est le logo institutionnel déjà présent dans chaque e-mail émis.
   */
  @Public()
  @Get('logo/:slug')
  @Header('Cache-Control', 'public, max-age=3600')
  async logoBySlug(@Param('slug') slug: string): Promise<StreamableFile> {
    return this.serve(await this.service.getLogoTargetBySlug(slug));
  }

  private serve(target: LogoTarget): StreamableFile {
    return new StreamableFile(createReadStream(target.filePath), {
      type: target.contentType,
      disposition: 'inline; filename="email-logo"',
    });
  }

  @UseGuards(MenuPermissionGuard)
  @RequireMenu('/admin/parametres/email')
  @Get()
  get() {
    return this.service.get();
  }

  @UseGuards(MenuPermissionGuard)
  @RequireMenu('/admin/parametres/email')
  @Put()
  update(
    @Body(new ZodValidationPipe(updateEmailTemplateSchema)) body: UpdateEmailTemplateDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.service.update(body, user);
  }

  @UseGuards(MenuPermissionGuard)
  @RequireMenu('/admin/parametres/email')
  @Post('logo')
  @UseInterceptors(FileInterceptor('file', UTF8_FILENAMES))
  uploadLogo(@UploadedFile() file: UploadedLogo | undefined, @CurrentUser() user: AuthUser) {
    return this.service.uploadLogo(file, user);
  }

  @UseGuards(MenuPermissionGuard)
  @RequireMenu('/admin/parametres/email')
  @Delete('logo')
  deleteLogo(@CurrentUser() user: AuthUser) {
    return this.service.deleteLogo(user);
  }
}

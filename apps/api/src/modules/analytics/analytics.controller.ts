import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Post,
  Put,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import { contentDisposition, exportRows } from '@archivage/exports';
import { currentLocale, t } from '../../i18n';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { CurrentUser } from '../auth/current-user.decorator';
import { MenuPermissionGuard } from '../auth/menu-permission.guard';
import { RequireMenu } from '../auth/require-menu.decorator';
import type { AuthUser } from '../auth/auth.types';
import { MENU_DASHBOARD_ARCHIVES } from '../roles/menu-catalog';
import { AnalyticsService } from './analytics.service';
import { DashboardLayoutService, type AgencementResponse } from './dashboard-layout.service';
import {
  agencementSchema,
  analyticsExportSchema,
  analyticsFilterSchema,
  analyticsTargetsSchema,
  type AgencementDto,
  type AnalyticsExportDto,
  type AnalyticsFilterDto,
  type AnalyticsTargetsDto,
} from './analytics.dto';

/**
 * Écran « Tableaux de bord » : statistiques (`overview`, `targets`, `export`) et agencement sont
 * réservés aux titulaires de ce menu. Le garde est posé sur la CLASSE : une nouvelle route en
 * hérite. L'écran `/dashboards` est leur seul consommateur (la page d'accueil n'en lit aucune).
 */
@UseGuards(MenuPermissionGuard)
@RequireMenu(MENU_DASHBOARD_ARCHIVES)
@Controller('analytics')
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly layout: DashboardLayoutService,
  ) {}

  // ---------------------------------------------------------------------------
  // Agencement personnalisable (widgets placés par l'utilisateur)
  // ---------------------------------------------------------------------------

  /**
   * Agencement de l'utilisateur courant, widgets re-filtrés par permission, plus le catalogue
   * de ce qu'il peut encore ajouter.
   */
  @Get('layout')
  getLayout(@CurrentUser() user: AuthUser): Promise<AgencementResponse> {
    return this.layout.getForUser(user);
  }

  /** Enregistre l'agencement. Le service borne les positions et refuse les widgets non autorisés. */
  @Put('layout')
  saveLayout(
    @CurrentUser() user: AuthUser,
    @Body(new ZodValidationPipe(agencementSchema)) corps: AgencementDto,
  ): Promise<AgencementResponse> {
    return this.layout.save(user, corps.widgets);
  }

  /** Retour à l'agencement livré : supprime le réglage, ne le remplace pas. */
  @Delete('layout')
  resetLayout(@CurrentUser() user: AuthUser): Promise<AgencementResponse> {
    return this.layout.reset(user);
  }

  /** Agrégat « Vue d'ensemble ». Lecture seule, ACL-filtré (admin = vue complète). */
  @Post('overview')
  @HttpCode(200)
  overview(
    @Body(new ZodValidationPipe(analyticsFilterSchema)) body: AnalyticsFilterDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.analytics.overview(body, user);
  }

  /** Cibles « objectif vs réalisé » d'une période (lecture seule, ACL-filtré). */
  @Post('targets')
  @HttpCode(200)
  targets(
    @Body(new ZodValidationPipe(analyticsTargetsSchema)) body: AnalyticsTargetsDto,
    @CurrentUser() user: AuthUser,
  ) {
    return this.analytics.targets(body, user);
  }

  /** Export de la synthèse, cohérent avec les filtres courants. */
  @Post('export')
  @HttpCode(200)
  async export(
    @Body(new ZodValidationPipe(analyticsExportSchema)) body: AnalyticsExportDto,
    @CurrentUser() user: AuthUser,
  ): Promise<StreamableFile> {
    const rows = await this.analytics.overviewRows(body, user);
    const { buffer, contentType, filename } = await exportRows(body.format, {
      title: t('Tableau de bord — synthèse'),
      locale: currentLocale(),
      columns: [
        { key: 'section', header: t('Section') },
        { key: 'libelle', header: t('Libellé') },
        { key: 'valeur', header: t('Valeur') },
      ],
      rows,
    });
    return new StreamableFile(buffer, {
      type: contentType,
      disposition: contentDisposition('attachment', filename),
    });
  }
}

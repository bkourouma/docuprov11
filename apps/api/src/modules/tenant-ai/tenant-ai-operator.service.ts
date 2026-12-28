import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type { GedAiSetting } from '@prisma/client';
import { runAsPlatform, runAsTenant } from '@archivage/db';
import { GedAiMode, GED_EMBEDDING_DIMENSION } from '@archivage/types';
import { t } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import type { OperatorActor } from '../platform/platform-actor';
import { PlatformAuditService } from '../platform/platform-audit.service';
import type { OperatorAiSettingsView, UpdateOperatorAiSettingsDto } from './tenant-ai-operator.dto';
import { OPERATOR_AI_FIELDS, isInternalNetworkAddress, type OperatorAiField } from './tenant-ai-policy';

/** Hôtes pour lesquels le HTTP en clair reste toléré, même en cloud (même règle que `AiSettingsService`). */
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Part « exploitant » des réglages d'IA d'un tenant (une ligne `ged_ai_setting` par tenant) :
 * fournisseur, modèles, point d'accès, référence de clé, seuil, délai. Le mode d'usage et le
 * masquage restent à l'administrateur du tenant : ce service ne les écrit jamais. Seul le NOM de la
 * variable portant la clé circule ; aucune valeur de clé n'est lue, renvoyée ni tracée.
 */
@Injectable()
export class TenantAiOperatorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
  ) {}

  async get(tenantId: number): Promise<OperatorAiSettingsView> {
    await this.assertTenantExists(tenantId);
    const row = await this.readRow(tenantId);
    return this.toView(tenantId, row);
  }

  async update(
    tenantId: number,
    dto: UpdateOperatorAiSettingsDto,
    actor: OperatorActor,
  ): Promise<OperatorAiSettingsView> {
    await this.assertTenantExists(tenantId);
    const current = await this.readRow(tenantId);
    const data = this.buildData(dto);
    this.assertResultingState(dto, current);

    const upsert = () =>
      runAsTenant(tenantId, () =>
        this.prisma.gedAiSetting.upsert({
          where: { tenantId },
          // Valeurs de départ : IA désactivée, masquage actif (défauts de la table).
          create: { mode: GedAiMode.Desactivee, maskingEnabled: true, ...data },
          update: data,
        }),
      );
    // Premier enregistrement envoyé deux fois (double clic) : la ligne existe au second essai.
    const saved = await upsert().catch((error: unknown) => {
      if ((error as { code?: unknown } | null)?.code !== 'P2002') throw error;
      return upsert();
    });

    const changed = Object.keys(data) as OperatorAiField[];
    const endpoint = saved.endpoint;
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'tenant.ai_settings.update',
      objectType: 'tenant',
      objectId: tenantId,
      tenantId,
      // Noms des champs seulement : ni référence de clé ni valeur.
      details: {
        fields: changed,
        ...(dto.endpoint !== undefined && endpoint && isInternalNetworkAddress(endpoint)
          ? { internalEndpoint: true }
          : {}),
      },
    });
    return this.toView(tenantId, saved);
  }

  private async assertTenantExists(tenantId: number): Promise<void> {
    const found =
      Number.isSafeInteger(tenantId) && tenantId > 0
        ? await runAsPlatform(() =>
            this.prisma.tenant.findUnique({ where: { tenantId }, select: { tenantId: true } }),
          )
        : null;
    if (!found) throw new NotFoundException(t('Organisation introuvable'));
  }

  private readRow(tenantId: number): Promise<GedAiSetting | null> {
    return runAsTenant(tenantId, () => this.prisma.gedAiSetting.findUnique({ where: { tenantId } }));
  }

  /** Seuls les champs fournis, et seulement ceux de la part exploitant. */
  private buildData(dto: UpdateOperatorAiSettingsDto): Partial<Pick<GedAiSetting, OperatorAiField>> {
    const data: Record<string, unknown> = {};
    for (const field of OPERATOR_AI_FIELDS) {
      const value = dto[field];
      if (value !== undefined) data[field] = value;
    }
    if (data.embeddingDimension !== undefined && data.embeddingDimension !== GED_EMBEDDING_DIMENSION) {
      throw new BadRequestException(
        t(
          'La dimension des embeddings est fixée à {dimension} : la changer demande une migration, pas une configuration.',
          { dimension: GED_EMBEDDING_DIMENSION },
        ),
      );
    }
    return data as Partial<Pick<GedAiSetting, OperatorAiField>>;
  }

  /** Règles de `AiSettingsService.buildData` sur l'endpoint, appliquées à l'état résultant. */
  private assertResultingState(dto: UpdateOperatorAiSettingsDto, current: GedAiSetting | null): void {
    const mode = current?.mode ?? GedAiMode.Desactivee;
    const endpoint = dto.endpoint !== undefined ? dto.endpoint : (current?.endpoint ?? null);
    if (mode === GedAiMode.Locale && !endpoint) {
      throw new BadRequestException(t("Le mode local exige l'endpoint du modèle (URL http ou https)."));
    }
    if (!endpoint) return;
    let url: URL;
    try {
      url = new URL(endpoint);
    } catch {
      throw new BadRequestException(t("L'endpoint doit être une URL valide (http ou https)."));
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      throw new BadRequestException(t("L'endpoint doit être une URL http ou https."));
    }
    if (url.username || url.password) {
      throw new BadRequestException(
        t("L'endpoint ne doit pas contenir d'identifiants (utilisez une référence de clé)."),
      );
    }
    if (mode === GedAiMode.Cloud && url.protocol !== 'https:' && !LOOPBACK_HOSTS.has(url.hostname)) {
      throw new BadRequestException(t("En mode cloud, l'endpoint doit utiliser https."));
    }
  }

  private toView(tenantId: number, row: GedAiSetting | null): OperatorAiSettingsView {
    return {
      tenantId,
      mode: (row?.mode ?? GedAiMode.Desactivee) as 0 | 1 | 2,
      provider: row?.provider ?? null,
      model: row?.model ?? null,
      embeddingModel: row?.embeddingModel ?? null,
      embeddingDimension: row?.embeddingDimension ?? GED_EMBEDDING_DIMENSION,
      endpoint: row?.endpoint ?? null,
      apiKeyRef: row?.apiKeyRef ?? null,
      maskingEnabled: row?.maskingEnabled ?? true,
      autoApplyThreshold: row?.autoApplyThreshold ? row.autoApplyThreshold.toNumber() : null,
      timeoutSeconds: row?.timeoutSeconds ?? 60,
      updatedAt: row?.updatedAt ?? null,
      operatorConfigured: Boolean(row?.provider && row?.endpoint),
    };
  }
}

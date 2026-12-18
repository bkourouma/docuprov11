import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { GedAiSetting } from '@prisma/client';
import { currentTenantId } from '@archivage/db';
import {
  GED_AI_API_KEY_REF_REGEX,
  GED_AI_DEFAULT_CLOUD_ENDPOINT,
  GED_AI_DEFAULT_CLOUD_PROVIDER,
  GED_EMBEDDING_DIMENSION,
  GedAiMode,
} from '@archivage/types';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { AiEffectiveConfig } from './ai.types';
import type { AiSettingsView, UpdateAiSettingsDto } from './ai-settings.dto';
import { resolveCommonKeyAllowed, validateTenantAdminMode } from '../tenant-ai/tenant-ai-policy';

/**
 * Part « exploitant » du paramétrage IA (FR-057) : fournisseur, modèles, adresse du service et
 * référence de clé. Le tenant ne la modifie jamais et ne reçoit ni l'adresse ni la référence.
 */
export interface OperatorAiConfig {
  provider: string | null;
  model: string | null;
  embeddingModel: string | null;
  embeddingDimension: number;
  endpoint: string | null;
  apiKeyRef: string | null;
}

/**
 * Paramétrage du socle IA : une ligne `ged_ai_setting` PAR TENANT (clé = `tenantId`).
 *
 * Part tenant (écrite par l'administrateur du tenant) : mode et masquage SEULEMENT. Part exploitant
 * (fournisseur, modèles, endpoint, référence de clé, seuil d'application automatique, délai
 * d'expiration) : lue ici, jamais écrite par le tenant.
 *
 * Les règles vérifiées ici sont le MIROIR des CHECK SQL, mais avec un message explicite : on refuse
 * avant l'écriture plutôt que de laisser remonter une erreur de contrainte opaque. La base reste le
 * dernier garde-fou. Aucune méthode ne renvoie ni ne journalise la valeur d'une clé d'API : on ne
 * manipule que le NOM de la variable d'environnement qui la porte.
 */
@Injectable()
export class AiSettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  /** Ligne du tenant courant, ou `null` si elle n'a jamais été écrite (IA alors désactivée). */
  getRow(): Promise<GedAiSetting | null> {
    return this.prisma.gedAiSetting.findUnique({ where: { tenantId: currentTenantId() } });
  }

  /**
   * Configuration exploitant du tenant. SEUL point de lecture de cette part : pour l'instant les
   * colonnes de la ligne `ged_ai_setting` du tenant (écrites par l'exploitant) ; la source pourra
   * changer ici sans toucher aux appelants.
   */
  async readOperatorAiConfig(tenantId: number): Promise<OperatorAiConfig> {
    const row = await this.prisma.gedAiSetting.findUnique({ where: { tenantId } });
    return {
      provider: row?.provider ?? null,
      model: row?.model ?? null,
      embeddingModel: row?.embeddingModel ?? null,
      embeddingDimension: row?.embeddingDimension ?? GED_EMBEDDING_DIMENSION,
      endpoint: row?.endpoint ?? null,
      apiKeyRef: row?.apiKeyRef ?? null,
    };
  }

  /**
   * Configuration effective consommée par `AiService`. Une ligne absente ou le mode 0 = IA
   * désactivée, sans autre repli : aucune variable d'environnement ne « devine » un mode.
   */
  async getEffective(): Promise<AiEffectiveConfig> {
    const row = await this.getRow();
    const operator = await this.readOperatorAiConfig(currentTenantId());
    const requested = (row?.mode ?? GedAiMode.Desactivee) as GedAiMode;
    // Mode cloud sans fournisseur ni point d'accès fixés par l'exploitant, ou mode local sans point
    // d'accès fixé : IA désactivée, sans repli sur une valeur par défaut (même règle que le worker).
    const incomplete =
      (requested === GedAiMode.Cloud && (!operator.provider || !operator.endpoint)) ||
      (requested === GedAiMode.Locale && !operator.endpoint);
    const mode = incomplete ? GedAiMode.Desactivee : requested;

    return {
      mode,
      provider: operator.provider,
      model: operator.model,
      embeddingModel: operator.embeddingModel,
      embeddingDimension: operator.embeddingDimension,
      endpoint: operator.endpoint,
      apiKeyRef: operator.apiKeyRef,
      maskingEnabled: row?.maskingEnabled ?? true,
      autoApplyThreshold: this.thresholdOf(row, mode),
      timeoutSeconds: row?.timeoutSeconds ?? 60,
    };
  }

  /** Seuil d'application automatique : `null` sans ligne ou en mode 0 (cohérent avec le worker). */
  private thresholdOf(row: GedAiSetting | null, mode: GedAiMode): number | null {
    if (!row || mode === GedAiMode.Desactivee) return null;
    return row.autoApplyThreshold ? row.autoApplyThreshold.toNumber() : null;
  }

  /**
   * La clé est-elle résoluble ? Reflète EXACTEMENT `resolveApiKey` de la fabrique : une référence
   * hors liste blanche, ou `OPENAI_API_KEY` hors cloud + `openai` + `api.openai.com` (https), est une
   * ERREUR de configuration (=> false) ; sinon variable référencée présente, ou `GED_AI_API_KEY`, ou
   * `OPENAI_API_KEY` uniquement dans ce cloud OpenAI.
   */
  private isApiKeyConfigured(mode: GedAiMode, operator: OperatorAiConfig): boolean {
    const apiKeyRef = operator.apiKeyRef;
    // La clé commune n'est utilisable que si l'exploitant a fixé le fournisseur ET le point d'accès
    // de ce tenant (politique du lot B) ; sinon aucune clé n'est « configurée » pour lui.
    if (!operator.provider || !operator.endpoint) return false;
    const env = new Proxy({} as Record<string, string | undefined>, {
      get: (_t, name) => (typeof name === 'string' ? (this.envValue(name) ?? undefined) : undefined),
    });
    if (apiKeyRef) {
      if (!GED_AI_API_KEY_REF_REGEX.test(apiKeyRef)) return false;
      if (apiKeyRef === 'OPENAI_API_KEY' && !this.openAiKeyUsable(mode, operator)) return false;
    }
    // Référence présente (liste blanche) ou `GED_AI_API_KEY`.
    if (resolveCommonKeyAllowed({ provider: operator.provider, endpoint: operator.endpoint, apiKeyRef }, env)) {
      return true;
    }
    return this.openAiKeyUsable(mode, operator) && this.envValue('OPENAI_API_KEY') !== null;
  }

  /** Cloud + fournisseur `openai` + endpoint `https://api.openai.com` (valeurs par défaut comprises). */
  private openAiKeyUsable(mode: GedAiMode, operator: OperatorAiConfig): boolean {
    if (mode !== GedAiMode.Cloud) return false;
    if ((operator.provider ?? GED_AI_DEFAULT_CLOUD_PROVIDER) !== GED_AI_DEFAULT_CLOUD_PROVIDER) return false;
    try {
      const url = new URL(operator.endpoint ?? GED_AI_DEFAULT_CLOUD_ENDPOINT);
      return url.protocol === 'https:' && url.hostname === 'api.openai.com';
    } catch {
      return false;
    }
  }

  /**
   * Vue pour l'administration du tenant : part tenant en écriture, fournisseur et modèles en lecture
   * seule. Ni adresse du service ni référence de clé ; jamais la valeur d'une clé.
   */
  async getView(): Promise<AiSettingsView> {
    const row = await this.getRow();
    const operator = await this.readOperatorAiConfig(currentTenantId());
    const mode = (row?.mode ?? GedAiMode.Desactivee) as GedAiMode;
    return {
      mode: mode as 0 | 1 | 2,
      provider: operator.provider,
      model: operator.model,
      embeddingModel: operator.embeddingModel,
      embeddingDimension: operator.embeddingDimension,
      maskingEnabled: row?.maskingEnabled ?? true,
      // La vue montre la valeur stockée (l'administrateur la modifie même IA coupée).
      autoApplyThreshold: row?.autoApplyThreshold ? row.autoApplyThreshold.toNumber() : null,
      timeoutSeconds: row?.timeoutSeconds ?? 60,
      updatedAt: row?.updatedAt ?? null,
      updatedBy: row?.updatedBy ?? null,
      apiKeyConfigured: this.isApiKeyConfigured(mode, operator),
    };
  }

  /** Règles de masquage configurées, en lecture seule (la gestion passe par un lot ultérieur). */
  listMaskingRules() {
    return this.prisma.gedAiMaskingRule.findMany({
      orderBy: [{ sortOrder: 'asc' }, { gedAiMaskingRuleId: 'asc' }],
    });
  }

  /**
   * Mise à jour partielle de la part tenant (mode, masquage), validée sur l'état résultant au vu de
   * ce que l'exploitant a fixé, puis écrite en upsert sur la ligne du tenant. Le refus des champs
   * réservés (403) et inconnus (400) se fait en amont (`assertTenantAdminAiUpdate`).
   */
  async update(dto: UpdateAiSettingsDto, actor: AuthUser): Promise<AiSettingsView> {
    const tenantId = currentTenantId();
    const current = await this.getRow();
    const data = this.buildData(dto, current);
    await this.prisma.gedAiSetting.upsert({
      where: { tenantId },
      create: { tenantId, ...data, updatedBy: actor.userGroupId },
      update: { ...data, updatedBy: actor.userGroupId },
    });
    return this.getView();
  }

  /**
   * Valide la requête contre l'état résultant (fournisseur et point d'accès de la ligne du tenant,
   * fixés par l'exploitant) et renvoie les seuls champs à écrire. Lève 400 sur la première règle violée.
   */
  private buildData(dto: UpdateAiSettingsDto, current: GedAiSetting | null) {
    const data: Partial<Pick<GedAiSetting, 'mode' | 'maskingEnabled'>> = {};

    const mode = dto.mode ?? current?.mode ?? GedAiMode.Desactivee;
    const maskingEnabled = dto.maskingEnabled ?? current?.maskingEnabled ?? true;

    if (dto.mode !== undefined) {
      validateTenantAdminMode(dto.mode, current, maskingEnabled);
      data.mode = dto.mode;
    } else if (mode === GedAiMode.Cloud && !maskingEnabled) {
      // Miroir de ck_ged_ai_setting_cloud_masking : le masquage est inamovible en cloud.
      validateTenantAdminMode(mode, current, maskingEnabled);
    }
    if (dto.maskingEnabled !== undefined) data.maskingEnabled = dto.maskingEnabled;

    return data;
  }

  /** Valeur d'une variable d'environnement si elle existe et n'est pas vide, sinon `null`. */
  private envValue(name: string): string | null {
    const v = this.config.get<string>(name);
    return typeof v === 'string' && v.trim() !== '' ? v : null;
  }
}

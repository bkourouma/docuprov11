import { BadRequestException, Injectable } from '@nestjs/common';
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
import { t } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import type { AiEffectiveConfig } from './ai.types';
import type { AiSettingsView, UpdateAiSettingsDto } from './ai-settings.dto';

const MIN_TIMEOUT_SECONDS = 1;
const MAX_TIMEOUT_SECONDS = 600;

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
 * Part tenant (écrite par l'administrateur du tenant) : mode, masquage, seuil d'application
 * automatique, délai d'expiration. Part exploitant (fournisseur, modèles, endpoint, référence de
 * clé) : lue par `readOperatorAiConfig`, seul point de lecture, jamais écrite ici.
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
    const mode = (row?.mode ?? GedAiMode.Desactivee) as GedAiMode;

    return {
      mode,
      provider: operator.provider,
      model: operator.model,
      embeddingModel: operator.embeddingModel,
      embeddingDimension: operator.embeddingDimension,
      endpoint:
        operator.endpoint ?? (mode === GedAiMode.Locale ? this.envValue('GED_AI_LOCAL_ENDPOINT') : null),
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
    if (apiKeyRef) {
      if (!GED_AI_API_KEY_REF_REGEX.test(apiKeyRef)) return false;
      if (apiKeyRef === 'OPENAI_API_KEY' && !this.openAiKeyUsable(mode, operator)) return false;
      if (this.envValue(apiKeyRef) !== null) return true;
    }
    if (this.envValue('GED_AI_API_KEY') !== null) return true;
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
   * Mise à jour partielle de la part tenant, validée sur l'état résultant, puis écrite en upsert sur
   * la ligne du tenant. Les champs de la part exploitant ne sont jamais écrits.
   */
  async update(dto: UpdateAiSettingsDto, actor: AuthUser): Promise<AiSettingsView> {
    const tenantId = currentTenantId();
    const current = await this.getRow();
    const operator = await this.readOperatorAiConfig(tenantId);
    const data = this.buildData(dto, current, operator);
    await this.prisma.gedAiSetting.upsert({
      where: { tenantId },
      create: { tenantId, ...data, updatedBy: actor.userGroupId },
      update: { ...data, updatedBy: actor.userGroupId },
    });
    return this.getView();
  }

  /**
   * Valide la requête contre l'état résultant et renvoie les seuls champs à écrire (part tenant).
   * Lève 400 sur la première règle violée.
   */
  private buildData(dto: UpdateAiSettingsDto, current: GedAiSetting | null, operator: OperatorAiConfig) {
    const data: Partial<Pick<GedAiSetting, 'mode' | 'maskingEnabled' | 'timeoutSeconds'>> & {
      autoApplyThreshold?: number | null;
    } = {};

    const mode = dto.mode ?? current?.mode ?? GedAiMode.Desactivee;
    const maskingEnabled = dto.maskingEnabled ?? current?.maskingEnabled ?? true;

    if (dto.mode !== undefined) data.mode = dto.mode;
    if (dto.maskingEnabled !== undefined) data.maskingEnabled = dto.maskingEnabled;

    // Miroir de ck_ged_ai_setting_cloud_masking : le masquage est inamovible en cloud.
    if (mode === GedAiMode.Cloud && !maskingEnabled) {
      throw new BadRequestException(
        'Le masquage des données est obligatoire en mode cloud : désactivez-le seulement hors cloud.',
      );
    }

    // Le mode local s'appuie sur l'adresse du modèle fixée par l'exploitant (ou l'adresse locale par défaut).
    if (dto.mode === GedAiMode.Locale && !operator.endpoint && !this.envValue('GED_AI_LOCAL_ENDPOINT')) {
      throw new BadRequestException('Le mode local exige l\'endpoint du modèle (URL http ou https).');
    }

    if (dto.autoApplyThreshold !== undefined) {
      const threshold = dto.autoApplyThreshold;
      if (threshold !== null && (!Number.isFinite(threshold) || threshold < 0 || threshold > 1)) {
        throw new BadRequestException('Le seuil d\'application automatique doit être entre 0 et 1.');
      }
      data.autoApplyThreshold = threshold;
    }

    if (dto.timeoutSeconds !== undefined) {
      if (dto.timeoutSeconds < MIN_TIMEOUT_SECONDS || dto.timeoutSeconds > MAX_TIMEOUT_SECONDS) {
        throw new BadRequestException(
          t("Le délai d'expiration doit être compris entre {min} et {max} secondes.", {
            min: MIN_TIMEOUT_SECONDS,
            max: MAX_TIMEOUT_SECONDS,
          }),
        );
      }
      data.timeoutSeconds = dto.timeoutSeconds;
    }

    return data;
  }

  /** Valeur d'une variable d'environnement si elle existe et n'est pas vide, sinon `null`. */
  private envValue(name: string): string | null {
    const v = this.config.get<string>(name);
    return typeof v === 'string' && v.trim() !== '' ? v : null;
  }
}

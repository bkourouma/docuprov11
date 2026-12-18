import { BadRequestException, type PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { assertTenantAdminAiUpdate } from '../tenant-ai/tenant-ai-policy';

/**
 * Mise à jour PARTIELLE de la part TENANT du paramétrage IA : mode et masquage seulement. Un champ
 * absent n'est pas touché. Tous les autres réglages (fournisseur, modèles, adresse, référence de clé,
 * seuil, délai) relèvent de l'exploitant : ils sont refusés en amont par `assertTenantAdminAiUpdate`
 * (403 pour un champ réservé, 400 pour un champ inconnu). Les règles métier (cloud => fournisseur et
 * masquage) sont dans `AiSettingsService.update`, sur l'état RÉSULTANT.
 */
export const updateAiSettingsSchema = z
  .object({
    mode: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    maskingEnabled: z.boolean().optional(),
  })
  // Liste blanche stricte (en plus du contrôle de politique).
  .strict();

export type UpdateAiSettingsDto = z.infer<typeof updateAiSettingsSchema>;

/**
 * Pipe du corps de `PUT ged/ai/settings` : contrôle de politique d'abord (403 champ réservé à
 * l'exploitant, 400 champ inconnu), puis validation du schéma (types et valeurs).
 */
export class TenantAdminAiBodyPipe implements PipeTransform<unknown, UpdateAiSettingsDto> {
  private readonly schemaPipe = new ZodValidationPipe(updateAiSettingsSchema);

  transform(value: unknown): UpdateAiSettingsDto {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new BadRequestException('Corps de requête invalide.');
    }
    assertTenantAdminAiUpdate(value as Record<string, unknown>);
    return this.schemaPipe.transform(value);
  }
}

/** Vue du paramétrage pour l'administrateur du tenant (seuil et délai en lecture seule) : ni adresse du service, ni référence ou valeur de clé. */
export interface AiSettingsView {
  mode: 0 | 1 | 2;
  /** Lecture seule : fixé par l'exploitant. */
  provider: string | null;
  model: string | null;
  embeddingModel: string | null;
  embeddingDimension: number;
  maskingEnabled: boolean;
  autoApplyThreshold: number | null;
  timeoutSeconds: number;
  updatedAt: Date | null;
  updatedBy: number | null;
  /** `true` si une clé utilisable existe (référence, `GED_AI_API_KEY`, ou `OPENAI_API_KEY` en cloud OpenAI). */
  apiKeyConfigured: boolean;
}

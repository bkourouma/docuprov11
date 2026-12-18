import { z } from 'zod';

/**
 * Mise à jour PARTIELLE de la part TENANT du paramétrage IA (FR-057) : mode, masquage, seuil
 * d'application automatique, délai d'expiration. Un champ absent n'est pas touché. Le fournisseur,
 * les modèles, l'adresse du service et la référence de clé relèvent de l'exploitant : ils ne figurent
 * pas dans ce schéma, donc tout champ de ce genre est refusé (400) et jamais écrit. Les règles métier
 * (cloud => masquage, plages) sont dans `AiSettingsService.update`, sur l'état RÉSULTANT.
 */
export const updateAiSettingsSchema = z
  .object({
    mode: z.union([z.literal(0), z.literal(1), z.literal(2)]).optional(),
    maskingEnabled: z.boolean().optional(),
    autoApplyThreshold: z.number().min(0).max(1).nullable().optional(),
    timeoutSeconds: z.number().int().min(1).max(600).optional(),
  })
  // Liste blanche stricte : tout champ inconnu ou réservé à l'exploitant est refusé (400).
  .strict();

export type UpdateAiSettingsDto = z.infer<typeof updateAiSettingsSchema>;

/** Vue du paramétrage pour l'administrateur du tenant : ni adresse du service, ni référence ou valeur de clé. */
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

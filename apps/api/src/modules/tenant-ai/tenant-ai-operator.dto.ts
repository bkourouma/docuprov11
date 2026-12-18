import { z } from 'zod';
import { GED_AI_API_KEY_REF_REGEX, GED_EMBEDDING_DIMENSION } from '@archivage/types';

/** Texte annulable : la chaîne vide d'un formulaire devient `null` (« non renseigné »). */
const nullableText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .transform((v) => (v && v.length > 0 ? v : null));

/** URL http(s) sans identifiants ; annulable. */
const endpointText = z
  .string()
  .trim()
  .max(500)
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine(
    (v) => {
      if (v === null) return true;
      try {
        const url = new URL(v);
        return (url.protocol === 'http:' || url.protocol === 'https:') && !url.username && !url.password;
      } catch {
        return false;
      }
    },
    { message: 'URL http ou https valide, sans identifiants, attendue' },
  );

/** Référence de clé : NOM de variable d'environnement de la liste blanche, jamais une clé. */
const apiKeyRefText = z
  .string()
  .trim()
  .max(200)
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || GED_AI_API_KEY_REF_REGEX.test(v), {
    message: 'Référence de clé invalide (OPENAI_API_KEY ou GED_AI_*)',
  });

/** Mise à jour partielle de la part exploitant ; `mode` et `maskingEnabled` n'y figurent pas. */
export const updateOperatorAiSettingsSchema = z
  .object({
    provider: nullableText(50).optional(),
    model: nullableText(200).optional(),
    embeddingModel: nullableText(200).optional(),
    embeddingDimension: z.literal(GED_EMBEDDING_DIMENSION).optional(),
    endpoint: endpointText.optional(),
    apiKeyRef: apiKeyRefText.optional(),
    autoApplyThreshold: z.number().min(0).max(1).nullable().optional(),
    timeoutSeconds: z.number().int().min(1).max(600).optional(),
  })
  .strict();

export type UpdateOperatorAiSettingsDto = z.infer<typeof updateOperatorAiSettingsSchema>;

/** Vue exploitant : réglages et nom de la variable de clé, jamais une valeur de clé. */
export interface OperatorAiSettingsView {
  tenantId: number;
  mode: 0 | 1 | 2;
  provider: string | null;
  model: string | null;
  embeddingModel: string | null;
  embeddingDimension: number;
  endpoint: string | null;
  apiKeyRef: string | null;
  maskingEnabled: boolean;
  autoApplyThreshold: number | null;
  timeoutSeconds: number;
  updatedAt: Date | null;
  /** `true` si l'exploitant a déjà fixé fournisseur et point d'accès (la clé commune peut alors servir). */
  operatorConfigured: boolean;
}

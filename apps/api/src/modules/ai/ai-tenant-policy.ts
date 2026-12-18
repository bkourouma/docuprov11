// COPIE LOCALE MINIMALE de la politique des réglages IA du lot B (tenant-ai/tenant-ai-policy.ts).
// À REMPLACER par un import de '../tenant-ai/tenant-ai-policy' après la fusion du lot B : supprimer
// ce fichier et pointer les imports de ce module vers la politique commune (mêmes noms d'exports).
import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { GED_AI_API_KEY_REF_REGEX, GedAiMode } from '@archivage/types';
import { t } from '../../i18n';

/** Réglages que SEUL l'exploitant fixe : fournisseur, modèles, point d'accès, référence de clé, seuils. */
export const OPERATOR_AI_FIELDS = [
  'provider',
  'model',
  'embeddingModel',
  'embeddingDimension',
  'endpoint',
  'apiKeyRef',
  'autoApplyThreshold',
  'timeoutSeconds',
] as const;

/** Réglages que l'administrateur d'un tenant peut modifier. */
export const TENANT_ADMIN_AI_FIELDS = ['mode', 'maskingEnabled'] as const;

/** Partie de la ligne `ged_ai_setting` que la politique lit. */
export interface AiPolicyRow {
  provider: string | null;
  endpoint: string | null;
  apiKeyRef?: string | null;
  maskingEnabled?: boolean;
}

const OPERATOR_FIELD_SET: ReadonlySet<string> = new Set(OPERATOR_AI_FIELDS);
const TENANT_ADMIN_FIELD_SET: ReadonlySet<string> = new Set(TENANT_ADMIN_AI_FIELDS);

/**
 * Corps d'une mise à jour faite par l'administrateur d'un tenant : refuse tout champ réservé à
 * l'exploitant (403) et tout champ inconnu (400). Les valeurs ne sont pas examinées ici.
 */
export function assertTenantAdminAiUpdate(dto: Record<string, unknown>): void {
  const keys = Object.keys(dto);
  const reserved = keys.filter((k) => OPERATOR_FIELD_SET.has(k));
  if (reserved.length > 0) {
    throw new ForbiddenException({
      code: 'AI_FIELD_OPERATOR_ONLY',
      message: t("Ce réglage est fixé par l'exploitant de la plateforme."),
      issues: reserved.map((field) => ({ field })),
    });
  }
  const unknown = keys.filter((k) => !TENANT_ADMIN_FIELD_SET.has(k));
  if (unknown.length > 0) {
    throw new BadRequestException({
      code: 'AI_FIELD_UNKNOWN',
      message: t('Réglage inconnu.'),
      issues: unknown.map((field) => ({ field })),
    });
  }
}

/**
 * Le mode demandé par l'administrateur du tenant est-il permis au vu de ce que l'exploitant a fixé ?
 * Mode 0 : toujours. Mode 1 : un point d'accès fixé par l'exploitant. Mode 2 : un fournisseur fixé
 * par l'exploitant et le masquage actif (état résultant : `maskingEnabled` si fourni, sinon la ligne).
 */
export function validateTenantAdminMode(
  mode: number,
  row: AiPolicyRow | null,
  maskingEnabled: boolean = row?.maskingEnabled ?? true,
): void {
  if (mode === GedAiMode.Desactivee) return;
  if (mode === GedAiMode.Locale) {
    if (!row?.endpoint) {
      throw new BadRequestException(
        t("Le mode local n'est pas disponible : l'exploitant n'a pas encore fixé le point d'accès du modèle."),
      );
    }
    return;
  }
  if (mode === GedAiMode.Cloud) {
    if (!row?.provider) {
      throw new BadRequestException(
        t("Le mode cloud n'est pas disponible : l'exploitant n'a pas encore fixé le fournisseur."),
      );
    }
    if (!maskingEnabled) {
      throw new BadRequestException(t('Le masquage des données est obligatoire en mode cloud.'));
    }
    return;
  }
  throw new BadRequestException(t("Mode d'usage de l'IA inconnu."));
}

/**
 * La clé commune de la plateforme n'est utilisable que si l'exploitant a fixé le fournisseur ET le
 * point d'accès de ce tenant et qu'une clé existe réellement dans l'environnement.
 */
export function resolveCommonKeyAllowed(
  row: AiPolicyRow | null,
  env: Record<string, string | undefined>,
): boolean {
  if (!row || !row.provider || !row.endpoint) return false;
  const present = (name: string) => typeof env[name] === 'string' && env[name]!.trim() !== '';
  const ref = row.apiKeyRef ?? null;
  if (ref !== null && !GED_AI_API_KEY_REF_REGEX.test(ref)) return false;
  return (ref !== null && present(ref)) || present('GED_AI_API_KEY');
}

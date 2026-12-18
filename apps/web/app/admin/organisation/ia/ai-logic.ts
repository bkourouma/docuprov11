/**
 * Réglages IA du tenant : modes, validation du formulaire, charge utile limitée aux réglages du
 * tenant et traduction des refus 400 du serveur. Logique pure : testée dans `../organisation.test.ts`.
 *
 * Contrat réel de l'API (lot E) : l'administrateur du tenant ne modifie que `mode` et
 * `maskingEnabled`. Le seuil d'application automatique et le délai sont fixés par l'exploitant
 * (lecture seule) ; fournisseur, modèles, adresse du service et référence de clé n'apparaissent pas.
 */

import type { TFunction } from '../../../i18n/types';
import { createTranslator } from '../../../i18n/translate';
import { ApiError } from '../../../lib/api';
import {
  tenantAdminErrorMessage,
  type AiMode,
  type TenantAiPayload,
  type TenantAiSettings,
} from '../../../lib/tenant-admin-api';

const frT: TFunction = createTranslator('fr').t;

export const AI_MODES: readonly AiMode[] = [0, 1, 2];

export const AI_MODE_LABELS: Record<AiMode, string> = {
  0: 'Désactivée',
  1: 'Locale',
  2: 'Cloud',
};

export const AI_MODE_HELP: Record<AiMode, string> = {
  0: 'Aucune donnée n’est envoyée à un modèle.',
  1: 'Le modèle tourne sur un service local fixé par l’exploitant.',
  2: 'Le modèle est un service cloud fixé par l’exploitant ; le masquage des données est obligatoire.',
};

export interface AiFormValues {
  mode: AiMode;
  maskingEnabled: boolean;
}

export type AiFormField = 'maskingEnabled';

export function aiFormFrom(settings: TenantAiSettings): AiFormValues {
  return { mode: settings.mode, maskingEnabled: settings.maskingEnabled };
}

/** Le masquage est inamovible en mode cloud (règle du serveur, vérifiée avant l'envoi). */
export function validateAiForm(values: AiFormValues, t: TFunction = frT): Partial<Record<AiFormField, string>> {
  if (values.mode === 2 && !values.maskingEnabled) {
    return { maskingEnabled: t('Le masquage des données est obligatoire en mode cloud.') };
  }
  return {};
}

/** Charge utile du PUT : les seuls réglages modifiés parmi `mode` et `maskingEnabled`. */
export function buildAiPayload(current: TenantAiSettings, values: AiFormValues): TenantAiPayload {
  const payload: TenantAiPayload = {};
  if (values.mode !== current.mode) payload.mode = values.mode;
  if (values.maskingEnabled !== current.maskingEnabled) payload.maskingEnabled = values.maskingEnabled;
  return payload;
}

export const hasAiChanges = (payload: TenantAiPayload): boolean => Object.keys(payload).length > 0;

/** Seuil d'application automatique : rapport de confiance (0 à 1) ou « non défini ». */
export function thresholdRatio(settings: Pick<TenantAiSettings, 'autoApplyThreshold'>): number | null {
  const v = settings.autoApplyThreshold;
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}

const LOCAL_UNAVAILABLE =
  'Le mode local n’est pas disponible tant que l’exploitant n’a pas configuré de point d’accès pour votre organisation.';
const CLOUD_UNAVAILABLE =
  'Le mode cloud n’est pas disponible tant que l’exploitant n’a pas configuré de fournisseur pour votre organisation.';

/**
 * Texte d'écran d'un refus d'enregistrement. Le serveur répond en français et sans code pour
 * « mode local sans point d'accès » et « mode cloud sans fournisseur » (400) : le web les reconnaît
 * par le mode demandé, puisque tout 400 d'un mode demandé non disponible a cette cause une fois le
 * masquage vérifié côté écran.
 */
export function aiSaveErrorMessage(e: unknown, requestedMode: AiMode | undefined, t: TFunction = frT): string {
  if (e instanceof ApiError && e.status === 400 && !e.code) {
    if (requestedMode === 1) return t(LOCAL_UNAVAILABLE);
    if (requestedMode === 2) return t(CLOUD_UNAVAILABLE);
  }
  return tenantAdminErrorMessage(e, t, t('Enregistrement impossible.'));
}

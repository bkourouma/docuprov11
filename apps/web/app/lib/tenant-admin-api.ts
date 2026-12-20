/**
 * Administration de l'organisation par son administrateur : profil du tenant, clés d'agent de
 * numérisation, réglages IA (part tenant). Types des réponses, client d'API et textes d'erreur par
 * code applicatif (le serveur répond en français seulement). Logique pure (sans React) : testée
 * dans `tenant-admin-api.test.ts`.
 *
 * La clé d'agent en clair n'existe que dans la réponse d'émission ou de renouvellement : ce module
 * ne la conserve nulle part (aucun cache, aucun stockage).
 */

import { ApiError, apiJson, errorMessage } from './api';
import type { TFunction } from '../i18n/types';
import { createTranslator } from '../i18n/translate';

const frT: TFunction = createTranslator('fr').t;

// ---------------------------------------------------------------------------
// Profil de l'organisation (GET / PATCH /tenant/profile)
// ---------------------------------------------------------------------------

export interface TenantProfile {
  name: string;
  /** Identifiant court : lecture seule. */
  slug: string;
  legalName: string | null;
  logoFileName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  country: string | null;
  locale: string;
  timeZone: string;
  status: string;
}

/** Champs modifiables ; un champ absent ne change pas, `null` efface un champ facultatif. */
export interface TenantProfilePayload {
  name?: string;
  legalName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  country?: string | null;
}

// ---------------------------------------------------------------------------
// Clés d'agent de numérisation (/scan-agent-keys)
// ---------------------------------------------------------------------------

/** Plafond de clés actives par organisation (miroir du serveur). */
export const MAX_ACTIVE_SCAN_AGENT_KEYS = 50;

export interface ScanAgentKeyItem {
  id: number;
  name: string;
  /** Début de la clé, sans valeur d'authentification. */
  keyPrefix: string;
  createdAt: string;
  lastUsedAt: string | null;
  revokedAt: string | null;
}

export interface ScanAgentKeyList {
  items: ScanAgentKeyItem[];
  /** Ancienne clé unique d'installation encore en cours de retrait. */
  legacyKey: { active: boolean };
}

/** Réponse d'émission ou de renouvellement : `key` (clair) n'existe QUE ici. */
export interface IssuedScanAgentKey {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: string;
  key: string;
  replacesLegacyKey: boolean;
  /** Texte français du serveur : ignoré à l'affichage (la mention est traduite par le web). */
  notice?: string;
}

// ---------------------------------------------------------------------------
// Réglages IA du tenant (GET / PUT /ged/ai/settings)
// ---------------------------------------------------------------------------

/** 0 désactivée, 1 locale, 2 cloud. */
export type AiMode = 0 | 1 | 2;

/**
 * Vue tenant des réglages IA. Le serveur n'expose ni adresse du service ni référence de clé ;
 * le web n'en lit ni n'en écrit. Seuls `mode` et `maskingEnabled` sont modifiables par le tenant.
 */
export interface TenantAiSettings {
  mode: AiMode;
  maskingEnabled: boolean;
  /** Lecture seule : fixé par l'exploitant (rapport de confiance de 0 à 1). */
  autoApplyThreshold: number | null;
  /** Lecture seule : fixé par l'exploitant. */
  timeoutSeconds: number;
}

/** Charge utile d'écriture : ces deux champs et aucun autre. */
export interface TenantAiPayload {
  mode?: AiMode;
  maskingEnabled?: boolean;
}

/** Ne garde de la réponse du serveur que les quatre réglages du tenant (aucun autre champ n'est conservé). */
export function pickAiSettings(raw: Partial<TenantAiSettings> & { mode: AiMode }): TenantAiSettings {
  return {
    mode: raw.mode,
    maskingEnabled: raw.maskingEnabled !== false,
    autoApplyThreshold: typeof raw.autoApplyThreshold === 'number' ? raw.autoApplyThreshold : null,
    timeoutSeconds: typeof raw.timeoutSeconds === 'number' ? raw.timeoutSeconds : 0,
  };
}

// ---------------------------------------------------------------------------
// Client d'API
// ---------------------------------------------------------------------------

export const tenantAdminApi = {
  getProfile: () => apiJson<TenantProfile>('/tenant/profile'),
  updateProfile: (payload: TenantProfilePayload) =>
    apiJson<TenantProfile>('/tenant/profile', { method: 'PATCH', body: JSON.stringify(payload) }),

  listScanKeys: () => apiJson<ScanAgentKeyList>('/scan-agent-keys'),
  issueScanKey: (name: string) =>
    apiJson<IssuedScanAgentKey>('/scan-agent-keys', { method: 'POST', body: JSON.stringify({ name }) }),
  renewScanKey: (id: number) =>
    apiJson<IssuedScanAgentKey>(`/scan-agent-keys/${encodeURIComponent(String(id))}/renew`, { method: 'POST' }),
  revokeScanKey: (id: number) =>
    apiJson<void>(`/scan-agent-keys/${encodeURIComponent(String(id))}`, { method: 'DELETE' }),

  getAiSettings: async (): Promise<TenantAiSettings> =>
    pickAiSettings(await apiJson<TenantAiSettings>('/ged/ai/settings')),
  updateAiSettings: async (payload: TenantAiPayload): Promise<TenantAiSettings> =>
    pickAiSettings(
      await apiJson<TenantAiSettings>('/ged/ai/settings', { method: 'PUT', body: JSON.stringify(payload) }),
    ),
};

// ---------------------------------------------------------------------------
// Erreurs : traduites par code applicatif
// ---------------------------------------------------------------------------

/**
 * Texte d'écran par code. `NAME_UNAVAILABLE` reste volontairement générique : il ne dit pas si le
 * nom est porté par une autre organisation.
 */
export const TENANT_ADMIN_ERROR_TEXTS: Record<string, string> = {
  NAME_UNAVAILABLE: 'Ce nom n’est pas disponible. Choisissez-en un autre.',
  SCAN_AGENT_KEY_LIMIT:
    'Le nombre maximal de clés actives est atteint. Révoquez une clé avant d’en émettre une autre.',
  SCAN_AGENT_KEY_REVOKED: 'Cette clé est déjà révoquée : émettez une nouvelle clé.',
  AI_FIELD_OPERATOR_ONLY: 'Ce réglage est fixé par l’exploitant de la plateforme.',
  AI_FIELD_UNKNOWN: 'Ce réglage n’existe pas.',
};

/** Texte d'écran d'une erreur de cette administration : par code, sinon le repli commun. */
export function tenantAdminErrorMessage(e: unknown, t: TFunction = frT, fallback?: string): string {
  const code = e instanceof ApiError ? e.code : undefined;
  const text = code && Object.hasOwn(TENANT_ADMIN_ERROR_TEXTS, code) ? TENANT_ADMIN_ERROR_TEXTS[code] : undefined;
  if (text) return t(text);
  return errorMessage(e, fallback, t);
}

/** Refus d'accès (403) : l'écran affiche « accès refusé » plutôt qu'un message d'erreur. */
export function isForbidden(e: unknown): boolean {
  return e instanceof ApiError && e.status === 403;
}

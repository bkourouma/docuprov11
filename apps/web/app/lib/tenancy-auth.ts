/**
 * Contrat d'authentification multi-tenant côté web : formes de réponse de `POST /auth/login`
 * (et de `/auth/switch-tenant`, `/auth/open-platform`, `/auth/invitations/accept`) et leur
 * classement. Module sans dépendance (ni React ni Next).
 *
 * Trois formes de connexion :
 *  1. `tenant`    : jeton de tenant (`accessToken` + `tenant`), éventuellement `suspendedTenants` ;
 *  2. `selection` : `selectionRequired` + `selectionToken` + `tenants[]` (triés par dernière
 *     connexion) : l'utilisateur choisit, puis `POST /auth/switch-tenant` avec le jeton de sélection ;
 *  3. `platform`  : jeton d'exploitant (`platform: true`), sans tenant.
 */

export interface TenantSummary {
  tenantId: number;
  name: string;
  slug: string;
}

export interface TenantChoice extends TenantSummary {
  logoFileName: string | null;
  lastUsedAt: string | null;
}

export interface SuspendedTenant {
  tenantId: number;
  name: string;
}

export interface TenantSessionResponse {
  accessToken: string;
  mustChangePwd: boolean;
  isAdmin: boolean;
  tenant: TenantSummary;
  suspendedTenants?: SuspendedTenant[];
  canOpenPlatform?: true;
}

export interface SelectionRequiredResponse {
  selectionRequired: true;
  selectionToken: string;
  mustChangePwd: boolean;
  tenants: TenantChoice[];
  suspendedTenants?: SuspendedTenant[];
  canOpenPlatform?: true;
}

export interface PlatformSessionResponse {
  accessToken: string;
  mustChangePwd: boolean;
  isAdmin: false;
  isOperator: true;
  platform: true;
  suspendedTenants?: SuspendedTenant[];
}

export type LoginResponse = TenantSessionResponse | SelectionRequiredResponse | PlatformSessionResponse;

export type ClassifiedLogin =
  | { kind: 'tenant'; data: TenantSessionResponse }
  | { kind: 'selection'; data: SelectionRequiredResponse }
  | { kind: 'platform'; data: PlatformSessionResponse }
  | { kind: 'invalid' };

/** Classe une réponse de connexion ; une forme inattendue est `invalid` (jamais de jeton posé à l'aveugle). */
export function classifyLogin(raw: unknown): ClassifiedLogin {
  if (typeof raw !== 'object' || raw === null) return { kind: 'invalid' };
  const r = raw as Record<string, unknown>;
  if (r.selectionRequired === true) {
    if (typeof r.selectionToken !== 'string' || !Array.isArray(r.tenants) || r.tenants.length === 0) {
      return { kind: 'invalid' };
    }
    return { kind: 'selection', data: raw as SelectionRequiredResponse };
  }
  if (typeof r.accessToken !== 'string' || r.accessToken === '') return { kind: 'invalid' };
  if (r.platform === true) return { kind: 'platform', data: raw as PlatformSessionResponse };
  if (typeof r.tenant === 'object' && r.tenant !== null) return { kind: 'tenant', data: raw as TenantSessionResponse };
  return { kind: 'invalid' };
}

/** Tenants suspendus d'une réponse (liste vide si aucun) : à annoncer à l'utilisateur (FR-064). */
export function suspendedOf(raw: { suspendedTenants?: SuspendedTenant[] } | null | undefined): SuspendedTenant[] {
  return Array.isArray(raw?.suspendedTenants) ? raw.suspendedTenants : [];
}

/** Codes d'erreur applicatifs d'authentification (`errorCode` du serveur). */
export const AUTH_ERROR_CODES = [
  'TENANT_SUSPENDED',
  'MEMBERSHIP_DISABLED',
  'ACCOUNT_DISABLED',
  'SESSION_REVOKED',
  'NO_TENANT_ACCESS',
  'TENANT_TOKEN_REQUIRED',
  'PLATFORM_TOKEN_REQUIRED',
  'TENANT_NOT_FOUND',
] as const;
export type AuthErrorCode = (typeof AUTH_ERROR_CODES)[number];

export function isAuthErrorCode(code: unknown): code is AuthErrorCode {
  return typeof code === 'string' && (AUTH_ERROR_CODES as readonly string[]).includes(code);
}

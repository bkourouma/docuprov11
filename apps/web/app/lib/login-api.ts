/**
 * Appels d'authentification multi-tenant : connexion, choix d'un tenant, console exploitant,
 * liste des tenants du compte. Les routes de session (`switch-tenant`, `open-platform`) prennent un
 * jeton EXPLICITE : jeton de sélection à l'étape de choix, jeton de tenant depuis la coque.
 */

import { API_BASE, ApiError, apiJson, apiJsonAs } from './api';
import { acceptLanguageHeader } from '../i18n/locale-header';
import { decideAfterLogin, type LoginDecision } from './login-flow';
import type { SuspendedTenant } from './tenancy-auth';

/** Un tenant du sélecteur de la coque (`GET /auth/tenants`). */
export interface AccountTenant {
  tenantId: number;
  name: string;
  slug: string;
  logoFileName: string | null;
  lastUsedAt: string | null;
  current: boolean;
}

export interface AccountTenants {
  tenants: AccountTenant[];
  multiTenant: boolean;
  suspendedTenants?: SuspendedTenant[];
}

/**
 * `POST /auth/login`. Sans jeton envoyé (route publique). Lève `ApiError` (statut, code,
 * `retryAfter`) ; une forme inattendue de réponse donne `{ kind: 'invalid' }`.
 */
export async function postLogin(username: string, password: string): Promise<LoginDecision> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...acceptLanguageHeader() },
      body: JSON.stringify({ username, password }),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) {
    const raw: unknown = await res.json().catch(() => ({}));
    const body = (typeof raw === 'object' && raw !== null ? raw : {}) as { errorCode?: unknown; code?: unknown };
    const code =
      typeof body.errorCode === 'string' ? body.errorCode : typeof body.code === 'string' ? body.code : undefined;
    throw new ApiError(res.status, { code, retryAfter: res.headers.get('Retry-After') });
  }
  return decideAfterLogin(await res.json().catch(() => null));
}

/** `POST /auth/switch-tenant` avec le jeton fourni ; la réponse a la forme d'une connexion à un tenant. */
export async function postSwitchTenant(token: string, tenantId: number): Promise<LoginDecision> {
  const raw = await apiJsonAs<unknown>(token, '/auth/switch-tenant', {
    method: 'POST',
    body: JSON.stringify({ tenantId }),
  });
  return decideAfterLogin(raw);
}

/** `POST /auth/open-platform` avec le jeton fourni ; la réponse a la forme d'une session d'exploitant. */
export async function postOpenPlatform(token: string): Promise<LoginDecision> {
  const raw = await apiJsonAs<unknown>(token, '/auth/open-platform', { method: 'POST' });
  return decideAfterLogin(raw);
}

/** `GET /auth/tenants` (jeton de tenant en place). */
export const getAccountTenants = (signal?: AbortSignal) => apiJson<AccountTenants>('/auth/tenants', { signal });

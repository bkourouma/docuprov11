/**
 * Client des routes PUBLIQUES (lien d'e-mail, avant toute session) : jamais d'en-tête
 * `Authorization` (un jeton resté dans le navigateur ne doit pas accompagner la requête), et
 * jamais de sortie de session sur un 401 (il n'y a pas de session à fermer ici).
 * L'erreur est une `ApiError` : `code` porte le `errorCode` du serveur, `message` est déjà un
 * texte d'écran.
 */
import { API_BASE, ApiError } from './api';
import { acceptLanguageHeader } from '../i18n/locale-header';

export async function publicJson<T>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: init.method ?? (init.body === undefined ? 'GET' : 'POST'),
      headers: { 'Content-Type': 'application/json', ...acceptLanguageHeader() },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) {
    const raw: unknown = await res.json().catch(() => ({}));
    const body = (typeof raw === 'object' && raw !== null ? raw : {}) as {
      message?: unknown;
      errorCode?: unknown;
      code?: unknown;
      issues?: unknown;
    };
    const code =
      typeof body.errorCode === 'string' ? body.errorCode : typeof body.code === 'string' ? body.code : undefined;
    throw new ApiError(res.status, {
      message: body.message,
      code,
      issues: Array.isArray(body.issues) ? body.issues : undefined,
      retryAfter: res.headers.get('Retry-After'),
      localized: !!res.headers.get('Content-Language'),
    });
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

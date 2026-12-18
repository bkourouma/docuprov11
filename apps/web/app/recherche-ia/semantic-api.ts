// Client d'API de la recherche IA (lot 3). Le contrat vit dans @archivage/types.
// Client local : lib/api.ts ne conserve ni le code HTTP ni l'en-tête Retry-After, or la page
// doit distinguer 403 / 429 / 503 sans jamais afficher de détail technique brut.
import type {
  GedAskResponse,
  GedSemanticSearchResponse,
} from '@archivage/types';
import { API_BASE, authHeaders } from '../lib/api';
import { handleSessionExpired, readSessionToken } from '../lib/session';
import { createTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

/** Traducteur par défaut : le texte français tel quel (appelants sans i18n et tests). */
const frT: TFunction = createTranslator('fr').t;

export type { GedAskResponse, GedSemanticSearchResponse };

export type SemanticErrorKind = 'forbidden' | 'rate_limited' | 'unavailable' | 'invalid' | 'generic';

/** Erreur typée : le message affichable est construit par la page, jamais repris de l'API. */
export class SemanticApiError extends Error {
  constructor(
    readonly kind: SemanticErrorKind,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(kind);
    this.name = 'SemanticApiError';
  }
}

function parseRetryAfter(value: string | null): number | null {
  if (!value) return null;
  const n = Number(value);
  if (Number.isFinite(n) && n > 0) return Math.ceil(n);
  const date = Date.parse(value);
  if (Number.isFinite(date)) {
    const s = Math.ceil((date - Date.now()) / 1000);
    return s > 0 ? s : null;
  }
  return null;
}

async function post<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const sentToken = readSessionToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      method: 'POST',
      signal,
      headers: { 'Content-Type': 'application/json', ...authHeaders(sentToken) },
      body: JSON.stringify(body),
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new SemanticApiError('generic');
  }
  if (res.ok) return (await res.json()) as T;
  if (res.status === 401) handleSessionExpired(sentToken);
  if (res.status === 403) throw new SemanticApiError('forbidden');
  if (res.status === 429) throw new SemanticApiError('rate_limited', parseRetryAfter(res.headers.get('Retry-After')));
  if (res.status === 503) throw new SemanticApiError('unavailable');
  if (res.status === 400) throw new SemanticApiError('invalid');
  throw new SemanticApiError('generic');
}

export const semanticApi = {
  search: (query: string, signal?: AbortSignal) =>
    post<GedSemanticSearchResponse>('/semantic-search', { query }, signal),
  ask: (question: string, signal?: AbortSignal) =>
    post<GedAskResponse>('/semantic-search/ask', { question }, signal),
};

/** Message d'erreur affichable, sans détail technique. Littéraux français = clés du dictionnaire. */
export function errorMessage(e: SemanticApiError, t: TFunction = frT): string {
  switch (e.kind) {
    case 'forbidden':
      return t('Vous n’avez pas accès à la recherche IA.');
    case 'rate_limited':
      return e.retryAfterSeconds
        ? t('Trop de demandes en peu de temps. Réessayez dans {seconds} s.', { seconds: e.retryAfterSeconds })
        : t('Trop de demandes en peu de temps. Réessayez dans quelques instants.');
    case 'unavailable':
      return t('Le service d’IA est momentanément indisponible.');
    case 'invalid':
      return t('Votre question n’a pas pu être traitée. Reformulez-la et réessayez.');
    default:
      return t('Une erreur est survenue. Réessayez dans un instant.');
  }
}

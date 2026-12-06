import { handleSessionExpired } from './session';

// Même origine : le navigateur appelle /api, Next réécrit vers l'API (voir next.config.mjs).
// En Docker, NEXT_PUBLIC_API_URL=/api est aussi posé au build (variable inlinée).
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api';

/**
 * En-tête `Authorization` du jeton courant ({} sans jeton ou hors navigateur).
 * À utiliser par tout client qui appelle `fetch` lui-même.
 */
export function authHeaders(): Record<string, string> {
  try {
    const token = typeof window !== 'undefined' ? window.localStorage.getItem('token') : null;
    return token ? { Authorization: `Bearer ${token}` } : {};
  } catch {
    return {};
  }
}

// ---------------------------------------------------------------------------
// Erreurs : un message d'écran est toujours en français, jamais « HTTP 400 »,
// jamais une route, une trace ou de l'anglais technique.
// ---------------------------------------------------------------------------

/** Phrase générique quand rien de plus précis ne peut être dit. */
export const GENERIC_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez.';

/** Panne réseau : le serveur n'a pas répondu. */
export const NETWORK_ERROR_MESSAGE = 'Le serveur est injoignable. Vérifiez votre connexion.';

const STATUS_MESSAGES = {
  400: 'Les informations envoyées sont refusées par le serveur. Corrigez-les puis réessayez.',
  401: 'Votre session a expiré. Reconnectez-vous.',
  403: 'Votre niveau d’accès ne permet pas cette action.',
  404: 'Élément introuvable ou hors de votre périmètre.',
  409: 'L’état a changé entre-temps. Actualisez puis réessayez.',
  413: 'Le fichier est trop volumineux.',
  422: 'Les informations saisies sont refusées.',
  429: 'Trop de demandes en peu de temps. Patientez quelques instants puis réessayez.',
  5: 'Le service est momentanément indisponible. Réessayez dans un instant.',
} as const;

/** Route inexistante côté serveur (message brut du routeur) : fonction absente de ce serveur. */
const ROUTE_UNAVAILABLE_MESSAGE = 'Cette fonction n’est pas disponible sur ce serveur.';

/**
 * Ce qui ne doit jamais s'afficher à l'écran : repli « HTTP nnn », route, trace, erreur réseau
 * brute, libellés anglais par défaut de NestJS (« Forbidden resource »), SQL, HTML.
 */
const TECHNICAL_TEXT =
  /\bHTTP\s?\d{3}\b|failed to fetch|networkerror|load failed|fetch failed|network request failed|\b(Route|Cannot) (GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) |\/api\b|\bat\s+\S+\s+\(|\bundefined\b|\[object |unexpected token|\bECONN|\bENOTFOUND|\bprisma\b|\bSQLSTATE\b|<html|<!doctype|internal server error|bad gateway|service unavailable|gateway time-?out|forbidden resource|unauthorized|bad request|not found|payload too large|too many requests|unprocessable entity|\bconflict\b/i;

/** Message de panne réseau d'un `fetch` (Chrome, Firefox, Safari, Node). */
const NETWORK_TEXT = /failed to fetch|networkerror|load failed|fetch failed|network request failed|\bECONN|\bENOTFOUND/i;

/** Texte vraisemblablement français (accent ou mot courant) : les messages anglais de validation sont écartés. */
const FRENCH_TEXT =
  /[àâäçéèêëîïôöùûüœ]|\b(le|la|les|un|une|des|du|de|est|sont|pas|vous|votre|vos|doit|doivent|ne|pour|cette|ce|avec|dans|sur|ou|et|impossible|invalide|obligatoire|requis|requise|introuvable|fichier|champ|aucun|aucune|trop|erreur)\b/i;

const MAX_SERVER_MESSAGE = 300;

function toMessages(raw: unknown): string[] {
  const list = Array.isArray(raw) ? raw : [raw];
  return list
    .filter((m): m is string => typeof m === 'string')
    .map((m) => m.trim())
    .filter((m) => m !== '');
}

/** Message du serveur montrable tel quel : français, court, sans rien de technique. */
function isShowable(text: string): boolean {
  return text.length <= MAX_SERVER_MESSAGE && !TECHNICAL_TEXT.test(text) && FRENCH_TEXT.test(text);
}

/** Phrase lisible : majuscule initiale, ponctuation finale. */
function sentence(text: string): string {
  const t = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?…»)]$/.test(t) ? t : `${t}.`;
}

/**
 * Message affichable pour un statut HTTP (0 = panne réseau) et le message brut du serveur.
 *
 * - 401, 413, 429 et 5xx : phrase fixe, le texte du serveur n'est jamais repris.
 * - 400, 403, 404, 409, 422 et autres 4xx : le message du serveur s'il est en français et sans
 *   détail technique (un tableau class-validator est joint, une phrase après l'autre) ; sinon
 *   la phrase du statut.
 * - Statut sans phrase connue : `fallback`, ou la phrase générique.
 *
 * @example httpErrorMessage(409, 'Ce nom est déjà utilisé.') // 'Ce nom est déjà utilisé.'
 */
export function httpErrorMessage(status: number, serverMessage?: unknown, fallback?: string): string {
  const generic = fallback ?? GENERIC_ERROR_MESSAGE;
  if (status === 0) return NETWORK_ERROR_MESSAGE;
  if (status === 401) return STATUS_MESSAGES[401];
  if (status === 413) return STATUS_MESSAGES[413];
  if (status === 429) return STATUS_MESSAGES[429];
  if (status >= 500) return STATUS_MESSAGES[5];
  const messages = toMessages(serverMessage);
  if (status === 404 && messages.some((m) => /^(Route|Cannot) [A-Z]+ /.test(m))) {
    return ROUTE_UNAVAILABLE_MESSAGE;
  }
  const showable = [...new Set(messages.filter(isShowable))];
  if (showable.length > 0) return showable.map(sentence).join(' ');
  if (status === 400 || status === 403 || status === 404 || status === 409 || status === 422) {
    return STATUS_MESSAGES[status];
  }
  return generic;
}

/** Champ concerné et message brut d'une ligne class-validator (« email must be an email »). */
function fieldErrorsOf(messages: string[]): Record<string, string[]> | undefined {
  const out: Record<string, string[]> = {};
  for (const m of messages) {
    const field = /^([A-Za-z_][\w.[\]]{0,60})\s/.exec(m)?.[1];
    if (field) (out[field] ??= []).push(m);
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Erreur d'un appel d'API. `message` est DÉJÀ un texte d'écran en français (voir
 * `httpErrorMessage`) : `message.error(e.message)` est donc sûr. Le texte brut du serveur reste
 * disponible dans `serverMessages` pour le diagnostic ou la logique (jamais pour l'affichage).
 *
 * @example throw new ApiError(409, { message: 'Ce nom est déjà utilisé.' })
 */
export class ApiError extends Error {
  /** Statut HTTP ; 0 = le serveur n'a pas répondu. */
  readonly status: number;
  /** Code applicatif du serveur (`errorCode` ou `code` texte), s'il existe. */
  readonly code?: string;
  /** Pour un 400 de validation : champ → messages bruts du serveur (rattachables à un champ de formulaire). */
  readonly fieldErrors?: Record<string, string[]>;
  /** Messages bruts du serveur, tels que reçus. */
  readonly serverMessages: string[];

  constructor(status: number, init: { message?: unknown; code?: string } = {}) {
    const serverMessages = toMessages(init.message);
    super(httpErrorMessage(status, serverMessages));
    this.name = 'ApiError';
    this.status = status;
    this.code = init.code;
    this.serverMessages = serverMessages;
    this.fieldErrors = status === 400 ? fieldErrorsOf(serverMessages) : undefined;
  }
}

function hasNumericStatus(e: unknown): e is { status: number; message?: unknown } {
  return typeof e === 'object' && e !== null && typeof (e as { status?: unknown }).status === 'number';
}

/**
 * Texte d'écran pour N'IMPORTE QUELLE erreur capturée (`catch (e)`), en français, sans « HTTP nnn »,
 * route, anglais technique ni trace. Comprend `ApiError`, les erreurs à `status` des clients de
 * module, la panne réseau (`TypeError: Failed to fetch`) et les erreurs inconnues.
 *
 * @param fallback phrase propre à l'écran, utilisée quand l'erreur ne dit rien d'exploitable.
 * @example message.error(errorMessage(e, 'Enregistrement impossible.'))
 */
export function errorMessage(e: unknown, fallback?: string): string {
  const generic = fallback ?? GENERIC_ERROR_MESSAGE;
  if (e instanceof ApiError) return httpErrorMessage(e.status, e.serverMessages, fallback);
  if (typeof e === 'string') return isShowable(e.trim()) ? sentence(e.trim()) : generic;
  const text = e instanceof Error ? e.message : hasNumericStatus(e) ? e.message : undefined;
  const raw = typeof text === 'string' ? text.trim() : '';
  if (hasNumericStatus(e)) {
    // Repli historique « HTTP 404 » d'un client de module : le statut parle, pas le texte.
    return httpErrorMessage(e.status, /^HTTP \d+$/.test(raw) ? '' : raw, fallback);
  }
  if (NETWORK_TEXT.test(raw)) return NETWORK_ERROR_MESSAGE;
  const legacy = /^HTTP (\d{3})$/.exec(raw);
  if (legacy) return httpErrorMessage(Number(legacy[1]), '', fallback);
  if (e instanceof Error && isShowable(raw)) return sentence(raw);
  return generic;
}

/** Corps d'erreur NestJS : `message` (texte ou tableau), `errorCode`/`code` texte éventuels. */
interface ErrorBody {
  message?: unknown;
  errorCode?: unknown;
  code?: unknown;
}

/**
 * Transforme une réponse non-2xx en `ApiError` (message du serveur lu, texte d'écran français).
 * Un 401 déclenche la sortie de session (`handleSessionExpired`). À utiliser par les clients qui
 * appellent `fetch` eux-mêmes : `if (!res.ok) throw await apiErrorFromResponse(res)`.
 */
export async function apiErrorFromResponse(res: Response): Promise<ApiError> {
  if (res.status === 401) handleSessionExpired();
  const raw: unknown = await res.json().catch(() => ({}));
  const body: ErrorBody = typeof raw === 'object' && raw !== null ? (raw as ErrorBody) : {};
  const code =
    typeof body.errorCode === 'string' ? body.errorCode : typeof body.code === 'string' ? body.code : undefined;
  return new ApiError(res.status, { message: body.message, code });
}

/**
 * `fetch` vers l'API avec le jeton. Rend la réponse 2xx ; sinon lève `ApiError` (réseau coupé :
 * statut 0). Une annulation (`AbortError`) est relancée telle quelle.
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...authHeaders(), ...(init?.headers ?? {}) },
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0);
  }
  if (!res.ok) throw await apiErrorFromResponse(res);
  return res;
}

export async function apiJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/** Envoie un `FormData` en POST (le navigateur pose lui-même le Content-Type et son boundary). */
export async function apiUpload<T>(path: string, form: FormData): Promise<T> {
  const res = await apiFetch(path, { method: 'POST', body: form });
  return res.json() as Promise<T>;
}

/**
 * Upload many files to a batch in small sequential chunks instead of one huge
 * multipart request — large batches (200+ scanned PDFs) otherwise overflow the
 * server's in-memory buffering and the connection is dropped ("Request aborted").
 * There is no hard cap on the total: files are sent `chunkSize` at a time, so any
 * count scales. Each request appends to the same batch; `finalize=true` on the last
 * chunk triggers the processing job. `onProgress` reports files sent for the UI bar.
 */
export async function apiUploadChunked<T>(
  path: string,
  files: File[],
  opts?: { chunkSize?: number; onProgress?: (sent: number, total: number) => void },
): Promise<T | null> {
  const chunkSize = opts?.chunkSize ?? 10;
  let last: T | null = null;
  for (let i = 0; i < files.length; i += chunkSize) {
    const slice = files.slice(i, i + chunkSize);
    const form = new FormData();
    slice.forEach((f) => form.append('files', f));
    const isLast = i + chunkSize >= files.length;
    last = await apiUpload<T>(`${path}?finalize=${isLast}`, form);
    opts?.onProgress?.(Math.min(i + chunkSize, files.length), files.length);
  }
  return last;
}

// ---------------------------------------------------------------------------
// Téléchargements authentifiés
// ---------------------------------------------------------------------------

/**
 * Récupère un binaire (export, PDF, fichier GED…) avec le jeton ; lève `ApiError` en cas d'échec.
 * Pour un POST JSON, passer `headers: { 'Content-Type': 'application/json' }` et `body`.
 *
 * @example const blob = await apiBlob('/search/export', { method: 'POST', body, headers })
 */
export async function apiBlob(path: string, init?: RequestInit): Promise<Blob> {
  const res = await apiFetch(path, init);
  return res.blob();
}

/** Délai avant de libérer l'URL objet : le navigateur doit avoir fini de lire le blob. */
const REVOKE_DELAY_MS = 60_000;

/**
 * Déclenche l'enregistrement d'un blob sous `filename` (clic sur un lien temporaire). L'URL
 * objet n'est libérée qu'après un délai : la libérer aussitôt après le clic peut interrompre le
 * téléchargement sur certains navigateurs.
 */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}

/**
 * Nom de fichier annoncé par `Content-Disposition` (filename* ou filename), ou `null`.
 *
 * @example filenameFromDisposition('attachment; filename="rapport.pdf"') // 'rapport.pdf'
 */
export function filenameFromDisposition(header: string | null | undefined): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header)?.[1];
  if (star) {
    try {
      return decodeURIComponent(star.trim());
    } catch {
      /* encodage invalide : on tente le nom simple */
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/.exec(header)?.[1];
  return plain ? plain.trim() : null;
}

/**
 * Récupère un binaire et l'enregistre : le nom annoncé par le serveur prime, sinon `fallbackName`.
 * Lève `ApiError` en cas d'échec (à montrer avec `useNotify().error`).
 *
 * @example await apiDownload('/documents/3/export', undefined, 'document.pdf')
 */
export async function apiDownload(path: string, init: RequestInit | undefined, fallbackName: string): Promise<string> {
  const res = await apiFetch(path, init);
  const name = filenameFromDisposition(res.headers.get('Content-Disposition')) ?? fallbackName;
  downloadBlob(await res.blob(), name);
  return name;
}

/**
 * Télécharge un export de référentiel (Excel/PDF) et l'enregistre ; lève `ApiError` en cas
 * d'échec, pour que l'appelant distingue un refus d'accès (403) d'une panne.
 * `exportPath` est le point d'entrée d'export (ex. `/referentials/locations/export`).
 */
export async function exportFile(exportPath: string, format: string, filename: string): Promise<void> {
  const blob = await apiBlob(`${exportPath}?format=${encodeURIComponent(format)}`);
  downloadBlob(blob, `${filename}.${format}`);
}

/**
 * Download an export blob (Excel/PDF/…) and trigger a "Save as".
 * `exportPath` is the export endpoint (e.g. `/referentials/locations/export`).
 * Returns false on failure so the caller can surface a toast. Pour distinguer l'échec, voir
 * `exportFile`.
 */
export async function downloadExport(
  exportPath: string,
  format: string,
  filename: string,
): Promise<boolean> {
  try {
    await exportFile(exportPath, format, filename);
    return true;
  } catch {
    return false;
  }
}

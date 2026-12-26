import { acceptLanguageHeader } from '../i18n/locale-header';
import { getTranslator } from '../i18n/translate';
import type { TFunction, TnFunction } from '../i18n/types';
import { handleSessionExpired, readSessionToken, type SessionReason } from './session';

/**
 * Traducteur français par défaut des fonctions de ce module : le paramètre facultatif `t` des
 * fonctions qui produisent un texte visible vaut ce traducteur (appelants existants et tests
 * restent en français). Un composant passe le `t` de `useT()`.
 */
const frT: TFunction = getTranslator('fr').t;
const frTn: TnFunction = getTranslator('fr').tn;

// Même origine : le navigateur appelle /api, Next réécrit vers l'API (voir next.config.mjs).
// En Docker, NEXT_PUBLIC_API_URL=/api est aussi posé au build (variable inlinée).
export const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api';

/**
 * En-têtes communs : `Authorization` (absent sans jeton) et `Accept-Language` (langue courante,
 * même sans jeton pour que les erreurs de connexion soient traduites). Hors navigateur : `{}` sans
 * jeton, comme avant. Sans argument : le jeton courant.
 *
 * Un client qui appelle `fetch` lui-même et traite le 401 lit le jeton UNE fois, puis le passe
 * ici et à `apiErrorFromResponse` (ou `handleSessionExpired`) : la sortie de session ne vaut que
 * pour la session qui a émis la requête.
 *
 * @example
 * const sentToken = readSessionToken();
 * const res = await fetch(url, { headers: authHeaders(sentToken) });
 * if (!res.ok) throw await apiErrorFromResponse(res, sentToken);
 */
export function authHeaders(token: string | null = readSessionToken()): Record<string, string> {
  return { ...acceptLanguageHeader(), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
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

/** Message traduit par le serveur (dictionnaire) : seule la longueur est encore bornée. */
function isShort(text: string): boolean {
  return text.length <= MAX_SERVER_MESSAGE;
}

/*
 * Préfixe « champ: » (ou « (root): ») des messages de validation : nom technique, jamais affiché.
 * Dans le doute le chemin reste visible : mieux vaut cela qu'une phrase coupée. Aucune espace devant
 * les deux-points (en français, une phrase en met une).
 */
/** Reçu SEUL, un message est une phrase : seul « (root) », sans équivoque, en est retiré. */
const ROOT_PREFIX = /^\(root\): (?=\S)/;
const WORD = '[\\p{L}\\p{M}\\p{N}_’\'-]+';
/**
 * Dans une LISTE de messages (validation) : chemin technique, accentué, à tiret ou commençant par un
 * chiffre ; libellé à espaces seulement derrière un chemin et commençant par une majuscule
 * (« metadata.Date de signature »). La racine commence par une minuscule ou un chiffre : une phrase
 * française, anglaise, espagnole ou arabe n'est pas prise.
 */
const LISTED_PATH_PREFIX = new RegExp(
  `^(?=[^:]{1,80}: )(?:\\(root\\)|[\\p{Ll}\\p{N}_][\\p{L}\\p{M}\\p{N}_-]*(?:\\.(?:\\p{Lu}[\\p{L}\\p{M}\\p{N}_’'-]*(?: ${WORD}){0,5}|${WORD}))*): (?=\\S)`,
  'u',
);

/** Message de validation sans le nom technique du champ (le détail reste dans `serverMessages`). */
export function stripFieldPath(message: string, inList = true): string {
  return message.replace(inList ? LISTED_PATH_PREFIX : ROOT_PREFIX, '');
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
 *   détail technique (les messages d'un tableau sont joints par « ; ») ; sinon la phrase du statut.
 * - Statut sans phrase connue : `fallback`, ou la phrase générique.
 *
 * `fallback` est déjà traduit par l'appelant ; `t` (facultatif, défaut français) traduit les
 * phrases de statut et les messages produits par le client. `localized` : le serveur a annoncé
 * (`Content-Language`) des messages déjà dans la langue de l'utilisateur, repris tels quels.
 *
 * @example httpErrorMessage(409, 'Ce nom est déjà utilisé.') // 'Ce nom est déjà utilisé.'
 */
export function httpErrorMessage(
  status: number,
  serverMessage?: unknown,
  fallback?: string,
  t: TFunction = frT,
  localized = false,
): string {
  const generic = fallback ?? t(GENERIC_ERROR_MESSAGE);
  if (status === 0) return t(NETWORK_ERROR_MESSAGE);
  if (status === 401) return t(STATUS_MESSAGES[401]);
  if (status === 413) return t(STATUS_MESSAGES[413]);
  if (status === 429) return t(STATUS_MESSAGES[429]);
  if (status >= 500) return t(STATUS_MESSAGES[5]);
  const received = toMessages(serverMessage);
  const messages =
    status === 400 ? received.map((m) => stripFieldPath(m, Array.isArray(serverMessage))) : received;
  if (status === 404 && messages.some((m) => /^(Route|Cannot) [A-Z]+ /.test(m))) {
    return t(ROUTE_UNAVAILABLE_MESSAGE);
  }
  const showable = [...new Set(messages.filter(localized ? isShort : isShowable))];
  // `t` ne change que les phrases connues du dictionnaire (messages produits par le client) ;
  // un message français brut du serveur, absent du dictionnaire, reste tel quel.
  if (showable.length > 0) {
    // Le point final n'est gardé que sur le dernier message.
    return showable
      .map((m) => t(sentence(m)))
      .map((m, i) => (i < showable.length - 1 ? m.replace(/[.。]$/, '') : m))
      .join(t(' ; '));
  }
  if (status === 400 || status === 403 || status === 404 || status === 409 || status === 422) {
    return t(STATUS_MESSAGES[status]);
  }
  return generic;
}

// ---------------------------------------------------------------------------
// Délai d'attente d'un 429 (`Retry-After`) et messages de l'écran de connexion
// ---------------------------------------------------------------------------

/** Au-delà d'un jour, un délai annoncé n'est pas crédible : il est ignoré. */
const MAX_RETRY_AFTER_SECONDS = 86_400;

/**
 * Délai annoncé par l'en-tête `Retry-After`, en secondes entières (1 à 86 400) : un nombre de
 * secondes ou une date HTTP. `null` si l'en-tête est absent, invalide, passé ou démesuré.
 *
 * @example retryAfterSeconds('120') // 120
 */
export function retryAfterSeconds(header: string | null | undefined, now: number = Date.now()): number | null {
  const value = typeof header === 'string' ? header.trim() : '';
  if (value === '') return null;
  let seconds: number;
  if (/^\d{1,9}$/.test(value)) {
    seconds = Number(value);
  } else {
    const date = Date.parse(value);
    if (!Number.isFinite(date)) return null;
    seconds = Math.ceil((date - now) / 1000);
  }
  return seconds >= 1 && seconds <= MAX_RETRY_AFTER_SECONDS ? seconds : null;
}

/**
 * Délai lisible, arrondi à l'unité supérieure : on n'invite jamais à réessayer trop tôt.
 *
 * @param t traducteur facultatif (défaut : français) ; `tn` : pluriel de la langue (défaut : français).
 * @example waitText(45) // '45 secondes'
 * @example waitText(61) // '2 minutes'
 */
export function waitText(seconds: number, _t: TFunction = frT, tn: TnFunction = frTn): string {
  const s = Math.max(1, Math.ceil(seconds));
  if (s < 60) return tn(s, '1 seconde', '{count} secondes');
  const minutes = Math.ceil(s / 60);
  if (minutes < 60) return tn(minutes, '1 minute', '{count} minutes');
  const hours = Math.ceil(minutes / 60);
  return tn(hours, '1 heure', '{count} heures');
}

/** Identifiants refusés (401 de la connexion) : inconnus, faux ou compte désactivé, sans distinction. */
export const LOGIN_REFUSED_MESSAGE =
  'Identifiants invalides — vérifiez votre nom d’utilisateur et votre mot de passe.';

/** Champ vide ou blanc (400 de la connexion). */
export const LOGIN_INCOMPLETE_MESSAGE = 'Saisissez votre nom d’utilisateur et votre mot de passe.';

/** Panne ou serveur injoignable pendant la connexion. */
export const LOGIN_UNAVAILABLE_MESSAGE = 'Le service ne répond pas. Réessayez dans un instant.';

/**
 * Message de l'écran de connexion pour une réponse non-2xx de `POST /auth/login` (statut 0 : le
 * serveur n'a pas répondu). Sur cet écran, un 401 signifie « identifiants refusés » et non
 * « session expirée » ; un 429 signifie « trop d'essais » et annonce le délai de `Retry-After`
 * quand le serveur le donne. Aucun texte du serveur n'est repris.
 *
 * @param retryAfter valeur brute de l'en-tête `Retry-After` de la réponse.
 * @param t traducteur facultatif (défaut : français).
 * @example loginErrorMessage(429, '120') // 'Trop d’essais. Réessayez dans 2 minutes.'
 */
export function loginErrorMessage(
  status: number,
  retryAfter?: string | null,
  now: number = Date.now(),
  t: TFunction = frT,
  tn: TnFunction = frTn,
): string {
  if (status === 401) return t(LOGIN_REFUSED_MESSAGE);
  if (status === 400) return t(LOGIN_INCOMPLETE_MESSAGE);
  if (status === 429) {
    const seconds = retryAfterSeconds(retryAfter, now);
    return seconds === null
      ? t('Trop d’essais. Patientez quelques minutes puis réessayez.')
      : t('Trop d’essais. Réessayez dans {delai}.', { delai: waitText(seconds, t, tn) });
  }
  return t(LOGIN_UNAVAILABLE_MESSAGE);
}

/** Champ concerné et message brut d'une ligne class-validator (« email must be an email »). */
function fieldErrorsOf(messages: string[]): Record<string, string[]> | undefined {
  const out: Record<string, string[]> = {};
  for (const m of messages) {
    // « email must be an email » (class-validator) ou « email: … » (validation par schéma).
    const field = /^([A-Za-z_][\w.[\]]{0,60}):?\s/.exec(m)?.[1];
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
  /** Le serveur a envoyé une LISTE (validation) et non une phrase seule. */
  private readonly listed: boolean;
  /** `issues` additifs d'un refus 4xx (ex. cause exacte d'un refus d'ouverture de tenant), tels que reçus. */
  readonly issues?: unknown[];
  /** En-tête `Retry-After` brut d'un 429, s'il existe. */
  readonly retryAfter?: string | null;
  /** Les messages du serveur sont déjà dans la langue de l'utilisateur. */
  readonly localized: boolean;

  /** Les messages du serveur sous leur forme reçue : liste, ou phrase seule. */
  get received(): string[] | string {
    return this.listed ? this.serverMessages : (this.serverMessages[0] ?? '');
  }

  constructor(
    status: number,
    init: {
      message?: unknown;
      code?: string;
      issues?: unknown[];
      retryAfter?: string | null;
      localized?: boolean;
    } = {},
  ) {
    const serverMessages = toMessages(init.message);
    super(httpErrorMessage(status, init.message, undefined, frT, init.localized === true));
    this.listed = Array.isArray(init.message);
    this.localized = init.localized === true;
    this.name = 'ApiError';
    this.status = status;
    this.code = init.code;
    this.serverMessages = serverMessages;
    this.issues = Array.isArray(init.issues) ? init.issues : undefined;
    this.retryAfter = init.retryAfter ?? undefined;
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
 * @param fallback phrase propre à l'écran (déjà traduite par l'appelant), utilisée quand l'erreur
 *   ne dit rien d'exploitable.
 * @param t traducteur facultatif (défaut : français) : un `Error` français construit par le client
 *   est reconnu tel quel puis traduit à l'affichage ; un message brut du serveur reste inchangé.
 * @example message.error(errorMessage(e, t('Enregistrement impossible.'), t))
 */
export function errorMessage(e: unknown, fallback?: string, t: TFunction = frT): string {
  const generic = fallback ?? t(GENERIC_ERROR_MESSAGE);
  if (e instanceof ApiError) return httpErrorMessage(e.status, e.received, fallback, t, e.localized);
  if (typeof e === 'string') return isShowable(e.trim()) ? t(sentence(e.trim())) : generic;
  const text = e instanceof Error ? e.message : hasNumericStatus(e) ? e.message : undefined;
  const raw = typeof text === 'string' ? text.trim() : '';
  if (hasNumericStatus(e)) {
    // Repli historique « HTTP 404 » d'un client de module : le statut parle, pas le texte.
    return httpErrorMessage(e.status, /^HTTP \d+$/.test(raw) ? '' : raw, fallback, t);
  }
  if (NETWORK_TEXT.test(raw)) return t(NETWORK_ERROR_MESSAGE);
  const legacy = /^HTTP (\d{3})$/.exec(raw);
  if (legacy) return httpErrorMessage(Number(legacy[1]), '', fallback, t);
  if (e instanceof Error && isShowable(raw)) return t(sentence(raw));
  return generic;
}

/** Corps d'erreur NestJS : `message` (texte ou tableau), `errorCode`/`code` texte éventuels. */
interface ErrorBody {
  message?: unknown;
  errorCode?: unknown;
  code?: unknown;
  issues?: unknown;
}

/**
 * Motif de sortie de session déduit d'un refus (`status` + `errorCode`), ou `undefined` s'il n'y a
 * pas de motif précis (401 sans code : session expirée).
 *
 * - 401 SESSION_REVOKED / ACCOUNT_DISABLED : la session n'existe plus côté serveur ;
 * - 403 TENANT_SUSPENDED / MEMBERSHIP_DISABLED : l'organisation courante est suspendue ou l'accès
 *   désactivé EN COURS de session. Sur un appel qui vise une AUTRE organisation (changement de
 *   tenant, `targetScoped`), ces deux codes décrivent la cible et ne ferment pas la session.
 */
export function sessionReasonFor(
  status: number,
  code: string | undefined,
  targetScoped = false,
): SessionReason | undefined {
  if (status === 401) {
    if (code === 'SESSION_REVOKED') return 'revoked';
    if (code === 'ACCOUNT_DISABLED') return 'disabled';
    return undefined;
  }
  if (status === 403 && !targetScoped) {
    if (code === 'TENANT_SUSPENDED') return 'suspended';
    if (code === 'MEMBERSHIP_DISABLED') return 'membership';
  }
  return undefined;
}

/**
 * Transforme une réponse non-2xx en `ApiError` (message du serveur lu, texte d'écran français).
 * Un 401 déclenche la sortie de session (`handleSessionExpired`), si la session en place est
 * encore celle de l'envoi ; un 403 TENANT_SUSPENDED / MEMBERSHIP_DISABLED en cours de session
 * aussi (voir `sessionReasonFor`), avec le motif correspondant. À utiliser par les clients qui
 * appellent `fetch` eux-mêmes : `if (!res.ok) throw await apiErrorFromResponse(res, sentToken)`.
 *
 * @param sentToken jeton avec lequel la requête est partie (`readSessionToken()` lu avant l'envoi).
 * @param opts.targetScoped l'appel vise une autre organisation que la session courante.
 */
export async function apiErrorFromResponse(
  res: Response,
  sentToken: string | null,
  opts: { targetScoped?: boolean } = {},
): Promise<ApiError> {
  const raw: unknown = await res.json().catch(() => ({}));
  const body: ErrorBody = typeof raw === 'object' && raw !== null ? (raw as ErrorBody) : {};
  const code =
    typeof body.errorCode === 'string' ? body.errorCode : typeof body.code === 'string' ? body.code : undefined;
  const reason = sessionReasonFor(res.status, code, opts.targetScoped === true);
  if (res.status === 401 || reason) handleSessionExpired(sentToken, reason);
  return new ApiError(res.status, {
    message: body.message,
    code,
    issues: Array.isArray(body.issues) ? body.issues : undefined,
    retryAfter: res.headers?.get?.('Retry-After') ?? null,
    localized: !!res.headers?.get?.('Content-Language'),
  });
}

/**
 * `fetch` vers l'API avec le jeton. Rend la réponse 2xx ; sinon lève `ApiError` (réseau coupé :
 * statut 0). Une annulation (`AbortError`) est relancée telle quelle.
 */
export async function apiFetch(path: string, init?: RequestInit): Promise<Response> {
  // Jeton d'envoi : un 401 reçu plus tard ne fermera que cette session-là.
  const sentToken = readSessionToken();
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { ...authHeaders(sentToken), ...(init?.headers ?? {}) },
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') throw e;
    throw new ApiError(0);
  }
  if (!res.ok) throw await apiErrorFromResponse(res, sentToken);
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

/**
 * Appel JSON avec un jeton EXPLICITE (jeton de sélection, ou jeton de tenant pour viser une autre
 * organisation) et sans lecture du jeton de session. Un 401 ne ferme la session que si `token` est
 * encore le jeton en place ; les refus 403 TENANT_SUSPENDED / MEMBERSHIP_DISABLED décrivent la
 * cible et ne ferment rien. Réseau coupé : `ApiError` de statut 0.
 */
export async function apiJsonAs<T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${API_BASE}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...authHeaders(token), ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError(0);
  }
  if (!res.ok) throw await apiErrorFromResponse(res, token, { targetScoped: true });
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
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

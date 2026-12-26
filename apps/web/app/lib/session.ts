/**
 * Session : point UNIQUE de sortie vers l'écran de connexion.
 *
 * Avant ce module, la même logique (purge du jeton, rechargement vers /login) était copiée dans
 * huit clients d'API et perdait la page d'origine. Tout client qui reçoit un 401 appelle
 * `handleSessionExpired(jetonDEnvoi)` ; l'écran de connexion lit `?next=` et `?expired=1` pour
 * dire pourquoi on est revenu et pour ramener l'utilisateur où il était.
 *
 * Un client lit le jeton UNE fois avant d'envoyer (`readSessionToken()`), l'utilise pour
 * l'en-tête `Authorization`, puis le rend à `handleSessionExpired` si la réponse est un 401 :
 * la sortie de session ne vaut que pour la session qui a émis la requête.
 *
 * Module sans dépendance (ni React ni Next) : utilisable dans les tests Node comme dans le
 * navigateur.
 */

import { purgeTenantScopedState } from './tenant-session';

/** Chemin de l'écran de connexion. */
export const LOGIN_PATH = '/login';

/** Clé du jeton de session dans `localStorage`. */
const TOKEN_KEY = 'token';

/**
 * Motif de la dernière sortie de session, gardé dans l'onglet : si la page est rechargée avant que
 * l'écran de connexion ne s'affiche, il est rendu quand même. Purgé à la session suivante.
 */
const CLOSED_REASON_KEY = 'da-session-closed-reason';

function readClosedReason(): SessionReason | null {
  try {
    const value = window.sessionStorage.getItem(CLOSED_REASON_KEY);
    return isSessionReason(value) ? value : null;
  } catch {
    return null;
  }
}

function keepClosedReason(reason: SessionReason): void {
  try {
    window.sessionStorage.setItem(CLOSED_REASON_KEY, reason);
  } catch {
    /* stockage indisponible : le motif reste porté par l'adresse */
  }
}

/**
 * Jeton de session en place, ou `null` (aucun jeton, hors navigateur, stockage indisponible).
 * À lire juste avant d'envoyer une requête : c'est le « jeton d'envoi » attendu par
 * `handleSessionExpired`.
 */
export function readSessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

/** Destination après connexion quand aucun `next` valide n'est fourni. */
export const DEFAULT_AFTER_LOGIN = '/';

const MAX_NEXT_LENGTH = 2048;

/**
 * Valide un chemin de retour (`?next=`) : n'accepte qu'un chemin INTERNE de l'application.
 * Refuse tout ce qui pourrait mener hors du site (redirection ouverte) : `//hote`, `https://hote`,
 * `/\hote`, `javascript:…`, caractères de contrôle (un navigateur retire tabulation et saut de
 * ligne d'une URL : `/\t/hote` deviendrait `//hote`), ainsi que l'écran de connexion lui-même
 * (boucle).
 *
 * @returns le chemin (avec sa requête et son ancre) ou `null` s'il est refusé.
 * @example safeNextPath('/courriers/suivi?page=2') // '/courriers/suivi?page=2'
 */
export function safeNextPath(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (value === '' || value.length > MAX_NEXT_LENGTH) return null;
  // Caractères de contrôle et antislash : refusés d'emblée (voir ci-dessus).
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f\\]/.test(value)) return null;
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  const path = value.split(/[?#]/, 1)[0] ?? '';
  if (path === LOGIN_PATH || path.startsWith(`${LOGIN_PATH}/`)) return null;
  return value;
}

/**
 * Raisons de retour à l'écran de connexion (liste blanche). Absente, la raison est « session
 * expirée » ; une valeur inconnue dans l'adresse est ignorée.
 * - `revoked` : session fermée côté serveur ; `disabled` : compte désactivé ;
 * - `suspended` : organisation suspendue ; `membership` : accès à l'organisation désactivé.
 */
export const SESSION_REASONS = ['revoked', 'disabled', 'suspended', 'membership'] as const;
export type SessionReason = (typeof SESSION_REASONS)[number];

export function isSessionReason(value: unknown): value is SessionReason {
  return typeof value === 'string' && (SESSION_REASONS as readonly string[]).includes(value);
}

/**
 * Adresse de l'écran de connexion, avec la page à retrouver après connexion.
 * `next` est validé par `safeNextPath` : un chemin refusé est simplement omis. `reason` (liste
 * blanche) précise pourquoi la session est close.
 *
 * @example loginUrl({ next: '/search?q=a', expired: true }) // '/login?next=%2Fsearch%3Fq%3Da&expired=1'
 */
export function loginUrl(
  opts: { next?: string | null; expired?: boolean; reason?: SessionReason | null } = {},
): string {
  const params: string[] = [];
  const next = safeNextPath(opts.next);
  if (next) params.push(`next=${encodeURIComponent(next)}`);
  if (opts.expired) params.push('expired=1');
  if (isSessionReason(opts.reason)) params.push(`reason=${opts.reason}`);
  return params.length > 0 ? `${LOGIN_PATH}?${params.join('&')}` : LOGIN_PATH;
}

/** Paramètres lus sur l'écran de connexion. */
export interface LoginParams {
  /** Chemin de retour validé, ou `null`. */
  next: string | null;
  /** La session a expiré (`expired=1`) : l'écran doit le dire. */
  expired: boolean;
}

/**
 * Lit `?next=` et `?expired=1` dans une chaîne de requête (`window.location.search`).
 *
 * @example parseLoginParams('?next=%2Fsearch&expired=1') // { next: '/search', expired: true }
 */
export function parseLoginParams(search: string): LoginParams {
  const params = new URLSearchParams(search);
  return { next: safeNextPath(params.get('next')), expired: params.get('expired') === '1' };
}

/** Raison de retour lue dans `?reason=` (liste blanche), ou `null`. */
export function parseLoginReason(search: string): SessionReason | null {
  const value = new URLSearchParams(search).get('reason');
  return isSessionReason(value) ? value : null;
}

/**
 * Où aller une fois connecté : le `next` validé de la requête, sinon l'accueil (`/`).
 *
 * @example postLoginPath('?next=%2F%2Fevil.example') // '/'
 */
export function postLoginPath(search: string): string {
  return parseLoginParams(search).next ?? DEFAULT_AFTER_LOGIN;
}

/** Chemin courant (chemin + requête + ancre), ou `null` hors navigateur. */
function currentPath(): string | null {
  if (typeof window === 'undefined') return null;
  const { pathname, search, hash } = window.location;
  return `${pathname}${search ?? ''}${hash ?? ''}`;
}

/**
 * Session expirée ou invalide (401) : efface le jeton puis recharge vers
 * `/login?next=<page courante>&expired=1`. Idempotent : sur l'écran de connexion, ne fait
 * rien de plus que purger le jeton.
 *
 * `sentToken` est le jeton avec lequel la requête refusée est PARTIE (`readSessionToken()` lu
 * avant l'envoi ; `null` si elle est partie sans jeton). S'il n'est plus celui en place, la
 * session a changé pendant le trajet de la requête (déconnexion, connexion d'une autre personne,
 * ici ou dans un autre onglet) : ce 401 répond à une session qui n'existe plus, il ne retire
 * rien et ne redirige pas.
 *
 * `reason` (facultatif, liste blanche) précise le motif à l'écran de connexion.
 *
 * @returns `true` si la session en place a été close, `false` si le 401 a été ignoré.
 */
export function handleSessionExpired(sentToken: string | null, reason?: SessionReason): boolean {
  if (typeof window === 'undefined') return false;
  if (readSessionToken() !== sentToken) return false;
  try {
    window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* stockage indisponible */
  }
  // Un appel parti sans jeton ne sait rien du motif : celui déjà noté reste.
  const kept = reason ?? (sentToken === null ? readClosedReason() : null);
  // Session close : plus rien d'un tenant ne reste dans le navigateur (reconnexion = état neuf).
  purgeTenantScopedState();
  if (kept) keepClosedReason(kept);
  const { pathname } = window.location;
  if (pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`)) return true;
  try {
    // Plusieurs requêtes en vol peuvent échouer ensemble : la première ferme la session, les
    // suivantes voient un jeton absent et s'arrêtent plus haut.
    window.location.href = loginUrl({ next: currentPath(), expired: true, reason: kept });
  } catch {
    /* navigation indisponible */
  }
  return true;
}

/**
 * Adresse de connexion pour un visiteur SANS jeton (première visite, pas une expiration) :
 * garde la page demandée, sans avis « session expirée ». Si la session de cet onglet vient d'être
 * fermée pour un motif précis, l'adresse le porte encore.
 *
 * @example loginUrlForCurrentPage() // '/login?next=%2Fcourriers%2Fsuivi'
 */
export function loginUrlForCurrentPage(): string {
  const reason = typeof window === 'undefined' ? null : readClosedReason();
  return loginUrl({ next: currentPath(), expired: reason !== null, reason });
}

import { ApiError } from '../lib/api';

/**
 * Un échec de `/auth/me` dû à une session expirée (401). Les clients d'API redirigent déjà vers
 * l'écran de connexion : l'écran d'attente reste affiché le temps de cette redirection.
 */
export function isSessionExpired(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

/**
 * Faut-il demander `/auth/me` AU PREMIER PLAN (écran d'attente, puis échec plein écran avec
 * « Réessayer ») ? Seulement si l'on n'est pas sur l'écran de connexion, qu'un jeton existe et que
 * l'identité est inconnue : premier chargement, après connexion, ou clic sur « Réessayer ».
 */
export function needsMe(state: { isLogin: boolean; hasToken: boolean; hasMe: boolean }): boolean {
  return !state.isLogin && state.hasToken && !state.hasMe;
}

/**
 * Faut-il rafraîchir `/auth/me` EN ARRIÈRE-PLAN (à chaque changement de route) ? Quand l'identité
 * est déjà connue : droits et menus suivent la session sans squelette ni clignotement, et un
 * échec reste silencieux (le 401 est traité par les clients d'API).
 */
export function shouldRefreshMe(state: {
  isLogin: boolean;
  hasToken: boolean;
  hasMe: boolean;
}): boolean {
  return !state.isLogin && state.hasToken && state.hasMe;
}

/** Deux réponses de `/auth/me` identiques : on garde l'ancienne (pas de rendu inutile). */
export function sameMe(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Session vue par l'onglet : le jeton courant et sa GÉNÉRATION. La génération augmente à chaque
 * déconnexion et à chaque changement de jeton observé (connexion, expiration, autre onglet) ;
 * une lecture de `/auth/me` est estampillée de la session de son départ (`MeStamp`).
 */
export interface AuthSession {
  token: string | null;
  generation: number;
}

/** Estampille d'une lecture de `/auth/me` : la session au moment de l'envoi. */
export type MeStamp = AuthSession;

/**
 * Session après lecture du jeton : inchangée si le jeton est le même, génération suivante sinon.
 *
 * @example observeToken({ token: 'A', generation: 3 }, 'B') // { token: 'B', generation: 4 }
 */
export function observeToken(session: AuthSession, token: string | null): AuthSession {
  return token === session.token ? session : { token, generation: session.generation + 1 };
}

/**
 * Session après une déconnexion : plus de jeton, génération suivante — même si l'utilisateur se
 * reconnecte ensuite avec un jeton identique, les lectures parties avant la déconnexion restent
 * périmées.
 */
export function endSession(session: AuthSession): AuthSession {
  return { token: null, generation: session.generation + 1 };
}

/**
 * Une réponse de `/auth/me` (au premier plan ou en arrière-plan, succès ou échec) peut-elle encore
 * agir sur l'écran ? Seulement si la session est celle de l'envoi : même génération (aucune
 * déconnexion ni changement de jeton entre-temps) et même jeton, toujours présent. Sans cette
 * garde, une réponse partie avant une déconnexion remettrait l'identité de l'ancien utilisateur,
 * que la connexion suivante garderait (poste partagé).
 */
export function acceptMeResponse(stamp: MeStamp, now: AuthSession): boolean {
  return (
    stamp.token !== null &&
    now.token === stamp.token &&
    now.generation === stamp.generation
  );
}

/**
 * Suite à donner à une réponse de `/auth/me` (succès ou échec) :
 * - `apply` : la session est celle de l'envoi, la réponse s'applique ;
 * - `ignore` : lecture abandonnée (effet nettoyé), ou plus de jeton (déconnexion, session
 *   expirée : la navigation vers la connexion est déjà en cours) ;
 * - `reread` : le jeton a changé pendant la lecture (autre utilisateur, autre onglet) : la réponse
 *   est jetée et l'identité relue AVEC LE NOUVEAU JETON — sauf si l'identité affichée a déjà été
 *   lue dans la session courante (`ignore`).
 *
 * `identityGeneration` : génération de la session où l'identité affichée a été lue (`null` : aucune).
 */
export type MeResponseFate = 'apply' | 'ignore' | 'reread';

export function meResponseFate(
  stamp: MeStamp,
  now: AuthSession,
  opts: { cancelled: boolean; identityGeneration: number | null },
): MeResponseFate {
  if (opts.cancelled) return 'ignore';
  if (acceptMeResponse(stamp, now)) return 'apply';
  if (now.token === null) return 'ignore';
  return opts.identityGeneration === now.generation ? 'ignore' : 'reread';
}

/**
 * Identité affichée périmée : elle a été lue dans une autre session que la session courante
 * (jeton changé, par exemple depuis un autre onglet). Elle doit être relue au premier plan, pas
 * gardée en attendant un rafraîchissement.
 */
export function identityIsStale(state: {
  hasMe: boolean;
  identityGeneration: number | null;
  generation: number;
}): boolean {
  return state.hasMe && state.identityGeneration !== state.generation;
}

/**
 * Identité après un rafraîchissement d'arrière-plan : un rafraîchissement ne CRÉE jamais
 * d'identité (s'il n'y en a plus, c'est qu'on s'est déconnecté), il remplace celle qui est
 * affichée, ou la garde si la réponse est identique.
 */
export function applyRefreshedMe<T>(prev: T | null, data: T): T | null {
  if (prev == null) return prev;
  return sameMe(prev, data) ? prev : data;
}

/** Lecture annulée (`AbortController`) : ni erreur à montrer, ni identité à poser. */
export function isAbortError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AbortError'
  );
}

/**
 * Pages publiques ouvertes depuis un lien d'e-mail ou avant toute session : elles s'affichent
 * nues (sans coque ni lecture de l'identité) et ne redirigent jamais une session déjà ouverte.
 * Borne au segment : `/reset-password-x` n'en fait pas partie.
 */
export const PUBLIC_PATHS = ['/accept-invitation', '/reset-password', '/confirm-email'] as const;

export function isPublicPath(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

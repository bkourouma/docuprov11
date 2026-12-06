/**
 * Session : point UNIQUE de sortie vers l'écran de connexion.
 *
 * Avant ce module, la même logique (purge du jeton, rechargement vers /login) était copiée dans
 * huit clients d'API et perdait la page d'origine. Tout client qui reçoit un 401 appelle
 * `handleSessionExpired()` ; l'écran de connexion lit `?next=` et `?expired=1` pour dire
 * pourquoi on est revenu et pour ramener l'utilisateur où il était.
 *
 * Module sans dépendance (ni React ni Next) : utilisable dans les tests Node comme dans le
 * navigateur.
 */

/** Chemin de l'écran de connexion. */
export const LOGIN_PATH = '/login';

/** Destination après connexion quand aucun `next` valide n'est fourni. */
export const DEFAULT_AFTER_LOGIN = '/dashboards';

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
 * Adresse de l'écran de connexion, avec la page à retrouver après connexion.
 * `next` est validé par `safeNextPath` : un chemin refusé est simplement omis.
 *
 * @example loginUrl({ next: '/search?q=a', expired: true }) // '/login?next=%2Fsearch%3Fq%3Da&expired=1'
 */
export function loginUrl(opts: { next?: string | null; expired?: boolean } = {}): string {
  const params: string[] = [];
  const next = safeNextPath(opts.next);
  if (next) params.push(`next=${encodeURIComponent(next)}`);
  if (opts.expired) params.push('expired=1');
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

/**
 * Où aller une fois connecté : le `next` validé de la requête, sinon `/dashboards`.
 *
 * @example postLoginPath('?next=%2F%2Fevil.example') // '/dashboards'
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
 */
export function handleSessionExpired(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem('token');
  } catch {
    /* stockage indisponible */
  }
  const { pathname } = window.location;
  if (pathname === LOGIN_PATH || pathname.startsWith(`${LOGIN_PATH}/`)) return;
  try {
    // Plusieurs requêtes en vol peuvent échouer ensemble : affecter deux fois la même adresse
    // est sans effet (une seule navigation).
    window.location.href = loginUrl({ next: currentPath(), expired: true });
  } catch {
    /* navigation indisponible */
  }
}

/**
 * Adresse de connexion pour un visiteur SANS jeton (première visite, pas une expiration) :
 * garde la page demandée, sans avis « session expirée ».
 *
 * @example loginUrlForCurrentPage() // '/login?next=%2Fcourriers%2Fsuivi'
 */
export function loginUrlForCurrentPage(): string {
  return loginUrl({ next: currentPath() });
}

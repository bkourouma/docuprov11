/**
 * Langue courante côté navigateur, transmise à l'API (en-tête `Accept-Language`) et enregistrée
 * dans le profil de l'utilisateur connecté. Module PUR (ni React ni Next, aucun import de
 * `lib/api`) : testable sous Node et sans cycle avec le client d'API.
 */
import { DEFAULT_LOCALE, LOCALE_COOKIE, normalizeLocale, type Locale } from './config';

/**
 * Langue portée par une chaîne de cookies (`document.cookie`). Valeur absente, invalide ou mal
 * encodée : repli sur le français.
 */
export function readLocaleCookie(cookieString: string): Locale {
  for (const part of cookieString.split(';')) {
    const eq = part.indexOf('=');
    if (eq < 0) continue;
    if (part.slice(0, eq).trim() !== LOCALE_COOKIE) continue;
    const raw = part.slice(eq + 1).trim();
    try {
      return normalizeLocale(decodeURIComponent(raw));
    } catch {
      return DEFAULT_LOCALE;
    }
  }
  return DEFAULT_LOCALE;
}

/**
 * En-tête `Accept-Language` de la langue courante. `{}` hors navigateur (tests Node, rendu
 * serveur) : le comportement y reste inchangé.
 */
export function acceptLanguageHeader(): Record<string, string> {
  if (typeof document === 'undefined') return {};
  return { 'Accept-Language': readLocaleCookie(document.cookie) };
}

/** Dépendances de `persistLocale` (injectables pour les tests). */
export interface PersistLocaleDeps {
  /** Jeton de session courant, ou `null` si personne n'est connecté. */
  readToken: () => string | null;
  /** Envoie la langue au profil (PATCH /auth/profile/locale). */
  send: (locale: Locale) => Promise<unknown>;
}

/**
 * Enregistre la langue dans le profil de l'utilisateur connecté. Non bloquant et SILENCIEUX :
 * aucun appel sans jeton, et tout échec (réseau, session expirée, API ancienne) est ignoré.
 * À appeler APRÈS l'écriture du cookie, pour que la requête parte déjà dans la nouvelle langue.
 */
export function persistLocale(next: Locale, deps: PersistLocaleDeps): void {
  try {
    if (!deps.readToken()) return;
    void Promise.resolve(deps.send(next)).catch(() => {});
  } catch {
    // Échec synchrone : ignoré, le changement de langue ne doit jamais être bloqué.
  }
}

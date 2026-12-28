/**
 * Contexte tenant côté navigateur : un SEUL point pour poser, changer et fermer une session.
 *
 * Règle d'isolation : rien de ce qui appartient à un tenant (jeton, identité, caches en mémoire,
 * filtres et brouillons mémorisés) ne survit à un changement de tenant ni à une déconnexion.
 * - `purgeTenantScopedState()` vide le stockage navigateur (tout `sessionStorage`, et dans
 *   `localStorage` tout ce qui n'est pas une préférence d'interface de l'allowlist) et appelle les
 *   purgeurs enregistrés par les modules qui gardent un cache en mémoire ;
 * - `openSession` / `closeSession` purgent PUIS posent (ou retirent) le jeton ;
 * - après un changement de tenant, l'appelant navigue par DOCUMENT (`window.location.assign`) :
 *   le rechargement complet détruit tout état de composant ou de module restant.
 *
 * Module sans dépendance (ni React ni Next) : utilisable dans les tests Node.
 */

/** Clé du jeton de session dans `localStorage` (voir aussi `lib/session.ts`). */
export const SESSION_TOKEN_KEY = 'token';

/** Indicateur : le compte connecté peut ouvrir la console exploitant (réponse de connexion). */
export const CAN_OPEN_PLATFORM_KEY = 'da-can-open-platform';

/**
 * Indicateur : l'exploitant connecté doit changer son mot de passe avant tout autre écran de la
 * console. Posé à l'ouverture d'une session d'exploitant (réponse de connexion), effacé au
 * changement réussi ; purgé avec le reste à la déconnexion et au changement de session.
 */
export const OPERATOR_MUST_CHANGE_PWD_KEY = 'da-operator-must-change-pwd';

/** Préférences d'interface qui ne dépendent pas du tenant et survivent à la purge. */
export const PRESERVED_LOCAL_KEYS: readonly string[] = ['da-sider-collapsed'];

type PurgeListener = () => void;
const listeners = new Set<PurgeListener>();

/**
 * Enregistre un purgeur de cache en mémoire (module qui garde des données de tenant hors React).
 * @returns la fonction de désinscription.
 */
export function registerTenantCachePurger(fn: PurgeListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function safeStorage(kind: 'localStorage' | 'sessionStorage'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window[kind];
  } catch {
    return null;
  }
}

/** Retire d'un stockage toutes les clés sauf celles de `keep`. */
function clearExcept(storage: Storage | null, keep: readonly string[]): void {
  if (!storage) return;
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i += 1) {
      const k = storage.key(i);
      if (k !== null && !keep.includes(k)) keys.push(k);
    }
    for (const k of keys) storage.removeItem(k);
  } catch {
    /* stockage indisponible */
  }
}

/**
 * Vide tout l'état navigateur lié à un tenant (jeton compris) et appelle les purgeurs
 * enregistrés. Idempotent ; ne lève jamais.
 */
export function purgeTenantScopedState(): void {
  clearExcept(safeStorage('localStorage'), PRESERVED_LOCAL_KEYS);
  clearExcept(safeStorage('sessionStorage'), []);
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      /* un purgeur défaillant ne doit pas empêcher les autres */
    }
  }
}

/**
 * Purge limitée à l'onglet courant (sessionStorage + purgeurs en mémoire) : le `localStorage`,
 * partagé entre onglets, porte déjà le jeton de la nouvelle session et ne doit pas être touché.
 */
export function purgeTabScopedState(): void {
  clearExcept(safeStorage('sessionStorage'), []);
  for (const fn of [...listeners]) {
    try {
      fn();
    } catch {
      /* un purgeur défaillant ne doit pas empêcher les autres */
    }
  }
}

/** Partie utile d'un événement `storage`. */
export interface TokenStorageEvent {
  key: string | null;
  oldValue: string | null;
  newValue: string | null;
}

/**
 * Jeton changé dans un AUTRE onglet (connexion, changement de tenant, déconnexion) : l'état de cet
 * onglet (sessionStorage, caches en mémoire, écrans montés) appartient à la session précédente.
 * Le purge puis recharge l'onglet pour relancer la session avec le jeton en place.
 *
 * @returns `true` si l'événement concernait le jeton et a été traité.
 */
export function handleForeignTokenChange(ev: TokenStorageEvent, reload: () => void): boolean {
  if (ev.key !== SESSION_TOKEN_KEY || ev.oldValue === ev.newValue) return false;
  purgeTabScopedState();
  reload();
  return true;
}

/**
 * Page reprise du cache d'historique du navigateur (`pageshow` avec `persisted`) : elle n'a reçu aucun
 * événement `storage` pendant son sommeil. Si le jeton en place n'est plus celui avec lequel son état a
 * été bâti (`builtWith`), cet état appartient à la session précédente : purge puis rechargement.
 *
 * @returns `true` si la page a été rechargée.
 */
export function handleRestoredPage(
  ev: { persisted: boolean },
  builtWith: string | null,
  current: string | null,
  reload: () => void,
): boolean {
  if (!ev.persisted || builtWith === current) return false;
  purgeTabScopedState();
  reload();
  return true;
}

/**
 * Câblage de `handleRestoredPage` sur `pageshow` : les deux jetons sont lus AU MOMENT de l'événement.
 *
 * @returns le désabonnement.
 */
export function watchRestoredPage(
  target: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>,
  builtWith: () => string | null,
  current: () => string | null,
  reload: () => void,
): () => void {
  const onPageShow = (e: Event) => {
    handleRestoredPage(e as Event & { persisted: boolean }, builtWith(), current(), reload);
  };
  target.addEventListener('pageshow', onPageShow);
  return () => target.removeEventListener('pageshow', onPageShow);
}

/** Ce que la connexion (ou le changement de tenant) apporte au-delà du jeton. */
export interface OpenSessionOptions {
  /** Le compte peut aussi ouvrir la console exploitant. */
  canOpenPlatform?: boolean;
  /** Session d'exploitant dont la réponse de connexion exige un changement de mot de passe. */
  operatorMustChangePwd?: boolean;
}

/**
 * Ouvre une session : purge d'abord tout l'état de la session précédente (autre tenant, autre
 * utilisateur), puis pose le nouveau jeton.
 */
export function openSession(token: string, opts: OpenSessionOptions = {}): void {
  purgeTenantScopedState();
  const ls = safeStorage('localStorage');
  if (!ls) return;
  try {
    ls.setItem(SESSION_TOKEN_KEY, token);
    if (opts.canOpenPlatform) ls.setItem(CAN_OPEN_PLATFORM_KEY, '1');
    if (opts.operatorMustChangePwd) ls.setItem(OPERATOR_MUST_CHANGE_PWD_KEY, '1');
  } catch {
    /* stockage indisponible */
  }
}

/** Ferme la session : jeton et tout l'état de tenant disparaissent. */
export function closeSession(): void {
  purgeTenantScopedState();
}

/** Le compte connecté peut-il ouvrir la console exploitant (indicateur posé à la connexion) ? */
export function canOpenPlatform(): boolean {
  try {
    return safeStorage('localStorage')?.getItem(CAN_OPEN_PLATFORM_KEY) === '1';
  } catch {
    return false;
  }
}

/** L'exploitant connecté doit-il changer son mot de passe avant d'utiliser la console ? */
export function operatorMustChangePwd(): boolean {
  try {
    return safeStorage('localStorage')?.getItem(OPERATOR_MUST_CHANGE_PWD_KEY) === '1';
  } catch {
    return false;
  }
}

/** Mot de passe changé : la console se débloque. */
export function clearOperatorMustChangePwd(): void {
  try {
    safeStorage('localStorage')?.removeItem(OPERATOR_MUST_CHANGE_PWD_KEY);
  } catch {
    /* stockage indisponible */
  }
}

/**
 * Navigation par DOCUMENT après un changement de session : recharge tout (mémoire, modules,
 * composants). Un `router.push` ne suffit pas : il garderait l'état en mémoire de l'ancien tenant.
 */
export function reloadInto(path: string): void {
  if (typeof window === 'undefined') return;
  window.location.assign(path);
}

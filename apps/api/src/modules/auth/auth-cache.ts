/**
 * Cache mémoire des lectures d'authentification (appartenance, tenant, compte, clés d'agent).
 *
 * Durée de vie courte (10 s) : un changement d'état (suspension, désactivation, fermeture de
 * sessions) prend effet en moins d'une minute sans interroger la base à chaque requête
 * (FR-006, FR-034, FR-035, SC-007). Le cache est propre au processus : chaque instance de l'API
 * applique donc le changement au plus 10 s après lui. Les services qui modifient un état
 * d'accès appellent `invalidateAuthCache()` pour une prise d'effet immédiate sur leur instance.
 */
export const AUTH_CACHE_TTL_MS = 10_000;
/** Borne de mémoire : au-delà, les entrées expirées puis les plus anciennes sont écartées. */
const AUTH_CACHE_MAX_ENTRIES = 10_000;

interface Entry {
  expiresAt: number;
  value: Promise<unknown>;
}

const store = new Map<string, Entry>();

function prune(now: number): void {
  for (const [key, entry] of store) {
    if (entry.expiresAt <= now) store.delete(key);
  }
  // Map conserve l'ordre d'insertion : les plus anciennes entrées partent d'abord.
  while (store.size > AUTH_CACHE_MAX_ENTRIES) {
    const oldest = store.keys().next();
    if (oldest.done) break;
    store.delete(oldest.value);
  }
}

/** Lit la valeur en cache ou la charge ; les chargements simultanés d'une clé sont partagés. */
export function authCached<T>(key: string, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) return hit.value as Promise<T>;

  const value = loader();
  store.set(key, { expiresAt: now + AUTH_CACHE_TTL_MS, value });
  // Un échec n'est jamais conservé : la requête suivante réessaie.
  value.catch(() => {
    if (store.get(key)?.value === value) store.delete(key);
  });
  if (store.size > AUTH_CACHE_MAX_ENTRIES) prune(now);
  return value;
}

/**
 * Vide le cache d'authentification (tout, ou les clés qui commencent par `prefix`). À appeler
 * après toute modification d'un état d'accès : suspension, désactivation, fermeture de sessions.
 */
export function invalidateAuthCache(prefix?: string): void {
  if (prefix === undefined) {
    store.clear();
    return;
  }
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key);
  }
}

import { AsyncLocalStorage } from 'node:async_hooks';
import { DEFAULT_LOCALE, type Locale } from './config';

/**
 * Langue de la requête en cours, portée par `AsyncLocalStorage` : tout code exécuté pendant la
 * requête (contrôleur, service, filtre d'exceptions) la retrouve sans la passer en paramètre.
 * Hors requête (worker, tâche planifiée), `currentLocale()` rend le français : utiliser `tFor`.
 */
const storage = new AsyncLocalStorage<{ locale: Locale }>();

/** Langue du contexte courant, ou le français hors contexte. */
export function currentLocale(): Locale {
  return storage.getStore()?.locale ?? DEFAULT_LOCALE;
}

/** Exécute `fn` (et tout ce qu'elle déclenche) dans la langue donnée. Utile aussi dans les tests. */
export function runWithLocale<T>(locale: Locale, fn: () => T): T {
  return storage.run({ locale }, fn);
}

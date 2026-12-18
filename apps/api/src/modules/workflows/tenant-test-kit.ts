import { runAsTenant } from '@archivage/db';

/**
 * Utilitaire de tests : enveloppe chaque méthode d'un service dans `runAsTenant(tenantId, …)`, comme le
 * fait le middleware de contexte pour une requête réelle. Les assertions des specs restent inchangées.
 */
export function inTenant<T extends object>(target: T, tenantId = 1): T {
  return new Proxy(target, {
    get(obj, prop) {
      const value = Reflect.get(obj, prop, obj) as unknown;
      if (typeof value !== 'function') return value;
      return (...args: unknown[]) =>
        runAsTenant(tenantId, () => (value as (...a: unknown[]) => unknown).apply(obj, args));
    },
  });
}

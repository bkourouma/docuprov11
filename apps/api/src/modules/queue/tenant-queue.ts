import { getTenantScope, TenantContextMissingError, TenantViolationError } from '@archivage/db';
import type { Queue } from 'bullmq';

/**
 * Données de job portant leur tenant (FR-017) : tout job enfilé par l'API porte `tenantId`, lu dans
 * le contexte tenant courant. Le consommateur (worker) ouvre son contexte avec cette valeur.
 *
 * - sans `tenantId` dans la donnée : celui du contexte courant est ajouté ; hors contexte tenant, le
 *   job est refusé (`TenantContextMissingError`) ;
 * - avec un `tenantId` explicite (webhook public qui a résolu son tenant) : accepté tel quel hors
 *   contexte ; dans un contexte tenant il doit être identique (sinon `TenantViolationError`).
 */
export function stampTenantData<T>(data: T): T & { tenantId: number } {
  const scope = getTenantScope();
  const contextTenant = scope?.kind === 'tenant' ? scope.ctx.tenantId : undefined;
  const base: Record<string, unknown> =
    data !== null && typeof data === 'object' ? { ...(data as Record<string, unknown>) } : {};
  const explicit = base.tenantId;
  if (explicit !== undefined) {
    if (typeof explicit !== 'number' || !Number.isSafeInteger(explicit) || explicit <= 0) {
      throw new TypeError('Identifiant de tenant invalide dans la donnée du job.');
    }
    if (contextTenant !== undefined && contextTenant !== explicit) throw new TenantViolationError();
    return base as T & { tenantId: number };
  }
  if (contextTenant === undefined) throw new TenantContextMissingError();
  base.tenantId = contextTenant;
  return base as T & { tenantId: number };
}

/** Marqueur : la file porte déjà l'estampille de tenant (idempotent). */
const STAMPED = Symbol.for('@archivage/api/tenant-stamped-queue');

/**
 * Fait porter automatiquement `tenantId` à tout job ajouté par `add` / `addBulk`. Modifie et renvoie
 * la même file (les fournisseurs Nest la créent puis l'enveloppent ici).
 */
export function withTenantStamp<Q extends Queue>(queue: Q): Q {
  const target = queue as unknown as Record<PropertyKey, unknown>;
  if (target[STAMPED]) return queue;
  const add = queue.add.bind(queue) as (name: string, data: unknown, opts?: unknown) => unknown;
  const addBulk = queue.addBulk.bind(queue) as (
    jobs: Array<{ name: string; data: unknown; opts?: unknown }>,
  ) => unknown;
  target.add = (name: string, data: unknown, opts?: unknown) =>
    add(name, stampTenantData(data), opts);
  target.addBulk = (jobs: Array<{ name: string; data: unknown; opts?: unknown }>) =>
    addBulk(jobs.map((j) => ({ ...j, data: stampTenantData(j.data) })));
  target[STAMPED] = true;
  return queue;
}

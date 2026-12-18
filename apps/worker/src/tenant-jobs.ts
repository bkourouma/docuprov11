// Contexte tenant des tâches de fond (socle worker, FR-017, FR-018, FR-062).
//
// Un traitement automatique s'exécute pour le compte d'UN SEUL tenant : l'identifiant vient de la
// donnée du job (`tenantId`, posé par l'API ou par le planificateur), jamais d'un réglage global.
// Les balayages périodiques n'ont pas de tenant : un « tick » fait un tour des tenants actifs
// (non suspendus) et ouvre un contexte par tenant, l'échec de l'un n'interrompant pas les autres.
import { join } from 'node:path';
import {
  getTenantScope,
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
} from '@archivage/db';
import { UnrecoverableError, type Job } from 'bullmq';

import { prisma } from './db';
import { logger } from './logger';

/** Forme minimale d'un client Prisma sachant lister les tenants (tests : doublure). */
export interface TenantLister {
  tenant: {
    findMany(args: {
      where: { status: string };
      select: { tenantId: true };
      orderBy: { tenantId: 'asc' };
    }): Promise<Array<{ tenantId: number }>>;
    findUnique(args: {
      where: { tenantId: number };
      select: { status: true };
    }): Promise<{ status: string } | null>;
  };
}

/** Donnée de job portant son tenant. */
export interface TenantJobData {
  tenantId: number;
}

/** Job sans tenant exploitable : jamais rejoué (le rejeu n'y changerait rien). */
export class MissingJobTenantError extends UnrecoverableError {
  constructor() {
    super('Job sans identifiant de tenant valide.');
    this.name = 'MissingJobTenantError';
  }
}

/** Identifiant de tenant d'une donnée de job, ou `null` s'il est absent ou invalide. */
export function readJobTenantId(data: unknown): number | null {
  if (data === null || typeof data !== 'object') return null;
  const raw = (data as { tenantId?: unknown }).tenantId;
  return typeof raw === 'number' && Number.isSafeInteger(raw) && raw > 0 ? raw : null;
}

/** Comme `readJobTenantId`, mais refuse (`MissingJobTenantError`) un job sans tenant. */
export function requireJobTenantId(data: unknown): number {
  const id = readJobTenantId(data);
  if (id === null) throw new MissingJobTenantError();
  return id;
}

/** Cache court de l'état « actif » : évite une requête par job tout en suivant une suspension en < 30 s. */
const STATUS_TTL_MS = 15_000;
const statusCache = new Map<number, { active: boolean; at: number }>();

/** Vide le cache d'état (tests). */
export function resetTenantStatusCache(): void {
  statusCache.clear();
}

/** Le tenant existe-t-il et n'est-il pas suspendu ? Lecture plateforme (modèle `Tenant`). */
export async function isTenantActive(
  tenantId: number,
  client: TenantLister = prisma as unknown as TenantLister,
  now: () => number = Date.now,
): Promise<boolean> {
  const hit = statusCache.get(tenantId);
  if (hit && now() - hit.at < STATUS_TTL_MS) return hit.active;
  const row = await runAsPlatform(
    () => client.tenant.findUnique({ where: { tenantId }, select: { status: true } }),
    { reason: 'worker : état du tenant d’un job' },
  );
  const active = row?.status === 'active';
  statusCache.set(tenantId, { active, at: now() });
  return active;
}

/** Identifiants des tenants actifs (non suspendus), dans l'ordre. */
export async function listActiveTenantIds(
  client: TenantLister = prisma as unknown as TenantLister,
): Promise<number[]> {
  const rows = await runAsPlatform(
    () =>
      client.tenant.findMany({
        where: { status: 'active' },
        select: { tenantId: true },
        orderBy: { tenantId: 'asc' },
      }),
    { reason: 'worker : balayage des tenants actifs' },
  );
  return rows.map((r) => r.tenantId);
}

export interface TenantRunResult<T> {
  tenantId: number;
  ok: boolean;
  value?: T;
  error?: string;
}

export interface ForEachTenantOptions {
  client?: TenantLister;
  /** Appelé pour chaque échec (défaut : journal d'erreur). */
  onError?: (tenantId: number, err: unknown) => void;
}

/**
 * Balayage global : exécute `fn` dans le contexte de CHAQUE tenant actif, l'un après l'autre. L'échec
 * d'un tenant est journalisé (identifiant seulement) et n'empêche pas les suivants (FR-018).
 */
export async function forEachActiveTenant<T>(
  fn: (tenantId: number) => Promise<T>,
  opts: ForEachTenantOptions = {},
): Promise<Array<TenantRunResult<T>>> {
  const ids = await listActiveTenantIds(opts.client);
  const results: Array<TenantRunResult<T>> = [];
  for (const tenantId of ids) {
    try {
      const value = await runAsTenant(tenantId, () => fn(tenantId));
      results.push({ tenantId, ok: true, value });
    } catch (err) {
      if (opts.onError) opts.onError(tenantId, err);
      else logger.error({ tenantId, err: (err as Error).message }, 'traitement du tenant en échec');
      results.push({ tenantId, ok: false, error: (err as Error).message });
    }
  }
  return results;
}

/** File minimale (BullMQ `Queue` ou doublure). */
export interface EnqueueTarget {
  add(name: string, data: object, opts?: { jobId?: string; removeOnComplete?: unknown; removeOnFail?: unknown }): Promise<unknown>;
}

/**
 * Éclate un balayage : un job par tenant actif (`{ ...extra, tenantId }`), pour qu'un gros traitement
 * chez l'un ne retarde pas le tour des autres. Le `jobId` (`<prefix>-t<tenantId>`, sans deux-points : interdit par BullMQ) évite d'empiler des
 * balayages quand le précédent du même tenant n'est pas fini.
 */
export async function enqueueForActiveTenants(
  queue: EnqueueTarget,
  name: string,
  opts: { jobIdPrefix: string; extra?: Record<string, unknown>; client?: TenantLister } = {
    jobIdPrefix: name,
  },
): Promise<number[]> {
  const ids = await listActiveTenantIds(opts.client);
  for (const tenantId of ids) {
    await queue.add(
      name,
      { ...(opts.extra ?? {}), tenantId },
      { jobId: `${opts.jobIdPrefix}-t${tenantId}`, removeOnComplete: true, removeOnFail: 100 },
    );
  }
  return ids;
}

/** Résultat d'un job ignoré parce que son tenant est suspendu ou inconnu (FR-062 : rien d'automatique). */
export interface SkippedTenantResult {
  skippedTenant: 'suspended';
}

/**
 * Enveloppe un traitement de job : exige `tenantId` dans la donnée, vérifie que le tenant est actif
 * (sinon le job est ignoré, sans erreur ni rejeu), puis exécute `fn` dans `runAsTenant`.
 */
export function tenantProcessor<D extends object, R>(
  fn: (job: Job<D>) => Promise<R>,
  deps: { client?: TenantLister } = {},
): (job: Job<D>) => Promise<R | SkippedTenantResult> {
  return async (job) => {
    const tenantId = requireJobTenantId(job.data);
    if (!(await isTenantActive(tenantId, deps.client))) {
      logger.info({ jobId: job.id, job: job.name, tenantId }, 'job ignoré : tenant suspendu');
      return { skippedTenant: 'suspended' };
    }
    return runAsTenant(tenantId, () => fn(job));
  };
}

/** Racine des fichiers d'un tenant : `ARCHIVES_PATH/<tenantId>` (FR-015, convention commune des lots). */
export function tenantArchivesPath(archivesPath: string, tenantId: number): string {
  return join(archivesPath, String(tenantId));
}

/**
 * Donnée de job avec le tenant du contexte courant (`runAsTenant`) : à utiliser par tout traitement
 * qui enfile un job. Une donnée portant déjà `tenantId` doit correspondre au contexte s'il existe.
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

const STAMPED = Symbol.for('@archivage/worker/tenant-stamped-queue');

/**
 * Fait porter automatiquement `tenantId` à tout job ajouté par `add` / `addBulk` (le tenant du
 * contexte courant, ou un `tenantId` explicite hors contexte). Modifie et renvoie la même file.
 * Ne touche pas `upsertJobScheduler` : les planificateurs globaux n'ont pas de tenant.
 */
export function withTenantStamp<Q extends { add: unknown }>(queue: Q): Q {
  const target = queue as unknown as Record<PropertyKey, unknown>;
  if (target[STAMPED]) return queue;
  const add = (target.add as (n: string, d: unknown, o?: unknown) => unknown).bind(queue);
  target.add = (name: string, data: unknown, opts?: unknown) =>
    add(name, stampTenantData(data), opts);
  if (typeof target.addBulk === 'function') {
    const addBulk = (target.addBulk as (jobs: Array<{ data: unknown }>) => unknown).bind(queue);
    target.addBulk = (jobs: Array<{ data: unknown }>) =>
      addBulk(jobs.map((j) => ({ ...j, data: stampTenantData(j.data) })));
  }
  target[STAMPED] = true;
  return queue;
}

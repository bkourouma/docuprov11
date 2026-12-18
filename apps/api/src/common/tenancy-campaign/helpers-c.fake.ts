// Aides de la campagne d'étanchéité, groupe 3 (H5-C) : doublures de files de jobs, lecture
// d'un dossier de fichiers, clé d'agent de numérisation. Aucune dépendance externe réelle.
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Global, Module, type DynamicModule } from '@nestjs/common';
import { runAsTenant } from '@archivage/db';
import type { Queue } from 'bullmq';
import { withTenantStamp } from '../../modules/queue/tenant-queue';
import type { Scenario } from './harness/index.fake';
import type { TenantWorld } from './harness/index.fake';

export interface RecordedJob {
  queue: string;
  name: string;
  data: Record<string, unknown>;
}

export interface QueueDouble {
  /** Module global fournissant la file (jeton `token`) à tous les modules métier. */
  module: DynamicModule;
  jobs: RecordedJob[];
  /** La file enveloppée par l'estampille de tenant (comme celle de `QueueModule`). */
  queue: Queue;
  clear(): void;
}

/** File de jobs en mémoire, enveloppée par `withTenantStamp` comme la vraie file de l'API. */
export function createQueueDouble(token: string | symbol, name: string): QueueDouble {
  const jobs: RecordedJob[] = [];
  const raw = {
    add: async (jobName: string, data: unknown) => {
      jobs.push({ queue: name, name: jobName, data: data as Record<string, unknown> });
      return { id: String(jobs.length) };
    },
    close: async () => undefined,
    getJob: async () => null,
    addBulk: async (list: Array<{ name: string; data: unknown }>) => {
      for (const j of list) jobs.push({ queue: name, name: j.name, data: j.data as Record<string, unknown> });
      return [];
    },
  };
  const queue = withTenantStamp(raw as unknown as Queue);
  @Global()
  @Module({ providers: [{ provide: token, useValue: queue }], exports: [token] })
  class QueueDoubleModule {}
  return { module: QueueDoubleModule as unknown as DynamicModule, jobs, queue, clear: () => (jobs.length = 0) };
}

/** Modules globaux portant une valeur sous un jeton (doublure d'une dépendance externe). */
export function valueModule(token: unknown, value: unknown): DynamicModule {
  @Global()
  @Module({ providers: [{ provide: token as string, useValue: value }], exports: [token as string] })
  class ValueModule {}
  return ValueModule as unknown as DynamicModule;
}

/** Contenu d'un dossier de fichiers (noms), vide s'il n'existe pas. */
export function listDir(path: string): string[] {
  return existsSync(path) ? readdirSync(path).sort() : [];
}

export const incomingDir = (world: TenantWorld, batchId: number): string =>
  join(world.vaultDir, '_incoming', String(batchId));

/** Clé d'agent de numérisation propre au tenant ; renvoie la clé en clair (jamais conservée). */
export async function createScanAgentKey(s: Scenario, tenant: TenantWorld, revoked = false): Promise<string> {
  const plain = `sak_${randomBytes(4).toString('hex')}.${randomBytes(24).toString('base64url')}`;
  await s.asTenant(tenant, () =>
    s.capp.prisma.scanAgentKey.create({
      data: {
        name: `Agent ${tenant.key}`,
        keyPrefix: plain.slice(0, 12),
        keyHash: createHash('sha256').update(plain, 'utf8').digest('hex'),
        revokedAt: revoked ? new Date() : null,
      },
    }),
  );
  return plain;
}

/** Appel de service dans le contexte du tenant, sous le nom de la valeur d'un tenant. */
export const runIn = <T>(s: Scenario, tenant: TenantWorld, fn: () => Promise<T> | T): Promise<T> =>
  s.asTenant(tenant, fn);

export { runAsTenant };

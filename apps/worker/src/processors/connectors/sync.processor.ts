// Lot 2a — câblage du moteur de synchronisation : processeur BullMQ de la file `ged-connector-sync`.
//   job `sync` : une passe pour un connecteur ;
//   job `tick` : planificateur (chaque minute) qui enfile les `sync` échus.
//
// Cloisonnement : le processeur s'exécute DANS le contexte du tenant du job (enveloppe
// `tenantProcessor` de `index.ts`). Le `tick` arrive une fois par tenant actif et ne voit que les
// connecteurs de ce tenant ; un `sync` dont le connecteur n'est pas du tenant du job est ignoré
// (« unknown_connector »). Racines et hôtes autorisés sont ceux du tenant (`connector-roots.ts`),
// les fichiers sont écrits sous `ARCHIVES_PATH/<tenantId>`.
import type { Job } from 'bullmq';
import type { PrismaClient } from '@prisma/client';
import { currentTenantId } from '@archivage/db';
import {
  buildConnector,
  createDefaultRegistry,
  decryptCredentials,
  encryptCredentials,
  FILESYSTEM_CONNECTOR_TYPE,
  loadKeyRing,
  redactSecrets,
  resolveCredentialsRef,
  type ConnectorCredentials,
  type ConnectorRegistry,
} from '@archivage/connectors';
import { DiskFileStore } from '@archivage/storage';
import {
  GED_CONNECTOR_JOB,
  GedSourceConnectorStatus,
  type GedConnectorSyncJobData,
} from '@archivage/types';
import { logger } from '../../logger';
import { tenantArchivesPath } from '../../tenant-jobs';
import {
  addVersionFromSource,
  extractTextFromBytes,
  ingestExternalFile,
  TEXT_EXTRACTABLE_EXTENSIONS,
} from '../ingestion';
import { createAiEnqueuer, type AiQueueLike } from './ai-trigger';
import {
  buildTenantConnectorEnv,
  createTenantImapFactory,
  FOLDER_NOT_ALLOWED_MESSAGE,
  overlapsForeignFolderRoot,
  tenantAllowedHosts,
} from './connector-roots';
import { createPrismaSyncStore } from './prisma-store';
import { findMissingTenantReference } from './tenant-references';
import {
  runConnectorSync,
  type ConnectorRow,
  type SyncDeps,
  type SyncLogger,
  type SyncOutcome,
} from './sync-engine';

type SyncPrisma = Pick<
  PrismaClient,
  | 'gedSourceConnector'
  | 'gedSourceSyncRun'
  | 'gedSourceItem'
  | 'gedAiSetting'
  | 'fileType'
  | 'document'
  | 'documentVersion'
  | 'connectorRoot'
  | 'dossier'
  | 'appUserGroup'
  | '$transaction'
>;

/** Coffre d'un tenant : écriture des fichiers ingérés sous sa racine. */
export type TenantFileStoreFactory = (tenantRoot: string) => Pick<DiskFileStore, 'write'>;

/** Défaut : un `DiskFileStore` ouvert sur `ARCHIVES_PATH/<tenantId>`. */
export const defaultTenantFileStore: TenantFileStoreFactory = (root) => new DiskFileStore(root);

/** Le strict nécessaire d'une `Queue` BullMQ pour enfiler des `sync`. */
export interface SyncQueueLike {
  add(
    name: string,
    data: GedConnectorSyncJobData,
    opts: { jobId: string; delay?: number; removeOnComplete: boolean; removeOnFail: boolean },
  ): Promise<unknown>;
}

export interface ConnectorSyncProcessorDeps {
  prisma: SyncPrisma;
  /**
   * Ouvre le coffre du tenant du job, appelé à chaque job avec
   * `tenantArchivesPath(archivesPath, currentTenantId())`. Défaut : `DiskFileStore`.
   */
  createFileStore?: TenantFileStoreFactory;
  /** Racine du coffre (`ARCHIVES_PATH`) : cachet, et exclusion du coffre comme source. */
  archivesPath: string;
  /** File du pipeline IA ; `null` = pas de file (tests, ou IA non câblée). */
  aiQueue: AiQueueLike | null;
  syncQueue: SyncQueueLike;
  /**
   * Défaut : `process.env`. Lu pour les clés, les références d'identifiants et les identifiants
   * OAuth ; les racines et hôtes autorisés viennent du tenant (`connector_root`).
   */
  env?: NodeJS.ProcessEnv;
  registry?: ConnectorRegistry;
  now?: () => Date;
  log?: SyncLogger;
}

/** Résultat d'un `tick` (un tenant) : nombre de `sync` enfilés. */
export interface ConnectorTickResult {
  enqueued: number;
}

export type SyncJobResult =
  | SyncOutcome
  | ConnectorTickResult
  | { skipped: 'inactive' | 'unknown_connector' | 'setup_error'; message?: string };

/**
 * Variables transmises au connecteur, rien d'autre (pas de JWT_SECRET…). Les racines de dossiers et
 * les hôtes internes autorisés n'en font pas partie : `buildTenantConnectorEnv` les pose pour le
 * tenant du job (jamais les listes du processus).
 */
function connectorBaseEnv(env: NodeJS.ProcessEnv, archivesPath: string): NodeJS.ProcessEnv {
  return {
    ARCHIVES_PATH: archivesPath,
    // Lot 2b — identifiants d'application OAuth (jamais d'autre variable : pas de JWT_SECRET…).
    GED_GOOGLE_CLIENT_ID: env.GED_GOOGLE_CLIENT_ID,
    GED_GOOGLE_CLIENT_SECRET: env.GED_GOOGLE_CLIENT_SECRET,
    GED_MS_CLIENT_ID: env.GED_MS_CLIENT_ID,
    GED_MS_CLIENT_SECRET: env.GED_MS_CLIENT_SECRET,
    GED_MS_TENANT: env.GED_MS_TENANT,
  };
}

interface ConnectorRecord {
  gedSourceConnectorId: number;
  label: string;
  connectorType: string;
  mode: number;
  status: number;
  config: unknown;
  credentialsEnc: string | null;
  credentialsKeyId: string | null;
  credentialsRef: string | null;
  changeToken: string | null;
  targetDossierId: number | null;
  isActive: boolean;
}

function resolveCredentials(record: ConnectorRecord, env: NodeJS.ProcessEnv): ConnectorCredentials {
  if (record.credentialsEnc) {
    if (env.GED_CONNECTOR_KEY == null || env.GED_CONNECTOR_KEY.trim() === '') {
      throw new Error('GED_CONNECTOR_KEY absente : identifiants chiffrés illisibles');
    }
    return decryptCredentials(record.credentialsEnc, record.credentialsKeyId, loadKeyRing(env));
  }
  if (record.credentialsRef) return resolveCredentialsRef(record.credentialsRef, env);
  return {};
}

/** Une passe pour le connecteur de `data` : charge, résout les identifiants, construit, lance le moteur. */
export async function runSyncJob(
  data: GedConnectorSyncJobData,
  deps: ConnectorSyncProcessorDeps,
): Promise<SyncJobResult> {
  const log = deps.log ?? logger;
  const env = deps.env ?? process.env;
  const now = deps.now ?? (() => new Date());
  const registry = deps.registry ?? createDefaultRegistry();

  if (!Number.isInteger(data?.connectorId) || data.connectorId <= 0) {
    throw new Error('connectorId invalide');
  }
  // Contexte du job exigé (TenantContextMissingError sinon) : jamais de passe hors tenant.
  const tenantId = currentTenantId();
  // Lecture filtrée sur le tenant du job : un connecteur d'un autre tenant est introuvable.
  const record = (await deps.prisma.gedSourceConnector.findUnique({
    where: { gedSourceConnectorId: data.connectorId },
  })) as ConnectorRecord | null;
  if (!record) {
    log.warn({ connectorId: data.connectorId }, 'connecteur introuvable dans le tenant du job : job ignoré');
    return { skipped: 'unknown_connector' };
  }

  const reportSetupError = async (message: string): Promise<SyncJobResult> => {
    log.error({ connectorId: record.gedSourceConnectorId, message }, 'connecteur non démarrable');
    await deps.prisma.gedSourceConnector.update({
      where: { gedSourceConnectorId: record.gedSourceConnectorId },
      data: { status: GedSourceConnectorStatus.Erreur, lastError: message, lastSyncAt: now() },
    });
    return { skipped: 'setup_error', message };
  };

  if (!record.isActive || record.status === GedSourceConnectorStatus.Inactif) {
    log.info(
      { connectorId: record.gedSourceConnectorId },
      'connecteur inactif : synchronisation refusée',
    );
    return { skipped: 'inactive' };
  }
  if (!registry.get(record.connectorType)) {
    await reportSetupError('type de connecteur absent du registre');
    return { skipped: 'unknown_connector', message: 'type de connecteur absent du registre' };
  }

  // R1 : dossier cible et groupes de droits relus dans le tenant du job.
  const missingReference = await findMissingTenantReference(
    deps.prisma,
    record.config,
    record.targetDossierId,
  );
  if (missingReference) return reportSetupError(missingReference);

  // Racines et hôtes autorisés du tenant ; une source qui recouvre la racine d'un autre tenant est
  // refusée (les racines ont pu être réattribuées depuis l'enregistrement du connecteur).
  const connectorEnv = await buildTenantConnectorEnv(
    deps.prisma,
    connectorBaseEnv(env, deps.archivesPath),
    { archivesPath: deps.archivesPath, legacyEnv: env },
  );
  if (record.connectorType === FILESYSTEM_CONNECTOR_TYPE) {
    const rootPath = (record.config as { rootPath?: unknown } | null)?.rootPath;
    if (
      typeof rootPath === 'string' &&
      (await overlapsForeignFolderRoot(rootPath, deps.prisma, env))
    ) {
      return reportSetupError(FOLDER_NOT_ALLOWED_MESSAGE);
    }
  }

  let credentials: ConnectorCredentials = {};
  let connector;
  try {
    credentials = resolveCredentials(record, env);
    connector = buildConnector(registry, record.connectorType, {
      config: record.config,
      credentials,
      deps: {
        env: connectorEnv,
        // Serveurs IMAP : un hôte interne n'est joint que s'il est autorisé pour ce tenant.
        imap: createTenantImapFactory(tenantAllowedHosts(connectorEnv)),
        now,
        // Lot 2b — Microsoft fait tourner le jeton de rafraîchissement : le nouveau est chiffré et
        // enregistré (garde optimiste : on n'écrase pas un chiffré modifié entre-temps).
        onCredentialsChanged: async (next) => {
          if (!record.credentialsEnc) return; // identifiants par référence : rien à réécrire
          try {
            const sealed = encryptCredentials(next, loadKeyRing(env));
            const res = await deps.prisma.gedSourceConnector.updateMany({
              where: {
                gedSourceConnectorId: record.gedSourceConnectorId,
                credentialsEnc: record.credentialsEnc,
              },
              data: {
                credentialsEnc: sealed.credentialsEnc,
                credentialsKeyId: sealed.credentialsKeyId,
              },
            });
            if (res.count > 0) {
              record.credentialsEnc = sealed.credentialsEnc;
              record.credentialsKeyId = sealed.credentialsKeyId;
            }
          } catch {
            // Un seul avertissement, sans détail : l'erreur pourrait citer un identifiant. Le jeton
            // tourné reste valable en mémoire pour la passe ; le précédent reste en base.
            log.warn(
              { connectorId: record.gedSourceConnectorId },
              'rotation du jeton de rafraîchissement non enregistrée',
            );
          }
        },
      },
    });
  } catch (err) {
    const raw = err instanceof Error ? err.message : String(err);
    return reportSetupError(redactSecrets(raw, credentials).slice(0, 2000));
  }

  const row: ConnectorRow = {
    id: record.gedSourceConnectorId,
    label: record.label,
    mode: record.mode,
    status: record.status,
    changeToken: record.changeToken,
    targetDossierId: record.targetDossierId,
    config: record.config,
  };
  const ingestDeps = {
    prisma: deps.prisma,
    // Fichiers du tenant : `ARCHIVES_PATH/<tenantId>/<fileId><ext>`.
    fileStore: (deps.createFileStore ?? defaultTenantFileStore)(
      tenantArchivesPath(deps.archivesPath, tenantId),
    ),
    // Racine du coffre : clé de scellement et dossiers techniques.
    archivesPath: deps.archivesPath,
    now,
  };
  const enqueueAi = deps.aiQueue
    ? createAiEnqueuer({ prisma: deps.prisma, queue: deps.aiQueue, env })
    : async () => undefined;
  const engineDeps: SyncDeps = {
    store: createPrismaSyncStore(deps.prisma),
    ingest: {
      createDocument: (input, grants) => ingestExternalFile(input, grants, ingestDeps),
      addVersion: (documentId, input) => addVersionFromSource(documentId, input, ingestDeps),
    },
    extractText: (bytes, extension) => extractTextFromBytes(bytes, extension),
    extractableExtensions: TEXT_EXTRACTABLE_EXTENSIONS,
    now,
    enqueueAi,
    scheduleResume: async (connectorId, delayMs) => {
      // Identifiant propre à chaque reprise : l'id du job courant est encore pris tant qu'il est
      // actif, et BullMQ ignore un `add` dont l'id existe déjà. L'anti-concurrence du moteur évite
      // qu'une reprise et un `tick` ne synchronisent en même temps.
      await deps.syncQueue.add(
        GED_CONNECTOR_JOB.sync,
        { connectorId, trigger: 'schedule', requestedBy: null },
        {
          jobId: `ged-sync-resume-${connectorId}-${now().getTime()}`,
          delay: delayMs,
          removeOnComplete: true,
          removeOnFail: true,
        },
      );
    },
    log,
  };

  try {
    return await runConnectorSync({ row, connector, credentials }, engineDeps);
  } finally {
    await connector.close().catch(() => undefined);
  }
}

/**
 * Planificateur d'UN tenant (un job `tick` par tenant actif) : enfile un `sync` pour chaque
 * connecteur actif du tenant courant, avec une cadence, dont la dernière synchronisation +
 * l'intervalle est dépassée (ou jamais synchronisé). `jobId` stable = pas de doublon tant qu'un job
 * du même connecteur existe encore. Les `sync` portent le tenant du contexte (file estampillée).
 */
export async function runConnectorTick(
  deps: Pick<ConnectorSyncProcessorDeps, 'prisma' | 'syncQueue' | 'now'>,
): Promise<ConnectorTickResult> {
  // Contexte du tenant exigé : un tick hors tenant ne lit rien (TenantContextMissingError).
  currentTenantId();
  const now = (deps.now ?? (() => new Date()))();
  const candidates = await deps.prisma.gedSourceConnector.findMany({
    where: {
      isActive: true,
      status: {
        notIn: [GedSourceConnectorStatus.Inactif, GedSourceConnectorStatus.AutorisationExpiree],
      },
      syncIntervalMinutes: { not: null },
    },
    select: { gedSourceConnectorId: true, lastSyncAt: true, syncIntervalMinutes: true },
  });
  let enqueued = 0;
  for (const c of candidates) {
    const interval = c.syncIntervalMinutes;
    if (interval == null || interval <= 0) continue;
    const due = c.lastSyncAt == null || c.lastSyncAt.getTime() + interval * 60_000 <= now.getTime();
    if (!due) continue;
    await deps.syncQueue.add(
      GED_CONNECTOR_JOB.sync,
      { connectorId: c.gedSourceConnectorId, trigger: 'schedule', requestedBy: null },
      {
        jobId: `ged-sync-${c.gedSourceConnectorId}`,
        removeOnComplete: true,
        removeOnFail: true,
      },
    );
    enqueued++;
  }
  return { enqueued };
}

/** Processeur BullMQ de la file `ged-connector-sync`. */
export function createConnectorSyncProcessor(
  deps: ConnectorSyncProcessorDeps,
): (job: Pick<Job<GedConnectorSyncJobData>, 'name' | 'data'>) => Promise<SyncJobResult> {
  return async (job) => {
    if (job.name === GED_CONNECTOR_JOB.tick) return runConnectorTick(deps);
    if (job.name === GED_CONNECTOR_JOB.sync) return runSyncJob(job.data, deps);
    throw new Error(`job inconnu : ${job.name}`);
  };
}

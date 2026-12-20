import { Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type ConnectionOptions, Worker } from 'bullmq';
import { runAsPlatform, runAsTenant } from '@archivage/db';
import IORedis from 'ioredis';
import { PrismaService } from '../../prisma/prisma.service';
import { WorkflowEventBus } from '../bus/workflow-event-bus';
import { WF_EVENT_BUS_MAX_PENDING, WF_EVENTS_QUEUE } from '../domain/contracts';
import { parseDomainEvent } from '../domain/events';

/** Types que le worker émet dans la file ; `mail.arrived` n'est émis que dans l'api, jamais par la file. */
const QUEUE_EVENT_TYPES: ReadonlySet<string> = new Set(['document.deposited', 'deadline.reached', 'threshold.crossed']);

/**
 * Consomme la file BullMQ `wf-events`, alimentée par le worker (balayage d'échéances et de seuils, ingestion) :
 * chaque job est un événement métier, NON fiable (revalidé), remis au bus interne.
 *
 * Le consommateur ne démarre que si `REDIS_URL` est défini, hors tests (`NODE_ENV=test`) et sans
 * `WF_EVENTS_CONSUMER_DISABLED=true` : les tests de module n'ouvrent jamais de connexion Redis.
 */
@Injectable()
export class WorkflowEventsConsumer implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(WorkflowEventsConsumer.name);
  private worker: Worker | null = null;
  private connection: IORedis | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly bus: WorkflowEventBus,
    private readonly prisma: PrismaService,
  ) {}

  onApplicationBootstrap(): void {
    const url = this.config.get<string>('REDIS_URL');
    if (!url || process.env.NODE_ENV === 'test' || process.env.WF_EVENTS_CONSUMER_DISABLED === 'true') return;
    this.connection = new IORedis(url, { maxRetriesPerRequest: null });
    this.worker = new Worker(WF_EVENTS_QUEUE, async (job) => void (await this.processJob(job.data)), {
      connection: this.connection as unknown as ConnectionOptions,
      concurrency: 1,
    });
    this.worker.on('error', (err) => this.logger.error(`file ${WF_EVENTS_QUEUE} : ${err.message}`));
    this.logger.log(`consommation de la file ${WF_EVENTS_QUEUE} démarrée`);
  }

  /**
   * Valide puis remet un événement au bus, dans le tenant du job. Sont journalisés et abandonnés SANS lever (le job
   * est considéré traité, aucune nouvelle tentative ne le rendrait valide) : un événement invalide, un job sans
   * `tenantId` valide, un type que le worker n'émet pas (`mail.arrived`), un tenant inconnu ou NON ACTIF (suspendu :
   * un événement déjà en file avant la suspension ne déclenche rien). Si la file du bus est PLEINE, ou si l'état du
   * tenant ne peut pas être lu, le job lève : BullMQ rejoue avec backoff.
   *
   * `duringSuspension: true` (échéance arrivée à terme pendant une suspension) est transmis tel quel : le répartiteur
   * ne démarre alors aucune instance et laisse la décision à un administrateur.
   */
  async processJob(data: unknown): Promise<{ accepted: boolean }> {
    const parsed = parseDomainEvent(data);
    if (!parsed.ok) {
      this.logger.warn(`job ${WF_EVENTS_QUEUE} invalide ignoré : ${parsed.issues.join('; ')}`);
      return { accepted: false };
    }
    const { tenantId } = parsed.value;
    if (tenantId === undefined) {
      this.logger.warn(`job ${WF_EVENTS_QUEUE} sans tenant valide ignoré`);
      return { accepted: false };
    }
    if (!QUEUE_EVENT_TYPES.has(parsed.value.type)) {
      this.logger.warn(`job ${WF_EVENTS_QUEUE} : type « ${parsed.value.type} » non admis par la file, ignoré`);
      return { accepted: false };
    }
    const tenant = await runAsPlatform(() =>
      this.prisma.tenant.findUnique({ where: { tenantId }, select: { status: true } }),
    );
    if (!tenant || tenant.status !== 'active') {
      this.logger.warn(`job ${WF_EVENTS_QUEUE} ignoré : tenant ${tenantId} inconnu ou non actif`);
      return { accepted: false };
    }
    if (this.bus.pendingCount >= WF_EVENT_BUS_MAX_PENDING) {
      throw new Error("file interne du bus d'événements pleine : nouvelle tentative différée");
    }
    return { accepted: runAsTenant(tenantId, () => this.bus.emit({ ...parsed.value, tenantId })) };
  }

  async onApplicationShutdown(): Promise<void> {
    const worker = this.worker;
    const connection = this.connection;
    this.worker = null;
    this.connection = null;
    try {
      await worker?.close();
    } catch (err) {
      this.logger.warn(`fermeture du worker impossible : ${err instanceof Error ? err.message : String(err)}`);
    }
    connection?.disconnect();
  }
}

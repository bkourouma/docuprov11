import { Logger } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import { currentTenantId, getTenantScope } from '@archivage/db';
import type { PrismaService } from '../../prisma/prisma.service';
import { WF_EVENT_BUS_MAX_PENDING } from '../domain/contracts';
import { WorkflowEventBus } from '../bus/workflow-event-bus';
import { documentDepositedEvent, mailArrivedEvent } from '../domain/events';
import { WorkflowEventsConsumer } from './workflow-events.consumer';

jest.mock('bullmq', () => ({ Worker: jest.fn() }));
jest.mock('ioredis', () => ({ __esModule: true, default: jest.fn() }));

// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Worker } = require('bullmq') as { Worker: jest.Mock };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const IORedis = (require('ioredis') as { default: jest.Mock }).default;

const config = (redisUrl?: string): ConfigService =>
  ({ get: (k: string) => (k === 'REDIS_URL' ? redisUrl : undefined) }) as unknown as ConfigService;

/** Ajoute le tenant émetteur, comme le service de files de l'API. */
const job = <T extends object>(event: T, tenantId = 1): T & { tenantId: number } => ({ ...event, tenantId });

describe('WorkflowEventsConsumer', () => {
  let bus: WorkflowEventBus;
  const tenantStatus = jest.fn<string | null, []>();
  const tenantLookupScopes: string[] = [];
  const tenantFindUnique = jest.fn();
  const makeConsumer = (cfg: ConfigService = config()): WorkflowEventsConsumer => {
    const prisma = { tenant: { findUnique: tenantFindUnique } } as unknown as PrismaService;
    return new WorkflowEventsConsumer(cfg, bus, prisma);
  };
  const env = { ...process.env };

  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
    Worker.mockReset();
    IORedis.mockReset();
    bus = new WorkflowEventBus();
    tenantLookupScopes.length = 0;
    tenantStatus.mockReset().mockReturnValue('active');
    tenantFindUnique.mockReset().mockImplementation(() => {
      tenantLookupScopes.push(getTenantScope()?.kind ?? 'none');
      const status = tenantStatus();
      return Promise.resolve(status === null ? null : { status });
    });
  });
  afterEach(() => {
    process.env = { ...env };
    jest.restoreAllMocks();
  });

  it('processJob : événement valide remis au bus, traité dans le tenant du job', async () => {
    const seen: Array<{ type: string; tenantId: number; ctx: number }> = [];
    bus.subscribe((e) => {
      seen.push({ type: e.type, tenantId: e.tenantId, ctx: currentTenantId() });
    });
    const consumer = makeConsumer();
    await expect(consumer.processJob(job(documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' }), 5))).resolves.toEqual({
      accepted: true,
    });
    await bus.idle();
    expect(seen).toEqual([{ type: 'document.deposited', tenantId: 5, ctx: 5 }]);
  });

  it('processJob : mail.arrived refusé (non émis par le worker), sans lever ni émettre', async () => {
    const consumer = makeConsumer();
    const emit = jest.spyOn(bus, 'emit');
    await expect(consumer.processJob(job(mailArrivedEvent({ mailId: 3, mailType: 0, status: 1 })))).resolves.toEqual({
      accepted: false,
    });
    expect(emit).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('processJob : sans tenantId valide, le job est journalisé et abandonné sans lever', async () => {
    const consumer = makeConsumer();
    const emit = jest.spyOn(bus, 'emit');
    const ev = documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' });
    await expect(consumer.processJob(ev)).resolves.toEqual({ accepted: false });
    for (const bad of [0, -1, 1.5, '1', null]) {
      await expect(consumer.processJob({ ...ev, tenantId: bad })).resolves.toEqual({ accepted: false });
    }
    expect(emit).not.toHaveBeenCalled();
    expect(tenantFindUnique).not.toHaveBeenCalled();
    expect(Logger.prototype.warn).toHaveBeenCalled();
  });

  it('processJob : tenant suspendu, inconnu ou fermé : événement abandonné, aucun déclenchement', async () => {
    const listener = jest.fn();
    bus.subscribe(listener);
    const consumer = makeConsumer();
    const ev = job(documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' }), 3);
    for (const status of ['suspended', 'closed', 'pending']) {
      tenantStatus.mockReturnValueOnce(status);
      await expect(consumer.processJob(ev)).resolves.toEqual({ accepted: false });
    }
    tenantStatus.mockReturnValueOnce(null);
    await expect(consumer.processJob(ev)).resolves.toEqual({ accepted: false });
    await bus.idle();
    expect(listener).not.toHaveBeenCalled();
  });

  it("processJob : l'état du tenant est lu en contexte plateforme pour le tenant du job", async () => {
    const consumer = makeConsumer();
    await consumer.processJob(job(documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' }), 9));
    expect(tenantFindUnique).toHaveBeenCalledWith({ where: { tenantId: 9 }, select: { status: true } });
    expect(tenantLookupScopes).toEqual(['platform']);
  });

  it("processJob : un événement en file avant la suspension ne déclenche rien (statut relu à chaque job)", async () => {
    const seen: number[] = [];
    bus.subscribe((e) => {
      seen.push(e.tenantId);
    });
    const consumer = makeConsumer();
    const ev = documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' });
    await consumer.processJob(job(ev, 1));
    tenantStatus.mockReturnValueOnce('suspended');
    await consumer.processJob(job(ev, 1));
    await consumer.processJob(job(ev, 2));
    await bus.idle();
    expect(seen).toEqual([1, 2]);
  });

  it('processJob : duringSuspension est transmis tel quel au bus', async () => {
    const seen: Array<boolean | undefined> = [];
    bus.subscribe((e) => {
      seen.push(e.duringSuspension);
    });
    const consumer = makeConsumer();
    const ev = job(documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' }), 1);
    await consumer.processJob({ ...ev, duringSuspension: true });
    await consumer.processJob(ev);
    await bus.idle();
    expect(seen).toEqual([true, undefined]);
  });

  it('processJob : file du bus pleine = lève (rejeu BullMQ) ; événement invalide = abandon sans lever', async () => {
    const consumer = makeConsumer();
    jest.spyOn(bus, 'pendingCount', 'get').mockReturnValue(WF_EVENT_BUS_MAX_PENDING);
    const emit = jest.spyOn(bus, 'emit');
    const valid = job(documentDepositedEvent({ documentId: 3 }, { source: 'acquisition' }));
    await expect(consumer.processJob(valid)).rejects.toThrow(/pleine/);
    expect(emit).not.toHaveBeenCalled();
    await expect(consumer.processJob({ n: 'invalide' })).resolves.toEqual({ accepted: false });
  });

  it('processJob : événement invalide ignoré sans lever', async () => {
    const consumer = makeConsumer();
    const emit = jest.spyOn(bus, 'emit');
    await expect(consumer.processJob({ n: 'importe quoi' })).resolves.toEqual({ accepted: false });
    await expect(consumer.processJob(undefined)).resolves.toEqual({ accepted: false });
    expect(emit).not.toHaveBeenCalled();
  });

  it('processJob : type hors catalogue ou champ hors catalogue refusés', async () => {
    const consumer = makeConsumer();
    const base = job(mailArrivedEvent({ mailId: 3, mailType: 0, status: 1 }));
    await expect(consumer.processJob({ ...base, type: 'mail.deleted' })).resolves.toEqual({ accepted: false });
    await expect(consumer.processJob({ ...base, fields: { ...base.fields, objet: 'texte libre' } })).resolves.toEqual({
      accepted: false,
    });
  });

  it('aucun démarrage Redis quand NODE_ENV=test', () => {
    process.env.NODE_ENV = 'test';
    delete process.env.WF_EVENTS_CONSUMER_DISABLED;
    makeConsumer(config('redis://127.0.0.1:6379')).onApplicationBootstrap();
    expect(IORedis).not.toHaveBeenCalled();
    expect(Worker).not.toHaveBeenCalled();
  });

  it('aucun démarrage sans REDIS_URL ni quand WF_EVENTS_CONSUMER_DISABLED=true', () => {
    process.env.NODE_ENV = 'production';
    makeConsumer(config(undefined)).onApplicationBootstrap();
    process.env.WF_EVENTS_CONSUMER_DISABLED = 'true';
    makeConsumer(config('redis://127.0.0.1:6379')).onApplicationBootstrap();
    expect(IORedis).not.toHaveBeenCalled();
    expect(Worker).not.toHaveBeenCalled();
  });

  it('démarre un worker (concurrence 1) puis le ferme proprement avec sa connexion', async () => {
    process.env.NODE_ENV = 'production';
    delete process.env.WF_EVENTS_CONSUMER_DISABLED;
    const disconnect = jest.fn();
    const close = jest.fn().mockResolvedValue(undefined);
    IORedis.mockImplementation(() => ({ disconnect }));
    Worker.mockImplementation(() => ({ on: jest.fn(), close }));
    const consumer = makeConsumer(config('redis://127.0.0.1:6379'));
    consumer.onApplicationBootstrap();
    expect(IORedis).toHaveBeenCalledWith('redis://127.0.0.1:6379', { maxRetriesPerRequest: null });
    expect(Worker).toHaveBeenCalledWith('wf-events', expect.any(Function), expect.objectContaining({ concurrency: 1 }));
    await consumer.onApplicationShutdown();
    expect(close).toHaveBeenCalledTimes(1);
    expect(disconnect).toHaveBeenCalledTimes(1);
  });
});

import { Prisma } from '@prisma/client';
import { createPrismaClient, runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';
import { WorkflowEngine } from './engine';
import type { WfExecutorOutcome, WfTaskExecutor } from './engine.types';
import { WfExecutorRegistry } from './executor-registry';
import { assertDisposableDatabase, createItMembers, createItTenant } from './wf-it-fixtures.fake';

// Exécuteurs et suspension d'un tenant, sur une base PostgreSQL JETABLE (WF_TEST_DATABASE_URL) : un exécuteur n'est
// lancé, et son résultat n'est écrit, que pour un tenant actif à cet instant ; la tâche reste ouverte et se relance
// après la réactivation.

const url = process.env.WF_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Exécuteurs et suspension du tenant (intégration PostgreSQL)'
  : 'Exécuteurs et suspension du tenant (IGNORÉ : définir WF_TEST_DATABASE_URL vers une base jetable)';

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let n = 0;
  const created: number[] = [];

  beforeAll(async () => {
    assertDisposableDatabase(url);
    prisma = createPrismaClient({ datasourceUrl: url });
    await prisma.$connect();
  });
  afterAll(async () => {
    for (const id of created) await setStatus(id, 'suspended');
    await prisma?.$disconnect();
  });

  const setStatus = (tenantId: number, status: 'active' | 'suspended') =>
    runAsPlatform(() => prisma.tenant.update({ where: { tenantId }, data: { status }, select: { tenantId: true } }));

  /** Moteur dont l'exécuteur « agent » note les tenants servis et rend la main à `during` avant de conclure. */
  function engineWith(during: (tenantId: number) => Promise<void> = async () => undefined) {
    const calls: number[] = [];
    const agent: WfTaskExecutor = {
      taskType: 'agent',
      execute: async (): Promise<WfExecutorOutcome> => {
        const { currentTenantId } = await import('@archivage/db');
        calls.push(currentTenantId());
        await during(currentTenantId());
        return { kind: 'complete', result: { classe: 'facture' } };
      },
    };
    const registry = new WfExecutorRegistry();
    registry.register(agent);
    const events: string[] = [];
    const engine = new WorkflowEngine(prisma as never, {
      registry,
      onEvents: (published) => {
        events.push(...published.map((e) => e.type));
      },
    });
    return { engine, calls, events };
  }

  /** Tenant actif avec une tâche d'agent ouverte, telle qu'un arrêt de l'api la laisse (exécuteur non abouti). */
  async function seed(): Promise<{ tenantId: number; instanceId: bigint }> {
    const tenantId = await createItTenant(prisma, `exec${(n += 1)}`);
    created.push(tenantId);
    const [member] = await createItMembers(prisma, tenantId, `exec${n}`, [null]);
    const registry = new WfExecutorRegistry();
    registry.register({ taskType: 'agent', execute: () => Promise.reject(new Error('non lancé')) });
    const starter = new WorkflowEngine(prisma as never, { registry });
    // L'exécuteur lancé au démarrage de l'instance n'est pas joué : seule la tâche ouverte compte ici.
    (starter as unknown as { dispatchExecutor: () => void }).dispatchExecutor = () => undefined;
    return runAsTenant(tenantId, async () => {
      const def = await prisma.wfDefinition.create({ data: { name: `wf-exec-${Date.now()}-${n}`, status: 1 } });
      await prisma.wfDefinitionVersion.create({
        data: {
          definitionId: def.wfDefinitionId,
          versionNumber: 1,
          status: 1,
          graph: {
            schemaVersion: 1,
            start: 'ia',
            steps: [{ key: 'ia', name: 'Analyse', type: 'agent', agent: { objective: 'Classer', tools: [] }, next: [] }],
          },
          publishedAt: new Date(),
          publishedBy: 1,
        },
      });
      const { instance } = await starter.startInstance({ definitionId: def.wfDefinitionId, startedBy: member!.userGroupId });
      return { tenantId, instanceId: BigInt(instance.wfInstanceId) };
    });
  }

  const stateOf = (s: { tenantId: number; instanceId: bigint }) =>
    runAsTenant(s.tenantId, async () => ({
      instance: (await prisma.wfInstance.findUniqueOrThrow({ where: { wfInstanceId: s.instanceId } })).status,
      task: (await prisma.wfTask.findFirstOrThrow({ where: { instanceId: s.instanceId } })).status,
      acted: await prisma.wfEventLog.count({ where: { instanceId: s.instanceId, eventType: 'agent.acted' } }),
    }));
  const OPEN = { instance: 0, task: 0, acted: 0 };
  const DONE = { instance: 2, task: 2, acted: 1 };

  async function waitUntilBlockedBy(pid: number): Promise<void> {
    for (let i = 0; i < 400; i += 1) {
      const rows = await runAsPlatform(
        () => prisma.$queryRaw<Array<{ n: number }>>(Prisma.sql`
          SELECT count(*)::int AS n FROM pg_stat_activity
           WHERE datname = current_database() AND ${pid}::int = ANY(pg_blocking_pids(pid))`),
        { unscoped: true, reason: 'test : session en attente du verrou' },
      );
      if (rows[0]!.n > 0) return;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error('aucune session en attente du verrou du tenant');
  }

  it('tenant actif : la tâche ouverte est relancée et conclue', async () => {
    const s = await seed();
    const { engine, calls } = engineWith();
    await runAsTenant(s.tenantId, () => engine.rescanExecutors());
    await engine.whenIdle();
    expect(calls).toEqual([s.tenantId]);
    expect(await stateOf(s)).toEqual(DONE);
  });

  it('tenant suspendu entre la relance et l’exécution : l’exécuteur n’est pas appelé, la tâche reste ouverte', async () => {
    const s = await seed();
    const { engine, calls } = engineWith();
    await setStatus(s.tenantId, 'suspended');
    await runAsTenant(s.tenantId, () => engine.rescanExecutors());
    await engine.whenIdle();
    expect(calls).toEqual([]);
    expect(await stateOf(s)).toEqual(OPEN);
  });

  it('suspension pendant l’exécution : résultat non écrit, aucun événement ; relancée après réactivation', async () => {
    const s = await seed();
    let suspendOnce = true;
    const { engine, calls, events } = engineWith(async (tenantId) => {
      if (suspendOnce) await setStatus(tenantId, 'suspended');
      suspendOnce = false;
    });
    await runAsTenant(s.tenantId, () => engine.rescanExecutors());
    await engine.whenIdle();
    expect(calls).toEqual([s.tenantId]);
    expect(await stateOf(s)).toEqual(OPEN);
    expect(events).toEqual([]);

    await setStatus(s.tenantId, 'active');
    expect(await runAsTenant(s.tenantId, () => engine.rescanExecutors())).toBe(1);
    await engine.whenIdle();
    expect(await stateOf(s)).toEqual(DONE);
  });

  it('suspension en cours d’écriture : le résultat attend son issue, puis n’est pas écrit', async () => {
    const s = await seed();
    let suspending: Promise<unknown> | undefined;
    const { engine } = engineWith(async (tenantId) => {
      // Même séquence que la suspension : verrou du tenant, puis changement d'état, dans une transaction.
      await new Promise<void>((locked, failed) => {
        suspending = runAsPlatform(() =>
          prisma.$transaction(
            async (tx) => {
              const [row] = await tx.$queryRaw<Array<{ pid: number }>>(
                Prisma.sql`SELECT pg_backend_pid() AS pid FROM tenant WHERE tenant_id = ${tenantId} FOR UPDATE`,
              );
              await tx.tenant.update({ where: { tenantId }, data: { status: 'suspended' }, select: { tenantId: true } });
              locked();
              await waitUntilBlockedBy(row!.pid);
            },
            { timeout: 20_000 },
          ),
        );
        suspending.catch(failed);
      });
    });
    await runAsTenant(s.tenantId, () => engine.rescanExecutors());
    await engine.whenIdle();
    await suspending;
    expect(await stateOf(s)).toEqual(OPEN);
  });
});

// Balayages d'échéances et de seuils : contexte par tenant, tenants suspendus, SQL brut paramétré par le tenant courant,
// événements portant le tenant, échéances arrivées à terme pendant une suspension (clé `duringSuspension`).
import { currentTenantId, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  createWorkflowSweepsProcessor,
  runDeadlineSweep,
  runThresholdSweep,
} from './workflow-deadlines.processor';
import { initWorkflowEventEmitter, type WfEventPayload } from './workflow-deadlines.events';
import { TenantJobRefusedError } from './workflow-suspension';

const NOW = new Date('2026-11-21T10:00:00.000Z');
const SUSPENDED_AT = new Date('2026-11-20T10:00:00.000Z');
const REACTIVATED_AT = new Date('2026-11-21T09:00:00.000Z');
const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

interface Sql {
  sql: string;
  values: unknown[];
  tenant: number;
}

interface World {
  tenants: Array<{ tenantId: number; status: string }>;
  suspensions: Array<{ tenantId: number; action: string; createdAt: Date }>;
  /** Déclencheurs par tenant et par type d'événement. */
  triggers: Record<number, Record<string, unknown[]>>;
  rows?: (q: Sql) => unknown[];
  failTriggersFor?: number;
  queries: Sql[];
  triggerReads: number[];
}

function world(over: Partial<World> = {}): World {
  return {
    tenants: [{ tenantId: 1, status: 'active' }],
    suspensions: [],
    triggers: {},
    queries: [],
    triggerReads: [],
    ...over,
  };
}

function fakeDb(w: World) {
  const db = {
    tenant: {
      findMany: async ({ where }: { where: { status: string } }) =>
        w.tenants.filter((t) => t.status === where.status).map((t) => ({ tenantId: t.tenantId })),
      findFirst: async ({ where }: { where: { tenantId: number; status: string } }) =>
        w.tenants.find((t) => t.tenantId === where.tenantId && t.status === where.status) ?? null,
    },
    tenantSuspension: {
      findMany: async ({ where }: { where: { tenantId: number } }) =>
        w.suspensions
          .filter((s) => s.tenantId === where.tenantId)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    },
    wfTrigger: {
      findMany: async (args: { where: { eventType: string } }) => {
        const tenant = currentTenantId();
        w.triggerReads.push(tenant);
        if (w.failTriggersFor === tenant) throw new Error('panne simulée');
        return w.triggers[tenant]?.[args.where.eventType] ?? [];
      },
    },
    $queryRaw: async (q: { sql: string; values: unknown[] }) => {
      const entry = { sql: q.sql, values: q.values, tenant: currentTenantId() };
      w.queries.push(entry);
      return w.rows ? w.rows(entry) : [];
    },
  };
  return db as never;
}

const deadlineTrigger = (id: number) => ({ wfTriggerId: id, definitionId: 100 + id, conditions: {} });
const thresholdTrigger = (id: number) => ({
  wfTriggerId: id,
  definitionId: 100 + id,
  conditions: { threshold: { metaDataId: 5, op: 'gt', value: 10 } },
});
const mailRow = (id: number, due: Date) => ({
  mailId: id, mailType: 0, status: 1, mailNatureId: null, confidentialiteId: null, externalEntityId: null,
  destinataireRoleId: null, destinataireUserGroupId: null, dateButoire: due,
});

function tick(w: World, emit: (e: WfEventPayload) => void, log = silent) {
  return createWorkflowSweepsProcessor(fakeDb(w), { emit, log, clock: () => NOW });
}

describe('tick des balayages — cloisonnement par tenant', () => {
  it('tick global : seuls les tenants actifs, chacun dans son contexte ; événements émis dans le bon contexte', async () => {
    const w = world({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
        { tenantId: 3, status: 'suspended' },
      ],
      triggers: {
        1: { 'deadline.reached': [deadlineTrigger(1)] },
        2: { 'deadline.reached': [deadlineTrigger(2)] },
        3: { 'deadline.reached': [deadlineTrigger(3)] },
      },
      rows: (q) => (q.sql.includes('FROM mail m') ? [mailRow(q.tenant * 10, new Date(NOW.getTime() - 1000))] : []),
    });
    const emittedIn: number[] = [];
    const res = await tick(w, () => void emittedIn.push(currentTenantId()))();

    expect(emittedIn).toEqual([1, 2]);
    expect(w.triggerReads.filter((t) => t === 3)).toEqual([]);
    expect(res).toMatchObject({ tenants: 2, tenantsFailed: 0, tenantsSkipped: 0 });
    expect(res.deadlines).toMatchObject({ emitted: 2, scanned: 2 });
  });

  it('la liste des tenants actifs est relue à chaque tick', async () => {
    const w = world({ tenants: [{ tenantId: 1, status: 'active' }, { tenantId: 2, status: 'active' }] });
    const run = tick(w, () => undefined);
    await run();
    w.tenants[1]!.status = 'suspended';
    w.triggerReads.length = 0;
    await run();
    expect(new Set(w.triggerReads)).toEqual(new Set([1]));
  });

  it('un tenant suspendu pendant le passage, avant son tour, n’est pas balayé', async () => {
    const w = world({
      tenants: [{ tenantId: 1, status: 'active' }, { tenantId: 2, status: 'active' }],
      triggers: {
        1: { 'deadline.reached': [deadlineTrigger(1)] },
        2: { 'deadline.reached': [deadlineTrigger(2)] },
      },
      rows: (q) => (q.sql.includes('FROM mail m') ? [mailRow(q.tenant * 10, new Date(NOW.getTime() - 1000))] : []),
    });
    const emittedIn: number[] = [];
    const res = await tick(w, () => {
      emittedIn.push(currentTenantId());
      w.tenants[1]!.status = 'suspended';
    })();
    expect(emittedIn).toEqual([1]);
    expect(res).toMatchObject({ tenants: 1, tenantsSkipped: 1, tenantsFailed: 0 });
  });

  it('l’échec d’un tenant n’arrête pas les autres ; compteurs agrégés, journal sans donnée métier', async () => {
    const w = world({
      tenants: [{ tenantId: 1, status: 'active' }, { tenantId: 2, status: 'active' }],
      triggers: { 2: { 'deadline.reached': [deadlineTrigger(2)] } },
      rows: () => [mailRow(7, new Date(NOW.getTime() - 1000))],
    });
    const original = (fakeDb(w) as { tenantSuspension: { findMany: unknown } }).tenantSuspension;
    const db = fakeDb(w) as { tenantSuspension: { findMany: unknown } };
    db.tenantSuspension = {
      findMany: async (args: { where: { tenantId: number } }) => {
        if (args.where.tenantId === 1) throw new Error('panne simulée');
        return (original.findMany as (a: unknown) => Promise<unknown>)(args);
      },
    };
    const errors: Array<Record<string, unknown>> = [];
    const emitted: number[] = [];
    const run = createWorkflowSweepsProcessor(db as never, {
      emit: () => void emitted.push(currentTenantId()),
      log: { ...silent, error: (o) => void errors.push(o) },
      clock: () => NOW,
    });
    const res = await run();
    expect(emitted).toEqual([2]);
    expect(res).toMatchObject({ tenants: 1, tenantsFailed: 1 });
    expect(errors).toEqual([expect.objectContaining({ tenantId: 1 })]);
  });

  it('job ciblé : ce tenant seulement ; tenant suspendu : ignoré ; donnée invalide : refusée', async () => {
    const w = world({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'suspended' },
        { tenantId: 4, status: 'active' },
      ],
    });
    const run = tick(w, () => undefined);
    await run({ tenantId: 4 });
    expect(new Set(w.triggerReads)).toEqual(new Set([4]));

    w.triggerReads.length = 0;
    const skipped = await run({ tenantId: 2 });
    expect(w.triggerReads).toEqual([]);
    expect(skipped).toMatchObject({ tenants: 0, tenantsSkipped: 1 });

    for (const bad of [{ tenantId: 0 }, { tenantId: '1' }, { tenantId: null }, { tenantId: -1 }]) {
      await expect(run(bad)).rejects.toBeInstanceOf(TenantJobRefusedError);
    }
  });

  it('curseurs tenus par tenant : le balayage d’un tenant n’efface pas le curseur d’un autre', async () => {
    const page = Array.from({ length: 200 }, (_, i) => mailRow(i + 1, new Date(NOW.getTime() - 1000 + i)));
    const w = world({
      tenants: [{ tenantId: 1, status: 'active' }, { tenantId: 2, status: 'active' }],
      triggers: { 1: { 'deadline.reached': [deadlineTrigger(1)] } },
      rows: (q) => (q.tenant === 1 && !q.sql.includes('(m.date_butoire, m.mail_id) >') ? page : []),
    });
    const run = tick(w, () => undefined);
    await run();
    w.queries.length = 0;
    await run();
    const second = w.queries.find((q) => q.tenant === 1);
    expect(second?.sql).toContain('(m.date_butoire, m.mail_id) >');
  });
});

describe('SQL brut des balayages — tenant lié en paramètre', () => {
  it('échéances : le tenant courant est lié sur le courrier ET sur les instances, jamais interpolé', async () => {
    const w = world({ triggers: { 6: { 'deadline.reached': [deadlineTrigger(1)] } } });
    await runAsTenant(6, () => runDeadlineSweep(fakeDb(w), NOW, () => undefined, silent));
    const q = w.queries[0]!;
    expect(q.sql).toContain('"m"."tenant_id" = ?');
    expect(q.sql).toContain('"i"."tenant_id" = ?');
    expect(q.values.filter((v) => v === 6)).toHaveLength(2);
    expect(q.sql).not.toMatch(/tenant_id" = 6/);
  });

  it('seuils : le tenant courant est lié sur valeur, métadonnée, document et instances', async () => {
    const w = world({ triggers: { 6: { 'threshold.crossed': [thresholdTrigger(1)] } } });
    await runAsTenant(6, () => runThresholdSweep(fakeDb(w), NOW, () => undefined, silent));
    const q = w.queries[0]!;
    for (const alias of ['v', 'md', 'd', 'i']) expect(q.sql).toContain(`"${alias}"."tenant_id" = ?`);
    expect(q.values.filter((v) => v === 6)).toHaveLength(4);
  });

  it('hors contexte tenant (plateforme comprise) : la requête brute échoue, rien n’est émis', async () => {
    const w = world();
    const emit = jest.fn();
    // Sans contexte, la lecture des déclencheurs échoue déjà ; avec un déclencheur lisible, c'est le SQL qui refuse.
    const db = fakeDb(w) as { wfTrigger: { findMany: unknown } };
    db.wfTrigger = { findMany: async () => [deadlineTrigger(1)] };
    const outside = await runDeadlineSweep(db as never, NOW, emit, silent);
    const platform = await runAsPlatform(() => runDeadlineSweep(db as never, NOW, emit, silent));
    expect(outside.errors).toBe(1);
    expect(platform.errors).toBe(1);
    expect(emit).not.toHaveBeenCalled();
    expect(w.queries).toEqual([]);
  });
});

describe('événements émis par le tick', () => {
  afterEach(() => initWorkflowEventEmitter(null));

  it('chaque job de la file wf-events porte le tenantId du contexte', async () => {
    const jobs: Array<Record<string, unknown>> = [];
    initWorkflowEventEmitter({ add: async (_n, data) => void jobs.push(data as Record<string, unknown>) });
    const w = world({
      tenants: [{ tenantId: 1, status: 'active' }, { tenantId: 2, status: 'active' }],
      triggers: {
        1: { 'deadline.reached': [deadlineTrigger(1)] },
        2: { 'deadline.reached': [deadlineTrigger(2)] },
      },
      rows: () => [mailRow(7, new Date(NOW.getTime() - 1000))],
    });
    await createWorkflowSweepsProcessor(fakeDb(w), { log: silent, clock: () => NOW })();
    expect(jobs.map((j) => j.tenantId)).toEqual([1, 2]);
    expect(jobs.every((j) => j.subjectId === '7')).toBe(true);
  });
});

describe('échéances arrivées à terme pendant une suspension', () => {
  const during = new Date('2026-11-20T12:00:00.000Z');
  const outside = new Date('2026-11-21T09:30:00.000Z');

  function worldWithSuspension(): World {
    return world({
      triggers: { 1: { 'deadline.reached': [deadlineTrigger(1)] } },
      suspensions: [
        { tenantId: 1, action: 'suspend', createdAt: SUSPENDED_AT },
        { tenantId: 1, action: 'reactivate', createdAt: REACTIVATED_AT },
      ],
      rows: () => [mailRow(1, during), mailRow(2, outside)],
    });
  }

  it('l’événement relatif à une échéance dépassée pendant la suspension porte duringSuspension, une fois, clé stable', async () => {
    const events: WfEventPayload[] = [];
    await tick(worldWithSuspension(), (e) => void events.push(e))();
    const [first, second] = events;
    expect(first).toMatchObject({ subjectId: '1', duringSuspension: true, occurrenceKey: '2026-11-20' });
    // Les champs du catalogue fermé de l'API ne reçoivent aucune clé supplémentaire.
    expect(Object.keys(first!.fields)).not.toContain('duringSuspension');
    expect(Object.keys(first!.fields)).not.toContain('overdueDuringSuspension');
    expect(second).toBeDefined();
    expect('duringSuspension' in second!).toBe(false);
    expect(events).toHaveLength(2);
  });

  it('sans suspension passée : aucune échéance n’est signalée', async () => {
    const w = worldWithSuspension();
    w.suspensions = [];
    const events: WfEventPayload[] = [];
    await tick(w, (e) => void events.push(e))();
    expect(events.every((e) => !('duringSuspension' in e))).toBe(true);
  });

  it('la suspension d’un autre tenant ne marque pas les échéances de celui-ci', async () => {
    const w = worldWithSuspension();
    w.suspensions = w.suspensions.map((s) => ({ ...s, tenantId: 2 }));
    const events: WfEventPayload[] = [];
    await tick(w, (e) => void events.push(e))();
    expect(events.every((e) => !('duringSuspension' in e))).toBe(true);
  });
});

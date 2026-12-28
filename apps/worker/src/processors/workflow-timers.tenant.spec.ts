// Minuteries de workflow et cloisonnement multi-tenant : contexte par tenant, tenants suspendus, SQL brut paramétré
// par le tenant courant, minuteries échues pendant une suspension (marquage, retenue, exécution unique, notification).
import { currentTenantId, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  claimDueTimers,
  createWorkflowTimersProcessor,
  markTimersOverdueDuringSuspension,
  runDueTimers,
} from './workflow-timers.processor';
import { TenantJobRefusedError } from './workflow-suspension';
import {
  emptyStore,
  makeFakePrisma,
  type FakeStore,
  type FakeTimer,
} from './workflow-timers.fake-db';

const NOW = new Date('2026-11-21T10:00:00.000Z');
const HOUR = 3_600_000;
const VERSION = 7;
const SUSPENDED_AT = new Date('2026-11-20T10:00:00.000Z');
const REACTIVATED_AT = new Date('2026-11-21T09:00:00.000Z');
const DURING = new Date('2026-11-20T12:00:00.000Z');

function graph(step: Record<string, unknown> = {}): unknown {
  return {
    schemaVersion: 1,
    start: 'controle',
    steps: [{ key: 'controle', name: 'Contrôle', type: 'form', next: [], ...step }],
  };
}

function seedTenant(
  store: FakeStore,
  tenantId: number,
  opts: { instanceId?: bigint; timerId?: bigint; taskId?: bigint; kind?: number; fireAt?: Date } = {},
): void {
  const instanceId = opts.instanceId ?? BigInt(tenantId);
  store.instances.push({
    tenantId,
    wfInstanceId: instanceId,
    status: 1,
    definitionVersionId: VERSION,
    startedBy: 42,
    rowVersion: 1,
  });
  store.tasks.push({
    tenantId,
    wfTaskId: opts.taskId ?? BigInt(tenantId * 10),
    instanceId,
    stepKey: 'controle',
    status: 0,
    title: 'Contrôler',
    attempt: 1,
    dueAt: new Date(NOW.getTime() + 10 * HOUR),
    assigneeUserGroupId: 5,
    assigneeGroupId: null,
    assigneeRoleId: null,
  });
  store.timers.push({
    tenantId,
    wfTimerId: opts.timerId ?? BigInt(tenantId * 100),
    instanceId,
    taskId: opts.taskId ?? BigInt(tenantId * 10),
    stepKey: 'controle',
    kind: opts.kind ?? 0,
    status: 0,
    fireAt: opts.fireAt ?? new Date(NOW.getTime() - 1000),
    firedAt: null,
    attempts: 0,
    payload: { taskId: String((opts.taskId ?? BigInt(tenantId * 10)).toString()), attempt: 1 },
    lockedBy: null,
    lockedUntil: null,
  });
}

function base(): FakeStore {
  const store = emptyStore();
  store.graphs[VERSION] = graph();
  return store;
}

const silent = { info: () => undefined, warn: () => undefined, error: () => undefined };

function makeTick(store: FakeStore, over: Parameters<typeof createWorkflowTimersProcessor>[1] = {}) {
  return createWorkflowTimersProcessor(makeFakePrisma(store), {
    workerId: 'w:1',
    clock: () => NOW,
    log: silent,
    ...over,
  });
}

describe('tick des minuteries — cloisonnement par tenant', () => {
  it('tick global : seuls les tenants actifs sont traités, chacun dans son propre contexte', async () => {
    const store = base();
    store.tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
      { tenantId: 3, status: 'suspended' },
    ];
    [1, 2, 3].forEach((t) => seedTenant(store, t));
    const seen: number[] = [];
    const tick = makeTick(store, { handlers: { 0: async () => void seen.push(currentTenantId()) } });

    const res = await tick();

    expect(seen).toEqual([1, 2]);
    expect(res).toMatchObject({ tenants: 2, tenantsSkipped: 0, tenantsFailed: 0, handled: 2 });
    expect(store.timers.find((t) => t.tenantId === 3)).toMatchObject({ status: 0, attempts: 0 });
    // Les écritures de journal portent le tenant du contexte.
    expect(store.events.map((e) => e.tenantId).sort()).toEqual([1, 2]);
  });

  it('la liste des tenants actifs est relue à chaque tick (suspension prise en compte)', async () => {
    const store = base();
    store.tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
    ];
    seedTenant(store, 1);
    seedTenant(store, 2);
    const seen: number[] = [];
    const tick = makeTick(store, { handlers: { 0: async () => void seen.push(currentTenantId()) } });
    store.tenants[1]!.status = 'suspended';
    await tick();
    expect(seen).toEqual([1]);
  });

  it('un tenant suspendu pendant le passage, avant son tour, n’est pas traité', async () => {
    const store = base();
    store.tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
    ];
    seedTenant(store, 1);
    seedTenant(store, 2);
    const seen: number[] = [];
    const tick = makeTick(store, {
      handlers: {
        0: async () => {
          seen.push(currentTenantId());
          store.tenants[1]!.status = 'suspended';
        },
      },
    });
    expect(await tick()).toMatchObject({ tenants: 1, tenantsSkipped: 1, tenantsFailed: 0, handled: 1 });
    expect(seen).toEqual([1]);
    expect(store.timers.find((t) => t.tenantId === 2)).toMatchObject({ status: 0, attempts: 0, lockedBy: null });
  });

  it('l’échec d’un tenant n’arrête pas les autres ; les compteurs sont agrégés', async () => {
    const store = base();
    store.tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
    ];
    seedTenant(store, 1);
    seedTenant(store, 2);
    const db = makeFakePrisma(store);
    const original = db.tenantSuspension.findMany;
    (db.tenantSuspension as { findMany: unknown }).findMany = async (args: {
      where: { tenantId: number };
    }) => {
      if (args.where.tenantId === 1) throw new Error('panne simulée');
      return (original as (a: unknown) => Promise<unknown>)(args);
    };
    const errors: Array<Record<string, unknown>> = [];
    const tick = createWorkflowTimersProcessor(db, {
      workerId: 'w:1',
      clock: () => NOW,
      log: { ...silent, error: (o) => void errors.push(o) },
    });

    const res = await tick();

    expect(res).toMatchObject({ tenants: 1, tenantsFailed: 1, handled: 1 });
    expect(store.timers.find((t) => t.tenantId === 2)?.status).toBe(1);
    expect(store.timers.find((t) => t.tenantId === 1)?.status).toBe(0);
    expect(errors).toEqual([expect.objectContaining({ tenantId: 1, err: 'Error' })]);
    // Journal sans donnée métier : identifiant de tenant et nom d'erreur seulement.
    expect(JSON.stringify(errors)).not.toContain('Contrôler');
  });

  it('job ciblé : seul ce tenant est traité', async () => {
    const store = base();
    store.tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
    ];
    seedTenant(store, 1);
    seedTenant(store, 2);
    const seen: number[] = [];
    const tick = makeTick(store, { handlers: { 0: async () => void seen.push(currentTenantId()) } });
    const res = await tick({ tenantId: 2 });
    expect(seen).toEqual([2]);
    expect(res).toMatchObject({ tenants: 1, tenantsSkipped: 0 });
    expect(store.timers.find((t) => t.tenantId === 1)?.status).toBe(0);
  });

  it('job ciblé sur un tenant suspendu (mis en attente avant la suspension) : ignoré', async () => {
    const store = base();
    store.tenants = [{ tenantId: 2, status: 'suspended' }];
    seedTenant(store, 2);
    const seen: number[] = [];
    const tick = makeTick(store, { handlers: { 0: async () => void seen.push(currentTenantId()) } });
    const res = await tick({ tenantId: 2 });
    expect(seen).toEqual([]);
    expect(res).toMatchObject({ tenants: 0, tenantsSkipped: 1, claimed: 0 });
    expect(store.timers[0]).toMatchObject({ status: 0, attempts: 0 });
  });

  it.each([[{ tenantId: 0 }], [{ tenantId: -3 }], [{ tenantId: '2' }], [{ tenantId: null }], [{ tenantId: 1.5 }], ['x']])(
    'donnée de job invalide %p : refusée, sans repli sur le tick global',
    async (data) => {
      const store = base();
      seedTenant(store, 1);
      const tick = makeTick(store);
      await expect(tick(data)).rejects.toBeInstanceOf(TenantJobRefusedError);
      expect(store.timers[0]?.attempts).toBe(0);
    },
  );
});

describe('SQL brut des minuteries — tenant lié en paramètre', () => {
  it('claimDueTimers : le tenant courant est lié sur les trois tables, jamais interpolé', async () => {
    const store = base();
    seedTenant(store, 1);
    seedTenant(store, 2);
    const prisma = makeFakePrisma(store);
    const claimed = await runAsTenant(2, () =>
      claimDueTimers(prisma, { now: NOW, workerId: 'w:1', batchSize: 10, leaseSeconds: 60 }),
    );
    expect(claimed.map((c) => c.timerId)).toEqual([200n]);
    const claim = store.sqlLog[0]!;
    expect(claim.sql).toContain('"t"."tenant_id" = ?');
    expect(claim.sql).toContain('"i"."tenant_id" = ?');
    expect(claim.sql).toContain('"u"."tenant_id" = ?');
    expect(claim.values.filter((v) => v === 2)).toHaveLength(3);
    expect(claim.sql).not.toMatch(/tenant_id" = 2/);
    expect(claim.sql).toContain("'heldForValidation'");
    // Le tenant 1 n'a pas été touché.
    expect(store.timers.find((t) => t.tenantId === 1)).toMatchObject({ attempts: 0, lockedBy: null });
  });

  it('refuse toute requête brute hors contexte tenant (contexte plateforme compris)', async () => {
    const prisma = makeFakePrisma(base());
    const args = { now: NOW, workerId: 'w:1', batchSize: 10, leaseSeconds: 60 };
    await expect(claimDueTimers(prisma, args)).rejects.toMatchObject({ code: 'TENANT_CONTEXT_MISSING' });
    await expect(runAsPlatform(() => claimDueTimers(prisma, args))).rejects.toMatchObject({
      code: 'TENANT_CONTEXT_MISSING',
    });
    await expect(markTimersOverdueDuringSuspension(prisma, [{ from: SUSPENDED_AT, to: REACTIVATED_AT }], NOW)).rejects.toMatchObject({
      code: 'TENANT_CONTEXT_MISSING',
    });
  });

  it('verrou d’instance : filtré par tenant (une instance d’un autre tenant n’est pas verrouillée)', async () => {
    const store = base();
    seedTenant(store, 1, { instanceId: 77n, timerId: 100n });
    seedTenant(store, 2, { instanceId: 78n, timerId: 200n });
    // Le tenant 1 porte, par erreur de donnée, une minuterie visant l'instance du tenant 2 : elle est écartée.
    store.timers[0]!.instanceId = 78n;
    const prisma = makeFakePrisma(store);
    const res = await runAsTenant(1, () => runDueTimers(prisma, { now: NOW, workerId: 'w:1' }));
    expect(res.claimed).toBe(0);
    expect(store.instances.find((i) => i.wfInstanceId === 78n)?.rowVersion).toBe(1);
  });

  it('marquage : le tenant courant est lié en paramètre, bornes paramétrées', async () => {
    const store = base();
    seedTenant(store, 2, { kind: 1, fireAt: DURING });
    const prisma = makeFakePrisma(store);
    const n = await runAsTenant(2, () =>
      markTimersOverdueDuringSuspension(prisma, [{ from: SUSPENDED_AT, to: REACTIVATED_AT }], NOW),
    );
    expect(n).toBe(1);
    const sql = store.sqlLog[0]!;
    expect(sql.values).toContain(2);
    expect(sql.sql).not.toContain('2026-11');
    expect(sql.sql).toContain('"t"."tenant_id" = ?');
    expect(sql.sql).toContain('"i"."tenant_id" = ?');
  });
});

describe('minuteries échues pendant une suspension', () => {
  function suspendedThenReactivated(store: FakeStore, tenantId = 1): void {
    store.suspensions.push(
      { tenantId, action: 'suspend', createdAt: SUSPENDED_AT },
      { tenantId, action: 'reactivate', createdAt: REACTIVATED_AT },
    );
    store.members.push(
      { userGroupId: 900, userId: 900, groupId: 1, roleId: null, isDisabled: false, isAdmin: true, locale: 'en' },
      { userGroupId: 901, userId: 901, groupId: 1, roleId: null, isDisabled: false, isAdmin: false },
      { userGroupId: 902, userId: 902, groupId: 1, roleId: null, isDisabled: true, isAdmin: true },
    );
  }

  it('relance (réversible) : marquée, exécutée UNE seule fois, jamais en rafale', async () => {
    const store = base();
    store.graphs[VERSION] = graph({ reminderAfterHours: 2, dueInHours: 24 });
    seedTenant(store, 1, { kind: 1, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);

    const first = await tick();
    expect(first).toMatchObject({ markedOverdue: 1, reminded: 1, held: 0 });
    const fired = store.timers.find((t) => t.wfTimerId === 100n)!;
    expect(fired.status).toBe(1);
    expect(fired.payload).toMatchObject({ overdueDuringSuspension: true });
    expect(store.events.map((e) => e.eventType)).toContain('timer.overdue_executed');
    // La relance suivante est ré-armée dans le FUTUR (pas de rafale) et n'est pas marquée.
    const next = store.timers.find((t) => t.status === 0)!;
    expect(next.fireAt.getTime()).toBeGreaterThan(NOW.getTime());
    expect(next.payload).not.toMatchObject({ overdueDuringSuspension: true });

    const second = await tick();
    expect(second).toMatchObject({ markedOverdue: 0, claimed: 0, reminded: 0 });
  });

  it('échéance avec escalade possible (réversible) : exécutée une fois par réaffectation', async () => {
    const store = base();
    store.graphs[VERSION] = graph({
      dueInHours: 24,
      config: { escalation: { assignee: { kind: 'user', id: 8 }, dueInHours: 4, maxEscalations: 1 } },
    });
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const res = await makeTick(store)();
    expect(res).toMatchObject({ escalated: 1, expired: 0, held: 0 });
    expect(store.tasks[0]).toMatchObject({ assigneeUserGroupId: 8, status: 0 });
  });

  it('échéance sans escalade (expiration = irréversible) : retenue pour validation humaine, aucun effet', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);

    const first = await tick();
    expect(first).toMatchObject({ markedOverdue: 1, held: 1, expired: 0 });
    const timer: FakeTimer = store.timers[0]!;
    expect(timer).toMatchObject({ status: 0, lockedBy: null, lockedUntil: null });
    expect(timer.payload).toMatchObject({ overdueDuringSuspension: true, heldForValidation: true });
    // Aucun effet irréversible : tâche et instance intactes.
    expect(store.tasks[0]?.status).toBe(0);
    expect(store.instances[0]?.status).toBe(1);
    expect(store.events.map((e) => e.eventType)).toEqual(['timer.held']);

    // Les ticks suivants ne la réclament plus.
    const second = await tick();
    expect(second).toMatchObject({ claimed: 0, held: 0, markedOverdue: 0 });
    expect(store.tasks[0]?.status).toBe(0);
  });

  it('natures 0 et 3 (gestionnaire externe, réversibilité inconnue) : retenues, gestionnaire non appelé', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 0, fireAt: DURING });
    seedTenant(store, 1, { instanceId: 11n, timerId: 111n, taskId: 11n, kind: 3, fireAt: DURING });
    suspendedThenReactivated(store);
    const handler = jest.fn(async () => undefined);
    const res = await makeTick(store, { handlers: { 0: handler, 3: handler } })();
    expect(res).toMatchObject({ held: 2, handled: 0 });
    expect(handler).not.toHaveBeenCalled();
  });

  /** Ce que l'api écrit sur la minuterie quand une personne valide. */
  function release(store: FakeStore, at: Date): void {
    const timer = store.timers[0]!;
    timer.payload = {
      ...(timer.payload as object),
      heldForValidation: false,
      validationReleasedAt: at.toISOString(),
      validationReleasedBy: 900,
    };
    timer.attempts = 0;
  }

  it('minuterie validée : exécutée une seule fois, jamais retenue de nouveau', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);
    expect(await tick()).toMatchObject({ held: 1 });

    release(store, NOW);
    expect(await tick()).toMatchObject({ claimed: 1, expired: 1, held: 0 });
    expect(store.timers[0]).toMatchObject({ status: 1, attempts: 1 });
    expect(store.tasks[0]?.status).toBe(4);
    expect(store.instances[0]?.status).toBe(5);
    expect(store.events.filter((e) => e.eventType === 'timer.held')).toHaveLength(1);
    expect(store.events.filter((e) => e.eventType === 'task.expired')).toHaveLength(1);

    expect(await tick()).toMatchObject({ claimed: 0, expired: 0, held: 0 });
  });

  it('minuteries d’attente et de reprise validées : le gestionnaire est appelé une fois', async () => {
    for (const kind of [0, 3]) {
      const store = base();
      seedTenant(store, 1, { kind, fireAt: DURING });
      suspendedThenReactivated(store);
      const handler = jest.fn(async () => undefined);
      const tick = makeTick(store, { handlers: { 0: handler, 3: handler } });
      await tick();
      release(store, NOW);
      await tick();
      await tick();
      expect(handler).toHaveBeenCalledTimes(1);
      expect(store.timers[0]?.status).toBe(1);
    }
  });

  it('nouvelle suspension du tenant avant exécution : la validation est à refaire', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);
    await tick();
    // Validée après la première réactivation, puis le tenant est de nouveau suspendu et réactivé.
    release(store, new Date(REACTIVATED_AT.getTime() + 60_000));
    store.suspensions.push(
      { tenantId: 1, action: 'suspend', createdAt: new Date(REACTIVATED_AT.getTime() + 120_000) },
      { tenantId: 1, action: 'reactivate', createdAt: new Date(REACTIVATED_AT.getTime() + 180_000) },
    );

    expect(await tick()).toMatchObject({ held: 1, expired: 0 });
    expect(store.timers[0]?.payload).toMatchObject({ heldForValidation: true });
    expect(store.timers[0]?.payload).not.toHaveProperty('validationReleasedAt');
    expect(store.tasks[0]?.status).toBe(0);

    // Seconde validation : exécutée.
    release(store, NOW);
    expect(await tick()).toMatchObject({ expired: 1, held: 0 });
  });

  it('tenant suspendu entre la réclamation et l’effet : minuterie rendue, tentative non comptée, aucun effet', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2 });
    store.afterClaim = (s) => {
      s.tenants[0]!.status = 'suspended';
    };
    expect(await makeTick(store)()).toMatchObject({ claimed: 1, skipped: 1, expired: 0, held: 0 });
    expect(store.timers[0]).toMatchObject({ status: 0, attempts: 0, lockedBy: null, lockedUntil: null });
    expect(store.tasks[0]?.status).toBe(0);
    expect(store.events).toEqual([]);
  });

  it('tenant suspendu : une minuterie à bout de tentatives est rendue, pas abandonnée', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2 });
    store.timers[0]!.attempts = 5;
    store.afterClaim = (s) => {
      s.tenants[0]!.status = 'suspended';
    };
    expect(await makeTick(store)()).toMatchObject({ skipped: 1, abandoned: 0 });
    expect(store.timers[0]).toMatchObject({ status: 0, attempts: 5, lockedBy: null });
  });

  it('suspension et réactivation entre la réclamation et l’effet : reclassée puis retenue au tick suivant', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    store.afterClaim = (s) => {
      delete s.afterClaim;
      suspendedThenReactivated(s);
    };
    const tick = makeTick(store);
    expect(await tick()).toMatchObject({ skipped: 1, expired: 0, held: 0 });
    expect(await tick()).toMatchObject({ markedOverdue: 1, held: 1, expired: 0 });
    expect(store.tasks[0]?.status).toBe(0);
  });

  it('validée, puis suspension et réactivation entre la réclamation et l’effet : à valider de nouveau', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);
    await tick();
    release(store, new Date(REACTIVATED_AT.getTime() + 60_000));
    store.afterClaim = (s) => {
      delete s.afterClaim;
      s.suspensions.push(
        { tenantId: 1, action: 'suspend', createdAt: new Date(REACTIVATED_AT.getTime() + 120_000) },
        { tenantId: 1, action: 'reactivate', createdAt: new Date(REACTIVATED_AT.getTime() + 180_000) },
      );
    };
    expect(await tick()).toMatchObject({ skipped: 1, expired: 0 });
    expect(await tick()).toMatchObject({ held: 1, expired: 0 });
    expect(store.tasks[0]?.status).toBe(0);
  });

  it.each([
    [-1000, false],
    [0, true],
    [1000, true],
    [2000, false],
  ])('échéance à %i ms de la fin de la suspension (marge d’une seconde) : retenue = %s', async (deltaMs, held) => {
    const store = base();
    // Suspension d'une demi-seconde : le premier cas tombe avant son début.
    store.suspensions.push(
      { tenantId: 1, action: 'suspend', createdAt: new Date(REACTIVATED_AT.getTime() - 500) },
      { tenantId: 1, action: 'reactivate', createdAt: REACTIVATED_AT },
    );
    seedTenant(store, 1, { kind: 2, fireAt: new Date(REACTIVATED_AT.getTime() + deltaMs) });
    expect(await makeTick(store)()).toMatchObject(held ? { held: 1, expired: 0 } : { held: 0, expired: 1 });
  });

  it('une minuterie échue hors de la période de suspension n’est ni marquée ni retenue', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: new Date(NOW.getTime() - 1000) });
    suspendedThenReactivated(store);
    const res = await makeTick(store)();
    expect(res).toMatchObject({ markedOverdue: 0, held: 0, expired: 1 });
  });

  it('la suspension d’un autre tenant n’affecte pas le tenant traité', async () => {
    const store = base();
    store.tenants.push({ tenantId: 2, status: 'active' });
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    suspendedThenReactivated(store, 2);
    const res = await makeTick(store)();
    expect(res).toMatchObject({ markedOverdue: 0, held: 0, expired: 1 });
  });

  it('notification groupée : une seule fois par tenant, aux administrateurs actifs, dans leur langue', async () => {
    const store = base();
    store.graphs[VERSION] = graph({ reminderAfterHours: 2 });
    seedTenant(store, 1, { kind: 1, fireAt: DURING });
    seedTenant(store, 1, { instanceId: 12n, timerId: 112n, taskId: 12n, kind: 2, fireAt: DURING });
    suspendedThenReactivated(store);
    const tick = makeTick(store);

    await tick();
    const rows = store.notifications as Array<Record<string, unknown>>;
    const summary = rows.filter((n) => n.targetType === 'workflow_suspension_catchup');
    expect(summary).toHaveLength(1);
    expect(summary[0]).toMatchObject({ recipientUserGroupId: 900, tenantId: 1 });
    expect(String(summary[0]?.message)).toContain('(2)');
    expect(String(summary[0]?.message)).toMatch(/^Workflow deadlines/);

    await tick();
    expect(rows.filter((n) => n.targetType === 'workflow_suspension_catchup')).toHaveLength(1);
  });

  it('un tenant sans suspension passée ne lit ni ne marque rien', async () => {
    const store = base();
    seedTenant(store, 1, { kind: 2, fireAt: DURING });
    const res = await makeTick(store)();
    expect(res.markedOverdue).toBe(0);
    expect(store.sqlLog.every((q) => !q.sql.includes('overdueDuringSuspension'))).toBe(true);
  });
});

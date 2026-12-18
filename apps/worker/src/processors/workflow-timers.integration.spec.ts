// Docu-Flow W1 — test d'intégration des minuteries sur PostgreSQL RÉEL, schéma migré COMPLET et multi-tenant.
// Exécuté seulement si WF_TEST_DATABASE_URL pointe une base JETABLE où toutes les migrations sont appliquées
// (aucune table n'est créée à la main). Le client est `createPrismaClient()` (extension de cloisonnement active) ;
// les tenants et comptes sont créés en contexte plateforme, les données métier dans `runAsTenant`, et le processeur est
// exercé par son point d'entrée réel (`createWorkflowTimersProcessor`, tick global ou ciblé).
// Le journal `wf_event_log` est en ajout seul : les données créées ne sont pas nettoyées ; les tenants de test sont
// suspendus en fin de spec pour que les ticks globaux suivants les ignorent.
import { Prisma } from '@prisma/client';
import { runAsPlatform, runAsTenant, sqlTenantFilter, type ExtendedPrismaClient } from '@archivage/db';
import {
  claimDueTimers,
  createWorkflowTimersProcessor,
  runDueTimers as runDueTimersInContext,
} from './workflow-timers.processor';
import {
  asPrismaClient,
  createTestTenant,
  describeDb,
  openTestDb,
  suspendTestTenants,
  type TestTenant,
} from './workflow-integration.helpers';

const HOUR = 3_600_000;

describeDb('minuteries du workflow sur PostgreSQL (multi-tenant)', () => {
  let db: ExtendedPrismaClient;
  let prisma: ReturnType<typeof asPrismaClient>;
  const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const created: number[] = [];
  let A: TestTenant;
  let B: TestTenant;
  let L: TestTenant; // baux
  let W: TestTenant; // minuteries échues pendant une suspension passée
  let S: TestTenant; // suspendu
  let offsetMs = 0;
  const clock = () => new Date(Date.now() + offsetMs);
  const wholeSeconds = (ms: number) => new Date(Math.floor(ms / 1000) * 1000);
  const noNotify = async () => undefined;

  const runDueTimers = (tenantId: number, ...a: Parameters<typeof runDueTimersInContext>) =>
    runAsTenant(tenantId, () => runDueTimersInContext(...a));
  const inTenant = <T>(t: TestTenant, fn: () => Promise<T>) => runAsTenant(t.tenantId, fn);
  const makeProcessor = (workerId: string) => createWorkflowTimersProcessor(prisma, { workerId, clock });

  beforeAll(async () => {
    db = openTestDb();
    prisma = asPrismaClient(db);
    const mk = async (tag: string, suspended = false) => {
      const t = await createTestTenant(db, RUN, tag, { suspended });
      created.push(t.tenantId);
      return t;
    };
    A = await mk('a');
    B = await mk('b');
    L = await mk('l');
    W = await mk('w');
    S = await mk('s', true);
  });

  afterEach(() => {
    offsetMs = 0;
  });

  afterAll(async () => {
    await suspendTestTenants(db, created);
    await db.$disconnect();
  });

  /** Définition + version + `opts.count` instances (une tâche, une entrée de boîte et une minuterie chacune). */
  async function seed(
    t: TestTenant,
    opts: {
      name: string;
      escalation?: unknown;
      instanceStatus?: number;
      count?: number;
      kind?: number;
      fireAt?: Date;
      reminderAfterHours?: number;
    },
  ) {
    return inTenant(t, async () => {
      const def = await db.wfDefinition.create({ data: { name: `${opts.name}-${RUN}-${t.tenantId}` } });
      const graph = {
        schemaVersion: 1,
        start: 'controle',
        steps: [
          {
            key: 'controle',
            name: 'Contrôle',
            type: 'formulaire',
            dueInHours: 24,
            ...(opts.reminderAfterHours ? { reminderAfterHours: opts.reminderAfterHours } : {}),
            next: [],
            ...(opts.escalation ? { config: { escalation: opts.escalation } } : {}),
          },
        ],
      };
      const version = await db.wfDefinitionVersion.create({
        data: { definitionId: def.wfDefinitionId, versionNumber: 1, graph },
      });
      const assignee = t.members[1]!.userGroupId;
      const out: { instanceId: bigint; taskId: bigint; timerId: bigint }[] = [];
      for (let i = 0; i < (opts.count ?? 1); i += 1) {
        const instance = await db.wfInstance.create({
          data: {
            definitionId: def.wfDefinitionId,
            definitionVersionId: version.wfDefinitionVersionId,
            status: opts.instanceStatus ?? 1,
            startedBy: t.members[0]!.userGroupId,
          },
        });
        const task = await db.wfTask.create({
          data: {
            instanceId: instance.wfInstanceId,
            stepKey: 'controle',
            taskType: 0,
            title: 'Contrôle',
            assigneeUserGroupId: assignee,
            dueAt: new Date(Date.now() - 1000),
          },
        });
        await db.wfInboxItem.create({
          data: {
            taskId: task.wfTaskId,
            instanceId: instance.wfInstanceId,
            title: 'Contrôle',
            assigneeUserGroupId: assignee,
            status: 1,
            claimedBy: assignee,
            claimedAt: new Date(),
          },
        });
        const timer = await db.wfTimer.create({
          data: {
            instanceId: instance.wfInstanceId,
            taskId: task.wfTaskId,
            stepKey: 'controle',
            kind: opts.kind ?? 2,
            fireAt: opts.fireAt ?? wholeSeconds(Date.now() - 5000),
            payload: { taskId: task.wfTaskId.toString(), attempt: 1 },
          },
        });
        out.push({ instanceId: instance.wfInstanceId, taskId: task.wfTaskId, timerId: timer.wfTimerId });
      }
      return out;
    });
  }

  const eventTypes = (t: TestTenant, instanceId: bigint) =>
    inTenant(t, async () =>
      (await db.wfEventLog.findMany({ where: { instanceId }, orderBy: { wfEventLogId: 'asc' } })).map((e) => e.eventType),
    );
  const timerRow = (t: TestTenant, timerId: bigint) =>
    inTenant(t, () => db.wfTimer.findUniqueOrThrow({ where: { wfTimerId: timerId } }));
  const instanceStatus = (t: TestTenant, instanceId: bigint) =>
    inTenant(t, async () => (await db.wfInstance.findUniqueOrThrow({ where: { wfInstanceId: instanceId } })).status);
  const notifications = (t: TestTenant) => inTenant(t, () => db.notification.findMany({ orderBy: { notificationId: 'asc' } }));

  it('tick global : escalade par ré-affectation puis expiration + suspension, chaque tenant dans son contexte', async () => {
    const target = { kind: 'user', id: A.members[2]!.userGroupId };
    const [rowA] = await seed(A, { name: 'escalade', escalation: { assignee: target, dueInHours: 1 } });
    // Le tenant B vise un membre du tenant A : la cible n'existe pas dans B -> repli sur l'expiration (isolé par tenant).
    const [rowB] = await seed(B, { name: 'escalade-croisee', escalation: { assignee: target, dueInHours: 1 } });
    const [rowB2] = await seed(B, {
      name: 'escalade-locale',
      escalation: { assignee: { kind: 'user', id: B.members[2]!.userGroupId }, dueInHours: 1 },
    });

    const processor = makeProcessor('it:global');
    const res1 = await processor();
    expect(res1.tenantsFailed).toBe(0);
    expect(res1.tenants).toBeGreaterThanOrEqual(4); // A, B, L, W (S est suspendu)
    expect(res1.escalated).toBeGreaterThanOrEqual(2);

    const task = await inTenant(A, () => db.wfTask.findUniqueOrThrow({ where: { wfTaskId: rowA!.taskId } }));
    expect(task).toMatchObject({ assigneeUserGroupId: A.members[2]!.userGroupId, assigneeGroupId: null, status: 0 });
    expect(await instanceStatus(B, rowB!.instanceId)).toBe(5); // expiré : la cible du tenant A est inconnue de B
    expect(await eventTypes(B, rowB!.instanceId)).toEqual(expect.arrayContaining(['task.expired', 'instance.suspended']));
    expect(await eventTypes(B, rowB!.instanceId)).not.toContain('task.escalated');
    const taskB2 = await inTenant(B, () => db.wfTask.findUniqueOrThrow({ where: { wfTaskId: rowB2!.taskId } }));
    expect(taskB2.assigneeUserGroupId).toBe(B.members[2]!.userGroupId);

    // Nouvelle échéance à now + 1 h : on avance l'horloge, le plafond (1) est atteint.
    offsetMs = 2 * HOUR;
    const res2 = await processor();
    expect(res2.expired).toBeGreaterThanOrEqual(2);
    expect(await instanceStatus(A, rowA!.instanceId)).toBe(5);
    expect(await instanceStatus(B, rowB2!.instanceId)).toBe(5);
    expect(await eventTypes(A, rowA!.instanceId)).toEqual(
      expect.arrayContaining(['task.escalated', 'task.expired', 'instance.suspended']),
    );

    // Notifications écrites dans le tenant du traitement, à des membres de ce tenant seulement.
    const ownA = new Set(A.members.map((m) => m.userGroupId));
    const ownB = new Set(B.members.map((m) => m.userGroupId));
    const notifA = await notifications(A);
    const notifB = await notifications(B);
    expect(notifA.length).toBeGreaterThanOrEqual(1);
    expect(notifB.length).toBeGreaterThanOrEqual(1);
    expect(notifA.every((n) => ownA.has(n.recipientUserGroupId) && n.tenantId === A.tenantId)).toBe(true);
    expect(notifB.every((n) => ownB.has(n.recipientUserGroupId) && n.tenantId === B.tenantId)).toBe(true);
  });

  it('les instances suspendues ne sont pas réclamées', async () => {
    const [row] = await seed(A, { name: 'instance-suspendue', instanceStatus: 5 });
    await makeProcessor('it:2')();
    expect(await timerRow(A, row!.timerId)).toMatchObject({ status: 0, lockedBy: null, attempts: 0 });
  });

  it('tenant suspendu : ni tick global ni tick ciblé ne traitent ses minuteries ; réactivé, la minuterie échue est retenue', async () => {
    const [row] = await seed(S, { name: 'tenant-suspendu', fireAt: wholeSeconds(Date.now() - 2 * HOUR) });
    const suspendedAt = wholeSeconds(Date.now() - 3 * HOUR);
    await runAsPlatform(() =>
      db.tenantSuspension.create({
        data: { tenantId: S.tenantId, action: 'suspend', reason: 'test', createdAt: suspendedAt },
      }),
    );

    const global = await makeProcessor('it:s1')();
    expect(global.tenantsFailed).toBe(0);
    expect(await timerRow(S, row!.timerId)).toMatchObject({ status: 0, lockedBy: null, attempts: 0 });

    const targeted = await makeProcessor('it:s2')({ tenantId: S.tenantId });
    expect(targeted).toMatchObject({ tenants: 0, tenantsSkipped: 1, claimed: 0, markedOverdue: 0 });
    expect(await timerRow(S, row!.timerId)).toMatchObject({ status: 0, attempts: 0 });
    expect(await instanceStatus(S, row!.instanceId)).toBe(1);

    // Réactivation : la période de suspension est maintenant terminée et la minuterie y est tombée à échéance.
    await runAsPlatform(async () => {
      await db.tenant.update({ where: { tenantId: S.tenantId }, data: { status: 'active' } });
      await db.tenantSuspension.create({
        data: { tenantId: S.tenantId, action: 'reactivate', reason: 'test', createdAt: wholeSeconds(Date.now() - HOUR) },
      });
    });
    const after = await makeProcessor('it:s3')({ tenantId: S.tenantId });
    expect(after).toMatchObject({ tenants: 1, tenantsSkipped: 0, markedOverdue: 1, held: 1, expired: 0 });
    const held = await timerRow(S, row!.timerId);
    expect(held).toMatchObject({ status: 0, lockedBy: null });
    expect(held.payload).toMatchObject({ overdueDuringSuspension: true, heldForValidation: true });
    expect(await instanceStatus(S, row!.instanceId)).toBe(1); // l'effet irréversible n'est pas exécuté seul
    expect(await eventTypes(S, row!.instanceId)).toContain('timer.held');
    await runAsPlatform(() => db.tenant.update({ where: { tenantId: S.tenantId }, data: { status: 'suspended' } }));
  });

  it('minuteries échues pendant une suspension passée : marquées une fois, responsables notifiés une fois, effet réversible exécuté une fois, irréversible retenu', async () => {
    const now = Date.now();
    await runAsPlatform(async () => {
      await db.tenantSuspension.create({
        data: { tenantId: W.tenantId, action: 'suspend', reason: 'test', createdAt: wholeSeconds(now - 10 * HOUR) },
      });
      await db.tenantSuspension.create({
        data: { tenantId: W.tenantId, action: 'reactivate', reason: 'test', createdAt: wholeSeconds(now - 5 * HOUR) },
      });
    });
    const escalation = { assignee: { kind: 'user', id: W.members[2]!.userGroupId }, dueInHours: 4 };
    const [held] = await seed(W, { name: 'irreversible', fireAt: wholeSeconds(now - 7 * HOUR) });
    const [reminder] = await seed(W, { name: 'relance', kind: 1, fireAt: wholeSeconds(now - 6 * HOUR) });
    const [escalated] = await seed(W, { name: 'reversible', escalation, fireAt: wholeSeconds(now - 8 * HOUR) });
    const [outside] = await seed(W, { name: 'hors-periode', fireAt: wholeSeconds(now - HOUR) });

    const processor = makeProcessor('it:w');
    const res = await processor({ tenantId: W.tenantId });
    expect(res.markedOverdue).toBe(3);
    expect(res).toMatchObject({ held: 1, reminded: 1, escalated: 1, expired: 1, tenants: 1 });

    // Irréversible : retenu, jamais exécuté seul.
    const heldRow = await timerRow(W, held!.timerId);
    expect(heldRow).toMatchObject({ status: 0, lockedBy: null, attempts: 1 });
    expect(heldRow.payload).toMatchObject({ overdueDuringSuspension: true, heldForValidation: true });
    expect(await instanceStatus(W, held!.instanceId)).toBe(1);
    expect(await eventTypes(W, held!.instanceId)).toContain('timer.held');
    // Réversibles : exécutés UNE fois.
    expect((await timerRow(W, reminder!.timerId)).status).toBe(1);
    expect(await eventTypes(W, reminder!.instanceId)).toContain('timer.fired');
    expect((await timerRow(W, escalated!.timerId)).status).toBe(1);
    expect(await eventTypes(W, escalated!.instanceId)).toEqual(
      expect.arrayContaining(['task.escalated', 'timer.overdue_executed']),
    );
    // Hors de la période : traitement normal, non marqué.
    const outsideRow = await timerRow(W, outside!.timerId);
    expect(outsideRow.status).toBe(1);
    expect(outsideRow.payload).not.toHaveProperty('overdueDuringSuspension');

    // UNE notification de rattrapage par responsable (le seul administrateur du tenant).
    const catchup = (await notifications(W)).filter((n) => n.targetType === 'workflow_suspension_catchup');
    expect(catchup.map((n) => n.recipientUserGroupId)).toEqual([W.members[0]!.userGroupId]);
    expect(catchup[0]!.tenantId).toBe(W.tenantId);

    // Second tick : rien n'est re-marqué, re-notifié, ni ré-exécuté.
    const eventsBefore = await eventTypes(W, escalated!.instanceId);
    const res2 = await processor({ tenantId: W.tenantId });
    expect(res2).toMatchObject({ markedOverdue: 0, held: 0, escalated: 0 });
    expect((await notifications(W)).filter((n) => n.targetType === 'workflow_suspension_catchup')).toHaveLength(1);
    expect((await timerRow(W, held!.timerId)).attempts).toBe(1); // la minuterie retenue n'est plus réclamée
    expect(await eventTypes(W, escalated!.instanceId)).toEqual(eventsBefore);
  });

  it('deux workers concurrents : chaque minuterie est traitée exactement une fois', async () => {
    const rows = await seed(A, { name: 'concurrence', count: 6 });
    const now = new Date();
    await Promise.all([
      runDueTimers(A.tenantId, prisma, { now, workerId: 'it:A', batchSize: 3, notify: noNotify }),
      runDueTimers(A.tenantId, prisma, { now, workerId: 'it:B', batchSize: 3, notify: noNotify }),
    ]);
    await runDueTimers(A.tenantId, prisma, { now, workerId: 'it:A', batchSize: 10, notify: noNotify });
    for (const row of rows) {
      const events = await eventTypes(A, row.instanceId);
      expect(events.filter((e) => e === 'timer.fired')).toHaveLength(1);
      expect((await timerRow(A, row.timerId)).status).toBe(1);
    }
  });

  describe('bail de réclamation', () => {
    const claim = (workerId: string, now: Date, batchSize = 100) =>
      runAsTenant(L.tenantId, () => claimDueTimers(prisma, { now, workerId, batchSize, leaseSeconds: 120 }));

    it('une minuterie sous bail n\'est pas réclamée par un autre worker, puis est reprise à l\'expiration du bail', async () => {
      const [row] = await seed(L, { name: 'bail', kind: 0 });
      const now = new Date();
      const first = await claim('it:L1', now);
      expect(first.map((c) => c.timerId)).toContain(row!.timerId);
      expect(await timerRow(L, row!.timerId)).toMatchObject({ lockedBy: 'it:L1', attempts: 1, status: 0 });

      const second = await claim('it:L2', new Date(now.getTime() + 60_000));
      expect(second.map((c) => c.timerId)).not.toContain(row!.timerId);

      const third = await claim('it:L3', new Date(now.getTime() + 121_000));
      expect(third.map((c) => c.timerId)).toContain(row!.timerId);
      expect(await timerRow(L, row!.timerId)).toMatchObject({ lockedBy: 'it:L3', attempts: 2 });
      // Libère la minuterie (le tenant est suspendu en fin de spec).
      await runDueTimers(L.tenantId, prisma, { now: new Date(), workerId: 'it:L3', notify: noNotify });
    });

    it('SKIP LOCKED : une ligne verrouillée par une autre transaction est sautée sans bloquer', async () => {
      const [locked, free] = await seed(L, { name: 'verrou', count: 2, kind: 0 });
      const claimed = await runAsTenant(L.tenantId, () =>
        prisma.$transaction(async (tx) => {
          await tx.$queryRaw(Prisma.sql`
            SELECT "wf_timer_id" FROM "wf_timer"
             WHERE "wf_timer_id" = ${locked!.timerId} AND ${sqlTenantFilter()}
               FOR UPDATE`);
          // Autre connexion du même pool : ne doit ni attendre le verrou, ni prendre la ligne verrouillée.
          return claimDueTimers(prisma, { now: new Date(), workerId: 'it:skip', batchSize: 100, leaseSeconds: 120 });
        }),
      );
      const ids = claimed.map((c) => c.timerId);
      expect(ids).toContain(free!.timerId);
      expect(ids).not.toContain(locked!.timerId);
      expect(await timerRow(L, locked!.timerId)).toMatchObject({ lockedBy: null, attempts: 0 });
      await runDueTimers(L.tenantId, prisma, { now: new Date(), workerId: 'it:skip', notify: noNotify });
    });

    it('la réclamation est cloisonnée par tenant : un tenant ne réclame jamais les minuteries d\'un autre', async () => {
      const [rowB] = await seed(B, { name: 'cloisonnement', kind: 0 });
      const claimedInL = await claim('it:iso', new Date());
      expect(claimedInL.map((c) => c.timerId)).not.toContain(rowB!.timerId);
      expect(await timerRow(B, rowB!.timerId)).toMatchObject({ lockedBy: null, attempts: 0 });
    });
  });
});

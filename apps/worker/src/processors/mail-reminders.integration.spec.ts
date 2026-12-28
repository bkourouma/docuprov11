// Rappels de courrier et suspension, sur PostgreSQL RÉEL (base jetable, `WF_TEST_DATABASE_URL`) : les notifications et
// l'horodatage anti-relance sont décidés sous verrou du tenant, dans la transaction qui les écrit.
import { Prisma } from '@prisma/client';
import { runAsPlatform, runAsTenant, type ExtendedPrismaClient } from '@archivage/db';
import { runDateButoireReminders, runInputationReminders } from './mail-reminders.processor';
import {
  asPrismaClient,
  createTestTenant,
  describeDb,
  openTestDb,
  suspendTestTenants,
  type TestTenant,
} from './workflow-integration.helpers';

const HOUR = 3_600_000;
const env = { delaisAlerteHours: 48, delaisAlerteIntervalHours: 6 };

describeDb('rappels de courrier : suspension concurrente (PostgreSQL)', () => {
  const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const now = new Date();
  const created: number[] = [];
  let db: ExtendedPrismaClient;
  let n = 0;

  beforeAll(() => {
    db = openTestDb();
  });
  afterAll(async () => {
    await suspendTestTenants(db, created);
    await db.$disconnect();
  });

  /** Tenant actif avec un courrier échu aujourd'hui et une imputation à échéance proche. */
  async function seed(): Promise<TestTenant> {
    const t = await createTestTenant(db, RUN, `rappel${(n += 1)}`);
    created.push(t.tenantId);
    const who = t.members[0]!.userGroupId;
    await runAsTenant(t.tenantId, async () => {
      const mail = await db.mail.create({
        data: { title: 'Lettre', date: now, mailType: 1, status: 1, valider: true, dateButoire: now, destinataireExpediteur: who },
        select: { mailId: true },
      });
      const type = await db.mailInputationType.create({ data: { label: 'Suivi' }, select: { mailInputationTypeId: true } });
      await db.mailInputation.create({
        data: { mailInputationTypeId: type.mailInputationTypeId, mailId: mail.mailId, userId: who, createdBy: who, deadline: new Date(now.getTime() + 24 * HOUR) },
      });
    });
    return t;
  }

  const stateOf = (t: TestTenant) =>
    runAsTenant(t.tenantId, async () => ({
      notifications: await db.notification.count(),
      stamped: await db.mailInputation.count({ where: { lastReminderSent: { not: null } } }),
    }));

  /** Attend qu'une session de la base soit bloquée par la transaction `pid`. */
  async function waitUntilBlockedBy(pid: number): Promise<void> {
    for (let i = 0; i < 400; i += 1) {
      const rows = await runAsPlatform(
        () => db.$queryRaw<Array<{ n: number }>>(Prisma.sql`
          SELECT count(*)::int AS n FROM pg_stat_activity
           WHERE datname = current_database() AND ${pid}::int = ANY(pg_blocking_pids(pid))`),
        { unscoped: true, reason: 'test : session en attente du verrou' },
      );
      if (rows[0]!.n > 0) return;
      await new Promise((r) => setTimeout(r, 25));
    }
    throw new Error('aucune session en attente du verrou du tenant');
  }

  const jobs = [
    { name: 'échéances', run: () => runDateButoireReminders(asPrismaClient(db), now), stamped: 0 },
    { name: 'imputations', run: () => runInputationReminders(asPrismaClient(db), now, env), stamped: 1 },
  ];

  it.each(jobs)('$name : tenant actif, rappel écrit une fois', async ({ run, stamped }) => {
    const t = await seed();
    await run();
    expect(await stateOf(t)).toEqual({ notifications: 1, stamped });
    await suspendTestTenants(db, [t.tenantId]);
  });

  it.each(jobs)('$name : suspension en cours d’écriture, le rappel attend son issue puis n’a pas lieu', async ({ run }) => {
    const t = await seed();
    let running: Promise<unknown> | undefined;
    // Même séquence que l'api : verrou du tenant, puis changement d'état, dans une transaction.
    await runAsPlatform(() =>
      db.$transaction(
        async (tx) => {
          const [row] = await tx.$queryRaw<Array<{ pid: number }>>(
            Prisma.sql`SELECT pg_backend_pid() AS pid FROM tenant WHERE tenant_id = ${t.tenantId} FOR UPDATE`,
          );
          await tx.tenant.update({ where: { tenantId: t.tenantId }, data: { status: 'suspended' } });
          running = run();
          await waitUntilBlockedBy(row!.pid);
        },
        { timeout: 20_000 },
      ),
    );
    await running;
    expect(await stateOf(t)).toEqual({ notifications: 0, stamped: 0 });
  });
});

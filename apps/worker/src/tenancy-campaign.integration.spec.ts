// Campagne d'étanchéité, côté worker : un traitement de fond réel (rappels d'échéance de courrier) et le
// socle des jobs (`tenant-jobs`) sur PostgreSQL RÉEL, pour deux tenants.
// Exécuté seulement si MT_TEST_DATABASE_URL pointe une base JETABLE (migrée) : jamais la base de
// développement (refus si elle est égale à DATABASE_URL). Aucun Redis : files remplacées par une doublure ;
// aucun envoi d'e-mail (pas d'expéditeur). Les tenants créés ici sont supprimés en fin de suite.
const URL = process.env.MT_TEST_DATABASE_URL || undefined;
const describeDb = URL ? describe : describe.skip;

jest.mock('./logger', () => ({
  logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn(), debug: jest.fn() },
}));
jest.mock('./db', () => {
  const { createPrismaClient } = jest.requireActual('@archivage/db');
  return { prisma: createPrismaClient({ datasourceUrl: process.env.MT_TEST_DATABASE_URL }) };
});

import { createPrismaClient, currentTenantId, runAsPlatform, runAsTenant } from '@archivage/db';
import type { Job } from 'bullmq';
import { runDateButoireReminders } from './processors/mail-reminders.processor';
import {
  enqueueForActiveTenants,
  forEachActiveTenant,
  MissingJobTenantError,
  resetTenantStatusCache,
  tenantProcessor,
  withTenantStamp,
} from './tenant-jobs';

if (URL && process.env.DATABASE_URL && process.env.DATABASE_URL === URL) {
  throw new Error('MT_TEST_DATABASE_URL pointe vers DATABASE_URL : refus de toucher la base de développement.');
}

const unscoped = (reason: string) => ({ unscoped: true, reason }) as const;

describeDb('worker : étanchéité des traitements de fond (PostgreSQL, deux tenants)', () => {
  const db = createPrismaClient({ datasourceUrl: URL });
  const RUN = `${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
  const now = new Date('2026-07-16T13:10:00.000Z');
  const dueDate = new Date('2026-07-23T08:00:00.000Z'); // palier J-7
  const created: number[] = [];
  const world: Record<'A' | 'B', { tenantId: number; userGroupId: number; mailId: number }> = {
    A: { tenantId: 0, userGroupId: 0, mailId: 0 },
    B: { tenantId: 0, userGroupId: 0, mailId: 0 },
  };

  async function seedTenant(key: 'A' | 'B'): Promise<void> {
    const tenant = await runAsPlatform(() =>
      db.tenant.create({
        data: { name: `Worker ${key} ${RUN}`, slug: `worker-${key}-${RUN}`.toLowerCase() },
        select: { tenantId: true },
      }),
    );
    created.push(tenant.tenantId);
    const account = await runAsPlatform(() =>
      db.account.create({
        data: { login: `worker-${key}-${RUN}@campagne.test`, firstName: 'Test', lastName: key, passwordHash: `non-utilisable-${RUN}` },
        select: { accountId: true },
      }),
    );
    const out = await runAsTenant(tenant.tenantId, async () => {
      const group = await db.appGroup.create({ data: { name: `Groupe ${key}` }, select: { groupId: true } });
      const user = await db.appUser.create({
        data: { accountId: account.accountId, username: `worker-${key}-${RUN}`, firstName: 'Test', lastName: key, fullName: `Test ${key}`, passwordHash: `non-utilisable-${RUN}` },
        select: { userId: true },
      });
      const ug = await db.appUserGroup.create({ data: { userId: user.userId, groupId: group.groupId, isDefault: true }, select: { userGroupId: true } });
      const mail = await db.mail.create({
        data: { title: 'Lettre commune', date: now, mailType: 1, status: 1, valider: true, dateButoire: dueDate, destinataireExpediteur: ug.userGroupId },
        select: { mailId: true },
      });
      return { userGroupId: ug.userGroupId, mailId: mail.mailId };
    });
    world[key] = { tenantId: tenant.tenantId, ...out };
  }

  const notificationsOf = (tenantId: number) =>
    runAsTenant(tenantId, () => db.notification.findMany({ select: { recipientUserGroupId: true, targetId: true, tenantId: true } }));
  const job = (data: unknown): Job<{ tenantId?: number }> => ({ id: '1', name: 'essai', data }) as unknown as Job<{ tenantId?: number }>;

  async function dropTenant(tenantId: number): Promise<void> {
    await runAsPlatform(async () => {
      const tables = await db.$queryRaw<{ table_name: string }[]>`
        SELECT c.table_name FROM information_schema.columns c
          JOIN information_schema.tables t ON t.table_schema = c.table_schema AND t.table_name = c.table_name
         WHERE c.table_schema = 'public' AND c.column_name = 'tenant_id' AND t.table_type = 'BASE TABLE' AND c.table_name <> 'tenant'`;
      await db.$transaction(
        async (tx) => {
          await tx.$executeRawUnsafe('SET LOCAL session_replication_role = replica');
          for (const { table_name } of tables) {
            if (!/^[a-z_][a-z0-9_]*$/.test(table_name)) continue;
            await tx.$executeRawUnsafe(`DELETE FROM "${table_name}" WHERE "tenant_id" = ${Math.trunc(tenantId)}`);
          }
          await tx.$executeRawUnsafe(`DELETE FROM "tenant" WHERE "tenant_id" = ${Math.trunc(tenantId)}`);
        },
        { timeout: 120_000 },
      );
    }, unscoped('campagne : suppression des tenants d’essai'));
  }

  beforeAll(async () => {
    await seedTenant('A');
    await seedTenant('B');
  });
  beforeEach(() => resetTenantStatusCache());
  afterAll(async () => {
    for (const id of created) await dropTenant(id).catch(() => undefined);
    await runAsPlatform(
      () => db.account.deleteMany({ where: { login: { endsWith: `-${RUN}@campagne.test` } } }),
      unscoped('campagne : suppression des comptes d’essai'),
    ).catch(() => undefined);
    await db.$disconnect();
  });

  it('rappels d’échéance : chaque tenant notifie ses propres destinataires, jamais ceux de l’autre', async () => {
    await runDateButoireReminders(db as never, now);
    const a = await notificationsOf(world.A.tenantId);
    const b = await notificationsOf(world.B.tenantId);
    expect(a).toHaveLength(1);
    expect(b).toHaveLength(1);
    expect(a[0]).toMatchObject({ recipientUserGroupId: world.A.userGroupId, targetId: world.A.mailId, tenantId: world.A.tenantId });
    expect(b[0]).toMatchObject({ recipientUserGroupId: world.B.userGroupId, targetId: world.B.mailId, tenantId: world.B.tenantId });
    // aucune notification ne vise un acteur ou un courrier de l'autre tenant
    expect(a.some((n) => n.recipientUserGroupId === world.B.userGroupId || n.targetId === world.B.mailId)).toBe(false);
    expect(b.some((n) => n.recipientUserGroupId === world.A.userGroupId || n.targetId === world.A.mailId)).toBe(false);
  });

  it('rappels d’échéance : un tenant suspendu n’est pas balayé', async () => {
    const before = (await notificationsOf(world.B.tenantId)).length;
    await runAsPlatform(() => db.tenant.update({ where: { tenantId: world.B.tenantId }, data: { status: 'suspended' } }), unscoped('campagne : suspension'));
    try {
      await runDateButoireReminders(db as never, now);
      expect((await notificationsOf(world.B.tenantId)).length).toBe(before);
    } finally {
      await runAsPlatform(() => db.tenant.update({ where: { tenantId: world.B.tenantId }, data: { status: 'active' } }), unscoped('campagne : réactivation'));
    }
  });

  it('job d’un tenant : s’exécute dans son contexte et ne lit pas les données de l’autre', async () => {
    const seen: Array<{ tenant: number; mails: number[] }> = [];
    const processor = tenantProcessor(async (j: Job<{ tenantId?: number }>) => {
      const mails = await db.mail.findMany({ select: { mailId: true } });
      seen.push({ tenant: currentTenantId(), mails: mails.map((m) => m.mailId) });
      return j.data.tenantId;
    });
    await processor(job({ tenantId: world.A.tenantId }));
    await processor(job({ tenantId: world.B.tenantId }));
    expect(seen).toEqual([
      { tenant: world.A.tenantId, mails: [world.A.mailId] },
      { tenant: world.B.tenantId, mails: [world.B.mailId] },
    ]);
  });

  it('job sans tenant ou tenant inconnu : refusé ou ignoré, sans lecture', async () => {
    const fn = jest.fn(async () => 'fait');
    const processor = tenantProcessor(fn);
    await expect(processor(job({}))).rejects.toBeInstanceOf(MissingJobTenantError);
    await expect(processor(job({ tenantId: 0 }))).rejects.toBeInstanceOf(MissingJobTenantError);
    await expect(processor(job({ tenantId: '1' }))).rejects.toBeInstanceOf(MissingJobTenantError);
    await expect(processor(job(null))).rejects.toBeInstanceOf(MissingJobTenantError);
    expect(await processor(job({ tenantId: 2_000_000_000 }))).toEqual({ skippedTenant: 'suspended' });
    expect(fn).not.toHaveBeenCalled();
  });

  it('job d’un tenant suspendu : ignoré sans erreur ni exécution', async () => {
    const fn = jest.fn(async () => 'fait');
    const processor = tenantProcessor(fn);
    await runAsPlatform(() => db.tenant.update({ where: { tenantId: world.B.tenantId }, data: { status: 'suspended' } }), unscoped('campagne : suspension'));
    try {
      resetTenantStatusCache();
      expect(await processor(job({ tenantId: world.B.tenantId }))).toEqual({ skippedTenant: 'suspended' });
      expect(fn).not.toHaveBeenCalled();
      expect(await processor(job({ tenantId: world.A.tenantId }))).toBe('fait');
    } finally {
      await runAsPlatform(() => db.tenant.update({ where: { tenantId: world.B.tenantId }, data: { status: 'active' } }), unscoped('campagne : réactivation'));
      resetTenantStatusCache();
    }
  });

  it('balayage et éclatement : un contexte et un job par tenant actif, l’échec de l’un n’arrête pas l’autre', async () => {
    const visited: Array<{ tenant: number; mails: number }> = [];
    const results = await forEachActiveTenant(async (tenantId) => {
      if (tenantId === world.A.tenantId) throw new Error('échec simulé');
      visited.push({ tenant: currentTenantId(), mails: (await db.mail.findMany({ select: { mailId: true } })).length });
      return tenantId;
    }, { onError: () => undefined });
    expect(results.find((r) => r.tenantId === world.A.tenantId)?.ok).toBe(false);
    expect(results.find((r) => r.tenantId === world.B.tenantId)?.ok).toBe(true);
    expect(visited.find((v) => v.tenant === world.B.tenantId)).toEqual({ tenant: world.B.tenantId, mails: 1 });

    const jobs: Array<{ name: string; data: Record<string, unknown>; opts?: { jobId?: string } }> = [];
    const queue = withTenantStamp({
      add: async (name: string, data: object, opts?: { jobId?: string }) => {
        jobs.push({ name, data: data as Record<string, unknown>, opts });
        return {};
      },
    });
    const ids = await enqueueForActiveTenants(queue, 'balayage', { jobIdPrefix: 'campagne' });
    expect(ids).toEqual(expect.arrayContaining([world.A.tenantId, world.B.tenantId]));
    for (const j of jobs) expect(j.data.tenantId).toBe(Number(j.opts?.jobId?.split('-t')[1]));
    expect(new Set(jobs.map((j) => j.data.tenantId)).size).toBe(jobs.length);
  });

  it('file estampillée : le job porte le tenant du contexte, un job sans contexte est refusé', async () => {
    const jobs: Array<Record<string, unknown>> = [];
    const queue = withTenantStamp({
      add: async (_name: string, data: object) => {
        jobs.push(data as Record<string, unknown>);
        return {};
      },
    });
    await runAsTenant(world.A.tenantId, () => queue.add('x', { documentId: 1 }));
    await runAsTenant(world.B.tenantId, () => queue.add('x', { documentId: 1 }));
    expect(jobs.map((j) => j.tenantId)).toEqual([world.A.tenantId, world.B.tenantId]);
    await expect(Promise.resolve().then(() => queue.add('x', { documentId: 1 }))).rejects.toBeDefined();
    // tenant explicite différent du contexte : refusé
    await expect(
      runAsTenant(world.A.tenantId, async () => queue.add('x', { documentId: 1, tenantId: world.B.tenantId })),
    ).rejects.toBeDefined();
    expect(jobs).toHaveLength(2);
  });
});

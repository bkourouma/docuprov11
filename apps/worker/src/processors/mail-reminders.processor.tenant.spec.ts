import { getTenantContext } from '@archivage/db';
import { runDateButoireReminders, runInputationReminders } from './mail-reminders.processor';

const now = new Date('2026-07-16T13:10:00.000Z');
const env = { delaisAlerteHours: 48, delaisAlerteIntervalHours: 6 };

/** Courrier au palier J-7 pour le destinataire donné. */
const dueMail = (mailId: number, who: number) => ({
  mailId,
  title: `Lettre ${mailId}`,
  dateButoire: new Date('2026-07-23T08:00:00.000Z'),
  destinataireExpediteur: who,
  destinataireRoleId: null,
});

interface Calls {
  /** tenantId du contexte au moment de chaque appel Prisma, par méthode. */
  ctx: Array<{ op: string; tenantId: number | undefined }>;
  notifications: Array<{ tenantId: number; recipientUserGroupId: number }>;
  transactions: number;
  /** Courriers d'imputation horodatés (`lastReminderSent`). */
  stamped: number;
}

/**
 * Faux client : chaque méthode note le tenant du contexte courant ; les données sont propres à
 * chaque tenant (courriers, acteurs, paramétrage e-mail).
 */
function makePrisma(opts: {
  tenants: Array<{ tenantId: number; status: string }>;
  mailsByTenant?: Record<number, unknown[]>;
  inputationsByTenant?: Record<number, unknown[]>;
  actorsByTenant?: Record<number, unknown[]>;
  brandByTenant?: Record<number, { orgName: string; contactEmail?: string } | null>;
  failTenant?: number;
  /** Appelé à chaque opération, avec le tenant du contexte : permet de changer l'état d'un tenant en cours de passage. */
  onOp?: (op: string, tenantId: number | undefined) => void;
}) {
  const calls: Calls = { ctx: [], notifications: [], transactions: 0, stamped: 0 };
  const note = (op: string) => {
    const tenantId = getTenantContext()?.tenantId;
    calls.ctx.push({ op, tenantId });
    if (opts.failTenant !== undefined && tenantId === opts.failTenant && op !== 'tenant.findMany')
      throw new Error('échec simulé');
    opts.onOp?.(op, tenantId);
    return tenantId as number;
  };
  const prisma = {
    tenant: {
      findMany: jest.fn(async (args: { where: { status: string } }) => {
        note('tenant.findMany');
        return opts.tenants.filter((t) => t.status === args.where.status);
      }),
      findFirst: jest.fn(async (args: { where: { tenantId: number; status: string } }) => {
        note('tenant.findFirst');
        const { tenantId, status } = args.where;
        return opts.tenants.find((t) => t.tenantId === tenantId && t.status === status) ?? null;
      }),
    },
    /** Verrou du tenant courant (`SELECT status ... FOR SHARE`). */
    $queryRaw: jest.fn(async () => {
      const tenantId = note('tenant.lock');
      return opts.tenants.filter((t) => t.tenantId === tenantId).map(({ status }) => ({ status }));
    }),
    mail: {
      findMany: jest.fn(async () => (opts.mailsByTenant ?? {})[note('mail.findMany')] ?? []),
    },
    mailInputation: {
      findMany: jest.fn(
        async () => (opts.inputationsByTenant ?? {})[note('mailInputation.findMany')] ?? [],
      ),
      updateMany: jest.fn(() => {
        note('mailInputation.updateMany');
        calls.stamped += 1;
        return 'upd';
      }),
    },
    appUserGroup: {
      findMany: jest.fn(
        async () => (opts.actorsByTenant ?? {})[note('appUserGroup.findMany')] ?? [],
      ),
    },
    emailTemplateSetting: {
      findFirst: jest.fn(async (args: { where: { tenantId: number } }) => {
        note('emailTemplateSetting.findFirst');
        return (opts.brandByTenant ?? {})[args.where.tenantId] ?? null;
      }),
    },
    notification: {
      createMany: jest.fn(
        (args: { data: Array<{ tenantId: number; recipientUserGroupId: number }> }) => {
          note('notification.createMany');
          calls.notifications.push(...args.data);
          return 'notif';
        },
      ),
    },
    $transaction: jest.fn(async (run: (tx: unknown) => Promise<unknown>): Promise<unknown> => {
      note('$transaction');
      calls.transactions += 1;
      return run(prisma);
    }),
  };
  return { prisma, calls };
}

const actor = (id: number, email: string) => ({
  userGroupId: id,
  user: { email, fullName: email, username: email, locale: 'fr' },
});

const fakeMailer = () => ({
  enabled: true,
  send: jest.fn().mockResolvedValue(true),
  close: jest.fn(),
});

describe('rappels de courriers : balayage par tenant', () => {
  it('ne balaie que les tenants actifs, chacun dans son contexte', async () => {
    const { prisma, calls } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
        { tenantId: 3, status: 'suspended' },
      ],
      mailsByTenant: { 1: [dueMail(1, 10)], 2: [dueMail(2, 20)], 3: [dueMail(3, 30)] },
    });

    const res = await runDateButoireReminders(prisma as never, now);

    expect(res).toEqual({ scanned: 2, notified: 2 });
    const mailTenants = calls.ctx.filter((c) => c.op === 'mail.findMany').map((c) => c.tenantId);
    expect(mailTenants).toEqual([1, 2]);
    expect(calls.ctx.some((c) => c.tenantId === 3)).toBe(false);
  });

  it('la liste des tenants est lue en contexte plateforme (pas de contexte tenant)', async () => {
    const { prisma, calls } = makePrisma({ tenants: [] });
    await runDateButoireReminders(prisma as never, now);
    expect(calls.ctx).toEqual([{ op: 'tenant.findMany', tenantId: undefined }]);
  });

  it("l'échec chez un tenant n'empêche pas les autres (échéances)", async () => {
    const { prisma, calls } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
      ],
      mailsByTenant: { 1: [dueMail(1, 10)], 2: [dueMail(2, 20)] },
      failTenant: 1,
    });

    const res = await runDateButoireReminders(prisma as never, now);

    expect(res).toEqual({ scanned: 1, notified: 1 });
    expect(calls.notifications).toEqual([
      expect.objectContaining({ tenantId: 2, recipientUserGroupId: 20 }),
    ]);
  });

  it("l'échec chez un tenant n'empêche pas les autres (imputations)", async () => {
    const inputation = (id: number, user: number) => ({
      mailInputationId: id,
      deadline: new Date('2026-07-17T10:00:00.000Z'),
      lastReminderSent: null,
      userId: user,
      createdBy: user,
      mail: { mailId: id, title: `Dossier ${id}` },
    });
    const { prisma, calls } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
      ],
      inputationsByTenant: { 1: [inputation(5, 10)], 2: [inputation(6, 20)] },
      failTenant: 1,
    });

    const res = await runInputationReminders(prisma as never, now, env);

    expect(res).toEqual({ scanned: 1, notified: 1 });
    expect(calls.notifications.map((n) => n.tenantId)).toEqual([2]);
  });

  it('les notifications de chaque tenant portent son tenantId et ses seuls destinataires', async () => {
    const { prisma, calls } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
      ],
      mailsByTenant: { 1: [dueMail(1, 10)], 2: [dueMail(2, 20)] },
    });

    await runDateButoireReminders(prisma as never, now);

    expect(calls.notifications).toEqual([
      expect.objectContaining({ tenantId: 1, recipientUserGroupId: 10 }),
      expect.objectContaining({ tenantId: 2, recipientUserGroupId: 20 }),
    ]);
    // Chaque écriture a été émise dans le contexte du tenant qu'elle porte.
    const writes = calls.ctx.filter((c) => c.op === 'notification.createMany');
    expect(writes.map((w) => w.tenantId)).toEqual([1, 2]);
  });

  it("la transaction d'imputation est ouverte et exécutée dans le contexte du tenant", async () => {
    const { prisma, calls } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
      ],
      inputationsByTenant: {
        2: [
          {
            mailInputationId: 6,
            deadline: new Date('2026-07-17T10:00:00.000Z'),
            lastReminderSent: null,
            userId: 20,
            createdBy: 21,
            mail: { mailId: 6, title: 'Dossier B' },
          },
        ],
      },
    });

    const res = await runInputationReminders(prisma as never, now, env);

    expect(res).toEqual({ scanned: 1, notified: 2 });
    expect(calls.transactions).toBe(1);
    const tx = calls.ctx.filter((c) =>
      ['$transaction', 'notification.createMany', 'mailInputation.updateMany'].includes(c.op),
    );
    expect(tx.every((c) => c.tenantId === 2)).toBe(true);
    expect(calls.notifications.every((n) => n.tenantId === 2)).toBe(true);
  });

  it('chaque tenant envoie ses e-mails avec sa propre identité', async () => {
    const { prisma } = makePrisma({
      tenants: [
        { tenantId: 1, status: 'active' },
        { tenantId: 2, status: 'active' },
      ],
      mailsByTenant: { 1: [dueMail(1, 10)], 2: [dueMail(2, 20)] },
      actorsByTenant: { 1: [actor(10, 'a@a.ci')], 2: [actor(20, 'b@b.ci')] },
      brandByTenant: {
        1: { orgName: 'Organisation A', contactEmail: 'contact@a.ci' },
        2: { orgName: 'Organisation B', contactEmail: 'contact@b.ci' },
      },
    });
    const mailer = fakeMailer();

    await runDateButoireReminders(prisma as never, now, mailer as never, {
      archivesPath: 'D:/inexistant',
    });

    const sent = mailer.send.mock.calls.map((c) => c[0]);
    expect(sent.find((s) => s.to === 'a@a.ci').brand.orgName).toBe('Organisation A');
    expect(sent.find((s) => s.to === 'b@b.ci').brand.orgName).toBe('Organisation B');
    expect(sent.find((s) => s.to === 'a@a.ci')).toMatchObject({
      fromName: 'Organisation A',
      replyTo: 'contact@a.ci',
    });
    expect(sent.find((s) => s.to === 'b@b.ci')).toMatchObject({
      fromName: 'Organisation B',
      replyTo: 'contact@b.ci',
    });
    // L'identité est lue avec le tenantId explicite du tenant en cours.
    const lookups = prisma.emailTemplateSetting.findFirst.mock.calls.map((c) => c[0]);
    expect(lookups).toEqual([{ where: { tenantId: 1 } }, { where: { tenantId: 2 } }]);
  });

  it('aucun tenant actif : résultat vide, aucune requête tenant', async () => {
    const { prisma, calls } = makePrisma({ tenants: [{ tenantId: 3, status: 'suspended' }] });
    const res = await runInputationReminders(prisma as never, now, env);
    expect(res).toEqual({ scanned: 0, notified: 0 });
    expect(calls.ctx).toHaveLength(1);
  });
});

describe('rappels de courriers : état du tenant vérifié au moment d’agir', () => {
  const inputation = (id: number, user: number) => ({
    mailInputationId: id,
    deadline: new Date('2026-07-17T10:00:00.000Z'),
    lastReminderSent: null,
    userId: user,
    createdBy: user,
    mail: { mailId: id, title: `Dossier ${id}` },
  });

  /** Deux tenants actifs ayant chacun un rappel dû ; `suspendOn` suspend le tenant 2 pendant l'opération indiquée. */
  function scenario(suspendOn: { op: string; tenantId: number }) {
    const tenants = [
      { tenantId: 1, status: 'active' },
      { tenantId: 2, status: 'active' },
    ];
    const fake = makePrisma({
      tenants,
      mailsByTenant: { 1: [dueMail(1, 10)], 2: [dueMail(2, 20)] },
      inputationsByTenant: { 1: [inputation(5, 10)], 2: [inputation(6, 20)] },
      actorsByTenant: { 1: [actor(10, 'a@a.ci')], 2: [actor(20, 'b@b.ci')] },
      onOp: (op, tenantId) => {
        if (op === suspendOn.op && tenantId === suspendOn.tenantId) tenants[1]!.status = 'suspended';
      },
    });
    return { ...fake, mailer: fakeMailer() };
  }

  const jobs = [
    {
      name: 'échéances',
      read: 'mail.findMany',
      stamped: 0,
      run: (f: ReturnType<typeof scenario>) =>
        runDateButoireReminders(f.prisma as never, now, f.mailer as never, { archivesPath: 'D:/inexistant' }),
    },
    {
      name: 'imputations',
      read: 'mailInputation.findMany',
      stamped: 1,
      run: (f: ReturnType<typeof scenario>) =>
        runInputationReminders(f.prisma as never, now, env, f.mailer as never, { archivesPath: 'D:/inexistant' }),
    },
  ];

  it.each(jobs)('$name : un tenant suspendu avant son tour n’est ni lu ni notifié', async ({ run, read, stamped }) => {
    const f = scenario({ op: 'notification.createMany', tenantId: 1 });

    expect(await run(f)).toEqual({ scanned: 1, notified: 1 });

    expect(f.calls.ctx.some((c) => c.op === read && c.tenantId === 2)).toBe(false);
    expect(f.calls.notifications.map((n) => n.tenantId)).toEqual([1]);
    expect(f.calls.stamped).toBe(stamped);
    expect(f.mailer.send.mock.calls.map((c) => c[0].to)).toEqual(['a@a.ci']);
  });

  it.each(jobs)(
    '$name : un tenant suspendu pendant son propre traitement ne reçoit ni notification ni e-mail',
    async ({ run, read, stamped }) => {
      const f = scenario({ op: read, tenantId: 2 });

      expect(await run(f)).toEqual({ scanned: 2, notified: 1 });

      expect(f.calls.notifications.map((n) => n.tenantId)).toEqual([1]);
      expect(f.calls.stamped).toBe(stamped);
      expect(f.mailer.send.mock.calls.map((c) => c[0].to)).toEqual(['a@a.ci']);
    },
  );

  it('l’état est lu sous verrou, dans la transaction, avant toute écriture', async () => {
    const f = scenario({ op: 'jamais', tenantId: 0 });
    await runInputationReminders(f.prisma as never, now, env);
    const order = f.calls.ctx.filter((c) => c.tenantId === 1).map((c) => c.op);
    const from = order.indexOf('$transaction');
    expect(order.slice(from, from + 4)).toEqual([
      '$transaction',
      'tenant.lock',
      'notification.createMany',
      'mailInputation.updateMany',
    ]);
  });
});

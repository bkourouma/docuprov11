import { createPrismaClient, runAsPlatform, runAsTenant, sqlTenantFilter, type ExtendedPrismaClient } from '@archivage/db';
import { AgentBlockedError, type AgentUsage } from '../agent.contracts';
import { AgentGateService } from './agent-gate.service';
import { ensureTenantGlobalBudgetRow } from './wf-budget-global-row';

// Test d'intégration du budget des agents sur une VRAIE base PostgreSQL JETABLE (atomicité de l'UPDATE
// conditionnel, verrous, rollback, index partiel de la ligne globale, isolation entre tenants). Ne
// s'exécute que si WF_TEST_DATABASE_URL est définie ; la base doit contenir toutes les migrations
// (socle multi-tenant compris). JAMAIS la base de développement : le test refuse de tourner si l'URL est
// celle de DATABASE_URL.
//
// Client ÉTENDU (cloisonnement actif) comme en production. Deux tenants NEUFS sont créés pour la suite
// (contexte plateforme), sans ligne budgétaire : la ligne globale de chacun est créée à la demande. Tout
// ce qui a été créé est supprimé à la fin.

const url = process.env.WF_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Budget des agents — intégration PostgreSQL'
  : 'Budget des agents — intégration PostgreSQL (IGNORÉ : définir WF_TEST_DATABASE_URL vers une base jetable pour l’exécuter)';

const usage = (cost: number): AgentUsage => ({ promptTokens: 1, completionTokens: 1, cost });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

suite(title, () => {
  jest.setTimeout(120_000);

  let prisma: ExtendedPrismaClient;
  let gate: AgentGateService;
  let seq = 0;
  let A = 0;
  let B = 0;
  const createdDefinitions = new Map<number, number[]>();

  beforeAll(async () => {
    if (process.env.DATABASE_URL && process.env.DATABASE_URL === url) {
      throw new Error('WF_TEST_DATABASE_URL pointe vers DATABASE_URL : refus de toucher la base de développement.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    await prisma.$connect();
    const stamp = `${Date.now().toString(36)}`;
    const [a, b] = await runAsPlatform(() =>
      Promise.all(
        ['a', 'b'].map((k) =>
          prisma.tenant.create({ data: { name: `Essai budget ${k} ${stamp}`, slug: `essai-budget-${k}-${stamp}` } }),
        ),
      ),
    );
    A = a!.tenantId;
    B = b!.tenantId;
    createdDefinitions.set(A, []);
    createdDefinitions.set(B, []);
    const ai = { getEffectiveConfig: () => Promise.resolve({ mode: 1 }) };
    gate = new AgentGateService(prisma as never, ai as never);
  });

  afterAll(async () => {
    if (!prisma) return;
    for (const tenantId of [A, B].filter((t) => t > 0)) {
      await runAsTenant(tenantId, async () => {
        await prisma.wfBudget.deleteMany({});
        await prisma.wfDefinition.deleteMany({ where: { wfDefinitionId: { in: createdDefinitions.get(tenantId) ?? [] } } });
      });
    }
    await runAsPlatform(() => prisma.tenant.deleteMany({ where: { tenantId: { in: [A, B].filter((t) => t > 0) } } }));
    await prisma.$disconnect();
  });

  /** Ligne globale du tenant dans un état connu : cumulé, consommé nul, plafond et arrêt donnés. */
  async function resetGlobal(tenantId: number, over: { cap?: number | null; stop?: boolean } = {}): Promise<void> {
    const stop = over.stop ?? false;
    await runAsTenant(tenantId, async () => {
      await ensureTenantGlobalBudgetRow(prisma);
      await prisma.wfBudget.updateMany({
        where: { definitionId: null },
        data: {
          periodKind: 2,
          capAmount: over.cap === undefined || over.cap === null ? null : over.cap.toFixed(4),
          consumedAmount: 0,
          consumedTokens: 0,
          emergencyStop: stop,
          emergencyStopAt: stop ? new Date() : null,
        },
      });
    });
  }

  /** Nouveau workflow du tenant (+ ligne budgétaire facultative). */
  async function newWorkflow(
    tenantId: number,
    budget: { cap?: number | null; consumed?: number; stop?: boolean; periodKind?: number } | null,
  ): Promise<number> {
    seq += 1;
    return runAsTenant(tenantId, async () => {
      const def = await prisma.wfDefinition.create({ data: { name: `wf-budget-test-${Date.now()}-${seq}`, status: 1 } });
      createdDefinitions.get(tenantId)!.push(def.wfDefinitionId);
      if (budget) {
        const stop = budget.stop ?? false;
        await prisma.wfBudget.create({
          data: {
            definitionId: def.wfDefinitionId,
            periodKind: budget.periodKind ?? 2,
            capAmount: budget.cap === undefined || budget.cap === null ? null : budget.cap.toFixed(4),
            consumedAmount: (budget.consumed ?? 0).toFixed(4),
            emergencyStop: stop,
            emergencyStopAt: stop ? new Date() : null,
          },
        });
      }
      return def.wfDefinitionId;
    });
  }

  const rowOf = (tenantId: number, definitionId: number | null) =>
    runAsTenant(tenantId, () => prisma.wfBudget.findFirst({ where: { definitionId } }));
  const consumed = async (tenantId: number, definitionId: number | null): Promise<number> =>
    Number((await rowOf(tenantId, definitionId))?.consumedAmount);

  async function fire(tenantId: number, definitionId: number, n: number, cost: number) {
    const results = await Promise.allSettled(
      Array.from({ length: n }, () => runAsTenant(tenantId, () => gate.reserve({ definitionId }, usage(cost)))),
    );
    const accepted = results.filter((r) => r.status === 'fulfilled').length;
    const reasons = results
      .filter((r): r is PromiseRejectedResult => r.status === 'rejected')
      .map((r) => (r.reason instanceof AgentBlockedError ? r.reason.reason : `inattendu: ${String(r.reason)}`));
    return { accepted, reasons };
  }

  it('ligne globale créée à la demande par des réservations concurrentes : une seule ligne, 25 acceptées sur 40', async () => {
    expect(await rowOf(A, null)).toBeNull();
    const def = await newWorkflow(A, { cap: 25 });
    const { accepted, reasons } = await fire(A, def, 40, 1);
    expect(accepted).toBe(25);
    expect(new Set(reasons)).toEqual(new Set(['budget_exceeded_workflow']));
    expect(await consumed(A, def)).toBe(25);
    expect(await runAsTenant(A, () => prisma.wfBudget.count({ where: { definitionId: null } }))).toBe(1);
    expect(await consumed(A, null)).toBe(25);
    expect(Number((await rowOf(A, def))?.consumedTokens)).toBe(50);
    expect(await rowOf(B, null)).toBeNull(); // rien n'a été créé chez l'autre tenant
  });

  it('index partiel : une seule ligne globale par tenant (ON CONFLICT sans effet, doublon direct refusé)', async () => {
    await resetGlobal(A);
    expect(await runAsTenant(A, () => ensureTenantGlobalBudgetRow(prisma))).toBe(0);
    await expect(
      runAsTenant(A, () =>
        prisma.$executeRaw`INSERT INTO "wf_budget" ("tenant_id", "definition_id") VALUES (${A}, NULL)`,
      ),
    ).rejects.toThrow();
    expect(await runAsTenant(A, () => prisma.wfBudget.count({ where: { definitionId: null } }))).toBe(1);
  });

  it('40 réservations concurrentes de coût 1 sur un plafond GLOBAL de 25 : exactement 25 acceptées', async () => {
    await resetGlobal(A, { cap: 25 });
    const def = await newWorkflow(A, { cap: null });
    const other = await newWorkflow(A, null); // sans ligne : seul le global s'applique
    const [a, b] = await Promise.all([fire(A, def, 20, 1), fire(A, other, 20, 1)]);
    expect(a.accepted + b.accepted).toBe(25);
    expect(new Set([...a.reasons, ...b.reasons])).toEqual(new Set(['budget_exceeded_global']));
    expect(await consumed(A, null)).toBe(25);
    expect(await consumed(A, def)).toBe(a.accepted);
    expect(await rowOf(A, other)).toBeNull();
  });

  it('deux tenants en concurrence : chacun son plafond global, consommations séparées', async () => {
    await resetGlobal(A, { cap: 10 });
    await resetGlobal(B, { cap: 15 });
    const defA = await newWorkflow(A, null);
    const defB = await newWorkflow(B, null);
    const [a, b] = await Promise.all([fire(A, defA, 30, 1), fire(B, defB, 30, 1)]);
    expect(a.accepted).toBe(10);
    expect(b.accepted).toBe(15);
    expect(await consumed(A, null)).toBe(10);
    expect(await consumed(B, null)).toBe(15);
  });

  it('arrêt d’urgence global du tenant A : 0 acceptée chez A, le tenant B n’est pas arrêté', async () => {
    await resetGlobal(A, { cap: null, stop: true });
    await resetGlobal(B, { cap: null });
    const defA = await newWorkflow(A, { cap: null });
    const defB = await newWorkflow(B, { cap: null });
    const [a, b] = await Promise.all([fire(A, defA, 10, 1), fire(B, defB, 10, 1)]);
    expect(a.accepted).toBe(0);
    expect(new Set(a.reasons)).toEqual(new Set(['emergency_stop_global']));
    expect(b.accepted).toBe(10);
    expect(await consumed(A, null)).toBe(0);
    expect(await consumed(A, defA)).toBe(0);
    expect(await consumed(B, null)).toBe(10);
    await expect(runAsTenant(A, () => gate.assertRunnable({ definitionId: defA }))).rejects.toMatchObject({
      reason: 'emergency_stop_global',
    });
    await expect(runAsTenant(B, () => gate.assertRunnable({ definitionId: defB }))).resolves.toBeUndefined();
  });

  it('arrêt d’urgence d’un workflow : 0 acceptée, le global est intact (rollback), un autre workflow passe', async () => {
    await resetGlobal(A, { cap: null });
    const stopped = await newWorkflow(A, { stop: true });
    const free = await newWorkflow(A, { cap: null });
    const { accepted, reasons } = await fire(A, stopped, 10, 1);
    expect(accepted).toBe(0);
    expect(new Set(reasons)).toEqual(new Set(['emergency_stop_workflow']));
    expect(await consumed(A, null)).toBe(0);
    await expect(runAsTenant(A, () => gate.assertRunnable({ definitionId: stopped }))).rejects.toMatchObject({
      reason: 'emergency_stop_workflow',
    });
    await expect(runAsTenant(A, () => gate.assertRunnable({ definitionId: free }))).resolves.toBeUndefined();
    expect((await fire(A, free, 3, 1)).accepted).toBe(3);
    // Le tenant B qui désigne ce workflow ne voit pas sa ligne : seul son propre global s'applique.
    await resetGlobal(B, { cap: null });
    expect((await fire(B, stopped, 2, 1)).accepted).toBe(2);
    expect(await consumed(A, stopped)).toBe(0);
  });

  it('les verrous de ligne d’un tenant ne bloquent pas l’autre', async () => {
    await resetGlobal(A, { cap: null });
    await resetGlobal(B, { cap: null });
    const defA = await newWorkflow(A, null);
    const defB = await newWorkflow(B, null);
    let releaseLock!: () => void;
    const held = new Promise<void>((r) => (releaseLock = r));
    let locked!: () => void;
    const lockTaken = new Promise<void>((r) => (locked = r));
    // Transaction du tenant A qui garde sa ligne globale verrouillée.
    const holder = runAsTenant(A, () =>
      prisma.$transaction(
        async (tx) => {
          await tx.$executeRaw`UPDATE "wf_budget" SET "updated_at" = now() WHERE "definition_id" IS NULL AND ${sqlTenantFilter()}`;
          locked();
          await held;
        },
        { maxWait: 5_000, timeout: 30_000 },
      ),
    );
    await lockTaken;
    let aDone = false;
    const pendingA = runAsTenant(A, () => gate.reserve({ definitionId: defA }, usage(1))).then(() => {
      aDone = true;
    });
    const t0 = Date.now();
    await runAsTenant(B, () => gate.reserve({ definitionId: defB }, usage(1)));
    expect(Date.now() - t0).toBeLessThan(3_000);
    await sleep(500);
    expect(aDone).toBe(false); // A attend son propre verrou
    releaseLock();
    await holder;
    await pendingA;
    expect(await consumed(A, null)).toBe(1);
    expect(await consumed(B, null)).toBe(1);
  });

  it('rollback global : quand le workflow refuse, la réservation globale déjà faite est annulée', async () => {
    await resetGlobal(A, { cap: 100 });
    const def = await newWorkflow(A, { cap: 3, consumed: 3 });
    await expect(runAsTenant(A, () => gate.reserve({ definitionId: def }, usage(1)))).rejects.toMatchObject({
      reason: 'budget_exceeded_workflow',
    });
    expect(await consumed(A, null)).toBe(0);
    expect(Number((await rowOf(A, null))?.consumedTokens)).toBe(0);
    expect(await consumed(A, def)).toBe(3);
  });

  it('settle remplace l’estimation par le réel ; release la retire ; la consommation reste >= 0', async () => {
    await resetGlobal(A, { cap: null });
    await resetGlobal(B, { cap: null });
    const def = await newWorkflow(A, { cap: 100 });
    await runAsTenant(A, async () => {
      const r1 = await gate.reserve({ definitionId: def }, usage(10));
      await gate.settle(r1, { promptTokens: 1, completionTokens: 1, cost: 4 });
    });
    expect(await consumed(A, def)).toBe(4);
    expect(await consumed(A, null)).toBe(4);
    await runAsTenant(A, async () => {
      const r2 = await gate.reserve({ definitionId: def }, usage(6));
      await gate.settle(r2, { promptTokens: 1, completionTokens: 1, cost: 600 }); // ne refuse jamais
    });
    expect(await consumed(A, def)).toBe(604);
    const r3 = await runAsTenant(A, () => gate.reserve({ definitionId: def }, usage(1))).catch(() => null);
    expect(r3).toBeNull(); // plafond dépassé : refus
    const def2 = await newWorkflow(A, { cap: null });
    const r4 = await runAsTenant(A, () => gate.reserve({ definitionId: def2 }, usage(5)));
    await runAsTenant(B, () => gate.release(r4)); // autre tenant : sans effet
    expect(await consumed(A, def2)).toBe(5);
    await runAsTenant(A, () => gate.release(r4));
    expect(await consumed(A, def2)).toBe(0);
    expect(await consumed(A, null)).toBe(604);
    expect(await consumed(B, null)).toBe(0);
  });

  it('remise à zéro de la période échue : journalier et mensuel oui, cumulé jamais', async () => {
    await resetGlobal(A, { cap: null });
    const daily = await newWorkflow(A, { cap: 20, consumed: 10, periodKind: 1 });
    const monthly = await newWorkflow(A, { cap: 20, consumed: 10, periodKind: 0 });
    const cumulative = await newWorkflow(A, { cap: 20, consumed: 10, periodKind: 2 });
    const sameDay = await newWorkflow(A, { cap: 20, consumed: 10, periodKind: 1 });
    await runAsTenant(A, async () => {
      await prisma.$executeRaw`UPDATE "wf_budget" SET "period_start" = ((now() AT TIME ZONE 'UTC')::date - 1)
        WHERE "definition_id" IN (${daily}, ${cumulative}) AND ${sqlTenantFilter()}`;
      await prisma.$executeRaw`UPDATE "wf_budget" SET "period_start" = (date_trunc('month', (now() AT TIME ZONE 'UTC')::date) - interval '1 day')::date
        WHERE "definition_id" = ${monthly} AND ${sqlTenantFilter()}`;
      for (const id of [daily, monthly, cumulative, sameDay]) await gate.reserve({ definitionId: id }, usage(5));
    });
    expect(await consumed(A, daily)).toBe(5);
    expect(await consumed(A, monthly)).toBe(5);
    expect(await consumed(A, cumulative)).toBe(15);
    expect(await consumed(A, sameDay)).toBe(15); // période en cours : pas de remise à zéro
    const today = await runAsTenant(A, () =>
      prisma.$queryRaw<{ d: string }[]>`SELECT to_char((now() AT TIME ZONE 'UTC')::date, 'YYYY-MM-DD') AS d`,
    );
    expect((await rowOf(A, daily))?.periodStart.toISOString().slice(0, 10)).toBe(today[0]?.d);
  });
});

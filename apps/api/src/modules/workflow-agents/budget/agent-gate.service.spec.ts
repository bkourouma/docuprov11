import { runAsPlatform, runAsTenant } from '@archivage/db';
import { AgentBlockedError, type AgentBlockReason, type AgentReservation } from '../agent.contracts';
import { AgentGateService } from './agent-gate.service';
import { createBudgetFake, type BudgetFake } from './wf-budget.fake';

// Faux Prisma (`wf-budget.fake.ts`) : opérations de modèle cloisonnées par le VRAI crochet de l'extension,
// SQL brut interprété d'après son texte (filtre tenant appliqué seulement s'il est présent dans la requête),
// `$transaction` avec annulation complète. Tenants 1 et 2.

const T1 = 1;
const T2 = 2;

/** Base : ligne globale du tenant 1 sans plafond ni arrêt. */
function fake(global: Record<string, unknown> | null = {}): BudgetFake {
  const f = createBudgetFake();
  if (global) f.addBudget(T1, null, global);
  return f;
}

function build(f: BudgetFake, mode: number | Error = 1) {
  const ai = {
    getEffectiveConfig: jest.fn(() => (mode instanceof Error ? Promise.reject(mode) : Promise.resolve({ mode }))),
  };
  return new AgentGateService(f.prisma as never, ai as never);
}

/** Exécute dans le contexte du tenant (1 par défaut). */
const as = <R>(fn: () => R, tenantId = T1): R => runAsTenant(tenantId, fn);

async function reason(p: Promise<unknown>): Promise<AgentBlockReason> {
  try {
    await p;
  } catch (err) {
    expect(err).toBeInstanceOf(AgentBlockedError);
    return (err as AgentBlockedError).reason;
  }
  throw new Error('un AgentBlockedError était attendu');
}

const use = (cost: number, prompt = 10, completion = 5) => ({ promptTokens: prompt, completionTokens: completion, cost });
const consumed = (f: BudgetFake, tenantId: number, def: number | null) => Number(f.row(tenantId, def)?.consumedAmount);

describe('AgentGateService.assertRunnable', () => {
  it('passe quand l’IA est active et qu’aucun arrêt d’urgence n’est posé', async () => {
    const f = fake();
    f.addBudget(T1, 7);
    await expect(as(() => build(f).assertRunnable({ definitionId: 7 }))).resolves.toBeUndefined();
  });

  it('IA désactivée (mode 0) => ai_disabled, avant toute lecture du budget', async () => {
    const f = fake();
    expect(await reason(as(() => build(f, 0).assertRunnable({ definitionId: 7 })))).toBe('ai_disabled');
    expect(f.modelCalls).toEqual([]);
    expect(f.captured).toEqual([]);
  });

  it('arrêt d’urgence global => emergency_stop_global (prioritaire sur celui du workflow)', async () => {
    const f = fake({ emergencyStop: true });
    f.addBudget(T1, 7, { emergencyStop: true });
    expect(await reason(as(() => build(f).assertRunnable({ definitionId: 7 })))).toBe('emergency_stop_global');
  });

  it('arrêt d’urgence du workflow => emergency_stop_workflow ; un autre workflow n’est pas touché', async () => {
    const f = fake();
    f.addBudget(T1, 7, { emergencyStop: true });
    f.addBudget(T1, 8);
    const gate = build(f);
    expect(await reason(as(() => gate.assertRunnable({ definitionId: 7 })))).toBe('emergency_stop_workflow');
    await expect(as(() => gate.assertRunnable({ definitionId: 8 }))).resolves.toBeUndefined();
  });

  it('échec fermé : lecture du budget en erreur => budget_unavailable', async () => {
    const f = fake();
    f.failing.add('wfBudget.findMany');
    expect(await reason(as(() => build(f).assertRunnable({ definitionId: 7 })))).toBe('budget_unavailable');
  });

  it('échec fermé : lecture de la configuration IA en erreur => budget_unavailable', async () => {
    const f = fake();
    expect(await reason(as(() => build(f, new Error('boom')).assertRunnable({ definitionId: 7 })))).toBe(
      'budget_unavailable',
    );
  });

  it('ligne globale absente : créée pour le tenant courant (défauts, sans arrêt), puis l’exécution passe', async () => {
    const f = fake(null);
    await expect(as(() => build(f).assertRunnable({ definitionId: 7 }))).resolves.toBeUndefined();
    expect(f.budgets()).toHaveLength(1);
    expect(f.row(T1, null)).toMatchObject({ tenantId: T1, capAmount: null, emergencyStop: false, periodKind: 0 });
  });

  it('échec fermé : ligne globale absente et non créable => budget_unavailable, rien n’est écrit', async () => {
    const f = fake(null);
    f.state.failRaw = true;
    expect(await reason(as(() => build(f).assertRunnable({ definitionId: 7 })))).toBe('budget_unavailable');
    expect(f.budgets()).toHaveLength(0);
  });

  it('échec fermé hors contexte tenant (aucun contexte, ou plateforme) : budget_unavailable', async () => {
    const f = fake();
    expect(await reason(build(f).assertRunnable({ definitionId: 7 }))).toBe('budget_unavailable');
    expect(await reason(runAsPlatform(() => build(f).assertRunnable({ definitionId: 7 })))).toBe('budget_unavailable');
  });
});

describe('AgentGateService.reserve', () => {
  it('ligne globale validée par une transaction concurrente entre le débit et sa lecture : débitée, pas « plafond atteint »', async () => {
    const f = fake(null);
    f.addBudget(T1, 7);
    const prisma = f.prisma as unknown as { $queryRaw: (...args: unknown[]) => Promise<unknown> };
    const query = prisma.$queryRaw;
    let first = true;
    prisma.$queryRaw = (...args: unknown[]) => {
      if (!first) return query(...args);
      first = false; // le premier débit ne voit pas la ligne, qui apparaît juste après
      f.addBudget(T1, null);
      return Promise.resolve([]);
    };
    await as(() => build(f).reserve({ definitionId: 7 }, use(1)));
    expect(consumed(f, T1, null)).toBe(1);
  });

  it('débite la ligne globale et celle du workflow, renvoie une réservation à id aléatoire', async () => {
    const f = fake();
    f.addBudget(T1, 7, { capAmount: '100' });
    const gate = build(f);
    const a = await as(() => gate.reserve({ definitionId: 7 }, use(2)));
    const b = await as(() => gate.reserve({ definitionId: 7 }, use(3)));
    expect(a.id).not.toBe(b.id);
    expect(a).toMatchObject({ definitionId: 7, reserved: { cost: 2, promptTokens: 10, completionTokens: 5 } });
    expect(f.row(T1, null)).toMatchObject({ consumedAmount: 5, consumedTokens: 30 });
    expect(f.row(T1, 7)).toMatchObject({ consumedAmount: 5, consumedTokens: 30 });
  });

  it('sans ligne workflow : pas de plafond workflow, seul le global s’applique', async () => {
    const f = fake({ capAmount: '10' });
    const gate = build(f);
    await as(() => gate.reserve({ definitionId: 7 }, use(10)));
    expect(f.row(T1, 7)).toBeUndefined();
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(1))))).toBe('budget_exceeded_global');
  });

  it('refuse AVANT dépassement : consommé + estimation > plafond => budget_exceeded_workflow, rien n’est débité', async () => {
    const f = fake();
    f.addBudget(T1, 7, { capAmount: '10', consumedAmount: 8 });
    const gate = build(f);
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(3))))).toBe('budget_exceeded_workflow');
    expect(consumed(f, T1, 7)).toBe(8);
    await expect(as(() => gate.reserve({ definitionId: 7 }, use(2)))).resolves.toBeDefined();
    expect(consumed(f, T1, 7)).toBe(10);
  });

  it('plafond global dépassé => budget_exceeded_global', async () => {
    const f = fake({ capAmount: '5', consumedAmount: 5 });
    expect(await reason(as(() => build(f).reserve({ definitionId: 7 }, use(1))))).toBe('budget_exceeded_global');
  });

  it('plafond nul : tout appel coûteux est refusé', async () => {
    const f = fake({ capAmount: '0' });
    expect(await reason(as(() => build(f).reserve({ definitionId: 7 }, use(0.0001))))).toBe('budget_exceeded_global');
  });

  it('arrêt d’urgence global / workflow => refus (et pas un dépassement)', async () => {
    const fG = fake({ emergencyStop: true });
    expect(await reason(as(() => build(fG).reserve({ definitionId: 7 }, use(1))))).toBe('emergency_stop_global');
    const fW = fake();
    fW.addBudget(T1, 7, { emergencyStop: true });
    expect(await reason(as(() => build(fW).reserve({ definitionId: 7 }, use(1))))).toBe('emergency_stop_workflow');
  });

  it('ROLLBACK COMPLET : quand le workflow refuse, la réservation globale déjà faite est annulée', async () => {
    const f = fake();
    f.addBudget(T1, 7, { capAmount: '1' });
    const gate = build(f);
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(5))))).toBe('budget_exceeded_workflow');
    expect(f.row(T1, null)).toMatchObject({ consumedAmount: 0, consumedTokens: 0 });
    expect(f.row(T1, 7)).toMatchObject({ consumedAmount: 0, consumedTokens: 0 });
  });

  it('ordre fixe : la ligne globale est traitée avant celle du workflow', async () => {
    const f = fake();
    f.addBudget(T1, 7);
    await as(() => build(f).reserve({ definitionId: 7 }, use(1)));
    const incs = f.captured.filter((c) => c.sql.includes('RETURNING'));
    expect(incs).toHaveLength(2);
    expect(incs[0]!.sql).toContain('"definition_id" IS NULL');
    expect(incs[1]!.sql).toContain('"definition_id" = ?');
  });

  it('incrément atomique et conditionnel : un seul UPDATE porte le plafond, l’arrêt d’urgence, RETURNING', async () => {
    const f = fake();
    await as(() => build(f).reserve({ definitionId: 7 }, use(1)));
    const inc = f.captured.find((c) => c.sql.includes('RETURNING'))!.sql;
    expect(inc).toMatch(/^\s*UPDATE "wf_budget"/);
    expect(inc).toContain('NOT "emergency_stop"');
    expect(inc).toContain('"consumed_amount" + ?::numeric <= "cap_amount"');
    expect(inc).toContain('"consumed_tokens" = "consumed_tokens" +');
  });

  it('remise à zéro de la période échue avant l’incrément : mensuel et journalier, jamais le cumulé', async () => {
    const f = fake();
    await as(() => build(f).reserve({ definitionId: 7 }, use(1)));
    const sqls = f.captured.map((c) => c.sql);
    const reset = sqls.find((s) => s.includes('date_trunc'));
    expect(reset).toBeDefined();
    expect(reset).toContain('"period_kind" = 0');
    expect(reset).toContain('"period_kind" = 1');
    expect(reset).not.toContain('"period_kind" = 2');
    expect(reset).toContain("AT TIME ZONE 'UTC'");
    expect(sqls.indexOf(reset as string)).toBeLessThan(sqls.findIndex((s) => s.includes('RETURNING')));
  });

  it('remise à zéro effective : période journalière échue remise à zéro, cumulée conservée', async () => {
    const f = fake({ periodKind: 2 });
    const yesterday = new Date(Date.now() - 86_400_000);
    f.addBudget(T1, 7, { periodKind: 1, periodStart: yesterday, consumedAmount: 9, capAmount: '10' });
    f.addBudget(T1, 8, { periodKind: 2, periodStart: yesterday, consumedAmount: 9, capAmount: '10' });
    const gate = build(f);
    await expect(as(() => gate.reserve({ definitionId: 7 }, use(5)))).resolves.toBeDefined();
    expect(consumed(f, T1, 7)).toBe(5);
    expect(await reason(as(() => gate.reserve({ definitionId: 8 }, use(5))))).toBe('budget_exceeded_workflow');
  });

  it('échec fermé : erreur de base pendant la réservation => budget_unavailable', async () => {
    const f = fake();
    f.state.failTransactions = true;
    expect(await reason(as(() => build(f).reserve({ definitionId: 7 }, use(1))))).toBe('budget_unavailable');
  });

  it('estimation invalide (NaN, négative) => budget_unavailable', async () => {
    const gate = build(fake());
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(Number.NaN))))).toBe('budget_unavailable');
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(-1))))).toBe('budget_unavailable');
  });

  it('ligne globale absente : créée pour le tenant courant dans la transaction, puis débitée', async () => {
    const f = fake(null);
    const gate = build(f);
    await as(() => gate.reserve({ definitionId: 7 }, use(4)));
    expect(f.budgets()).toHaveLength(1);
    expect(f.row(T1, null)).toMatchObject({ tenantId: T1, consumedAmount: 4, capAmount: null, emergencyStop: false });
    // Pas de seconde création : la ligne existe.
    await as(() => gate.reserve({ definitionId: 7 }, use(1)));
    expect(f.budgets()).toHaveLength(1);
    expect(f.captured.filter((c) => c.sql.includes('INSERT INTO "wf_budget"'))).toHaveLength(1);
    expect(consumed(f, T1, null)).toBe(5);
  });

  it('création paresseuse annulée avec la transaction quand le workflow refuse', async () => {
    const f = fake(null);
    f.addBudget(T1, 7, { emergencyStop: true });
    expect(await reason(as(() => build(f).reserve({ definitionId: 7 }, use(1))))).toBe('emergency_stop_workflow');
    expect(f.row(T1, null)).toBeUndefined();
  });

  it('échec fermé hors contexte tenant : aucune requête, budget_unavailable', async () => {
    const f = fake();
    expect(await reason(build(f).reserve({ definitionId: 7 }, use(1)))).toBe('budget_unavailable');
    expect(await reason(runAsPlatform(() => build(f).reserve({ definitionId: 7 }, use(1))))).toBe('budget_unavailable');
    expect(f.captured).toEqual([]);
    expect(consumed(f, T1, null)).toBe(0);
  });
});

describe('AgentGateService.settle / release', () => {
  async function reserved(f: BudgetFake, cost: number, gate = build(f)): Promise<[AgentGateService, AgentReservation]> {
    return [gate, await as(() => gate.reserve({ definitionId: 7 }, use(cost, 100, 50)))];
  }
  const withWorkflow = () => {
    const f = fake();
    f.addBudget(T1, 7, { capAmount: '100' });
    return f;
  };

  it('settle remplace l’estimation par le réel (vers le bas)', async () => {
    const f = withWorkflow();
    const [gate, r] = await reserved(f, 10);
    await as(() => gate.settle(r, { promptTokens: 40, completionTokens: 10, cost: 4 }));
    expect(f.row(T1, null)).toMatchObject({ consumedAmount: 4, consumedTokens: 50 });
    expect(f.row(T1, 7)).toMatchObject({ consumedAmount: 4, consumedTokens: 50 });
  });

  it('settle ne refuse jamais, même si le réel dépasse le plafond', async () => {
    const f = withWorkflow();
    const [gate, r] = await reserved(f, 90);
    await expect(as(() => gate.settle(r, { promptTokens: 1, completionTokens: 1, cost: 500 }))).resolves.toBeUndefined();
    expect(consumed(f, T1, 7)).toBe(500);
  });

  it('la consommation ne devient jamais négative', async () => {
    const f = withWorkflow();
    const [gate, r] = await reserved(f, 10);
    f.row(T1, 7)!.consumedAmount = 2; // remise à zéro de période entre-temps, par exemple
    f.row(T1, null)!.consumedTokens = 5;
    await as(() => gate.settle(r, { promptTokens: 0, completionTokens: 0, cost: 0 }));
    expect(f.row(T1, 7)).toMatchObject({ consumedAmount: 0, consumedTokens: 0 });
    expect(f.row(T1, null)?.consumedTokens).toBe(0);
  });

  it('release retire l’estimation ; un second release est sans effet', async () => {
    const f = withWorkflow();
    const [gate, r] = await reserved(f, 10);
    await as(() => gate.release(r));
    expect(f.row(T1, 7)).toMatchObject({ consumedAmount: 0, consumedTokens: 0 });
    await as(() => gate.reserve({ definitionId: 7 }, use(3)));
    await as(() => gate.release(r));
    expect(consumed(f, T1, 7)).toBe(3);
  });

  it('ne touche que les lignes débitées (pas de ligne workflow à la réservation)', async () => {
    const f = fake();
    const gate = build(f);
    const r = await as(() => gate.reserve({ definitionId: 7 }, use(5)));
    f.addBudget(T1, 7); // ligne créée après coup
    await as(() => gate.release(r));
    expect(consumed(f, T1, null)).toBe(0);
    expect(consumed(f, T1, 7)).toBe(0);
    expect(f.captured.filter((c) => c.sql.includes('GREATEST') && c.sql.includes('"definition_id" = ?'))).toHaveLength(0);
  });

  it('ne lève jamais : une erreur de base est journalisée sans contenu', async () => {
    const f = withWorkflow();
    const [gate, r] = await reserved(f, 10);
    f.state.failTransactions = true;
    const logSpy = jest.spyOn(gate['logger'], 'error').mockImplementation(() => undefined);
    await expect(as(() => gate.settle(r, { promptTokens: 1, completionTokens: 1, cost: 1 }))).resolves.toBeUndefined();
    await expect(as(() => gate.release(r))).resolves.toBeUndefined();
    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(String(logSpy.mock.calls[0]?.[0])).not.toContain('connexion perdue');
  });

  it('soldée seulement dans le tenant qui a réservé : ailleurs ou hors contexte, rien n’est écrit', async () => {
    const f = withWorkflow();
    f.addBudget(T2, null, { consumedAmount: 50 });
    const [gate, r] = await reserved(f, 10);
    const logSpy = jest.spyOn(gate['logger'], 'error').mockImplementation(() => undefined);
    const before = f.captured.length;
    await as(() => gate.release(r), T2);
    await gate.release(r);
    expect(f.captured.length).toBe(before);
    expect(consumed(f, T2, null)).toBe(50);
    expect(consumed(f, T1, null)).toBe(10);
    expect(logSpy).toHaveBeenCalledTimes(2);
    // La réservation reste ouverte : soldée ensuite dans son tenant.
    await as(() => gate.release(r));
    expect(consumed(f, T1, null)).toBe(0);
    expect(consumed(f, T1, 7)).toBe(0);
  });
});

describe('AgentGateService : budget propre à chaque tenant', () => {
  /** Tenants 1 et 2 : chacun sa ligne globale et une ligne de workflow (7 pour 1, 8 pour 2). */
  function twoTenants(t1: Record<string, unknown> = {}, t2: Record<string, unknown> = {}) {
    const f = createBudgetFake();
    f.addBudget(T1, null, t1);
    f.addBudget(T2, null, t2);
    f.addBudget(T1, 7);
    f.addBudget(T2, 8);
    return f;
  }

  it('l’arrêt d’urgence global du tenant 1 n’arrête pas le tenant 2', async () => {
    const f = twoTenants({ emergencyStop: true });
    const gate = build(f);
    expect(await reason(as(() => gate.assertRunnable({ definitionId: 7 }), T1))).toBe('emergency_stop_global');
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(1)), T1))).toBe('emergency_stop_global');
    await expect(as(() => gate.assertRunnable({ definitionId: 8 }), T2)).resolves.toBeUndefined();
    await expect(as(() => gate.reserve({ definitionId: 8 }, use(1)), T2)).resolves.toBeDefined();
    expect(consumed(f, T2, null)).toBe(1);
    expect(consumed(f, T1, null)).toBe(0);
  });

  it('l’arrêt d’urgence d’un workflow du tenant 1 est ignoré pour le tenant 2 (ligne invisible)', async () => {
    const f = twoTenants();
    f.row(T1, 7)!.emergencyStop = true;
    const gate = build(f);
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(1)), T1))).toBe('emergency_stop_workflow');
    // Le tenant 2 désigne le même identifiant : la ligne du tenant 1 n'existe pas pour lui.
    await expect(as(() => gate.assertRunnable({ definitionId: 7 }), T2)).resolves.toBeUndefined();
    const r = await as(() => gate.reserve({ definitionId: 7 }, use(2)), T2);
    expect(consumed(f, T1, 7)).toBe(0);
    expect(consumed(f, T2, null)).toBe(2);
    await as(() => gate.release(r), T2);
    expect(consumed(f, T2, null)).toBe(0);
  });

  it('le plafond atteint du tenant 1 ne limite pas le tenant 2 ; la consommation reste séparée', async () => {
    const f = twoTenants({ capAmount: '5', consumedAmount: 5 }, { capAmount: '100' });
    const gate = build(f);
    expect(await reason(as(() => gate.reserve({ definitionId: 7 }, use(1)), T1))).toBe('budget_exceeded_global');
    const r = await as(() => gate.reserve({ definitionId: 8 }, use(30)), T2);
    await as(() => gate.settle(r, { promptTokens: 1, completionTokens: 1, cost: 20 }), T2);
    expect(consumed(f, T2, null)).toBe(20);
    expect(consumed(f, T2, 8)).toBe(20);
    expect(consumed(f, T1, null)).toBe(5);
    expect(consumed(f, T1, 7)).toBe(0);
  });

  it('création paresseuse : la ligne globale du tenant 2 est créée pour lui seul', async () => {
    const f = fake({ capAmount: '3', consumedAmount: 3, emergencyStop: true, emergencyStopAt: new Date() });
    const gate = build(f);
    await expect(as(() => gate.reserve({ definitionId: 8 }, use(2)), T2)).resolves.toBeDefined();
    expect(f.row(T2, null)).toMatchObject({ tenantId: T2, consumedAmount: 2, capAmount: null, emergencyStop: false });
    expect(f.row(T1, null)).toMatchObject({ consumedAmount: 3, emergencyStop: true });
    expect(f.budgets().filter((r) => r.definitionId === null)).toHaveLength(2);
  });

  it('SQL brut : chaque requête porte le tenant courant en paramètre (jamais un autre)', async () => {
    for (const tenantId of [T1, T2]) {
      const f = createBudgetFake();
      f.addBudget(tenantId, 7, { capAmount: '100' });
      const gate = build(f);
      const r1 = await as(() => gate.reserve({ definitionId: 7 }, use(3)), tenantId); // + création paresseuse
      await as(() => gate.settle(r1, use(2)), tenantId);
      const r2 = await as(() => gate.reserve({ definitionId: 7 }, use(1)), tenantId);
      await as(() => gate.release(r2), tenantId);
      f.row(tenantId, 7)!.capAmount = '0';
      await reason(as(() => gate.reserve({ definitionId: 7 }, use(1)), tenantId)); // diagnostic
      const kinds = new Set<string>();
      for (const c of f.captured) {
        expect(c.contextTenant).toBe(tenantId);
        if (c.sql.includes('INSERT INTO "wf_budget"')) {
          expect(c.values[0]).toBe(tenantId);
          kinds.add('insert');
          continue;
        }
        expect(c.tenantParam).toBe(tenantId);
        expect(c.values.filter((v) => v === (tenantId === T1 ? T2 : T1))).toEqual([]);
        kinds.add(
          c.sql.includes('date_trunc')
            ? 'reset'
            : c.sql.includes('RETURNING')
              ? 'increment'
              : c.sql.includes('GREATEST')
                ? 'delta'
                : 'diagnose',
        );
      }
      expect([...kinds].sort()).toEqual(['delta', 'diagnose', 'increment', 'insert', 'reset']);
    }
  });
});

describe('AgentGateService.costOf', () => {
  const KEYS = ['WF_AGENT_COST_PER_1K_PROMPT', 'WF_AGENT_COST_PER_1K_COMPLETION'] as const;
  const saved: Record<string, string | undefined> = {};
  beforeEach(() => KEYS.forEach((k) => ((saved[k] = process.env[k]), delete process.env[k])));
  afterEach(() =>
    KEYS.forEach((k) => (saved[k] === undefined ? delete process.env[k] : (process.env[k] = saved[k]))),
  );
  const gate = () => build(fake());

  it('tarif par défaut : 5 / 15 par 1000 jetons', () => {
    expect(gate().costOf({ promptTokens: 1000, completionTokens: 1000 })).toBe(20);
    expect(gate().costOf({ promptTokens: 2000, completionTokens: 0 })).toBe(10);
    expect(gate().costOf({ promptTokens: 0, completionTokens: 500 })).toBe(7.5);
  });

  it('tarif lu dans l’environnement', () => {
    process.env.WF_AGENT_COST_PER_1K_PROMPT = '2';
    process.env.WF_AGENT_COST_PER_1K_COMPLETION = '0.5';
    expect(gate().costOf({ promptTokens: 1000, completionTokens: 2000 })).toBe(3);
  });

  it('valeurs invalides (texte, négatif, vide) => défauts', () => {
    process.env.WF_AGENT_COST_PER_1K_PROMPT = 'abc';
    process.env.WF_AGENT_COST_PER_1K_COMPLETION = '-4';
    expect(gate().costOf({ promptTokens: 1000, completionTokens: 1000 })).toBe(20);
    process.env.WF_AGENT_COST_PER_1K_PROMPT = '';
    expect(gate().costOf({ promptTokens: 1000, completionTokens: 0 })).toBe(5);
  });

  it('jetons négatifs ou non finis comptés pour 0', () => {
    expect(gate().costOf({ promptTokens: -5, completionTokens: Number.NaN })).toBe(0);
  });
});

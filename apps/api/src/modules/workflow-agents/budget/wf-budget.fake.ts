// Faux client Prisma pour les tests du budget des agents (`wf_budget`), SANS base de données.
//
// - Les opérations de modèle passent par le VRAI crochet de l'extension de cloisonnement
//   (`createFakeClient`, DMMF du client généré) : filtres et rattachement au tenant viennent du socle.
// - Le SQL brut est interprété d'après son texte, sur les mêmes lignes : la condition tenant n'est
//   appliquée QUE si la requête la porte (`"tenant_id" = ?`), comme en PostgreSQL. Une requête sans
//   filtre tenant toucherait donc les lignes de tous les tenants : les tests le verraient.
// - `$transaction` annule toutes les écritures de `wf_budget` si le rappel lève (comme PostgreSQL).
import {
  Prisma,
  getTenantContext,
  getTenantScope,
  TenantContextMissingError,
  type DmmfDatamodelLike,
} from '@archivage/db';
import { createFakeClient, InMemoryDb } from '../../../common/tenant/in-memory-prisma.fake';

type Row = Record<string, unknown>;

/** Une requête brute capturée (texte avec `?`, valeurs aplaties, tenant du contexte d'exécution). */
export interface CapturedSql {
  sql: string;
  values: unknown[];
  /** Valeur liée à `"tenant_id" = ?` (indéfinie si la requête ne filtre pas par tenant). */
  tenantParam: unknown;
  /** Tenant du contexte au moment de l'exécution. */
  contextTenant: number | null;
}

const DATAMODEL = Prisma.dmmf.datamodel as unknown as DmmfDatamodelLike & { models: never[] };
const TODAY = (): Date => new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`);

/** Valeurs par défaut des colonnes de `wf_budget` (celles de la table). */
export function budgetDefaults(): Row {
  return {
    definitionId: null,
    periodKind: 0,
    periodStart: TODAY(),
    capAmount: null,
    consumedAmount: 0,
    consumedTokens: 0,
    alertThreshold: '0.8',
    currency: 'XOF',
    emergencyStop: false,
    emergencyStopAt: null,
    emergencyStopBy: null,
    emergencyStopReason: null,
    updatedAt: new Date('2026-11-21T10:00:00.000Z'),
    updatedBy: null,
  };
}

class BudgetDb extends InMemoryDb {
  override execute(model: string, operation: string, args: Record<string, unknown>): unknown {
    if (model === 'WfBudget' && (operation === 'create' || operation === 'createMany')) {
      const withDefaults = (d: unknown) => ({ ...budgetDefaults(), ...(d as Row) });
      const data = Array.isArray(args.data) ? args.data.map(withDefaults) : withDefaults(args.data);
      return super.execute(model, operation, { ...args, data });
    }
    return super.execute(model, operation, args);
  }
}

/** Indice de la valeur liée au `?` qui termine `marker` (le premier `?` de la requête vaut 0). */
function paramAfter(q: Prisma.Sql, marker: string): unknown {
  const at = q.sql.indexOf(marker);
  if (at < 0) return undefined;
  const upto = q.sql.slice(0, at + marker.length);
  const n = upto.split('?').length - 1;
  return q.values[n - 1];
}

function monthKey(d: Date): number {
  return d.getUTCFullYear() * 12 + d.getUTCMonth();
}

export function createBudgetFake() {
  const db = new BudgetDb(DATAMODEL as never);
  const client = createFakeClient(db, DATAMODEL as never) as unknown as Record<string, unknown>;
  const captured: CapturedSql[] = [];
  let seq = 0;
  const state = { failTransactions: false, failRaw: false };

  const budgets = (): Row[] => db.rows('WfBudget');

  /** Lignes visées par une requête brute : définition (globale ou non) et, si présent, tenant lié. */
  function targets(q: Prisma.Sql): Row[] {
    const tenant = paramAfter(q, '"tenant_id" = ?');
    const definitionId = q.sql.includes('"definition_id" IS NULL') ? null : paramAfter(q, '"definition_id" = ?');
    return budgets().filter(
      (r) => (tenant === undefined || r.tenantId === tenant) && r.definitionId === definitionId,
    );
  }

  function interpret(q: Prisma.Sql): unknown {
    const sql = q.sql;
    if (!sql.includes('"wf_budget"')) throw new Error('SQL inattendu');
    if (sql.includes('INSERT INTO "wf_budget"')) {
      if (!sql.includes('ON CONFLICT ("tenant_id") WHERE "definition_id" IS NULL DO NOTHING')) {
        throw new Error('INSERT sans ON CONFLICT sur l’index partiel');
      }
      const tenantId = paramAfter(q, 'VALUES (?');
      if (budgets().some((r) => r.tenantId === tenantId && r.definitionId === null)) return 0;
      budgets().push({ ...budgetDefaults(), wfBudgetId: 9000 + ++seq, tenantId });
      return 1;
    }
    if (sql.includes('date_trunc')) {
      const today = TODAY();
      let n = 0;
      for (const r of targets(q)) {
        const start = r.periodStart as Date;
        const due =
          (r.periodKind === 0 && monthKey(start) < monthKey(today)) ||
          (r.periodKind === 1 && start.getTime() < today.getTime());
        if (!due) continue;
        Object.assign(r, { consumedAmount: 0, consumedTokens: 0, periodStart: today });
        n += 1;
      }
      return n;
    }
    if (sql.includes('RETURNING')) {
      const cost = Number(paramAfter(q, '"consumed_amount" = "consumed_amount" + ?'));
      const tokens = Number(paramAfter(q, '"consumed_tokens" = "consumed_tokens" + ?'));
      const out: { wf_budget_id: number }[] = [];
      for (const r of targets(q)) {
        const cap = r.capAmount === null ? null : Number(r.capAmount);
        if (r.emergencyStop || (cap !== null && Number(r.consumedAmount) + cost > cap)) continue;
        r.consumedAmount = Number(r.consumedAmount) + cost;
        r.consumedTokens = Number(r.consumedTokens) + tokens;
        out.push({ wf_budget_id: r.wfBudgetId as number });
      }
      return out;
    }
    if (sql.includes('SELECT "emergency_stop"')) {
      return targets(q).map((r) => ({ emergency_stop: r.emergencyStop }));
    }
    if (sql.includes('GREATEST')) {
      const cost = Number(paramAfter(q, 'GREATEST(0, "consumed_amount" + ?'));
      const tokens = Number(paramAfter(q, 'GREATEST(0, "consumed_tokens" + ?'));
      const rows = targets(q);
      for (const r of rows) {
        r.consumedAmount = Math.max(0, Number(r.consumedAmount) + cost);
        r.consumedTokens = Math.max(0, Number(r.consumedTokens) + tokens);
      }
      return rows.length;
    }
    throw new Error('SQL inattendu');
  }

  /** Exécution brute : un contexte (tenant ou plateforme) est exigé, comme par l'extension. */
  function raw(strings: TemplateStringsArray, ...values: unknown[]): Promise<unknown> {
    return Promise.resolve().then(() => {
      if (!getTenantScope()) throw new TenantContextMissingError();
      if (state.failRaw) throw new Error('base injoignable');
      const q = Prisma.sql(strings, ...(values as Prisma.Sql[]));
      captured.push({
        sql: q.sql,
        values: q.values,
        tenantParam: paramAfter(q, '"tenant_id" = ?'),
        contextTenant: getTenantContext()?.tenantId ?? null,
      });
      return interpret(q);
    });
  }

  // Délégués de modèle instrumentés : appels journalisés (`wfBudget.findMany`…), pannes simulables.
  const modelCalls: string[] = [];
  const failing = new Set<string>();
  const delegates: Record<string, unknown> = {};
  for (const [name, delegate] of Object.entries(client)) {
    if (name.startsWith('$')) continue;
    delegates[name] = new Proxy(delegate as Record<string, (a?: unknown) => Promise<unknown>>, {
      get: (target, op: string) => (args?: unknown) => {
        const key = `${name}.${op}`;
        modelCalls.push(key);
        if (failing.has(key)) return Promise.reject(new Error('base injoignable'));
        return target[op]!(args);
      },
    });
  }

  const prisma: Record<string, unknown> = {
    ...delegates,
    $executeRaw: raw,
    $queryRaw: raw,
    $transaction: async (fn: (tx: unknown) => Promise<unknown>) => {
      if (state.failTransactions) throw new Error('connexion perdue');
      const saved = budgets().map((r) => ({ ...r }));
      try {
        return await fn(prisma);
      } catch (err) {
        db.tables.set('WfBudget', saved);
        throw err;
      }
    },
  };

  /** Ajoute une ligne `wf_budget` pour un tenant (hors extension : préparation du test). */
  function addBudget(tenantId: number, definitionId: number | null, over: Row = {}): Row {
    const row = { ...budgetDefaults(), wfBudgetId: 100 + ++seq, tenantId, definitionId, ...over };
    budgets().push(row);
    return row;
  }

  /** Ajoute une définition de workflow dans un tenant. */
  function addDefinition(tenantId: number, wfDefinitionId: number): void {
    db.rows('WfDefinition').push({ wfDefinitionId, tenantId, name: `wf-${wfDefinitionId}`, status: 1 });
  }

  const row = (tenantId: number, definitionId: number | null): Row | undefined =>
    budgets().find((r) => r.tenantId === tenantId && r.definitionId === definitionId);

  return { db, prisma, captured, state, modelCalls, failing, budgets, addBudget, addDefinition, row };
}

export type BudgetFake = ReturnType<typeof createBudgetFake>;

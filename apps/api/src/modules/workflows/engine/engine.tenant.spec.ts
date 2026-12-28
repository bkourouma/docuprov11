import { runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import { WfInstanceStatus } from '@archivage/types';
import type { PrismaClient } from '@prisma/client';
import { WorkflowEngine } from './engine';
import { WfExecutorRegistry } from './executor-registry';

// Cloisonnement du moteur (doubles, sans base) : SQL brut filtré par le tenant courant, identifiants
// relus dans le tenant, balayage de reprise tenant par tenant.

const NOW = new Date('2026-12-18T10:00:00.000Z');
const GRAPH = { schemaVersion: 1, start: 's', steps: [{ key: 's', name: 'Étape', type: 'formulaire', next: [] }] };

interface RawCall {
  kind: 'query' | 'exec';
  sql: string;
  values: unknown[];
}

/** Aplatit un appel `tag\`...\`` (chaînes + valeurs, dont des `Prisma.Sql` imbriqués) en texte et valeurs liées. */
function flatten(strings: TemplateStringsArray, values: unknown[]): { sql: string; values: unknown[] } {
  let sql = '';
  const bound: unknown[] = [];
  strings.forEach((chunk, i) => {
    sql += chunk;
    if (i >= values.length) return;
    const v = values[i] as { sql?: string; values?: unknown[] } | unknown;
    if (v !== null && typeof v === 'object' && 'sql' in (v as object) && 'values' in (v as object)) {
      sql += (v as { sql: string }).sql;
      bound.push(...(v as { values: unknown[] }).values);
    } else {
      sql += '?';
      bound.push(v);
    }
  });
  return { sql, values: bound };
}

function resumeFixture(suspendedSecondsAgo = 120) {
  const raw: RawCall[] = [];
  const row = {
    wfInstanceId: 1n,
    definitionVersionId: 5,
    status: WfInstanceStatus.Suspended,
    context: {},
    startedBy: 10,
    rowVersion: 0,
    startedAt: NOW,
    updatedAt: NOW,
    finishedAt: null,
    errorMessage: null,
    definitionId: 2,
    parentInstanceId: null,
    subjectType: null,
    subjectId: null,
    triggerId: null,
    idempotencyKey: null,
    dueAt: null,
  };
  const tx = {
    $queryRaw: jest.fn(async (s: TemplateStringsArray, ...v: unknown[]) => {
      raw.push({ kind: 'query', ...flatten(s, v) });
      return [{ row_version: 0 }];
    }),
    $executeRaw: jest.fn(async (s: TemplateStringsArray, ...v: unknown[]) => {
      raw.push({ kind: 'exec', ...flatten(s, v) });
      return 1;
    }),
    wfInstance: {
      findUniqueOrThrow: jest.fn(async () => row),
      updateMany: jest.fn(async () => ({ count: 1 })),
    },
    wfDefinitionVersion: {
      findUniqueOrThrow: jest.fn(async () => ({ graph: GRAPH, definition: { name: 'Demande' } })),
    },
    wfEventLog: {
      findFirst: jest.fn(async () => ({ occurredAt: new Date(NOW.getTime() - suspendedSecondsAgo * 1000) })),
      create: jest.fn(async () => ({ wfEventLogId: 1n })),
    },
    wfTask: { findMany: jest.fn(async () => [{ wfTaskId: 9n, status: 0, taskType: 1 }]) },
    wfInboxItem: { count: jest.fn(async () => 1) },
  };
  const prisma = { $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)) } as unknown as PrismaClient;
  const engine = new WorkflowEngine(prisma, { now: () => NOW });
  return { engine, raw, tx };
}

describe('WorkflowEngine : SQL brut cloisonné', () => {
  it('reprise : verrou et décalages d’échéances liés au tenant courant', async () => {
    const f = resumeFixture();
    await runAsTenant(7, () => f.engine.resumeInstance({ instanceId: '1', actor: { kind: 'user', userGroupId: 10 } }));
    expect(f.raw).toHaveLength(4);
    for (const call of f.raw) {
      expect(call.sql).toContain('"tenant_id" = ?');
      // Le tenant est la première valeur liée de la condition ; aucune valeur de tenant interpolée dans le texte.
      expect(call.values).toContain(7);
      expect(call.sql).not.toMatch(/tenant_id" = 7/);
    }
    expect(f.raw.map((c) => c.sql.match(/"(wf_\w+)"/)?.[1])).toEqual(['wf_instance', 'wf_timer', 'wf_task', 'wf_inbox_item']);
  });

  it('le tenant lié change avec le contexte (tenant 8)', async () => {
    const f = resumeFixture();
    await runAsTenant(8, () => f.engine.resumeInstance({ instanceId: '1', actor: { kind: 'user', userGroupId: 10 } }));
    expect(f.raw.every((c) => c.values.includes(8) && !c.values.includes(7))).toBe(true);
  });

  it('hors contexte tenant ou en contexte plateforme : la requête brute échoue', async () => {
    const f = resumeFixture();
    const input = { instanceId: '1', actor: { kind: 'user' as const, userGroupId: 10 } };
    await expect(f.engine.resumeInstance(input)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => f.engine.resumeInstance(input))).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(f.raw).toHaveLength(0);
  });
});

describe('WorkflowEngine : identifiants relus dans le tenant', () => {
  function startFixture(opts: { userGroup: boolean; trigger: boolean }) {
    const tx = {
      wfDefinition: { findUnique: jest.fn(async () => ({ name: 'Demande', status: 1 })) },
      wfDefinitionVersion: { findFirst: jest.fn(async () => ({ wfDefinitionVersionId: 5, graph: GRAPH })) },
      appUserGroup: { findUnique: jest.fn(async () => (opts.userGroup ? { userGroupId: 10 } : null)) },
      wfTrigger: { findUnique: jest.fn(async () => (opts.trigger ? { wfTriggerId: 4 } : null)) },
      wfInstance: { create: jest.fn() },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: unknown) => unknown) => fn(tx)),
      wfInstance: { findFirst: jest.fn(async () => null) },
    } as unknown as PrismaClient;
    return { engine: new WorkflowEngine(prisma, { now: () => NOW }), tx };
  }

  it('lanceur inconnu du tenant : refus avant toute écriture', async () => {
    const f = startFixture({ userGroup: false, trigger: true });
    await expect(runAsTenant(1, () => f.engine.startInstance({ definitionId: 2, startedBy: 10 }))).rejects.toMatchObject({
      code: 'INVALID_INPUT',
    });
    expect(f.tx.wfInstance.create).not.toHaveBeenCalled();
  });

  it('déclencheur inconnu du tenant : refus avant toute écriture', async () => {
    const f = startFixture({ userGroup: true, trigger: false });
    await expect(
      runAsTenant(1, () => f.engine.startInstance({ definitionId: 2, startedBy: 10, triggerId: 4 })),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
    expect(f.tx.wfInstance.create).not.toHaveBeenCalled();
  });
});

describe('WorkflowEngine.rescanExecutors : un contexte par tenant actif', () => {
  function rescanFixture(failingTenant?: number, onVisit?: (tenantId: number, statuses: Map<number, string>) => void) {
    const seen: number[] = [];
    const statuses = new Map([1, 2, 3].map((id) => [id, 'active']));
    const registry = new WfExecutorRegistry();
    registry.register({ taskType: 'agent', execute: jest.fn() } as never);
    const prisma = {
      tenant: {
        findMany: jest.fn(async (args: { where: { status: string } }) => {
          expect(args.where).toEqual({ status: 'active' });
          return [{ tenantId: 1 }, { tenantId: 2 }, { tenantId: 3 }];
        }),
        findFirst: jest.fn(async ({ where }: { where: { tenantId: number; status: string } }) =>
          statuses.get(where.tenantId) === where.status ? { tenantId: where.tenantId } : null,
        ),
      },
      wfTask: {
        findMany: jest.fn(async () => {
          const { currentTenantId } = await import('@archivage/db');
          const id = currentTenantId();
          seen.push(id);
          onVisit?.(id, statuses);
          if (id === failingTenant) throw new Error('boom');
          return [];
        }),
      },
    } as unknown as PrismaClient;
    const errors: string[] = [];
    const engine = new WorkflowEngine(prisma, { registry, onBackgroundError: (_e, c) => errors.push(c.stage) });
    return { engine, seen, errors, prisma };
  }

  it('chaque tenant actif est traité dans son propre contexte', async () => {
    const f = rescanFixture();
    await f.engine.rescanExecutors();
    expect(f.seen).toEqual([1, 2, 3]);
  });

  it('l’échec d’un tenant n’interrompt pas les autres', async () => {
    const f = rescanFixture(2);
    await expect(f.engine.rescanExecutors()).resolves.toBe(0);
    expect(f.seen).toEqual([1, 2, 3]);
    expect(f.errors).toEqual(['rescan']);
  });

  it('l’état de chaque tenant est relu quand vient son tour : suspendu entre-temps, il est ignoré', async () => {
    const f = rescanFixture(undefined, (id, statuses) => {
      if (id === 1) statuses.set(2, 'suspended');
    });
    await f.engine.rescanExecutors();
    expect(f.seen).toEqual([1, 3]);
    expect(f.errors).toEqual([]);
  });

  it('dans un contexte tenant : seul ce tenant est traité', async () => {
    const f = rescanFixture();
    await runAsTenant(2, () => f.engine.rescanExecutors());
    expect(f.seen).toEqual([2]);
  });
});

// Isolation par tenant du service d'évaluation : double de base qui, comme le client étendu, ne voit que
// les lignes du tenant courant ; le tenant 1 ne voit ni ne modifie jamais le tenant 2.
import { NotFoundException } from '@nestjs/common';
import { currentTenantId, Prisma, runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { AuthUser } from '../../auth/auth.types';
import type { AgentIdentity, AgentRunInput } from '../agent.contracts';
import type { LoadedAgentConfig } from '../agent-config.loader';
import { TENANT_1, TENANT_2 } from '../tenant-test';
import { EvalService } from './eval.service';

const NOW = new Date('2026-12-18T10:00:00.000Z');
const actor: AuthUser = { userId: 1, username: 'conc', isAdmin: false, userGroupId: 10, fullName: 'Conc', tenantId: TENANT_1 };

// Tenant 1 : définition 5, version 50, jeu 1. Tenant 2 : définition 7, version 70, jeu 2, run 900.
const SEED = {
  definitions: [{ id: 5, tenantId: TENANT_1 }, { id: 7, tenantId: TENANT_2 }],
  versions: [
    { id: 50, definitionId: 5, tenantId: TENANT_1 },
    { id: 70, definitionId: 7, tenantId: TENANT_2 },
  ],
  sets: [
    { id: 1, definitionId: 5, tenantId: TENANT_1 },
    { id: 2, definitionId: 7, tenantId: TENANT_2 },
  ],
};

interface RunRow { wfEvalRunId: bigint; tenantId: number; evalSetId: number; status: number; [k: string]: unknown }

function build() {
  const visible = <T extends { tenantId: number }>(rows: T[]): T[] => rows.filter((r) => r.tenantId === currentTenantId());
  const sets = SEED.sets.map((s) => ({
    wfEvalSetId: s.id, tenantId: s.tenantId, definitionId: s.definitionId, stepKey: 'tri', name: 'Jeu',
    description: null, minAccuracy: '0.900', isActive: true, createdBy: 1, createdAt: NOW, updatedAt: NOW,
  }));
  const cases = [
    { wfEvalCaseId: 1, tenantId: TENANT_1, evalSetId: 1, label: 'c', input: { untrusted: [] }, expected: { result: { a: 1 } }, weight: 1, sortOrder: 0, isActive: true },
    { wfEvalCaseId: 2, tenantId: TENANT_2, evalSetId: 2, label: 'c', input: { untrusted: [] }, expected: { result: { a: 1 } }, weight: 1, sortOrder: 0, isActive: true },
  ];
  const runs: RunRow[] = [
    { wfEvalRunId: 900n, tenantId: TENANT_2, evalSetId: 2, status: 1, definitionVersionId: 70, totalCases: 1, passedCases: 1, accuracy: '1.000', requiredAccuracy: '0.900', passed: true, model: null, results: null, costAmount: null, errorMessage: null, runBy: 1, startedAt: NOW, finishedAt: NOW },
  ];
  let runSeq = 1000;
  const holder: { tx?: unknown } = {};
  const prisma = {
    wfDefinition: {
      findUnique: jest.fn(({ where }: { where: { wfDefinitionId: number } }) =>
        Promise.resolve(visible(SEED.definitions).find((d) => d.id === where.wfDefinitionId) ? { wfDefinitionId: where.wfDefinitionId } : null)),
    },
    wfDefinitionVersion: {
      findUnique: jest.fn(({ where }: { where: { wfDefinitionVersionId: number } }) => {
        const v = visible(SEED.versions).find((x) => x.id === where.wfDefinitionVersionId);
        return Promise.resolve(v ? { wfDefinitionVersionId: v.id, definitionId: v.definitionId } : null);
      }),
      findFirst: jest.fn(({ where }: { where: { definitionId: number } }) => {
        const v = visible(SEED.versions).find((x) => x.definitionId === where.definitionId);
        return Promise.resolve(v ? { wfDefinitionVersionId: v.id } : null);
      }),
      findMany: jest.fn(() => Promise.resolve([{ graph: { steps: [{ key: 'tri', type: 'agent' }] } }])),
    },
    wfAgentConfig: { count: jest.fn(() => Promise.resolve(0)), findMany: jest.fn(() => Promise.resolve([])) },
    wfEvalSet: {
      findUnique: jest.fn(({ where }: { where: { wfEvalSetId: number } }) =>
        Promise.resolve(visible(sets).find((s) => s.wfEvalSetId === where.wfEvalSetId) ?? null)),
      findMany: jest.fn(() => Promise.resolve(visible(sets))),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({ ...sets[0]!, ...data, wfEvalSetId: 99, tenantId: currentTenantId() })),
      update: jest.fn(),
    },
    wfEvalCase: {
      count: jest.fn(() => Promise.resolve(0)),
      aggregate: jest.fn(() => Promise.resolve({ _max: { sortOrder: 0 } })),
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => Promise.resolve({ ...cases[0]!, ...data, wfEvalCaseId: 98 })),
      findFirst: jest.fn(({ where }: { where: { wfEvalCaseId: number; evalSetId: number } }) =>
        Promise.resolve(visible(cases).find((c) => c.wfEvalCaseId === where.wfEvalCaseId && c.evalSetId === where.evalSetId) ?? null)),
      findMany: jest.fn(({ where }: { where: { evalSetId: number } }) =>
        Promise.resolve(visible(cases).filter((c) => c.evalSetId === where.evalSetId))),
      update: jest.fn(),
    },
    wfEvalRun: {
      create: jest.fn(({ data }: { data: Record<string, unknown> }) => {
        const row = {
          wfEvalRunId: BigInt(++runSeq), tenantId: currentTenantId(), status: 0, passedCases: 0, accuracy: null, passed: false,
          model: null, results: null, costAmount: null, errorMessage: null, startedAt: NOW, finishedAt: null, ...data,
        } as unknown as RunRow;
        runs.push(row);
        return Promise.resolve({ ...row });
      }),
      updateMany: jest.fn(({ where, data }: { where: { wfEvalRunId: bigint; status: number }; data: Record<string, unknown> }) => {
        const hit = visible(runs).filter((r) => r.wfEvalRunId === where.wfEvalRunId && r.status === where.status);
        hit.forEach((r) => Object.assign(r, data));
        return Promise.resolve({ count: hit.length });
      }),
      findMany: jest.fn(({ where }: { where: { evalSetId: number } }) =>
        Promise.resolve(visible(runs).filter((r) => r.evalSetId === where.evalSetId))),
      findUnique: jest.fn(({ where }: { where: { wfEvalRunId: bigint } }) =>
        Promise.resolve(visible(runs).find((r) => r.wfEvalRunId === where.wfEvalRunId) ?? null)),
    },
    $queryRaw: jest.fn(() => Promise.resolve([])),
    $transaction: jest.fn(async (fn: (tx: unknown) => Promise<unknown>) => fn(holder.tx)),
  };
  holder.tx = prisma;
  const seenByRunner: number[] = [];
  const runner = {
    run: jest.fn(async (_input: AgentRunInput) => {
      seenByRunner.push(currentTenantId());
      return {
        outcome: 'completed', stopReason: undefined, result: { a: 1 }, confidence: 0.99, suspicionInjection: false,
        proposedActions: [], sources: [], explanation: 'ok',
        audit: { costAmount: 0, model: 'm', promptTokens: 0, completionTokens: 0, toolCalls: [], aiDecisionIds: [] },
      };
    }),
  };
  const identityPort = { resolve: jest.fn(() => Promise.resolve({ user: actor, principal: {} } as unknown as AgentIdentity)) };
  const config = {
    definitionId: 5, definitionVersionId: 50, stepKey: 'tri', objective: 'o', autonomy: 1, confidenceThreshold: 0.8, model: null,
    maxSteps: 5, maxCostPerRun: null, timeoutSeconds: 60, evalSetId: null, allowedToolKeys: [], rejectedToolKeys: [], maxCallsByTool: {}, specHash: 'h',
  } as LoadedAgentConfig;
  const loader = { load: jest.fn(() => Promise.resolve(config)) };
  const audit = { dataChange: jest.fn(() => Promise.resolve()) };
  const eligibility = { check: jest.fn(() => Promise.resolve({ eligible: true })) };
  const service = new EvalService(prisma as never, runner as never, identityPort as never, loader as never, audit as never, eligibility as never);
  return { service, prisma, runs, seenByRunner, runner };
}

const msgOf = async (p: Promise<unknown>): Promise<string> => {
  try {
    await p;
  } catch (e) {
    expect(e).toBeInstanceOf(NotFoundException);
    return (e as NotFoundException).message;
  }
  throw new Error('NotFoundException attendue');
};

describe('EvalService : isolation par tenant', () => {
  it('jeu d’un autre tenant : introuvable, même réponse qu’un jeu inexistant (lecture, cas, runs, modification)', async () => {
    const { service } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await msgOf(service.getSet(2));
      expect(foreign).toBe(await msgOf(service.getSet(999)));
      expect(await msgOf(service.listCases(2))).toBe(foreign);
      expect(await msgOf(service.listRuns(2))).toBe(foreign);
      expect(await msgOf(service.updateSet(2, { name: 'x' }, actor))).toBe(foreign);
      expect(await msgOf(service.addCase(2, { label: 'c', input: { untrusted: [] }, expected: { result: {} } } as never, actor))).toBe(foreign);
      expect(await msgOf(service.removeCase(2, 2, actor))).toBe(foreign);
      expect(await msgOf(service.runSet(2, {} as never, actor))).toBe(foreign);
    });
  });

  it('le jeu du tenant courant reste lisible ; la liste ne montre que le tenant courant', async () => {
    const { service } = build();
    await runAsTenant(TENANT_1, async () => {
      await expect(service.getSet(1)).resolves.toMatchObject({ wfEvalSetId: 1 });
      expect((await service.listSets()).map((s) => s.wfEvalSetId)).toEqual([1]);
    });
    await runAsTenant(TENANT_2, async () => {
      expect((await service.listSets()).map((s) => s.wfEvalSetId)).toEqual([2]);
    });
  });

  it('création d’un jeu sur un workflow d’un autre tenant : introuvable, aucune écriture', async () => {
    const { service, prisma } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await msgOf(service.createSet({ definitionId: 7, name: 'n' } as never, actor));
      expect(foreign).toBe(await msgOf(service.createSet({ definitionId: 999, name: 'n' } as never, actor)));
    });
    expect(prisma.wfEvalSet.create).not.toHaveBeenCalled();
  });

  it('éligibilité d’un workflow d’un autre tenant : introuvable comme un workflow inexistant', async () => {
    const { service } = build();
    await runAsTenant(TENANT_1, async () => {
      expect(await msgOf(service.getEligibilityStatus(7))).toBe(await msgOf(service.getEligibilityStatus(999)));
    });
  });

  it('run d’un autre tenant : introuvable, même réponse qu’un run inexistant', async () => {
    const { service } = build();
    await runAsTenant(TENANT_1, async () => {
      expect(await msgOf(service.getRun('900'))).toBe(await msgOf(service.getRun('901')));
    });
    await runAsTenant(TENANT_2, async () => {
      await expect(service.getRun('900')).resolves.toMatchObject({ wfEvalRunId: '900' });
    });
  });

  it('version d’un autre tenant citée au lancement : introuvable, aucun run créé', async () => {
    const { service, prisma } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await msgOf(service.runSet(1, { definitionVersionId: 70 } as never, actor));
      expect(foreign).toBe(await msgOf(service.runSet(1, { definitionVersionId: 999 } as never, actor)));
    });
    expect(prisma.wfEvalRun.create).not.toHaveBeenCalled();
  });

  it('un run lancé en arrière-plan capture le tenant à la création et s’exécute dedans', async () => {
    const { service, runs, seenByRunner, prisma } = build();
    // Tenant 1 : jeu 1 ; le run est lancé puis le contexte de l'appelant se termine.
    const dto = await runAsTenant(TENANT_1, () => service.runSet(1, { stepKey: 'tri' } as never, actor));
    // Un autre contexte (tenant 2) est actif pendant que le run se déroule : il ne doit rien changer.
    await runAsTenant(TENANT_2, () => service.whenIdle());
    expect(seenByRunner).toEqual([TENANT_1]);
    const row = runs.find((r) => String(r.wfEvalRunId) === dto.wfEvalRunId);
    expect(row).toMatchObject({ tenantId: TENANT_1, status: 1 });
    expect(prisma.wfEvalRun.updateMany).toHaveBeenCalledTimes(1);
  });

  it('SQL brut du verrou de jeu : tenant lié en paramètre, échec hors contexte', async () => {
    const { service, prisma } = build();
    await runAsTenant(TENANT_1, () => service.addCase(1, { label: 'c', input: { untrusted: [] }, expected: { result: {} } } as never, actor));
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    const [strings, ...values] = prisma.$queryRaw.mock.calls[0] as unknown as [string[], ...unknown[]];
    expect(strings.join('?')).toContain('FOR UPDATE');
    const filter = values.find((v): v is Prisma.Sql => typeof v === 'object' && v !== null && 'sql' in v && 'values' in v);
    expect(filter?.sql).toBe('"tenant_id" = ?');
    expect(filter?.values).toEqual([TENANT_1]);
    expect(values).toContain(1);

    const lock = (service as unknown as { lockSet(tx: unknown, id: number): Promise<void> }).lockSet.bind(service);
    await expect(lock(prisma, 1)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => lock(prisma, 1))).rejects.toBeInstanceOf(TenantContextMissingError);
  });
});

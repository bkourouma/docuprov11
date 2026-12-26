import type { WfGraph } from '@archivage/types';
import { emergencyStopBodySchema, updateWfBudgetSchema } from '../workflow-agents/budget/agent-admin.dto';
import {
  createEvalSetSchema,
  evalStatusQuerySchema,
  intIdSchema,
  listEvalSetsQuerySchema,
  runEvalSetSchema,
  updateEvalSetSchema,
} from '../workflow-agents/eval/eval.dto';
import { listTriggersQuerySchema } from '../workflow-triggers/triggers.dto';
import { syncAgentConfigsFromGraph } from './definitions-agents';
import { WF_MAX_COST_PER_RUN, upsertAgentConfigBodySchema } from './definitions.dto';

// Valeurs hors des bornes des colonnes SQL : refusées à l'entrée (400), jamais transmises à la base.

const INT4_OVER = 2_147_483_648;

describe('workflows : identifiants et nombres hors bornes refusés à l’entrée', () => {
  it('évaluation des agents', () => {
    expect(intIdSchema.safeParse(String(INT4_OVER)).success).toBe(false);
    expect(createEvalSetSchema.safeParse({ definitionId: INT4_OVER, name: 'Jeu' }).success).toBe(false);
    expect(updateEvalSetSchema.safeParse({ definitionId: INT4_OVER }).success).toBe(false);
    expect(runEvalSetSchema.safeParse({ definitionVersionId: INT4_OVER }).success).toBe(false);
    expect(listEvalSetsQuerySchema.safeParse({ definitionId: String(INT4_OVER) }).success).toBe(false);
    expect(evalStatusQuerySchema.safeParse({ definitionId: String(INT4_OVER) }).success).toBe(false);
    expect(intIdSchema.safeParse('2147483647').success).toBe(true);
  });

  it('budget et arrêt d’urgence', () => {
    expect(updateWfBudgetSchema.safeParse({ definitionId: INT4_OVER, capAmount: 1 }).success).toBe(false);
    expect(emergencyStopBodySchema.safeParse({ definitionId: INT4_OVER, active: true }).success).toBe(false);
    expect(emergencyStopBodySchema.safeParse({ definitionId: null, active: true, reason: 'essai' }).success).toBe(true);
    expect(emergencyStopBodySchema.safeParse({ active: false }).success).toBe(true);
  });

  it('liste des déclencheurs : décalage borné', () => {
    expect(listTriggersQuerySchema.safeParse({ offset: '1e30' }).success).toBe(false);
    expect(listTriggersQuerySchema.safeParse({ offset: '50' }).success).toBe(true);
  });

  it('configuration d’agent : jeu d’évaluation et plafond de coût', () => {
    expect(upsertAgentConfigBodySchema.safeParse({ evalSetId: INT4_OVER }).success).toBe(false);
    expect(upsertAgentConfigBodySchema.safeParse({ maxCostPerRun: 1e12 }).success).toBe(false);
    expect(upsertAgentConfigBodySchema.safeParse({ evalSetId: null, maxCostPerRun: null }).success).toBe(true);
    expect(upsertAgentConfigBodySchema.safeParse({ objective: 'Classer' })).toEqual({
      success: true,
      data: { objective: 'Classer' },
    });
    expect(upsertAgentConfigBodySchema.safeParse({}).success).toBe(false);
    expect(upsertAgentConfigBodySchema.safeParse({ inconnu: 1 }).success).toBe(false);
  });
});

describe('workflows : publication d’un graphe au plafond de coût démesuré', () => {
  it('la ligne de configuration reçoit au plus la valeur représentable', async () => {
    const create = jest.fn(async (_args: { data: { maxCostPerRun: number | null } }) => ({ wfAgentConfigId: 1 }));
    const tx = {
      wfAgentConfigTool: { deleteMany: jest.fn(), createMany: jest.fn() },
      wfAgentConfig: { deleteMany: jest.fn(), findMany: jest.fn().mockResolvedValue([]), create, update: jest.fn() },
      wfTool: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const agent = { objective: 'Classer', tools: [], confidenceThreshold: 0.8, autonomy: 'suggere', maxCostPerRun: 1e12 };
    const graph = { schemaVersion: 1, start: 'ia', steps: [{ key: 'ia', name: 'Analyse', type: 'agent', agent, next: [] }] };
    await syncAgentConfigsFromGraph(tx as never, 50, graph as unknown as WfGraph);
    expect(create.mock.calls[0][0].data.maxCostPerRun).toBe(WF_MAX_COST_PER_RUN);
  });
});

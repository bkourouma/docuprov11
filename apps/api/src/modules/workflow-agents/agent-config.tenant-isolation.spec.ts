// Isolation par tenant du chargeur de configuration d'étape agent et de l'éligibilité à l'autonomie.
import { currentTenantId, runAsTenant } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';
import { AgentConfigLoader } from './agent-config.loader';
import { AutonomyEligibilityService } from './eval/autonomy-eligibility.service';
import { TENANT_1, TENANT_2 } from './tenant-test';

const graph = {
  schemaVersion: 1,
  start: 'tri',
  steps: [
    {
      key: 'tri',
      name: 'Tri',
      type: 'agent',
      agent: { objective: 'Classer', autonomy: 'suggere', confidenceThreshold: 0.8, tools: ['lire_document'], maxSteps: 5 },
      next: [],
    },
  ],
};

function build() {
  const versions = [
    { id: 50, tenantId: TENANT_1, definitionId: 5 },
    { id: 70, tenantId: TENANT_2, definitionId: 7 },
  ];
  const grants = [
    { tenantId: TENANT_1, definitionId: 5, toolId: 1, maxCallsPerInstance: 2 },
    { tenantId: TENANT_2, definitionId: 7, toolId: 1, maxCallsPerInstance: 9 },
  ];
  const prisma = {
    wfDefinitionVersion: {
      findUnique: jest.fn(async ({ where }: { where: { wfDefinitionVersionId: number } }) => {
        const v = versions.find((x) => x.id === where.wfDefinitionVersionId && x.tenantId === currentTenantId());
        return v ? { definitionId: v.definitionId, graph, definition: { isLowRisk: true } } : null;
      }),
    },
    wfAgentConfig: { findUnique: jest.fn(async () => null) },
    wfTool: { findMany: jest.fn(async () => [{ wfToolId: 1, toolKey: 'lire_document' }]) },
    wfToolGrant: {
      findMany: jest.fn(async ({ where }: { where: { definitionId: number } }) =>
        grants.filter((g) => g.tenantId === currentTenantId() && g.definitionId === where.definitionId)),
    },
    wfEvalSet: { findUnique: jest.fn(async () => null) },
  };
  const loader = new AgentConfigLoader(prisma as unknown as PrismaService);
  const eligibility = new AutonomyEligibilityService(prisma as unknown as PrismaService, loader);
  return { loader, eligibility };
}

describe('AgentConfigLoader : isolation par tenant', () => {
  it('une version d’un autre tenant donne le même résultat qu’une version inexistante (null)', async () => {
    const { loader } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await loader.load(70, 'tri');
      const missing = await loader.load(999, 'tri');
      expect(foreign).toBeNull();
      expect(foreign).toEqual(missing);
      await expect(loader.load(50, 'tri')).resolves.toMatchObject({ definitionId: 5, allowedToolKeys: ['lire_document'], maxCallsByTool: { lire_document: 2 } });
    });
  });

  it('les autorisations lues sont celles du tenant courant', async () => {
    const { loader } = build();
    const t2 = await runAsTenant(TENANT_2, () => loader.load(70, 'tri'));
    expect(t2?.maxCallsByTool).toEqual({ lire_document: 9 });
  });

  it('éligibilité à l’autonomie : une version d’un autre tenant est refusée comme une version inexistante', async () => {
    const { eligibility } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await eligibility.check(70, 'tri');
      const missing = await eligibility.check(999, 'tri');
      expect(foreign).toEqual(missing);
      expect(foreign.eligible).toBe(false);
    });
  });
});

// Isolation par tenant des autorisations d'outils : le catalogue (WfTool) est commun et en lecture seule,
// les autorisations (WfToolGrant) sont propres à chaque tenant.
import { NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsTenant } from '@archivage/db';
import type { AuditService } from '../../audit/audit.service';
import type { AuthUser } from '../../auth/auth.types';
import type { PrismaService } from '../../prisma/prisma.service';
import { TENANT_1, TENANT_2 } from '../tenant-test';
import { ToolGrantsService } from './tool-grants.service';

const admin: AuthUser = { userId: 1, username: 'adm', isAdmin: false, userGroupId: 10, fullName: 'Admin', tenantId: TENANT_1 };

const TOOLS = [
  { wfToolId: 1, toolKey: 'lire_document', isEnabled: true },
  { wfToolId: 2, toolKey: 'lire_courrier', isEnabled: true },
];

function build() {
  const definitions = [{ id: 5, tenantId: TENANT_1 }, { id: 7, tenantId: TENANT_2 }];
  const grants: Array<{ tenantId: number; definitionId: number; toolId: number; max: number | null }> = [
    { tenantId: TENANT_2, definitionId: 7, toolId: 1, max: 3 },
  ];
  const mine = () => grants.filter((g) => g.tenantId === currentTenantId());
  const tx = {
    wfToolGrant: {
      upsert: jest.fn(async ({ create }: { create: { definitionId: number; toolId: number; maxCallsPerInstance: number | null } }) => {
        grants.push({ tenantId: currentTenantId(), definitionId: create.definitionId, toolId: create.toolId, max: create.maxCallsPerInstance });
      }),
      findMany: jest.fn(async () => []),
      deleteMany: jest.fn(),
    },
    wfAgentConfigTool: { findMany: jest.fn(async () => []) },
  };
  const prisma = {
    wfDefinition: {
      findUnique: jest.fn(async ({ where }: { where: { wfDefinitionId: number } }) =>
        definitions.some((d) => d.id === where.wfDefinitionId && d.tenantId === currentTenantId()) ? { wfDefinitionId: where.wfDefinitionId } : null),
    },
    // Catalogue commun : AUCUNE écriture n'existe sur ce double, un appel d'écriture ferait échouer le test.
    wfTool: {
      findMany: jest.fn(async (args?: { where?: { toolKey?: { in: string[] } } }) =>
        args?.where?.toolKey ? TOOLS.filter((t) => args.where?.toolKey?.in.includes(t.toolKey)) : TOOLS),
    },
    wfToolGrant: {
      findMany: jest.fn(async ({ where }: { where: { definitionId: number } }) =>
        mine().filter((g) => g.definitionId === where.definitionId).map((g) => ({
          maxCallsPerInstance: g.max,
          tool: { toolKey: TOOLS.find((t) => t.wfToolId === g.toolId)?.toolKey },
        }))),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { dataChange: jest.fn().mockResolvedValue(undefined) };
  return { prisma, tx, svc: new ToolGrantsService(prisma as unknown as PrismaService, audit as unknown as AuditService) };
}

describe('ToolGrantsService : isolation par tenant', () => {
  it('autorisations d’un workflow d’un autre tenant : introuvable, comme un workflow inexistant', async () => {
    const { svc } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await svc.getGrants(7, admin).catch((e: unknown) => e);
      const missing = await svc.getGrants(999, admin).catch((e: unknown) => e);
      expect(foreign).toBeInstanceOf(NotFoundException);
      expect((foreign as NotFoundException).message).toBe((missing as NotFoundException).message);
    });
  });

  it('remplacement sur un workflow d’un autre tenant : refusé, aucune écriture', async () => {
    const { svc, prisma, tx } = build();
    await runAsTenant(TENANT_1, async () => {
      await expect(svc.replaceGrants(7, { grants: [{ toolKey: 'lire_document' }] }, admin)).rejects.toBeInstanceOf(NotFoundException);
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
    expect(tx.wfToolGrant.upsert).not.toHaveBeenCalled();
    expect(tx.wfToolGrant.deleteMany).not.toHaveBeenCalled();
  });

  it('le tenant 1 écrit ses autorisations sans toucher à celles du tenant 2', async () => {
    const { svc } = build();
    const t1 = await runAsTenant(TENANT_1, () =>
      svc.replaceGrants(5, { grants: [{ toolKey: 'lire_courrier', maxCallsPerInstance: 2 }] }, admin));
    expect(t1.grants).toEqual([{ toolKey: 'lire_courrier', maxCallsPerInstance: 2 }]);
    const t2 = await runAsTenant(TENANT_2, () => svc.getGrants(7, { ...admin, tenantId: TENANT_2 }));
    expect(t2).toEqual([{ toolKey: 'lire_document', maxCallsPerInstance: 3 }]);
  });

  it('le catalogue est commun et en lecture seule : aucune écriture sur WfTool', async () => {
    const { svc, prisma } = build();
    await runAsTenant(TENANT_1, async () => {
      expect((await svc.listCatalog(admin)).map((t) => t.toolKey)).toEqual(['lire_document', 'lire_courrier']);
      await svc.replaceGrants(5, { grants: [{ toolKey: 'lire_document' }] }, admin);
    });
    expect(Object.keys(prisma.wfTool)).toEqual(['findMany']);
  });
});

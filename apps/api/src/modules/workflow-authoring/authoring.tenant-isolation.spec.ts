// Isolation par tenant de la génération de workflows : le contexte tenant est obligatoire, l'identité doit
// être celle du tenant courant, les données de contexte données au modèle ne contiennent que le catalogue
// commun, et les écritures se font dans le tenant courant.
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { currentTenantId, runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import { GedAiMode } from '@archivage/types';
import type { AuthUser } from '../auth/auth.types';
import { TENANT_1, TENANT_2 } from '../workflow-agents/tenant-test';
import { AUTHORING_EVAL_CASES } from './authoring.eval.cases';
import { AuthoringService } from './authoring.service';

const actor1: AuthUser = { userId: 7, username: 'c1', fullName: 'C1', isAdmin: false, userGroupId: 70, tenantId: TENANT_1 };
const actor2: AuthUser = { userId: 8, username: 'c2', fullName: 'C2', isAdmin: false, userGroupId: 80, tenantId: TENANT_2 };

const CATALOGUE = ['rechercher_documents', 'lire_document'];
const sample = AUTHORING_EVAL_CASES[0]!;

function build() {
  const created: Array<{ tenant: number; createdBy: number }> = [];
  const prompts: string[] = [];
  const definitions = [{ id: 5, tenantId: TENANT_1 }, { id: 7, tenantId: TENANT_2 }];
  const ai = {
    getEffectiveConfig: jest.fn(async () => ({ mode: GedAiMode.Locale })),
    run: jest.fn(async (opts: { request: { system: string; text: string }; parse: (raw: string) => unknown }) => {
      prompts.push(`${opts.request.system}\n${opts.request.text}`);
      return { disabled: false, data: opts.parse(JSON.stringify(sample.modelOutput)), promptTokens: 10, completionTokens: 10 };
    }),
  };
  const gate = {
    assertRunnable: jest.fn().mockResolvedValue(undefined),
    reserve: jest.fn(async () => ({ id: 'r', definitionId: 0, reserved: { promptTokens: 0, completionTokens: 0, cost: 0 } })),
    settle: jest.fn().mockResolvedValue(undefined),
    release: jest.fn().mockResolvedValue(undefined),
    costOf: jest.fn(() => 0.1),
  };
  const prisma = {
    wfTool: { findMany: jest.fn(async () => CATALOGUE.map((toolKey) => ({ toolKey, label: toolKey, description: null, sideEffect: 0 }))) },
    wfDefinition: {
      create: jest.fn(async ({ data }: { data: { name: string; createdBy: number } }) => {
        created.push({ tenant: currentTenantId(), createdBy: data.createdBy });
        return { wfDefinitionId: 99, name: data.name };
      }),
      findUnique: jest.fn(async ({ where }: { where: { wfDefinitionId: number } }) =>
        definitions.some((d) => d.id === where.wfDefinitionId && d.tenantId === currentTenantId())
          ? { wfDefinitionId: where.wfDefinitionId, name: 'Mon workflow' }
          : null),
    },
    wfDefinitionVersion: { findMany: jest.fn(async () => []) },
  };
  const audit = { dataChange: jest.fn().mockResolvedValue(undefined) };
  const service = new AuthoringService(ai as never, gate as never, prisma as never, audit as never);
  return { service, ai, gate, prisma, created, prompts };
}

describe('AuthoringService : isolation par tenant', () => {
  it('le brouillon est écrit dans le tenant courant, au nom de l’acteur de ce tenant', async () => {
    const { service, created } = build();
    await runAsTenant(TENANT_1, () => service.generate({ description: sample.description }, actor1));
    await runAsTenant(TENANT_2, () => service.generate({ description: sample.description }, actor2));
    expect(created).toEqual([
      { tenant: TENANT_1, createdBy: 70 },
      { tenant: TENANT_2, createdBy: 80 },
    ]);
  });

  it('identité d’un autre tenant que le contexte : refus générique, ni modèle, ni budget, ni écriture', async () => {
    const { service, ai, gate, prisma } = build();
    await runAsTenant(TENANT_1, async () => {
      await expect(service.generate({ description: sample.description }, actor2)).rejects.toBeInstanceOf(ForbiddenException);
      await expect(service.explain(5, actor2)).rejects.toBeInstanceOf(ForbiddenException);
    });
    expect(ai.run).not.toHaveBeenCalled();
    expect(gate.reserve).not.toHaveBeenCalled();
    expect(prisma.wfDefinition.create).not.toHaveBeenCalled();
  });

  it('hors contexte tenant (y compris plateforme) : échec fermé avant tout appel', async () => {
    const { service, ai, gate } = build();
    await expect(service.generate({ description: sample.description }, actor1)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => service.generate({ description: sample.description }, actor1))).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(ai.getEffectiveConfig).not.toHaveBeenCalled();
    expect(gate.assertRunnable).not.toHaveBeenCalled();
  });

  it('le contexte donné au modèle ne contient que le catalogue commun et la description de l’utilisateur', async () => {
    const { service, prompts, prisma } = build();
    await runAsTenant(TENANT_1, () => service.generate({ description: sample.description }, actor1));
    expect(prompts).toHaveLength(1);
    for (const key of CATALOGUE) expect(prompts[0]).toContain(key);
    // Aucune autre lecture de données que le catalogue d'outils avant la création du brouillon.
    expect(prisma.wfDefinition.findUnique).not.toHaveBeenCalled();
    expect(prisma.wfDefinitionVersion.findMany).not.toHaveBeenCalled();
  });

  it('explication d’un workflow d’un autre tenant : introuvable, même réponse qu’un workflow inexistant', async () => {
    const { service } = build();
    await runAsTenant(TENANT_1, async () => {
      const foreign = await service.explain(7, actor1).catch((e: unknown) => e);
      const missing = await service.explain(999, actor1).catch((e: unknown) => e);
      expect(foreign).toBeInstanceOf(NotFoundException);
      expect((foreign as NotFoundException).message).toBe((missing as NotFoundException).message);
      expect((foreign as NotFoundException).getStatus()).toBe((missing as NotFoundException).getStatus());
    });
  });
});

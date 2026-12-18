import { runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { PrismaService } from '../../prisma/prisma.service';
import { WfBudgetEmergencyStopGate } from './emergency-stop';

type Where = { tenantId: number; emergencyStop: boolean; OR: Array<{ definitionId: number | null }> };

/** Prisma simulé : applique la clause `where` à quelques lignes wf_budget. */
function gateWith(rows: Array<{ tenantId?: number; definitionId: number | null; emergencyStop: boolean }>) {
  const findFirst = jest.fn(({ where }: { where: Where }) => {
    const hit = rows.find(
      (r) => (r.tenantId ?? 1) === where.tenantId && r.emergencyStop === where.emergencyStop && where.OR.some((c) => c.definitionId === r.definitionId),
    );
    return Promise.resolve(hit ? { wfBudgetId: 1 } : null);
  });
  const prisma = { wfBudget: { findFirst } } as unknown as PrismaService;
  return { gate: new WfBudgetEmergencyStopGate(prisma), findFirst };
}

const asTenant = <T>(fn: () => T, tenantId = 1): T => runAsTenant(tenantId, fn);

describe('WfBudgetEmergencyStopGate', () => {
  it("aucune ligne : pas d'arrêt", async () => {
    expect(await asTenant(() => gateWith([]).gate.isStopped(5))).toBe(false);
  });

  it('arrêt global (definition_id nul) : bloque tout workflow', async () => {
    const { gate } = gateWith([{ definitionId: null, emergencyStop: true }]);
    expect(await asTenant(() => gate.isStopped(5))).toBe(true);
    expect(await asTenant(() => gate.isStopped(6))).toBe(true);
  });

  it('arrêt par workflow : bloque ce workflow seulement', async () => {
    const { gate } = gateWith([{ definitionId: 5, emergencyStop: true }]);
    expect(await asTenant(() => gate.isStopped(5))).toBe(true);
    expect(await asTenant(() => gate.isStopped(6))).toBe(false);
  });

  it("ligne sans arrêt d'urgence : pas de blocage", async () => {
    const { gate } = gateWith([
      { definitionId: null, emergencyStop: false },
      { definitionId: 5, emergencyStop: false },
    ]);
    expect(await asTenant(() => gate.isStopped(5))).toBe(false);
  });

  it("laisse remonter l'erreur de la base (le répartiteur applique fail-closed)", async () => {
    const prisma = { wfBudget: { findFirst: jest.fn().mockRejectedValue(new Error('db')) } } as unknown as PrismaService;
    await expect(asTenant(() => new WfBudgetEmergencyStopGate(prisma).isStopped(1))).rejects.toThrow('db');
  });

  it("n'écoute que la ligne globale du tenant courant : l'arrêt d'un autre tenant ne bloque pas", async () => {
    const { gate, findFirst } = gateWith([
      { tenantId: 2, definitionId: null, emergencyStop: true },
      { tenantId: 2, definitionId: 5, emergencyStop: true },
    ]);
    expect(await asTenant(() => gate.isStopped(5), 1)).toBe(false);
    expect(await asTenant(() => gate.isStopped(5), 2)).toBe(true);
    expect(findFirst.mock.calls[0][0].where.tenantId).toBe(1);
    expect(findFirst.mock.calls[1][0].where.tenantId).toBe(2);
  });

  it('hors contexte tenant (y compris plateforme) : la lecture échoue, aucun arrêt présumé absent', async () => {
    const { gate, findFirst } = gateWith([]);
    await expect(gate.isStopped(5)).rejects.toThrow(TenantContextMissingError);
    await expect(runAsPlatform(() => gate.isStopped(5))).rejects.toThrow(TenantContextMissingError);
    expect(findFirst).not.toHaveBeenCalled();
  });
});

import { currentTenantId, getTenantContext } from '@archivage/db';
import { AsstExpirySweeper } from './asst-expiry-sweeper';
import type { AsstExecutorService } from './asst-executor.service';

function make(tenantIds: number[] = [1]) {
  const executor = { expireDue: jest.fn().mockResolvedValue(2), recoverInterrupted: jest.fn().mockResolvedValue(1) };
  const prisma = {
    tenant: { findMany: jest.fn().mockImplementation(async () => tenantIds.map((tenantId) => ({ tenantId }))) },
  };
  const sweeper = new AsstExpirySweeper(executor as unknown as AsstExecutorService, prisma as never);
  return { executor, prisma, sweeper };
}

describe('AsstExpirySweeper', () => {
  const env = { ...process.env };
  beforeEach(() => {
    jest.useFakeTimers();
    delete process.env.ASST_EXPIRY_SWEEP_MS;
    process.env.NODE_ENV = 'development';
  });
  afterEach(() => {
    jest.useRealTimers();
    process.env = { ...env };
  });

  it('est désactivé en environnement de test', () => {
    process.env.NODE_ENV = 'test';
    const { executor, sweeper } = make();
    sweeper.onModuleInit();
    jest.advanceTimersByTime(300_000);
    expect(executor.expireDue).not.toHaveBeenCalled();
    sweeper.onModuleDestroy();
  });

  it('est désactivé si la période vaut 0 ou est invalide', () => {
    for (const v of ['0', 'abc', '-5']) {
      process.env.ASST_EXPIRY_SWEEP_MS = v;
      const { executor, sweeper } = make();
      sweeper.onModuleInit();
      jest.advanceTimersByTime(300_000);
      expect(executor.expireDue).not.toHaveBeenCalled();
      sweeper.onModuleDestroy();
    }
  });

  it('respecte la période (défaut 60 s puis valeur configurée)', async () => {
    const a = make();
    a.sweeper.onModuleInit();
    await jest.advanceTimersByTimeAsync(59_999);
    expect(a.executor.expireDue).not.toHaveBeenCalled();
    await jest.advanceTimersByTimeAsync(1);
    expect(a.executor.expireDue).toHaveBeenCalledTimes(1);
    expect(a.executor.expireDue).toHaveBeenCalledWith(expect.any(Date), 200);
    expect(a.executor.recoverInterrupted).toHaveBeenCalledWith(expect.any(Date), 200);
    a.sweeper.onModuleDestroy();

    process.env.ASST_EXPIRY_SWEEP_MS = '1000';
    const b = make();
    b.sweeper.onModuleInit();
    await jest.advanceTimersByTimeAsync(3000);
    expect(b.executor.expireDue).toHaveBeenCalledTimes(3);
    b.sweeper.onModuleDestroy();
  });

  it('tick retourne les comptes', async () => {
    const { sweeper } = make();
    await expect(sweeper.tick()).resolves.toEqual({ expired: 2, interrupted: 1 });
  });

  it('ne se chevauche pas', async () => {
    const { executor, sweeper } = make();
    let release!: (n: number) => void;
    executor.expireDue.mockReturnValueOnce(new Promise<number>((r) => (release = r)));
    const first = sweeper.tick();
    await expect(sweeper.tick()).resolves.toEqual({ expired: 0, interrupted: 0 });
    expect(executor.expireDue).toHaveBeenCalledTimes(1);
    release(5);
    await expect(first).resolves.toEqual({ expired: 5, interrupted: 1 });
    await sweeper.tick();
    expect(executor.expireDue).toHaveBeenCalledTimes(2);
  });

  it('isole les erreurs de chaque appel', async () => {
    const { executor, sweeper } = make();
    executor.expireDue.mockRejectedValueOnce(new Error('boom'));
    await expect(sweeper.tick()).resolves.toEqual({ expired: 0, interrupted: 1 });
    executor.recoverInterrupted.mockRejectedValueOnce(new Error('boom'));
    await expect(sweeper.tick()).resolves.toEqual({ expired: 2, interrupted: 0 });
  });

  it("s'arrête proprement", async () => {
    process.env.ASST_EXPIRY_SWEEP_MS = '1000';
    const { executor, sweeper } = make();
    sweeper.onModuleInit();
    sweeper.onModuleDestroy();
    await jest.advanceTimersByTimeAsync(5000);
    expect(executor.expireDue).not.toHaveBeenCalled();
  });
  describe('un contexte par tenant actif', () => {
    it('relit les tenants actifs non suspendus à chaque passage et traite chacun dans son contexte', async () => {
      const { executor, prisma, sweeper } = make([3, 5]);
      const seen: Array<[string, number | undefined]> = [];
      executor.expireDue.mockImplementation(async () => {
        seen.push(['expire', currentTenantId()]);
        return 1;
      });
      executor.recoverInterrupted.mockImplementation(async () => {
        seen.push(['recover', currentTenantId()]);
        return 1;
      });
      await expect(sweeper.tick()).resolves.toEqual({ expired: 2, interrupted: 2 });
      expect(seen).toEqual([
        ['expire', 3],
        ['recover', 3],
        ['expire', 5],
        ['recover', 5],
      ]);
      expect(prisma.tenant.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'active' }, select: { tenantId: true } }),
      );
      await sweeper.tick();
      expect(prisma.tenant.findMany).toHaveBeenCalledTimes(2); // liste relue : une suspension prend effet au passage suivant
    });

    it('un tenant suspendu (absent de la liste) n’est pas traité au passage suivant', async () => {
      const { executor, prisma, sweeper } = make([3, 5]);
      await sweeper.tick();
      prisma.tenant.findMany.mockResolvedValue([{ tenantId: 5 }]);
      const seen: Array<number | undefined> = [];
      executor.expireDue.mockImplementation(async () => {
        seen.push(currentTenantId());
        return 0;
      });
      await sweeper.tick();
      expect(seen).toEqual([5]);
    });

    it('l’échec d’un tenant n’interrompt pas les autres', async () => {
      const { executor, sweeper } = make([3, 5]);
      executor.expireDue.mockImplementation(async () => {
        if (currentTenantId() === 3) throw new Error('boom');
        return 4;
      });
      await expect(sweeper.tick()).resolves.toEqual({ expired: 4, interrupted: 2 });
      expect(executor.recoverInterrupted).toHaveBeenCalledTimes(2);
    });

    it('liste des tenants illisible ou vide : aucun traitement, aucune erreur, passage suivant possible', async () => {
      const { executor, prisma, sweeper } = make([]);
      await expect(sweeper.tick()).resolves.toEqual({ expired: 0, interrupted: 0 });
      prisma.tenant.findMany.mockRejectedValueOnce(new Error('base indisponible'));
      await expect(sweeper.tick()).resolves.toEqual({ expired: 0, interrupted: 0 });
      expect(executor.expireDue).not.toHaveBeenCalled();
      prisma.tenant.findMany.mockResolvedValue([{ tenantId: 9 }]);
      await expect(sweeper.tick()).resolves.toEqual({ expired: 2, interrupted: 1 });
    });

    it('aucun contexte ne subsiste hors du callback', async () => {
      const { sweeper } = make([3]);
      await sweeper.tick();
      expect(getTenantContext()).toBeUndefined();
    });
  });
});

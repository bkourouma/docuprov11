// Contexte d'exécution multi-tenant : propagation asynchrone, imbrication, erreurs.
import {
  currentTenantId,
  enterTenantContext,
  getTenantContext,
  getTenantScope,
  isPlatformContext,
  requireTenantContext,
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
} from '@archivage/db';

const tick = (ms = 1) => new Promise((resolve) => setTimeout(resolve, ms));

describe('contexte tenant', () => {
  it('hors contexte : rien, et les accesseurs stricts lèvent TenantContextMissingError', () => {
    expect(getTenantContext()).toBeUndefined();
    expect(getTenantScope()).toBeUndefined();
    expect(isPlatformContext()).toBe(false);
    expect(() => requireTenantContext()).toThrow(TenantContextMissingError);
    expect(() => currentTenantId()).toThrow(TenantContextMissingError);
  });

  it('runAsTenant(nombre) : tenantId seul (worker, jobs, scripts)', () => {
    runAsTenant(7, () => {
      expect(getTenantContext()).toEqual({
        tenantId: 7,
        userId: null,
        accountId: null,
        isOperator: false,
      });
      expect(currentTenantId()).toBe(7);
      expect(isPlatformContext()).toBe(false);
    });
  });

  it('runAsTenant(contexte complet) et valeur de retour', () => {
    const ctx = { tenantId: 3, userId: 12, accountId: 40, isOperator: false };
    expect(runAsTenant(ctx, () => requireTenantContext())).toEqual(ctx);
  });

  it('le contexte est figé (pas de modification en cours de route)', () => {
    runAsTenant(3, () => {
      const ctx = requireTenantContext();
      expect(() => {
        (ctx as { tenantId: number }).tenantId = 4;
      }).toThrow(TypeError);
    });
  });

  it.each([0, -1, 1.5, Number.NaN])('tenantId invalide (%p) : refusé', (id) => {
    expect(() => runAsTenant(id, () => undefined)).toThrow(TypeError);
  });

  it('se propage aux fonctions asynchrones (await, minuteries, promesses)', async () => {
    await runAsTenant(5, async () => {
      await tick();
      expect(currentTenantId()).toBe(5);
      await new Promise<void>((resolve) =>
        setTimeout(() => {
          expect(currentTenantId()).toBe(5);
          resolve();
        }, 1),
      );
      await Promise.all([1, 2, 3].map(async () => expect(currentTenantId()).toBe(5)));
    });
    expect(getTenantContext()).toBeUndefined();
  });

  it('deux tenants en parallèle ne se mélangent pas', async () => {
    const seen = await Promise.all(
      [1, 2, 1, 2, 1, 2].map((id, i) =>
        runAsTenant(id, async () => {
          await tick((i * 3) % 4);
          return currentTenantId() === id;
        }),
      ),
    );
    expect(seen).toEqual([true, true, true, true, true, true]);
  });

  it('contexte plateforme : se propage, getTenantContext indéfini', async () => {
    await runAsPlatform(async () => {
      await tick();
      expect(isPlatformContext()).toBe(true);
      expect(getTenantContext()).toBeUndefined();
      expect(() => currentTenantId()).toThrow(TenantContextMissingError);
      expect(getTenantScope()).toEqual({ kind: 'platform', unscoped: false });
    });
    runAsPlatform(
      () =>
        expect(getTenantScope()).toEqual({ kind: 'platform', unscoped: true, reason: 'reprise' }),
      {
        unscoped: true,
        reason: 'reprise',
      },
    );
  });

  it('imbrication : le plus interne l’emporte, puis le contexte englobant revient', async () => {
    await runAsTenant(1, async () => {
      await runAsPlatform(async () => {
        await tick();
        expect(isPlatformContext()).toBe(true);
        expect(getTenantContext()).toBeUndefined();
        await runAsTenant(2, async () => {
          await tick();
          expect(currentTenantId()).toBe(2);
          expect(isPlatformContext()).toBe(false);
        });
        expect(isPlatformContext()).toBe(true);
      });
      expect(currentTenantId()).toBe(1);
      await runAsTenant(3, async () => expect(currentTenantId()).toBe(3));
      expect(currentTenantId()).toBe(1);
    });
  });

  it('enterTenantContext : pose le contexte pour la suite de l’exécution courante', async () => {
    const observed = await runAsPlatform(async () => {
      // Isolé dans une fonction asynchrone : ne fuit pas vers le test appelant.
      return (async () => {
        enterTenantContext({ tenantId: 9, userId: null, accountId: null, isOperator: false });
        await tick();
        return currentTenantId();
      })();
    });
    expect(observed).toBe(9);
  });

  it('requête Prisma paresseuse rendue par runAsTenant : exécutée dans CE contexte, même attendue ailleurs', async () => {
    const lazyQuery = () => {
      let started: Promise<number | undefined> | undefined;
      const get = () => (started ??= Promise.resolve().then(() => getTenantContext()?.tenantId));
      return {
        then: (ok: (v: number | undefined) => unknown, ko?: (e: unknown) => unknown) =>
          get().then(ok, ko),
        [Symbol.toStringTag]: 'PrismaPromise',
      };
    };
    // Attendue hors de tout contexte.
    expect(await runAsTenant(5, () => lazyQuery())).toBe(5);
    // Attendue dans le contexte d'un AUTRE tenant : c'est bien le tenant demandé qui s'applique.
    await runAsTenant(6, async () => {
      expect(await runAsTenant(5, () => lazyQuery())).toBe(5);
      expect(await runAsPlatform(() => lazyQuery())).toBeUndefined();
    });
  });

  it('les erreurs sont distinctes et identifiables', () => {
    const missing = new TenantContextMissingError();
    const violation = new TenantViolationError();
    expect(missing).toBeInstanceOf(Error);
    expect(violation).toBeInstanceOf(Error);
    expect(missing).not.toBeInstanceOf(TenantViolationError);
    expect(missing.code).toBe('TENANT_CONTEXT_MISSING');
    expect(violation.code).toBe('TENANT_VIOLATION');
  });
});

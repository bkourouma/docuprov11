// Aides de test : exécute le corps d'un test dans le contexte d'un tenant (le client Prisma étendu
// et le SQL brut exigent un contexte). Aucun usage en production.
import { runAsTenant } from '@archivage/db';

/** Tenants des tests d'isolation. */
export const TENANT_1 = 1;
export const TENANT_2 = 2;

type Args<T> = T extends readonly unknown[] ? T : [T];

const inTenant1 = async (fn: () => unknown): Promise<void> => {
  await runAsTenant(TENANT_1, fn);
};

/** `it` dont le corps s'exécute dans le contexte du tenant 1. */
export function itT(name: string, fn: () => unknown, timeout?: number): void {
  it(name, () => inTenant1(fn), timeout);
}

/** Variante paramétrée (`it.each`) exécutée dans le contexte du tenant 1. */
itT.each =
  <T>(cases: readonly T[]) =>
  (name: string, fn: (...args: Args<T>) => unknown, timeout?: number): void => {
    it.each(cases as unknown as unknown[])(
      name,
      (...args: unknown[]) => inTenant1(() => fn(...(args as Args<T>))),
      timeout,
    );
  };

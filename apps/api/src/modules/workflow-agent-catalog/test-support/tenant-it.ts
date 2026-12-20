import { runAsTenant } from '@archivage/db';

/** Tenant par défaut des specs unitaires du catalogue. */
export const TEST_TENANT_ID = 1;

/* eslint-disable @typescript-eslint/no-explicit-any */
type Body = (...args: any[]) => unknown;

function wrap(tenantId: number, fn: Body): Body {
  return (...args: any[]) => runAsTenant(tenantId, () => fn(...args)) as unknown;
}

/** `it` dont le corps s'exécute dans le contexte du tenant 1 (le code testé exige un contexte tenant). */
export const itT = Object.assign((name: string, fn: Body, timeout?: number) => it(name, wrap(TEST_TENANT_ID, fn) as never, timeout), {
  each:
    <T = unknown>(table: readonly T[]) =>
    (name: string, fn: Body, timeout?: number) =>
      (it.each as any)(table)(name, wrap(TEST_TENANT_ID, fn), timeout),
});

/** `it` dont le corps s'exécute dans le contexte du tenant donné. */
export function itAs(tenantId: number, name: string, fn: Body, timeout?: number): void {
  it(name, wrap(tenantId, fn) as never, timeout);
}

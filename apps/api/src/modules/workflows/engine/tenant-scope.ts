import { Prisma, type PrismaClient } from '@prisma/client';
import { currentTenantId, getTenantContext, runAsPlatform, runAsTenant, sqlTenantFilter } from '@archivage/db';

/**
 * Cloisonnement des traitements détachés du moteur (exécuteurs, publication d'événements, compensations).
 *
 * Un traitement lancé « en arrière-plan » par une méthode du moteur hérite du contexte tenant de
 * l'appelant ; on le rend explicite ici pour qu'il ne dépende pas du hasard de la propagation asynchrone.
 */

/** Exécute `fn` dans le contexte tenant COURANT (capturé maintenant) ; sans contexte, `fn` est lancée telle quelle. */
export function inCapturedTenant<T>(fn: () => Promise<T>): () => Promise<T> {
  const scope = getTenantContext();
  if (!scope) return fn;
  return () => runAsTenant(scope, fn);
}

/** Tenants actifs (non suspendus), relus à chaque appel : une suspension prend effet au balayage suivant. */
export async function listActiveTenantIds(prisma: PrismaClient): Promise<number[]> {
  const rows = await runAsPlatform(() =>
    prisma.tenant.findMany({ where: { status: 'active' }, select: { tenantId: true }, orderBy: { tenantId: 'asc' } }),
  );
  return rows.map((r) => r.tenantId);
}

/** Le tenant (par défaut : celui du contexte) est-il actif à cet instant ? Lecture directe, sans cache. */
export async function isTenantActive(prisma: PrismaClient, tenantId: number = currentTenantId()): Promise<boolean> {
  const row = await runAsPlatform(() =>
    prisma.tenant.findFirst({ where: { tenantId, status: 'active' }, select: { tenantId: true } }),
  );
  return row !== null;
}

/**
 * Verrouille le tenant courant jusqu'à la fin de la transaction et dit s'il est actif. `FOR SHARE` s'oppose au
 * `FOR UPDATE` de la suspension et de la réactivation, pas aux autres traitements du tenant.
 */
export async function lockActiveTenant(tx: Pick<Prisma.TransactionClient, '$queryRaw'>): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ status: string }>>(Prisma.sql`
    SELECT "status" FROM "tenant" WHERE ${sqlTenantFilter()} FOR SHARE`);
  return rows[0]?.status === 'active';
}

import type { PrismaClient } from '@prisma/client';
import { getTenantContext, runAsPlatform, runAsTenant } from '@archivage/db';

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

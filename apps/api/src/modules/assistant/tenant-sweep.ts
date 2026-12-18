import type { Logger } from '@nestjs/common';
import { runAsPlatform, runAsTenant } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Balayage des tenants ACTIFS pour une tâche de fond sans contexte (minuterie). La liste est relue à chaque appel
 * (une suspension prend effet au passage suivant) ; `fn` s'exécute dans UN contexte par tenant et l'échec d'un tenant
 * n'interrompt pas les autres. Rien de métier n'est journalisé : identifiant de tenant et nom d'erreur seulement.
 * Liste illisible (base indisponible) ou vide : journal et retour sans lever.
 */
export async function forEachActiveTenant(
  prisma: PrismaService,
  logger: Logger,
  fn: (tenantId: number) => Promise<void>,
): Promise<void> {
  let tenantIds: number[];
  try {
    const rows = await runAsPlatform(() =>
      prisma.tenant.findMany({ where: { status: 'active' }, select: { tenantId: true }, orderBy: { tenantId: 'asc' } }),
    );
    tenantIds = rows.map((r) => r.tenantId);
  } catch (err) {
    logger.warn(`liste des tenants actifs illisible : ${err instanceof Error ? err.name : 'erreur'}`);
    return;
  }
  for (const tenantId of tenantIds) {
    try {
      await runAsTenant(tenantId, () => fn(tenantId));
    } catch (err) {
      logger.warn(`traitement du tenant ${tenantId} en échec : ${err instanceof Error ? err.name : 'erreur'}`);
    }
  }
}

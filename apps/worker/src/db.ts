import { createPrismaClient, type PrismaClient } from '@archivage/db';

/**
 * Client Prisma du worker : le client ÉTENDU de cloisonnement (toujours actif, FR-013). Aucune
 * requête sur une table tenant ne part hors d'un contexte : un traitement ouvre son contexte avec
 * `runAsTenant(tenantId, …)` (voir `./tenant-jobs`), les balayages globaux itèrent sur les tenants
 * actifs avec `forEachActiveTenant`.
 *
 * L'extension n'ajoute ni ne change aucun type : on le type comme `PrismaClient` pour que les
 * traitements (et leurs doublures de test) gardent leurs signatures.
 */
export const prisma: PrismaClient = createPrismaClient() as unknown as PrismaClient;

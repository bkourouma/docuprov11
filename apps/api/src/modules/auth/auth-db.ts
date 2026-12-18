import type { MembershipAuthClient } from '@archivage/db';

/**
 * `PrismaService` est typé comme `PrismaClient` (voir `prisma.service.ts`) alors que l'instance est
 * le client étendu de cloisonnement, seul accepté par les helpers d'authentification du socle.
 * Ce passage de type est le seul de ce module ; `tx` (client d'une transaction interactive) passe
 * par la même fonction.
 */
export const asAuthClient = (client: unknown): MembershipAuthClient => client as MembershipAuthClient;

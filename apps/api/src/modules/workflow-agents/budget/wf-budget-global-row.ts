import { withTenantId } from '@archivage/db';
import type { Prisma } from '@prisma/client';

// Docu-Flow — ligne budgétaire GLOBALE d'un tenant (`wf_budget` sans workflow).
//
// Une ligne globale par tenant au plus (index unique partiel `ux_wf_budget_global` sur `tenant_id`
// WHERE `definition_id` IS NULL) ; plus de ligne d'installation. Elle est créée à la demande, dans le
// contexte du tenant courant, avec les défauts de la table : période mensuelle, AUCUN plafond chiffré,
// devise par défaut, arrêt d'urgence inactif — les mêmes défauts que le jeu de départ d'un tenant
// (`prisma/sql/wf.sql`). Le plafond et l'arrêt d'urgence se règlent ensuite par l'administration du tenant.

type RawClient = Pick<Prisma.TransactionClient, '$executeRaw'>;

/**
 * Crée la ligne globale du tenant courant si elle manque (sans effet si elle existe, y compris quand
 * une autre transaction vient de la créer : `ON CONFLICT` sur l'index partiel). Renvoie le nombre de
 * lignes insérées (0 ou 1). Hors contexte tenant : `TenantContextMissingError`.
 */
export function ensureTenantGlobalBudgetRow(client: RawClient): Promise<number> {
  return withTenantId(
    (tenantId) => client.$executeRaw`
      INSERT INTO "wf_budget" ("tenant_id", "definition_id", "period_start", "updated_at")
      VALUES (${tenantId}, NULL, (now() AT TIME ZONE 'UTC')::date, now())
      ON CONFLICT ("tenant_id") WHERE "definition_id" IS NULL DO NOTHING`,
  );
}

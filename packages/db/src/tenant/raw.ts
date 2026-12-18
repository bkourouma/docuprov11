// SQL brut et cloisonnement des tenants.
//
// L'extension Prisma ne lit pas le SQL : elle exige seulement un contexte (tenant ou plateforme)
// pour `$queryRaw` et consorts. Le filtrage est donc à la charge de l'appelant, et la règle est
// stricte : TOUT SQL BRUT QUI LIT OU ÉCRIT UNE TABLE TENANT DOIT APPELER CES HELPERS, pour chaque
// table tenant de la requête (jointures comprises), et ne jamais interpoler un identifiant de
// tenant à la main.
//
//   await prisma.$queryRaw`
//     SELECT d.document_id FROM document d
//     WHERE ${sqlTenantFilter('d')} AND d.is_archived = true`;
//
//   await withTenantId((tenantId) => prisma.$executeRaw`
//     INSERT INTO tag (tenant_id, label) VALUES (${tenantId}, ${label})`);
//
// Hors contexte tenant (contexte plateforme compris), les deux helpers lèvent
// `TenantContextMissingError`.
import { Prisma } from '@prisma/client';

import { requireTenantContext } from './context';

/** Nom de la colonne d'appartenance dans toutes les tables tenant. */
export const TENANT_ID_COLUMN = 'tenant_id';

const IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Appelle `build` avec l'identifiant du tenant courant (`TenantContextMissingError` hors contexte tenant). */
export function withTenantId<T>(build: (tenantId: number) => T): T {
  return build(requireTenantContext().tenantId);
}

/**
 * Condition paramétrée `"alias"."tenant_id" = $n` (ou `"tenant_id" = $n` sans alias) sur le
 * tenant courant. L'alias est un identifiant SQL simple (lettres, chiffres, `_`).
 */
export function sqlTenantFilter(alias?: string): Prisma.Sql {
  const tenantId = requireTenantContext().tenantId;
  if (alias !== undefined && !IDENTIFIER.test(alias)) {
    throw new TypeError('Alias SQL invalide pour le filtre tenant.');
  }
  const column = alias === undefined ? `"${TENANT_ID_COLUMN}"` : `"${alias}"."${TENANT_ID_COLUMN}"`;
  return Prisma.sql`${Prisma.raw(column)} = ${tenantId}`;
}

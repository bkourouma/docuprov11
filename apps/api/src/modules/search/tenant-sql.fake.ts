// Outil de test : vérifie qu'une requête SQL brute (Prisma.Sql) est cloisonnée par tenant.
//
// Pour CHAQUE table tenant citée après FROM ou JOIN (requête principale, jointures, sous-requêtes
// EXISTS / IN / scalaires, CTE), on exige, au même niveau de parenthèses que la table et avant la
// fin de sa portée, le filtre produit par `sqlTenantFilter` : `"alias"."tenant_id" = ?` (ou
// `"tenant_id" = ?` sans alias). Le paramètre lié à ce `?` doit valoir le tenant attendu.
//
// La liste des tables tenant vient du DMMF du client généré : tout modèle qui porte `tenantId`,
// hors modèles plateforme et communs (même règle que `classifyModel`).
import { Prisma } from '@prisma/client';
import { COMMON_MODELS, PLATFORM_MODELS } from '@archivage/db';

export const TENANT_TABLES: ReadonlySet<string> = new Set(
  Prisma.dmmf.datamodel.models
    .filter(
      (m) =>
        !PLATFORM_MODELS.includes(m.name) &&
        !COMMON_MODELS.includes(m.name) &&
        m.fields.some((f) => f.name === 'tenantId'),
    )
    .map((m) => m.dbName ?? m.name),
);

/** Mots qui peuvent suivre un nom de table sans être un alias. */
const NOT_AN_ALIAS = new Set([
  'where', 'on', 'join', 'left', 'right', 'inner', 'full', 'cross', 'natural', 'group', 'order',
  'limit', 'offset', 'union', 'using', 'and', 'or', 'having', 'window', 'for', 'as',
]);

export interface TenantTableRef {
  table: string;
  alias: string | null;
  /** Le filtre tenant a été trouvé dans la portée de la table. */
  scoped: boolean;
  /** Valeurs liées aux filtres tenant trouvés pour cette table. */
  tenantValues: unknown[];
}

const TABLE_REF = /\b(?:FROM|JOIN)\s+"?([A-Za-z_][A-Za-z0-9_]*)"?(?:\s+(?:AS\s+)?([A-Za-z_][A-Za-z0-9_]*))?/gi;

/** Rang (0-based) du paramètre `?` situé à la position `index` du texte SQL. */
export function placeholderRank(sql: string, index: number): number {
  let rank = 0;
  for (let i = 0; i < index; i++) if (sql[i] === '?') rank++;
  return rank;
}

/**
 * Tables tenant de la requête et, pour chacune, le filtre trouvé dans sa portée (même niveau de
 * parenthèses, jusqu'à la parenthèse qui ferme la sous-requête qui la contient).
 */
export function tenantTableRefs(query: Prisma.Sql): TenantTableRef[] {
  const sql = query.sql;
  const refs: TenantTableRef[] = [];
  for (const match of sql.matchAll(TABLE_REF)) {
    const table = match[1].toLowerCase();
    if (!TENANT_TABLES.has(table)) continue;
    const rawAlias = match[2]?.toLowerCase();
    const alias = rawAlias && !NOT_AN_ALIAS.has(rawAlias) ? rawAlias : null;
    const needle = alias ? `"${alias}"."tenant_id" = ?` : '"tenant_id" = ?';

    const tenantValues: unknown[] = [];
    let depth = 0;
    for (let i = (match.index ?? 0) + match[0].length; i < sql.length; i++) {
      const c = sql[i];
      if (c === '(') depth++;
      else if (c === ')') {
        depth--;
        if (depth < 0) break;
      } else if (depth === 0 && sql.startsWith(needle, i) && (alias || sql[i - 1] !== '.')) {
        tenantValues.push(query.values[placeholderRank(sql, i + needle.length - 1)]);
      }
    }
    refs.push({ table, alias, scoped: tenantValues.length > 0, tenantValues });
  }
  return refs;
}

/**
 * Écarts de cloisonnement d'une requête pour le tenant attendu : tables sans filtre, filtres liés
 * à une autre valeur. Tableau vide = requête correctement cloisonnée.
 */
export function tenantScopeProblems(query: Prisma.Sql, tenantId: number): string[] {
  const problems: string[] = [];
  for (const ref of tenantTableRefs(query)) {
    const name = ref.alias ? `${ref.table} ${ref.alias}` : ref.table;
    if (!ref.scoped) problems.push(`${name} : aucun filtre tenant dans sa portée`);
    for (const value of ref.tenantValues) {
      if (value !== tenantId) problems.push(`${name} : filtre tenant lié à ${String(value)}`);
    }
  }
  return problems;
}

const TENANT_CONDITION = /(?:"[A-Za-z_][A-Za-z0-9_]*"\.)?"tenant_id" = \?/g;

/**
 * Requête privée de ses conditions tenant (texte aux espaces normalisés et paramètres liés), pour
 * comparer une règle cloisonnée à sa version d'avant le socle multi-tenant.
 */
export function withoutTenantConditions(query: Prisma.Sql): { sql: string; values: unknown[] } {
  const ranks = new Set<number>();
  for (const m of query.sql.matchAll(TENANT_CONDITION)) {
    ranks.add(placeholderRank(query.sql, (m.index ?? 0) + m[0].length - 1));
  }
  const sql = query.sql
    .replace(/\s+/g, ' ')
    .replace(/\(\s+/g, '(')
    .replace(/\s+\)/g, ')')
    .trim()
    .replace(/\b(WHERE|AND|OR) (?:"[A-Za-z_][A-Za-z0-9_]*"\.)?"tenant_id" = \? AND /g, '$1 ')
    .replace(/ AND (?:"[A-Za-z_][A-Za-z0-9_]*"\.)?"tenant_id" = \?/g, '');
  return { sql, values: query.values.filter((_, i) => !ranks.has(i)) };
}

/** Faux client minimal : capture chaque Prisma.Sql passé à `$queryRaw` et répond via `answer`. */
export function captureQueryRaw(answer: (query: Prisma.Sql) => unknown = () => []) {
  const queries: Prisma.Sql[] = [];
  const $queryRaw = jest.fn(async (query: Prisma.Sql) => {
    queries.push(query);
    return answer(query);
  });
  return { queries, $queryRaw };
}

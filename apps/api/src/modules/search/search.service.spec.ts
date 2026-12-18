import { Prisma } from '@prisma/client';
import { runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import type { SearchDto } from './search.dto';
import { SearchService } from './search.service';
import { buildSemanticAccessFilter } from '../semantic-search/semantic-access-filter';
import {
  captureQueryRaw,
  tenantScopeProblems,
  tenantTableRefs,
  withoutTenantConditions,
} from './tenant-sql.fake';

/**
 * Cloisonnement par tenant de la recherche multicritère (SQL brut). Le faux client capture chaque
 * Prisma.Sql envoyé à `$queryRaw` ; on vérifie que CHAQUE table tenant de la requête (document,
 * jointures, sous-requêtes de droits et de fichiers, comptage) porte le filtre du tenant du
 * contexte, et que le paramètre lié suit ce contexte.
 */

const ORDINARY: AuthUser = { userId: 42, username: 'agent', isAdmin: false, userGroupId: 7 };
const ADMIN: AuthUser = { userId: 1, username: 'admin', isAdmin: true, userGroupId: 1 };

/** Tous les critères renseignés : chaque branche de `buildWhere` produit sa sous-requête. */
const ALL_FILTERS: SearchDto = {
  fullText: 'facture',
  documentTypeId: 11,
  dossierId: 12,
  planId: 13,
  locationId: 14,
  fileTypeId: 15,
  createdByUserId: 16,
  documentDateFrom: '2026-01-01',
  documentDateTo: '2026-12-31',
  sort: [
    { field: 'dossier', dir: 'asc' },
    { field: 'plan', dir: 'desc' },
  ],
  page: 2,
  pageSize: 20,
};

function makeService() {
  const raw = captureQueryRaw((q) => (q.sql.includes('count(*)') ? [{ count: BigInt(3) }] : []));
  const service = new SearchService(raw as never);
  return { raw, service };
}

describe('SearchService — cloisonnement par tenant du SQL brut', () => {
  it.each([
    ['utilisateur ordinaire', ORDINARY],
    ['administrateur', ADMIN],
  ])('page et total filtrés sur le tenant du contexte (%s)', async (_l, user) => {
    for (const tenantId of [1, 2]) {
      const { raw, service } = makeService();
      const result = await runAsTenant(tenantId, () => service.search(ALL_FILTERS, user));

      expect(result.total).toBe(3);
      expect(raw.queries).toHaveLength(2);
      for (const query of raw.queries) {
        expect(tenantScopeProblems(query, tenantId)).toEqual([]);
      }
    }
  });

  it('couvre toutes les tables tenant de la requête (jointures et sous-requêtes de droits)', async () => {
    const { raw, service } = makeService();
    await runAsTenant(1, () => service.search(ALL_FILTERS, ORDINARY));
    const [page, total] = raw.queries;

    const tables = (q: Prisma.Sql) => new Set(tenantTableRefs(q).map((r) => r.table));
    expect([...tables(page)].sort()).toEqual(
      [
        'app_user',
        'app_user_group',
        'classification_plan',
        'confidentialite',
        'document',
        'document_file',
        'document_permission',
        'document_type',
        'document_type_permission',
        'document_version',
        'dossier',
        'location',
      ].sort(),
    );
    // Le total reprend la même clause WHERE (sans les jointures d'affichage).
    expect([...tables(total)].sort()).toEqual(
      [
        'app_user',
        'app_user_group',
        'confidentialite',
        'document',
        'document_file',
        'document_permission',
        'document_type_permission',
        'document_version',
      ].sort(),
    );
    // Chaque occurrence est filtrée (pas seulement une par table).
    expect(tenantTableRefs(page).every((r) => r.scoped)).toBe(true);
    expect(tenantTableRefs(page).length).toBeGreaterThan(20);
  });

  it('les paramètres ne diffèrent d’un tenant à l’autre que par le tenant', async () => {
    const run = async (tenantId: number) => {
      const { raw, service } = makeService();
      await runAsTenant(tenantId, () => service.search(ALL_FILTERS, ORDINARY));
      return raw.queries[0];
    };
    const q1 = await run(1);
    const q2 = await run(2);
    expect(q2.sql).toBe(q1.sql);
    const differing = q1.values
      .map((v, i) => [v, q2.values[i]])
      .filter(([a, b]) => a !== b);
    expect(differing.length).toBeGreaterThan(0);
    expect(differing.every(([a, b]) => a === 1 && b === 2)).toBe(true);
  });

  it('un identifiant de filtre reçu du client ne fait que restreindre le périmètre du tenant', async () => {
    const { raw, service } = makeService();
    await runAsTenant(2, () =>
      service.search({ dossierId: 99, page: 1, pageSize: 10 } as SearchDto, ADMIN),
    );
    for (const query of raw.queries) {
      expect(query.sql).toMatch(/WHERE "d"\."tenant_id" = \? AND d\.is_archived = true/);
      expect(query.sql).toContain('d.dossier_id = ?');
      expect(tenantScopeProblems(query, 2)).toEqual([]);
    }
  });

  it('searchAll (export) passe par la même requête cloisonnée', async () => {
    const { raw, service } = makeService();
    await runAsTenant(2, () => service.searchAll({ page: 1, pageSize: 50 } as SearchDto, ORDINARY, 100));
    expect(raw.queries).toHaveLength(2);
    for (const query of raw.queries) expect(tenantScopeProblems(query, 2)).toEqual([]);
  });

  it('hors contexte tenant : TenantContextMissingError, aucune requête envoyée', async () => {
    const { raw, service } = makeService();
    await expect(service.search(ALL_FILTERS, ORDINARY)).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    await expect(
      runAsPlatform(() => service.search(ALL_FILTERS, ADMIN)),
    ).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(raw.$queryRaw).not.toHaveBeenCalled();
  });

  it.each([
    ['utilisateur ordinaire', ORDINARY],
    ['administrateur', ADMIN],
  ])(
    'règle de droits inchangée, aux seules conditions tenant près (copie sémantique, %s)',
    (_l, user) => {
      // `semantic-access-filter.ts` est une copie de `buildWhere` (hors conditions d'état propres
      // à la GED IA) : une fois retirées les conditions tenant, le texte et les paramètres doivent
      // rester identiques à cette copie.
      const where = runAsTenant(1, () =>
        (
          new SearchService({} as never) as unknown as {
            buildWhere(p: SearchDto, u: AuthUser): Prisma.Sql;
          }
        ).buildWhere({ page: 1, pageSize: 20 } as SearchDto, user),
      );
      const semantic = runAsTenant(1, () => buildSemanticAccessFilter(user));
      const ours = withoutTenantConditions(where);
      const theirs = withoutTenantConditions(semantic);
      const theirsSql = theirs.sql
        .replace(' AND d.document_state <> ? AND d.is_frozen = false', '')
        .replace(/^\(/, '')
        .replace(/\)$/, '');
      expect(ours.sql).toBe(`WHERE ${theirsSql}`);
      expect(ours.values).toEqual(theirs.values.slice(1));
    },
  );

  it('l’outil de vérification signale une table sans filtre (contrôle du contrôle)', () => {
    runAsTenant(1, () => {
      const bad = Prisma.sql`SELECT 1 FROM document d
        JOIN dossier dos ON dos.dossier_id = d.dossier_id
        WHERE d.tenant_id = ${1} AND EXISTS (SELECT 1 FROM app_user_group WHERE user_id = ${3})`;
      expect(tenantScopeProblems(bad, 1)).toEqual([
        'document d : aucun filtre tenant dans sa portée',
        'dossier dos : aucun filtre tenant dans sa portée',
        'app_user_group : aucun filtre tenant dans sa portée',
      ]);
    });
  });
});

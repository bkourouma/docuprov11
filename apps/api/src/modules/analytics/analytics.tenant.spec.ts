import { Prisma } from '@prisma/client';
import { runAsPlatform, runAsTenant, TenantContextMissingError } from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import { captureQueryRaw, tenantScopeProblems, tenantTableRefs } from '../search/tenant-sql.fake';
import type { AnalyticsFilterDto, AnalyticsTargetsDto } from './analytics.dto';
import { AnalyticsService } from './analytics.service';

/**
 * Cloisonnement par tenant du tableau de bord (SQL brut). Le faux client capture chaque Prisma.Sql
 * envoyé à `$queryRaw` : comptes, volumes, série temporelle, objectif du mois, répartitions,
 * pipeline des lots, cibles et leur réalisé. Pour chacun, CHAQUE table tenant porte le filtre du
 * tenant du contexte (jointures et sous-requêtes comprises).
 */

const user = { userId: 5, username: 'lecteur', isAdmin: false, userGroupId: 3 } as AuthUser;

const FILTERS = {
  basis: 'created_at',
  granularity: 'month',
  dateFrom: '2026-01-01',
  dateTo: '2026-06-30',
  dossierId: 21,
  documentTypeId: 22,
  locationId: 23,
} as AnalyticsFilterDto;

/** Une cible de chaque sorte : global/documents, dossier/pages, type/documents, type/pages. */
const TARGET_ROWS = [
  { target_id: 1, scope: 'global', scope_ref_id: null, metric: 'documents', period_kind: 'month', period_start: '2026-06-01', target_value: 500, scope_label: 'Global' },
  { target_id: 2, scope: 'programme', scope_ref_id: 21, metric: 'pages', period_kind: 'quarter', period_start: '2026-04-01', target_value: 900, scope_label: 'Dossier' },
  { target_id: 3, scope: 'type', scope_ref_id: 22, metric: 'documents', period_kind: 'year', period_start: '2026-01-01', target_value: 50, scope_label: 'Type' },
  { target_id: 4, scope: 'type', scope_ref_id: 22, metric: 'pages', period_kind: 'month', period_start: '2026-06-01', target_value: 70, scope_label: 'Type' },
];

function makeService() {
  const raw = captureQueryRaw((q) => (q.sql.includes('AS scope_label') ? TARGET_ROWS : []));
  const prisma = {
    $queryRaw: raw.$queryRaw,
    documentType: { count: jest.fn().mockResolvedValue(4) },
    dossier: { count: jest.fn().mockResolvedValue(6) },
  };
  return { raw, prisma, service: new AnalyticsService(prisma as never) };
}

const tablesOf = (queries: Prisma.Sql[]) =>
  [...new Set(queries.flatMap((q) => tenantTableRefs(q).map((r) => r.table)))].sort();

describe('AnalyticsService — cloisonnement par tenant du SQL brut', () => {
  it.each([1, 2])('vue d’ensemble : chaque requête filtrée sur le tenant %i', async (tenantId) => {
    const { raw, service } = makeService();
    await runAsTenant(tenantId, () => service.overview(FILTERS, user));

    // KPI, volumes, baseline, série, cible du mois, réalisé du mois, 3 répartitions, pipeline.
    expect(raw.queries).toHaveLength(10);
    for (const query of raw.queries) {
      expect(tenantTableRefs(query).length).toBeGreaterThan(0);
      expect(tenantScopeProblems(query, tenantId)).toEqual([]);
    }
    expect(tablesOf(raw.queries)).toEqual(
      [
        'acquisition_batch',
        'analytics_target',
        'classification_plan',
        'document',
        'document_file',
        'document_type',
        'document_version',
        'dossier',
      ].sort(),
    );
  });

  it('vue d’ensemble : les identifiants de filtre du client restreignent le tenant, sans le remplacer', async () => {
    const { raw, service } = makeService();
    await runAsTenant(2, () => service.overview(FILTERS, user));
    const filtered = raw.queries.filter((q) => q.sql.includes('d.dossier_id = ?'));
    // KPI, volumes, baseline, série et 3 répartitions portent les filtres de dimension.
    expect(filtered).toHaveLength(7);
    for (const query of filtered) {
      expect(query.sql).toMatch(/WHERE "d"\."tenant_id" = \? AND d\.dossier_id = \?/);
      expect(tenantScopeProblems(query, 2)).toEqual([]);
    }
  });

  it('vue d’ensemble : seuls les paramètres de tenant changent d’un tenant à l’autre', async () => {
    const run = async (tenantId: number) => {
      const { raw, service } = makeService();
      await runAsTenant(tenantId, () => service.overview(FILTERS, user));
      return raw.queries;
    };
    const a = await run(1);
    const b = await run(2);
    expect(b.map((q) => q.sql)).toEqual(a.map((q) => q.sql));
    a.forEach((qa, i) => {
      const diff = qa.values.map((v, k) => [v, b[i].values[k]]).filter(([x, y]) => x !== y);
      expect(diff.length).toBeGreaterThan(0);
      expect(diff.every(([x, y]) => x === 1 && y === 2)).toBe(true);
    });
  });

  it.each([1, 2])('cibles et leur réalisé : filtrés sur le tenant %i', async (tenantId) => {
    const { raw, service } = makeService();
    const rows = await runAsTenant(tenantId, () =>
      service.targets({ periodKind: 'month' } as AnalyticsTargetsDto, user),
    );

    expect(rows).toHaveLength(TARGET_ROWS.length);
    // Requête des cibles + un réalisé par cible (comptage ou somme des pages).
    expect(raw.queries).toHaveLength(1 + TARGET_ROWS.length);
    for (const query of raw.queries) {
      expect(tenantScopeProblems(query, tenantId)).toEqual([]);
    }
    expect([...new Set(tenantTableRefs(raw.queries[0]).map((r) => r.table))].sort()).toEqual(
      ['analytics_target', 'document_type', 'dossier'].sort(),
    );
    const pages = raw.queries.filter((q) => q.sql.includes('SUM(f.page_count)'));
    expect(pages).toHaveLength(2);
    for (const query of pages) {
      expect(tablesOf([query])).toEqual(['document', 'document_file', 'document_version']);
    }
  });

  it('export de la synthèse : mêmes requêtes cloisonnées que la vue d’ensemble', async () => {
    const { raw, service } = makeService();
    await runAsTenant(2, () => service.overviewRows(FILTERS, user));
    expect(raw.queries).toHaveLength(10);
    for (const query of raw.queries) expect(tenantScopeProblems(query, 2)).toEqual([]);
  });

  it('hors contexte tenant : TenantContextMissingError, aucune requête envoyée', async () => {
    const { raw, prisma, service } = makeService();
    await expect(service.overview(FILTERS, user)).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(
      service.targets({ periodKind: 'month' } as AnalyticsTargetsDto, user),
    ).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsPlatform(() => service.overviewRows(FILTERS, user))).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(raw.$queryRaw).not.toHaveBeenCalled();
    expect(prisma.documentType.count).not.toHaveBeenCalled();
    expect(prisma.dossier.count).not.toHaveBeenCalled();
  });
});

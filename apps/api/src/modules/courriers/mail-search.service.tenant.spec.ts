import { Prisma } from '@prisma/client';
import { TenantContextMissingError, runAsTenant } from '@archivage/db';
import { MailSearchService } from './mail-search.service';

/** Isolation des tenants : recherche multicritères en SQL brut. */
describe('MailSearchService : isolation des tenants', () => {
  let queries: Prisma.Sql[];
  let service: MailSearchService;

  beforeEach(() => {
    queries = [];
    const prisma = {
      $queryRaw: jest.fn(async (q: Prisma.Sql) => {
        queries.push(q);
        return q.sql.includes('count(*)') ? [{ count: BigInt(0) }] : [];
      }),
    };
    service = new MailSearchService(prisma as never);
  });

  it.each([1, 2])('filtre chaque table tenant de chaque requête (tenant %i)', async (tenantId) => {
    await runAsTenant(tenantId, () =>
      service.search({ fullText: 'budget', mailType: 0, page: 2, pageSize: 10 }),
    );
    // Liste paginée + comptage.
    expect(queries).toHaveLength(2);
    const [liste, comptage] = queries;
    for (const alias of ['m', 'ee', 'aug', 'au', 'r']) {
      expect(liste.sql).toContain(`"${alias}"."tenant_id" = ?`);
    }
    expect(comptage.sql).toContain('"m"."tenant_id" = ?');
    for (const q of queries) expect(q.values).toContain(tenantId);
    // Aucune requête n'embarque l'autre tenant.
    const autre = tenantId === 1 ? 2 : 1;
    expect(liste.values.filter((v) => v === autre)).toHaveLength(0);
  });

  it('sans contexte tenant, la recherche est refusée', async () => {
    await expect(service.search({ fullText: 'x' })).rejects.toBeInstanceOf(
      TenantContextMissingError,
    );
    expect(queries).toHaveLength(0);
  });
});

import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { DocumentState } from '@archivage/types';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { ArchivesComplianceService } from './archives-compliance.service';
import { ScopedFake } from './testing/scoped-fake';

const A = 1;
const B = 2;

/** Alias de TOUTES les tables tenant de la requête (FROM et jointures). */
const TENANT_ALIASES = ['d', 'dt', 'dos', 'dlc', 'dtlc', 'ff_doc', 'ff_type', 'dm_doc', 'dm_type'];

const expiredQuery = {
  page: 1,
  pageSize: 10,
  sorting: 'usefulnessLifespan' as const,
  sortDirection: 'asc' as const,
  monthsAhead: 0,
  search: 'abc',
};
const purgedQuery = { page: 1, pageSize: 10, sorting: 'label' as const, sortDirection: 'asc' as const };

describe('ArchivesComplianceService : SQL brut cloisonné', () => {
  let fake: ScopedFake;
  let service: ArchivesComplianceService;

  beforeEach(() => {
    fake = new ScopedFake();
    service = new ArchivesComplianceService(fake.client() as unknown as PrismaService);
  });

  /** Tenant filtré pour un alias donné : `"alias"."tenant_id" = ?` suivi de sa valeur liée. */
  const tenantValueFor = (query: Prisma.Sql, alias: string): number => {
    const marker = `"${alias}"."tenant_id" = ?`;
    const position = query.sql.split('?').length; // garde-fou : placeholders bien numérotés
    expect(position).toBe(query.values.length + 1);
    const at = query.sql.indexOf(marker);
    expect(at).toBeGreaterThanOrEqual(0);
    const placeholdersBefore = query.sql.slice(0, at + marker.length).split('?').length - 2;
    return query.values[placeholdersBefore] as number;
  };

  const run = async (tenant: number, method: 'listExpired' | 'listPurged') => {
    fake.rawQueries.length = 0;
    await runAsTenant(tenant, () =>
      method === 'listExpired' ? service.listExpired(expiredQuery) : service.listPurged(purgedQuery),
    );
    return [...fake.rawQueries];
  };

  it.each(['listExpired', 'listPurged'] as const)(
    '%s : comptage et page filtrent chaque table tenant, avec le tenant courant',
    async (method) => {
      for (const tenant of [A, B]) {
        const queries = await run(tenant, method);
        expect(queries).toHaveLength(2); // COUNT puis page
        for (const q of queries) {
          for (const alias of TENANT_ALIASES) {
            expect(tenantValueFor(q, alias)).toBe(tenant);
          }
          expect(q.sql.match(/"tenant_id" = \?/g)).toHaveLength(TENANT_ALIASES.length);
        }
      }
    },
  );

  it('les paramètres diffèrent d’un tenant à l’autre pour une même demande', async () => {
    const forA = await run(A, 'listExpired');
    const forB = await run(B, 'listExpired');
    expect(forA[1].sql).toBe(forB[1].sql);
    expect(forA[1].values).not.toEqual(forB[1].values);
    expect(forA[1].values.filter((v) => v === A)).toHaveLength(TENANT_ALIASES.length);
    expect(forB[1].values.filter((v) => v === B)).toHaveLength(TENANT_ALIASES.length);
  });

  it('succession de deux contextes : le second tenant n’hérite pas du filtre du premier', async () => {
    await run(A, 'listPurged');
    const forB = await run(B, 'listPurged');
    expect(forB.every((q) => !q.values.includes(A))).toBe(true);
  });

  it.each(['listExpired', 'listPurged'] as const)('%s : refusé hors contexte tenant', async (method) => {
    const call = () =>
      method === 'listExpired' ? service.listExpired(expiredQuery) : service.listPurged(purgedQuery);
    await expect(call()).rejects.toBeInstanceOf(TenantContextMissingError);
    expect(fake.rawQueries).toHaveLength(0);
  });

  describe('épuration', () => {
    it('identifiants d’un autre tenant : aucun document modifié, aucun blocage révélé', async () => {
      const docA = fake.seed('document', A, { label: 'a', documentState: DocumentState.Archive });
      const docB = fake.seed('document', B, { label: 'b', documentState: DocumentState.Archive });
      fake.seed('lendingDocumentDetail', B, {
        documentId: docB.documentId,
        returnedDate: null,
        document: { label: 'b' },
      });
      const res = await runAsTenant(A, () =>
        service.purge([docA.documentId as number, docB.documentId as number]),
      );
      expect(res).toEqual({ purged: 1, blocked: [] });
      expect(docA.documentState).toBe(DocumentState.Epure);
      expect(docB.documentState).not.toBe(DocumentState.Epure);
    });
  });
});

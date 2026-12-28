import { ConflictException } from '@nestjs/common';
import { runAsTenant, TenantContextMissingError } from '@archivage/db';
import { DocumentState } from '@archivage/types';
import type { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { ArchivesComplianceService } from './archives-compliance.service';
import { ScopedFake } from './testing/scoped.fake';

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
const openAll = async () => true;
const purgedQuery = {
  page: 1,
  pageSize: 10,
  sorting: 'label' as const,
  sortDirection: 'asc' as const,
};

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
      method === 'listExpired'
        ? service.listExpired(expiredQuery)
        : service.listPurged(purgedQuery),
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

  it.each(['listExpired', 'listPurged'] as const)(
    '%s : refusé hors contexte tenant',
    async (method) => {
      const call = () =>
        method === 'listExpired'
          ? service.listExpired(expiredQuery)
          : service.listPurged(purgedQuery);
      await expect(call()).rejects.toBeInstanceOf(TenantContextMissingError);
      expect(fake.rawQueries).toHaveLength(0);
    },
  );

  it('toute durée de type lue en SQL est bornée, liste comme épuration', async () => {
    const queries = [...(await run(A, 'listExpired')), ...(await run(A, 'listPurged'))];
    fake.rawQueries.length = 0;
    await runAsTenant(A, () => service.purge([1]));
    queries.push(...fake.rawQueries);
    let seen = 0;
    for (const q of queries) {
      for (const [, months] of q.sql.matchAll(/make_interval\(months => (.*?)\)\)::date/g)) {
        expect(months).toMatch(
          /^CASE WHEN (dtlc\.\w+) IS NOT NULL THEN LEAST\(GREATEST\(\1, 0\), 12000\) END$/,
        );
        seen += 1;
      }
    }
    expect(seen).toBeGreaterThan(0);
  });

  describe('épuration', () => {
    it('identifiants d’un autre tenant : aucun document modifié, aucun blocage révélé', async () => {
      const docA = fake.seed('document', A, {
        label: 'a',
        documentState: DocumentState.Archive,
        isFrozen: false,
      });
      const docB = fake.seed('document', B, { label: 'b', documentState: DocumentState.Archive });
      fake.seed('lendingDocumentDetail', B, {
        documentId: docB.documentId,
        returnedDate: null,
        document: { label: 'b' },
      });
      fake.dueRows = [
        {
          document_id: docA.documentId,
          label: 'a',
          document_state: DocumentState.Archive,
          is_due: true,
        },
      ];
      const res = await runAsTenant(A, () =>
        service.purge([docA.documentId as number, docB.documentId as number]),
      );
      expect(res).toEqual({ purged: 1, blocked: [] });
      expect(docA.documentState).toBe(DocumentState.Epure);
      expect(docB.documentState).not.toBe(DocumentState.Epure);
    });

    const seedDoc = (label: string) =>
      fake.seed('document', A, { label, documentState: DocumentState.Archive, isFrozen: false });
    const due = (
      doc: Record<string, unknown>,
      isDue: boolean,
      state: number = DocumentState.Archive,
      isFrozen = false,
    ) => ({
      document_id: doc.documentId,
      label: doc.label,
      document_state: state,
      is_frozen: isFrozen,
      is_due: isDue,
    });

    it('DUA non échue : 409 en bloc, aucun document épuré', async () => {
      const echu = seedDoc('echu');
      const pasEchu = seedDoc('pas-echu');
      fake.dueRows = [due(echu, true), due(pasEchu, false)];
      const call = runAsTenant(A, () =>
        service.purge([echu.documentId as number, pasEchu.documentId as number], openAll),
      );
      await expect(call).rejects.toBeInstanceOf(ConflictException);
      await expect(call).rejects.toThrow('pas-echu');
      expect(echu.documentState).toBe(DocumentState.Archive);
      expect(pasEchu.documentState).toBe(DocumentState.Archive);
    });

    it('refus : les libellés non échus sont nommés dans un ordre stable', async () => {
      const dix = seedDoc('doc 10');
      const deux = seedDoc('doc 2');
      fake.dueRows = [due(dix, false), due(deux, false)];
      await expect(
        runAsTenant(A, () =>
          service.purge([dix.documentId as number, deux.documentId as number], openAll),
        ),
      ).rejects.toThrow('doc 2, doc 10');
    });

    it('document gelé : 409 en bloc, aucun document épuré, gel dit avant la durée', async () => {
      const libre = seedDoc('libre');
      const gele = seedDoc('gele');
      fake.dueRows = [due(libre, true), due(gele, false, DocumentState.Archive, true)];
      const call = runAsTenant(A, () =>
        service.purge([libre.documentId as number, gele.documentId as number], openAll),
      );
      await expect(call).rejects.toBeInstanceOf(ConflictException);
      await expect(call).rejects.toThrow('Document(s) gelé(s) : gele.');
      expect(libre.documentState).toBe(DocumentState.Archive);
    });

    it('refus : seuls les documents que l’appelant peut ouvrir sont nommés', async () => {
      const vu = seedDoc('vu');
      const autre = seedDoc('autre');
      fake.dueRows = [due(vu, false), due(autre, false)];
      const call = runAsTenant(A, () =>
        service.purge(
          [vu.documentId as number, autre.documentId as number],
          async (id) => id === vu.documentId,
        ),
      );
      await expect(call).rejects.toThrow('vu, 1 document(s) auquel(s) vous n’avez pas accès.');
      await expect(call).rejects.not.toThrow('autre,');
    });

    it('un gel posé entre le contrôle et l’écriture l’emporte', async () => {
      const doc = seedDoc('tardif');
      doc.isFrozen = true;
      fake.dueRows = [due(doc, true)];
      const res = await runAsTenant(A, () => service.purge([doc.documentId as number], openAll));
      expect(res).toEqual({
        purged: 0,
        blocked: [],
        frozen: [{ documentId: doc.documentId, label: 'tardif' }],
      });
      expect(doc.documentState).toBe(DocumentState.Archive);
    });

    it('gel posé pendant la demande, document non ouvrable : rendu par son numéro seulement', async () => {
      const libre = seedDoc('libre');
      const tardif = seedDoc('discret');
      tardif.isFrozen = true;
      fake.dueRows = [due(libre, true), due(tardif, true)];
      const res = await runAsTenant(A, () =>
        service.purge(
          [libre.documentId as number, tardif.documentId as number],
          async (id) => id === libre.documentId,
        ),
      );
      expect(res).toEqual({
        purged: 1,
        blocked: [],
        frozen: [{ documentId: tardif.documentId, label: `Document n° ${tardif.documentId}` }],
      });
      expect(libre.documentState).toBe(DocumentState.Epure);
      expect(tardif.documentState).toBe(DocumentState.Archive);
    });

    it('document en prêt non ouvrable : signalé par son numéro seulement', async () => {
      const doc = seedDoc('secret');
      fake.seed('lendingDocumentDetail', A, {
        documentId: doc.documentId,
        returnedDate: null,
        document: { label: 'secret' },
      });
      fake.dueRows = [due(doc, true)];
      const res = await runAsTenant(A, () => service.purge([doc.documentId as number]));
      expect(res.blocked).toEqual([
        { documentId: doc.documentId, label: `Document n° ${doc.documentId}` },
      ]);
    });

    it('document déjà épuré : pas un refus', async () => {
      const done = fake.seed('document', A, { label: 'd', documentState: DocumentState.Epure });
      fake.dueRows = [due(done, false, DocumentState.Epure)];
      const res = await runAsTenant(A, () => service.purge([done.documentId as number]));
      expect(res).toEqual({ purged: 0, blocked: [] });
    });

    it('le contrôle d’échéance filtre chaque table tenant', async () => {
      await runAsTenant(B, () => service.purge([1]));
      expect(fake.rawQueries).toHaveLength(1);
      const q = fake.rawQueries[0]!;
      for (const alias of TENANT_ALIASES) expect(tenantValueFor(q, alias)).toBe(B);
      expect(q.sql.match(/"tenant_id" = \?/g)).toHaveLength(TENANT_ALIASES.length);
    });
  });
});

// Campagne d'étanchéité — modules `search` et `semantic-search`.
//
// Limite assumée : la base jetable n'a pas pgvector (colonne `embedding` en `text`). Les parcours
// qui exigent le type `vector` (recherche sémantique réelle) ne sont donc PAS exécutés ici. Sont
// couverts : le repli plein texte (mode par défaut, IA désactivée), la réindexation, le texte de la
// requête vectorielle (filtre tenant sur chaque table) et une variante EXÉCUTÉE de cette requête où
// seule l'expression de distance est remplacée ; tout le reste de la requête est inchangé.
import { Prisma } from '@prisma/client';
import { runAsTenant } from '@archivage/db';
import { GED_EMBEDDING_DIMENSION } from '@archivage/types';
import { GED_AI_QUEUE_TOKEN } from '../../modules/ai/ai-queue.provider';
import { GED_EMBEDDING_QUEUE_TOKEN } from '../../modules/semantic-search/embedding-queue.provider';
import { SemanticSearchModule } from '../../modules/semantic-search/semantic-search.module';
import { SemanticSearchService } from '../../modules/semantic-search/semantic-search.service';
import { buildSemanticAccessFilter } from '../../modules/semantic-search/semantic-access-filter';
import { buildNearestChunksQuery } from '../../modules/semantic-search/semantic-vector.sql';
import { SearchService } from '../../modules/search/search.service';
import { describeCampaign, expectIndistinguishable, expectIndistinguishableHttp } from './harness/index.fake';

const queueDouble = () => ({ add: async () => ({}), close: async () => undefined });
const MODEL = 'campagne-modele';

describeCampaign(
  {
    module: 'semantic-search',
    title: 'recherche (plein texte et sémantique)',
    modules: [SemanticSearchModule],
    overrides: [
      { provide: GED_EMBEDDING_QUEUE_TOKEN, useValue: queueDouble() },
      { provide: GED_AI_QUEUE_TOKEN, useValue: queueDouble() },
    ],
  },
  (c) => {
    c.scenario('recherche', 'repli plein texte du service sémantique', async (s) => {
      const sem = s.get(SemanticSearchService);
      await s.bothWays(async ({ self, other }) => {
        const own = await s.asTenant(self, () => sem.search({ query: self.searchTerm, limit: 20 }, self.users.admin.auth));
        s.noLeak(own, other, 'recherche');
        s.check();
        expect(own.mode).toBe('fulltext');
        expect(own.hits.length).toBeGreaterThan(0);
        const foreign = await s.asTenant(self, () => sem.search({ query: other.searchTerm, limit: 20 }, self.users.admin.auth));
        s.noLeak(foreign, other, 'recherche du terme de l’autre tenant');
        s.check();
        expect(foreign.hits).toEqual([]);
        const ask = await s.asTenant(self, () => sem.ask({ question: `${other.searchTerm} ${self.searchTerm}` }, self.users.admin.auth));
        s.noLeak(ask, other, 'question');
      });
    });

    c.scenario('recherche', 'recherche documentaire (plein texte, filtres, tri)', async (s) => {
      const search = s.get(SearchService);
      await s.bothWays(async ({ self, other }) => {
        for (const fullText of [self.searchTerm, other.searchTerm, '%', "l'"]) {
          const res = await s.asTenant(self, () => search.search({ fullText, page: 1, pageSize: 50 }, self.users.admin.auth));
          s.noLeak(res, other, `plein texte « ${fullText} »`);
        }
        const res = await s.asTenant(self, () =>
          search.search({ page: 1, pageSize: 50, dossierId: other.dossier.dossierId } as never, self.users.admin.auth),
        );
        s.noLeak(res, other, 'filtre dossier étranger');
      });
    });

    c.scenario('ecriture', 'réindexation d’un document : identifiant d’un autre tenant', async (s) => {
      const sem = s.get(SemanticSearchService);
      await s.bothWays(async ({ self, other }) => {
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => sem.reindexDocument(id, self.users.admin.auth)),
          other.docs.alpha.documentId,
        );
        const own = await s.asTenant(self, () => sem.reindexDocument(self.docs.alpha.documentId, self.users.admin.auth));
        s.check();
        expect(own).toBeDefined();
        await expectIndistinguishable(
          (id) => s.asTenant(self, () => sem.reindexDocument(id, self.users.member.auth), 'member'),
          other.docs.alpha.documentId,
          { status: 403 },
        );
      });
    });

    c.scenario('recherche', 'recherche et réindexation par HTTP', async (s) => {
      await s.bothWays(async ({ self, other }) => {
        const token = s.token(self);
        const res = await s.http.post('/semantic-search', token).send({ query: self.searchTerm }).expect(200);
        s.noLeak(res.body, other, 'recherche HTTP');
        const none = await s.http.post('/semantic-search', token).send({ query: other.searchTerm }).expect(200);
        s.noLeak(none.body, other, 'recherche HTTP (terme étranger)');
        s.check();
        expect((none.body as { hits: unknown[] }).hits).toEqual([]);
        const ask = await s.http.post('/semantic-search/ask', token).send({ question: `${other.searchTerm} ${self.searchTerm}` }).expect(200);
        s.noLeak(ask.body, other, 'question HTTP');
        await expectIndistinguishableHttp(
          (id) => s.http.post('/semantic-search/reindex', token).send({ documentId: id }),
          other.docs.alpha.documentId,
        );
      });
    }, 'http');

    c.scenario('recherche', 'requête vectorielle : filtre tenant sur chaque table et exécution filtrée', async (s) => {
      const prisma = s.capp.prisma;
      const vector = new Array(GED_EMBEDDING_DIMENSION).fill(0);
      // Segments factices dans les deux tenants, à la dimension de la colonne `vector`.
      for (const tenant of [s.world.A, s.world.B]) {
        await runAsTenant(tenant.tenantId, async () => {
          for (const doc of [tenant.docs.alpha, tenant.docs.beta]) {
            await prisma.$executeRaw(Prisma.sql`
              INSERT INTO ged_document_chunk (tenant_id, document_id, document_version_id, chunk_index, content,
                                              content_hash, embedding, embedding_model)
              VALUES (${tenant.tenantId}, ${doc.documentId}, ${doc.versionId}, 0, ${`segment ${tenant.marker}`},
                      ${String(doc.documentId).padStart(64, 'a')}, ${JSON.stringify(vector)}::vector, ${MODEL})`);
          }
        });
      }
      await s.bothWays(async ({ self, other }) => {
        const user = self.users.admin.auth;
        const query = await s.asTenant(self, () =>
          buildNearestChunksQuery({ queryVector: vector, embeddingModel: MODEL, accessFilter: buildSemanticAccessFilter(user), limit: 50 }),
        );
        const sqlText = query.text;
        // Le filtre tenant figure pour chacun des trois alias de la requête.
        for (const alias of ['c', 'd', 'dv']) {
          s.check();
          expect(sqlText).toContain(`"${alias}"."tenant_id"`);
        }
        // Variante exécutable : seule l'expression de distance est remplacée.
        const runnable = query.text.replace(/c\.embedding <=> \$(\d+)::vector/g, 'length($$$1::text)::float');
        const rows = await s.asTenant(self, () => prisma.$queryRawUnsafe<Array<{ document_id: number; content: string }>>(runnable, ...query.values));
        s.noLeak(rows, other, 'segments');
        s.check(2);
        expect(rows.length).toBe(2);
        expect(rows.every((r) => r.content.includes(self.marker))).toBe(true);
      });
      for (const tenant of [s.world.A, s.world.B]) {
        await runAsTenant(tenant.tenantId, () => prisma.gedDocumentChunk.deleteMany({}));
      }
    });
  },
);

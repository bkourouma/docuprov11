// Isolation « deux tenants » de bout en bout SANS base : le faux client en mémoire passe chaque
// appel par le VRAI crochet de l'extension, puis exécute les arguments cloisonnés. L'exécuteur ne
// filtre rien lui-même : ce qui est invisible l'est grâce à l'extension.
import {
  runAsPlatform,
  runAsTenant,
  TenantContextMissingError,
  TenantViolationError,
} from '@archivage/db';

import { createFakeClient, FakeNotFoundError, InMemoryDb } from './in-memory-prisma.fake';
import { FAKE_DATAMODEL } from './tenant-dmmf.fake';

const A = 1;
const B = 2;

type Row = Record<string, unknown>;

describe('Isolation de deux tenants (faux client en mémoire, crochet réel)', () => {
  let db: InMemoryDb;
  let client: ReturnType<typeof createFakeClient>;
  let typeA: Row;
  let typeB: Row;
  let docA: Row;
  let docB: Row;

  beforeEach(async () => {
    db = new InMemoryDb(FAKE_DATAMODEL);
    client = createFakeClient(db, FAKE_DATAMODEL);
    await runAsPlatform(
      async () => {
        await client.tenant.create({ data: { tenantId: A, name: 'Alpha' } });
        await client.tenant.create({ data: { tenantId: B, name: 'Beta' } });
      },
      { unscoped: true, reason: 'test' },
    );
    // Mêmes libellés dans les deux tenants.
    typeA = (await runAsTenant(A, () => client.fileType.create({ data: { label: 'PDF' } }))) as Row;
    typeB = (await runAsTenant(B, () => client.fileType.create({ data: { label: 'PDF' } }))) as Row;
    docA = (await runAsTenant(A, () =>
      client.document.create({ data: { title: 'Contrat' } }),
    )) as Row;
    docB = (await runAsTenant(B, () =>
      client.document.create({ data: { title: 'Contrat' } }),
    )) as Row;
  });

  it('chaque tenant ne voit que ses lignes, à libellés identiques', async () => {
    const seenA = (await runAsTenant(A, () =>
      client.document.findMany({ where: { title: 'Contrat' } }),
    )) as Row[];
    const seenB = (await runAsTenant(B, () =>
      client.document.findMany({ where: { title: 'Contrat' } }),
    )) as Row[];
    expect(seenA.map((d) => d.documentId)).toEqual([docA.documentId]);
    expect(seenB.map((d) => d.documentId)).toEqual([docB.documentId]);
    expect(await runAsTenant(A, () => client.document.count())).toBe(1);
    expect(db.rows('Document')).toHaveLength(2);
  });

  it('lecture croisée par identifiant : null, comme un inexistant (FR-012)', async () => {
    const cross = await runAsTenant(A, () =>
      client.document.findUnique({ where: { documentId: docB.documentId } }),
    );
    const missing = await runAsTenant(A, () =>
      client.document.findUnique({ where: { documentId: 999_999 } }),
    );
    expect(cross).toBeNull();
    expect(missing).toBeNull();
    const first = await runAsTenant(A, () =>
      client.document.findFirst({ where: { documentId: docB.documentId } }),
    );
    expect(first).toBeNull();
  });

  it('findUniqueOrThrow croisé : même erreur « introuvable » qu’un inexistant', async () => {
    const cross = runAsTenant(A, () =>
      client.document.findUniqueOrThrow({ where: { documentId: docB.documentId } }),
    );
    await expect(cross).rejects.toBeInstanceOf(FakeNotFoundError);
    await expect(cross).rejects.toMatchObject({ code: 'P2025' });
  });

  it('where avec le tenantId de l’autre tenant : aucun résultat', async () => {
    const rows = await runAsTenant(A, () => client.document.findMany({ where: { tenantId: B } }));
    expect(rows).toEqual([]);
    const one = await runAsTenant(A, () =>
      client.document.findUnique({ where: { documentId: docB.documentId, tenantId: B } }),
    );
    expect(one).toBeNull();
  });

  it('update / delete croisés : rien n’est modifié', async () => {
    await expect(
      runAsTenant(A, () =>
        client.document.update({
          where: { documentId: docB.documentId },
          data: { title: 'Piraté' },
        }),
      ),
    ).rejects.toBeInstanceOf(FakeNotFoundError);
    expect(
      await runAsTenant(A, () => client.document.updateMany({ data: { title: 'Tous' } })),
    ).toEqual({ count: 1 });
    await expect(
      runAsTenant(A, () => client.document.delete({ where: { documentId: docB.documentId } })),
    ).rejects.toBeInstanceOf(FakeNotFoundError);
    expect(
      await runAsTenant(A, () => client.document.deleteMany({ where: { title: 'Contrat' } })),
    ).toEqual({
      count: 0, // le document de A a été renommé « Tous », celui de B est hors d'atteinte
    });
    const b = db.rows('Document').find((d) => d.documentId === docB.documentId);
    expect(b).toMatchObject({ title: 'Contrat', tenantId: B });
  });

  it('upsert croisé : crée dans le tenant courant, ne touche pas l’autre', async () => {
    await runAsTenant(A, () =>
      client.document.upsert({
        where: { documentId: docB.documentId },
        create: { title: 'Nouveau' },
        update: { title: 'Piraté' },
      }),
    );
    expect(db.rows('Document').find((d) => d.documentId === docB.documentId)).toMatchObject({
      title: 'Contrat',
    });
    expect(
      db
        .rows('Document')
        .filter((d) => d.tenantId === A)
        .map((d) => d.title),
    ).toEqual(['Contrat', 'Nouveau']);
  });

  it('création imbriquée document → version → fichiers : tout appartient au tenant courant', async () => {
    await runAsTenant(A, () =>
      client.document.create({
        data: {
          title: 'Rapport',
          versions: {
            create: {
              versionNumber: 1,
              files: {
                create: [
                  {
                    originalName: 'a.pdf',
                    fileType: { connect: { fileTypeId: typeA.fileTypeId } },
                  },
                  { originalName: 'b.pdf', fileTypeId: typeA.fileTypeId },
                ],
              },
            },
          },
        },
      }),
    );
    expect(db.rows('DocumentVersion').map((v) => v.tenantId)).toEqual([A]);
    expect(db.rows('DocumentFile').map((f) => [f.originalName, f.tenantId])).toEqual([
      ['a.pdf', A],
      ['b.pdf', A],
    ]);
  });

  it('connect vers une ligne d’un autre tenant : échoue comme « introuvable », rien n’est lié', async () => {
    const attempt = runAsTenant(A, () =>
      client.document.create({
        data: {
          title: 'Rapport',
          versions: {
            create: {
              versionNumber: 1,
              files: {
                create: [
                  {
                    originalName: 'x.pdf',
                    fileType: { connect: { fileTypeId: typeB.fileTypeId } },
                  },
                ],
              },
            },
          },
        },
      }),
    );
    await expect(attempt).rejects.toBeInstanceOf(FakeNotFoundError);
    expect(db.rows('DocumentFile')).toHaveLength(0);
  });

  it('création avec le tenantId d’un autre tenant : refusée, rien n’est écrit', async () => {
    const before = db.rows('Document').length;
    await expect(
      runAsTenant(A, () => client.document.create({ data: { title: 'Intrus', tenantId: B } })),
    ).rejects.toBeInstanceOf(TenantViolationError);
    expect(db.rows('Document')).toHaveLength(before);
  });

  it('catalogue commun inclus : seules les lignes tenant du tenant courant remontent', async () => {
    await runAsPlatform(() => client.wfTool.create({ data: { toolId: 50, code: 'OCR' } }));
    await runAsTenant(A, () => client.wfToolGrant.create({ data: { toolId: 50 } }));
    await runAsTenant(B, () => client.wfToolGrant.create({ data: { toolId: 50 } }));
    const tool = (await runAsTenant(A, () =>
      client.wfTool.findUnique({ where: { toolId: 50 }, include: { grants: true } }),
    )) as { grants: Row[] };
    expect(tool.grants.map((g) => g.tenantId)).toEqual([A]);
  });

  it('sans contexte : aucune exécution', async () => {
    await expect(client.document.findMany()).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(client.$queryRaw()).rejects.toBeInstanceOf(TenantContextMissingError);
    await expect(runAsTenant(A, () => client.$queryRaw())).resolves.toEqual([{ ok: 1 }]);
  });

  it('contexte plateforme : modèles tenant refusés', async () => {
    await expect(runAsPlatform(() => client.document.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
  });

  it('requêtes concurrentes de deux tenants : aucun mélange de contexte', async () => {
    const results = await Promise.all(
      Array.from({ length: 20 }, (_, i) => {
        const id = i % 2 === 0 ? A : B;
        return runAsTenant(id, async () => {
          await new Promise((resolve) => setTimeout(resolve, (i * 7) % 5));
          const rows = (await client.document.findMany()) as Row[];
          return rows.every((r) => r.tenantId === id) && rows.length === 1;
        });
      }),
    );
    expect(results.every(Boolean)).toBe(true);
  });
});

// Contrôle des clés étrangères scalaires entre tenants, sur une base PostgreSQL JETABLE et MIGRÉE :
// une clé qui ne désigne pas une ligne du tenant courant est refusée (même issue qu'une ligne
// absente), sans écriture partielle ; les transactions voient leurs propres lignes non validées ;
// le contexte plateforme `unscoped` (seeds, reprise) n'est pas bloqué.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement). Les
// lignes créées portent une étiquette unique et sont supprimées en fin de suite. À lancer en série
// (`--runInBand`).
import {
  createPrismaClient,
  createTenantExtension,
  PrismaClient,
  runAsPlatform,
  runAsTenant,
  TenantForeignKeyError,
  type ExtendedPrismaClient,
} from '@archivage/db';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Clés étrangères entre tenants — intégration PostgreSQL'
  : 'Clés étrangères entre tenants — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-fk-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration des clés étrangères' } as const;

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let A: number;
  let B: number;
  let dossierA: number;
  let dossierB: number;
  let typeA: number;
  let typeB: number;
  let seq = 0;
  const label = (name: string) => `${TAG} ${name} ${++seq}`;

  const newDossier = (tenant: number, name: string) =>
    runAsTenant(tenant, () =>
      prisma.dossier.create({ data: { label: label(name), path: `/${TAG}/${name}/${seq}` } }),
    );
  const countDocs = (tenant: number, text: string) =>
    runAsTenant(tenant, () => prisma.document.count({ where: { label: { startsWith: text } } }));

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    const [tenantA, tenantB] = await runAsPlatform(
      () =>
        Promise.all([
          prisma.tenant.create({ data: { name: `${TAG} A`, slug: `${TAG}-a` } }),
          prisma.tenant.create({ data: { name: `${TAG} B`, slug: `${TAG}-b` } }),
        ]),
      unscoped,
    );
    A = tenantA.tenantId;
    B = tenantB.tenantId;
    dossierA = (await newDossier(A, 'dossier-a')).dossierId;
    dossierB = (await newDossier(B, 'dossier-b')).dossierId;
    typeA = (
      await runAsTenant(A, () => prisma.documentType.create({ data: { label: label('type-a') } }))
    ).documentTypeId;
    typeB = (
      await runAsTenant(B, () => prisma.documentType.create({ data: { label: label('type-b') } }))
    ).documentTypeId;
  });

  afterAll(async () => {
    if (!prisma) return;
    const ids = [A, B].filter((id): id is number => typeof id === 'number');
    if (ids.length > 0) {
      await runAsPlatform(async () => {
        const tenantIds = { tenantId: { in: ids } };
        await prisma.documentVersion.deleteMany({ where: tenantIds });
        await prisma.document.deleteMany({ where: tenantIds });
        await prisma.dossier.deleteMany({ where: tenantIds });
        await prisma.documentType.deleteMany({ where: tenantIds });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }, unscoped);
    }
    await prisma.$disconnect();
  });

  // ── create ──
  it('document avec le dossier d’un autre tenant : refus, aucune ligne créée', async () => {
    const name = label('doc-croise');
    const error = await runAsTenant(A, () =>
      prisma.document.create({ data: { label: name, dossierId: dossierB } }).catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(await countDocs(A, name)).toBe(0);
    expect(await countDocs(B, name)).toBe(0);
  });

  it('document avec un dossier du même tenant : accepté', async () => {
    const doc = await runAsTenant(A, () =>
      prisma.document.create({ data: { label: label('doc-propre'), dossierId: dossierA } }),
    );
    expect(doc.dossierId).toBe(dossierA);
    expect(doc.tenantId).toBe(A);
  });

  it('clé vers une ligne d’un autre tenant et clé vers une ligne absente : même réponse', async () => {
    const cross = (await runAsTenant(A, () =>
      prisma.document.create({ data: { label: label('x1'), dossierId: dossierB } }).catch((e: unknown) => e),
    )) as Error;
    const missing = (await runAsTenant(A, () =>
      prisma.document
        .create({ data: { label: label('x2'), dossierId: 2_000_000_000 } })
        .catch((e: unknown) => e),
    )) as Error;
    expect(cross).toBeInstanceOf(TenantForeignKeyError);
    expect(missing).toBeInstanceOf(TenantForeignKeyError);
    expect(cross.message).toBe(missing.message);
    expect(cross.name).toBe(missing.name);
  });

  it('clé nulle ou absente : acceptée', async () => {
    const explicitNull = await runAsTenant(A, () =>
      prisma.document.create({ data: { label: label('nul'), dossierId: null } }),
    );
    const absent = await runAsTenant(A, () => prisma.document.create({ data: { label: label('abs') } }));
    expect(explicitNull.dossierId).toBeNull();
    expect(absent.dossierId).toBeNull();
  });

  it('écriture imbriquée : le type d’un autre tenant est refusé, celui du tenant accepté', async () => {
    const bad = await runAsTenant(A, () =>
      prisma.dossier
        .create({
          data: {
            label: label('imbrique-refus'),
            path: `/${TAG}/ir/${seq}`,
            documents: { create: [{ label: label('d'), documentTypeId: typeB }] },
          },
        })
        .catch((e: unknown) => e),
    );
    expect(bad).toBeInstanceOf(TenantForeignKeyError);
    const ok = await runAsTenant(A, () =>
      prisma.dossier.create({
        data: {
          label: label('imbrique-ok'),
          path: `/${TAG}/io/${seq}`,
          documents: { create: [{ label: label('d'), documentTypeId: typeA }] },
        },
        include: { documents: true },
      }),
    );
    expect(ok.documents).toHaveLength(1);
    expect(ok.documents[0]?.tenantId).toBe(A);
  });

  // ── update / updateMany ──
  it('update vers le dossier d’un autre tenant : refus, ligne inchangée', async () => {
    const doc = await runAsTenant(A, () =>
      prisma.document.create({ data: { label: label('maj'), dossierId: dossierA } }),
    );
    const error = await runAsTenant(A, () =>
      prisma.document
        .update({ where: { documentId: doc.documentId }, data: { dossierId: dossierB } })
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    const after = await runAsTenant(A, () =>
      prisma.document.findUniqueOrThrow({ where: { documentId: doc.documentId } }),
    );
    expect(after.dossierId).toBe(dossierA);
  });

  it('update vers un dossier du tenant, { set } et null : acceptés', async () => {
    const other = await newDossier(A, 'autre');
    const doc = await runAsTenant(A, () => prisma.document.create({ data: { label: label('maj2') } }));
    const moved = await runAsTenant(A, () =>
      prisma.document.update({
        where: { documentId: doc.documentId },
        data: { dossierId: other.dossierId },
      }),
    );
    expect(moved.dossierId).toBe(other.dossierId);
    const viaSet = await runAsTenant(A, () =>
      prisma.document.update({
        where: { documentId: doc.documentId },
        data: { dossierId: { set: dossierA } },
      }),
    );
    expect(viaSet.dossierId).toBe(dossierA);
    const cleared = await runAsTenant(A, () =>
      prisma.document.update({ where: { documentId: doc.documentId }, data: { dossierId: null } }),
    );
    expect(cleared.dossierId).toBeNull();
  });

  it('updateMany vers le dossier d’un autre tenant : refus, rien n’est modifié', async () => {
    const text = label('lot-maj');
    await runAsTenant(A, () =>
      prisma.document.createMany({ data: [{ label: `${text} 1` }, { label: `${text} 2` }] }),
    );
    const error = await runAsTenant(A, () =>
      prisma.document
        .updateMany({ where: { label: { startsWith: text } }, data: { dossierId: dossierB } })
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    const rows = await runAsTenant(A, () =>
      prisma.document.findMany({ where: { label: { startsWith: text } } }),
    );
    expect(rows.every((r) => r.dossierId === null)).toBe(true);
  });

  // ── createMany ──
  it('createMany avec une ligne fautive : refus de l’ensemble, aucune écriture partielle', async () => {
    const text = label('lot');
    const error = await runAsTenant(A, () =>
      prisma.document
        .createMany({
          data: [
            { label: `${text} 1`, dossierId: dossierA },
            { label: `${text} 2`, dossierId: dossierA },
            { label: `${text} 3`, dossierId: dossierB },
          ],
        })
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(await countDocs(A, text)).toBe(0);
  });

  it('createMany et createManyAndReturn valides : acceptés', async () => {
    const text = label('lot-ok');
    const created = await runAsTenant(A, () =>
      prisma.document.createMany({
        data: [
          { label: `${text} 1`, dossierId: dossierA },
          { label: `${text} 2`, dossierId: dossierA },
          { label: `${text} 3` },
        ],
      }),
    );
    expect(created.count).toBe(3);
    const returned = await runAsTenant(A, () =>
      prisma.document.createManyAndReturn({
        data: [{ label: `${text} 4`, dossierId: dossierA }],
      }),
    );
    expect(returned).toHaveLength(1);
    const bad = await runAsTenant(A, () =>
      prisma.document
        .createManyAndReturn({ data: [{ label: `${text} 5`, dossierId: dossierB }] })
        .catch((e: unknown) => e),
    );
    expect(bad).toBeInstanceOf(TenantForeignKeyError);
  });

  it('createMany : lignes qui se référencent entre elles (auto-référence) : accepté', async () => {
    const base = 1_900_000_000 + (Date.now() % 90_000_000);
    const rows = await runAsTenant(A, () =>
      prisma.dossier.createMany({
        data: [
          { dossierId: base, label: label('racine'), path: `/${TAG}/r/${base}` },
          { dossierId: base + 1, parentId: base, label: label('fils'), path: `/${TAG}/r/${base}/f` },
        ],
      }),
    );
    expect(rows.count).toBe(2);
    const bad = await runAsTenant(A, () =>
      prisma.dossier
        .createMany({
          data: [
            { dossierId: base + 2, parentId: dossierB, label: label('x'), path: `/${TAG}/x` },
          ],
        })
        .catch((e: unknown) => e),
    );
    expect(bad).toBeInstanceOf(TenantForeignKeyError);
  });

  // ── upsert ──
  it('upsert : création et mise à jour contrôlées', async () => {
    const created = await runAsTenant(A, () =>
      prisma.document.create({ data: { label: label('ups'), dossierId: dossierA } }),
    );
    const updated = await runAsTenant(A, () =>
      prisma.document.upsert({
        where: { documentId: created.documentId },
        create: { label: label('ups-c'), dossierId: dossierA },
        update: { documentTypeId: typeA },
      }),
    );
    expect(updated.documentTypeId).toBe(typeA);
    const badUpdate = await runAsTenant(A, () =>
      prisma.document
        .upsert({
          where: { documentId: created.documentId },
          create: { label: label('ups-c2') },
          update: { dossierId: dossierB },
        })
        .catch((e: unknown) => e),
    );
    expect(badUpdate).toBeInstanceOf(TenantForeignKeyError);
    const badCreate = await runAsTenant(A, () =>
      prisma.document
        .upsert({
          where: { documentId: 2_000_000_000 },
          create: { label: label('ups-c3'), dossierId: dossierB },
          update: {},
        })
        .catch((e: unknown) => e),
    );
    expect(badCreate).toBeInstanceOf(TenantForeignKeyError);
  });

  // ── transactions ──
  it('transaction interactive : parent créé puis enfant dans la même transaction : accepté', async () => {
    const result = await runAsTenant(A, () =>
      prisma.$transaction(async (tx) => {
        const dossier = await tx.dossier.create({
          data: { label: label('tx-parent'), path: `/${TAG}/tx/${seq}` },
        });
        const document = await tx.document.create({
          data: { label: label('tx-enfant'), dossierId: dossier.dossierId },
        });
        const version = await tx.documentVersion.create({
          data: { documentId: document.documentId },
        });
        return { dossier, document, version };
      }),
    );
    expect(result.document.dossierId).toBe(result.dossier.dossierId);
    expect(result.version.documentId).toBe(result.document.documentId);
  });

  it('transaction interactive : clé d’un autre tenant refusée et transaction annulée', async () => {
    const name = label('tx-annule');
    const error = await runAsTenant(A, () =>
      prisma
        .$transaction(async (tx) => {
          await tx.document.create({ data: { label: `${name} 1` } });
          await tx.document.create({ data: { label: `${name} 2`, dossierId: dossierB } });
        })
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(await countDocs(A, name)).toBe(0);
  });

  it('transaction par tableau : clé vers une ligne existante acceptée', async () => {
    const name = label('tab-ok');
    const [doc] = await runAsTenant(A, () =>
      prisma.$transaction([prisma.document.create({ data: { label: name, dossierId: dossierA } })]),
    );
    expect(doc.dossierId).toBe(dossierA);
  });

  it('transaction par tableau : clé d’un autre tenant refusée', async () => {
    const name = label('tab-refus');
    const error = await runAsTenant(A, () =>
      prisma
        .$transaction([prisma.document.create({ data: { label: name, dossierId: dossierB } })])
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(await countDocs(A, name)).toBe(0);
  });

  it('transaction par tableau : clé vers une ligne créée par le MÊME tableau (limite documentée)', async () => {
    // La vérification se fait avant l'exécution du lot : la ligne du même tableau n'est pas encore
    // visible, la clé est refusée. Créer le parent d'abord, ou utiliser la forme interactive.
    const id = 1_800_000_000 + (Date.now() % 90_000_000);
    const name = label('tab-limite');
    const error = await runAsTenant(A, () =>
      prisma
        .$transaction([
          prisma.dossier.create({ data: { dossierId: id, label: name, path: `/${TAG}/l/${id}` } }),
          prisma.document.create({ data: { label: name, dossierId: id } }),
        ])
        .catch((e: unknown) => e),
    );
    expect(error).toBeInstanceOf(TenantForeignKeyError);
    expect(await countDocs(A, name)).toBe(0);
    const dossiers = await runAsTenant(A, () =>
      prisma.dossier.count({ where: { label: name } }),
    );
    expect(dossiers).toBe(0);
  });

  // ── contexte plateforme unscoped ──
  it('seed / reprise en contexte plateforme unscoped : non bloqué', async () => {
    const name = label('reprise');
    const doc = await runAsPlatform(
      () =>
        prisma.document.create({ data: { label: name, tenantId: A, dossierId: dossierB } }),
      unscoped,
    );
    expect(doc.dossierId).toBe(dossierB);
  });

  // ── coût en requêtes ──
  it('une seule requête d’existence par modèle cible, aucune sans clé à vérifier', async () => {
    const queries: string[] = [];
    const base = new PrismaClient({
      datasourceUrl: url,
      log: [{ emit: 'event', level: 'query' }],
    });
    (base as unknown as { $on: (e: string, cb: (q: { query: string }) => void) => void }).$on(
      'query',
      (q) => queries.push(q.query),
    );
    const counted = base.$extends(createTenantExtension());
    try {
      const selectsOn = (table: string) =>
        queries.filter((q) => /^\s*SELECT/i.test(q) && q.includes(`"public"."${table}"`)).length;

      await runAsTenant(A, () => counted.document.create({ data: { label: label('c0') } }));
      expect(selectsOn('dossier')).toBe(0);

      queries.length = 0;
      await runAsTenant(A, () =>
        counted.document.create({ data: { label: label('c1'), dossierId: dossierA } }),
      );
      expect(selectsOn('dossier')).toBe(1);

      queries.length = 0;
      const data = Array.from({ length: 50 }, (_, i) => ({
        label: label(`c2-${i}`),
        dossierId: dossierA,
        documentTypeId: typeA,
      }));
      await runAsTenant(A, () => counted.document.createMany({ data }));
      expect(selectsOn('dossier')).toBe(1);
      expect(selectsOn('document_type')).toBe(1);
    } finally {
      await base.$disconnect();
    }
  });
});

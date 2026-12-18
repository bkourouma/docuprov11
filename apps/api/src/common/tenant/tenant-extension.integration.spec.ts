// Test d'intégration du cloisonnement multi-tenant sur une base PostgreSQL JETABLE et MIGRÉE
// (schéma du socle multi-tenant appliqué) : deux tenants aux libellés identiques, accès croisés
// sans résultat, écritures imbriquées, transactions interactive et par tableau, SQL brut filtré
// par le helper ; helpers d'authentification (appartenances d'un compte dans tous ses tenants).
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont
// supprimées en fin de suite. À lancer en série (`--runInBand`).
import {
  createPrismaClient,
  Prisma,
  readMembershipForAuth,
  readMembershipsForAuth,
  runAsPlatform,
  runAsTenant,
  sqlTenantFilter,
  syncIdentityToMemberships,
  TenantContextMissingError,
  TenantViolationError,
  type ExtendedPrismaClient,
} from '@archivage/db';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Cloisonnement multi-tenant — intégration PostgreSQL'
  : 'Cloisonnement multi-tenant — intégration PostgreSQL (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-it-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration du cloisonnement' } as const;

function isNotFound(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let A: number;
  let B: number;
  let fileTypeA: number;
  let fileTypeB: number;
  let docA: number;
  let docB: number;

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

    // Mêmes libellés et même extension dans les deux tenants : l'unicité est PAR tenant.
    fileTypeA = (
      await runAsTenant(A, () =>
        prisma.fileType.create({ data: { extension: 'pdf', friendlyName: 'PDF' } }),
      )
    ).fileTypeId;
    fileTypeB = (
      await runAsTenant(B, () =>
        prisma.fileType.create({ data: { extension: 'pdf', friendlyName: 'PDF' } }),
      )
    ).fileTypeId;
    docA = (await runAsTenant(A, () => prisma.document.create({ data: { label: 'Contrat' } })))
      .documentId;
    docB = (await runAsTenant(B, () => prisma.document.create({ data: { label: 'Contrat' } })))
      .documentId;
  });

  afterAll(async () => {
    if (!prisma) return;
    const ids = [A, B].filter((id): id is number => typeof id === 'number');
    if (ids.length > 0) {
      await runAsPlatform(async () => {
        const tenantIds = { tenantId: { in: ids } };
        await prisma.documentFile.deleteMany({ where: tenantIds });
        await prisma.documentVersion.deleteMany({ where: tenantIds });
        await prisma.document.deleteMany({ where: tenantIds });
        await prisma.fileType.deleteMany({ where: tenantIds });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: ids } } });
      }, unscoped);
    }
    await prisma.$disconnect();
  });

  it('chaque tenant ne voit que ses lignes, à libellés identiques', async () => {
    const seenA = await runAsTenant(A, () =>
      prisma.document.findMany({ where: { label: 'Contrat' }, select: { documentId: true } }),
    );
    expect(seenA.map((d) => d.documentId)).toEqual([docA]);
    const typesB = await runAsTenant(B, () =>
      prisma.fileType.findMany({ where: { extension: 'pdf' } }),
    );
    expect(typesB.map((t) => t.fileTypeId)).toEqual([fileTypeB]);
  });

  it('lecture croisée : null, comme un inexistant ; OrThrow : même erreur P2025', async () => {
    expect(
      await runAsTenant(A, () => prisma.document.findUnique({ where: { documentId: docB } })),
    ).toBeNull();
    expect(
      await runAsTenant(A, () => prisma.document.findFirst({ where: { documentId: docB } })),
    ).toBeNull();
    const cross = await runAsTenant(A, () =>
      prisma.document.findUniqueOrThrow({ where: { documentId: docB } }).catch((e: unknown) => e),
    );
    const missing = await runAsTenant(A, () =>
      prisma.document
        .findUniqueOrThrow({ where: { documentId: 2_000_000_000 } })
        .catch((e: unknown) => e),
    );
    expect(isNotFound(cross)).toBe(true);
    expect(isNotFound(missing)).toBe(true);
  });

  it('update / delete croisés : P2025 ou 0 ligne, rien n’est modifié', async () => {
    const update = await runAsTenant(A, () =>
      prisma.document
        .update({ where: { documentId: docB }, data: { label: 'Piraté' } })
        .catch((e: unknown) => e),
    );
    expect(isNotFound(update)).toBe(true);
    expect(
      await runAsTenant(A, () =>
        prisma.document.updateMany({ where: { documentId: docB }, data: { label: 'Piraté' } }),
      ),
    ).toEqual({ count: 0 });
    const del = await runAsTenant(A, () =>
      prisma.document.delete({ where: { documentId: docB } }).catch((e: unknown) => e),
    );
    expect(isNotFound(del)).toBe(true);
    expect(
      await runAsTenant(A, () => prisma.document.deleteMany({ where: { documentId: docB } })),
    ).toEqual({ count: 0 });
    const stillB = await runAsTenant(B, () =>
      prisma.document.findUnique({ where: { documentId: docB } }),
    );
    expect(stillB?.label).toBe('Contrat');
  });

  it('création imbriquée document → version → fichiers : tout dans le tenant courant', async () => {
    const created = await runAsTenant(A, () =>
      prisma.document.create({
        data: {
          label: `${TAG} imbriqué`,
          versions: {
            create: {
              versionNumber: 1,
              files: {
                // Saisie « checked » (relation) et « unchecked » (clé scalaire, createMany).
                create: [
                  { fileExtension: 'pdf', fileType: { connect: { fileTypeId: fileTypeA } } },
                ],
                createMany: { data: [{ fileExtension: 'pdf', fileTypeId: fileTypeA }] },
              },
            },
          },
        },
        include: { versions: { include: { files: true } } },
      }),
    );
    const version = created.versions[0];
    expect(created.tenantId).toBe(A);
    expect(version?.tenantId).toBe(A);
    expect(version?.files.map((f) => f.tenantId)).toEqual([A, A]);
  });

  it('connect vers une ligne d’un autre tenant : échoue comme « introuvable », rien n’est écrit', async () => {
    const label = `${TAG} croisé`;
    const attempt = await runAsTenant(A, () =>
      prisma.document
        .create({
          data: {
            label,
            versions: {
              create: {
                files: {
                  create: [
                    { fileExtension: 'pdf', fileType: { connect: { fileTypeId: fileTypeB } } },
                  ],
                },
              },
            },
          },
        })
        .catch((e: unknown) => e),
    );
    expect(attempt).toBeInstanceOf(Prisma.PrismaClientKnownRequestError);
    const leftovers = await runAsPlatform(
      () => prisma.document.count({ where: { label } }),
      unscoped,
    );
    expect(leftovers).toBe(0);
  });

  it('création avec le tenantId d’un autre tenant : refusée avant la base', async () => {
    await expect(
      runAsTenant(A, () => prisma.document.create({ data: { label: 'Intrus', tenantId: B } })),
    ).rejects.toBeInstanceOf(TenantViolationError);
  });

  it('transaction interactive : chaque opération reste cloisonnée', async () => {
    const result = await runAsTenant(A, () =>
      prisma.$transaction(async (tx) => {
        const doc = await tx.document.create({ data: { label: `${TAG} transaction` } });
        const cross = await tx.document.findUnique({ where: { documentId: docB } });
        const count = await tx.document.count({ where: { label: 'Contrat' } });
        return { doc, cross, count };
      }),
    );
    expect(result.doc.tenantId).toBe(A);
    expect(result.cross).toBeNull();
    expect(result.count).toBe(1);
  });

  it('transaction interactive annulée : rien n’est écrit', async () => {
    const label = `${TAG} annulée`;
    await expect(
      runAsTenant(A, () =>
        prisma.$transaction(async (tx) => {
          await tx.document.create({ data: { label } });
          throw new Error('annulation');
        }),
      ),
    ).rejects.toThrow('annulation');
    expect(await runAsTenant(A, () => prisma.document.count({ where: { label } }))).toBe(0);
  });

  it('transaction par tableau : cloisonnée', async () => {
    const [cross, own] = await runAsTenant(A, () =>
      prisma.$transaction([
        prisma.document.findUnique({ where: { documentId: docB } }),
        prisma.document.findUnique({ where: { documentId: docA } }),
      ]),
    );
    expect(cross).toBeNull();
    expect(own?.documentId).toBe(docA);
  });

  it('SQL brut : exige un contexte, et le helper filtre sur le tenant', async () => {
    await expect(prisma.$queryRaw`SELECT 1`).rejects.toBeInstanceOf(TenantContextMissingError);
    const rows = await runAsTenant(
      A,
      () =>
        prisma.$queryRaw<{ document_id: number }[]>`
        SELECT d.document_id FROM document d
        WHERE ${sqlTenantFilter('d')} AND d.label = ${'Contrat'}`,
    );
    expect(rows.map((r) => Number(r.document_id))).toEqual([docA]);
  });

  it('contexte plateforme : modèles tenant refusés, modèles plateforme lisibles', async () => {
    await expect(runAsPlatform(() => prisma.document.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    const tenants = await runAsPlatform(() =>
      prisma.tenant.findMany({ where: { tenantId: { in: [A, B] } }, select: { tenantId: true } }),
    );
    expect(tenants).toHaveLength(2);
    await expect(runAsTenant(A, () => prisma.tenant.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
  });
});

suite(`${title} — helpers d’authentification`, () => {
  let prisma: ExtendedPrismaClient;
  const tenantIds: number[] = [];
  const accountIds: number[] = [];
  let T1: number; // actif
  let T2: number; // suspendu
  let X: number; // compte à adresse prouvée, membre de T1 et T2
  let Y: number; // autre compte, membre de T1
  let xInT1: number;
  let xInT2: number;
  let yInT1: number;

  const member = (tenantId: number, accountId: number, username: string) =>
    runAsTenant(tenantId, () =>
      prisma.appUser.create({
        data: { accountId, username, firstName: 'Test', lastName: 'Auth' },
        select: { userId: true },
      }),
    ).then((row) => row.userId);

  beforeAll(async () => {
    prisma = createPrismaClient({ datasourceUrl: url });
    await runAsPlatform(async () => {
      const t1 = await prisma.tenant.create({ data: { name: `${TAG} T1`, slug: `${TAG}-t1` } });
      const t2 = await prisma.tenant.create({
        data: { name: `${TAG} T2`, slug: `${TAG}-t2`, status: 'suspended' },
      });
      T1 = t1.tenantId;
      T2 = t2.tenantId;
      tenantIds.push(T1, T2);
      const x = await prisma.account.create({
        data: {
          login: `${TAG}-x@exemple.test`,
          email: `${TAG}-x@exemple.test`,
          emailVerifiedAt: new Date(),
          firstName: 'Test',
          lastName: 'X',
        },
      });
      const y = await prisma.account.create({
        data: { login: `${TAG}-y`, firstName: 'Test', lastName: 'Y' },
      });
      X = x.accountId;
      Y = y.accountId;
      accountIds.push(X, Y);
    });
    xInT1 = await member(T1, X, `${TAG}-x`);
    xInT2 = await member(T2, X, `${TAG}-x`);
    yInT1 = await member(T1, Y, `${TAG}-y`);
  });

  afterAll(async () => {
    if (!prisma) return;
    await runAsPlatform(async () => {
      if (tenantIds.length > 0) {
        await prisma.appUser.deleteMany({ where: { tenantId: { in: tenantIds } } });
        await prisma.tenant.deleteMany({ where: { tenantId: { in: tenantIds } } });
      }
      if (accountIds.length > 0) {
        await prisma.account.deleteMany({ where: { accountId: { in: accountIds } } });
      }
    }, unscoped);
    await prisma.$disconnect();
  });

  it('readMembershipsForAuth : les 2 appartenances du compte, avec leur tenant, rien d’un autre compte', async () => {
    const rows = await readMembershipsForAuth(prisma, X);
    expect(rows.map((r) => r.userId)).toEqual([xInT1, xInT2]);
    expect(rows.every((r) => r.accountId === X)).toBe(true);
    expect(rows.map((r) => [r.tenant.tenantId, r.tenant.status])).toEqual([
      [T1, 'active'],
      [T2, 'suspended'],
    ]);
    expect(rows[0]).toEqual({
      userId: xInT1,
      tenantId: T1,
      accountId: X,
      isAdmin: false,
      isDisabled: false,
      sessionEpoch: 0,
      lastLoginAt: null,
      userGroups: [],
      tenant: {
        tenantId: T1,
        name: `${TAG} T1`,
        slug: `${TAG}-t1`,
        logoFileName: null,
        status: 'active',
        sessionEpoch: 0,
      },
    });
    expect((await readMembershipsForAuth(prisma, Y)).map((r) => r.userId)).toEqual([yInT1]);
  });

  it('readMembershipsForAuth : appartenance désactivée exclue par défaut, rendue sur demande', async () => {
    await runAsTenant(T2, () =>
      prisma.appUser.update({ where: { userId: xInT2 }, data: { isDisabled: true } }),
    );
    try {
      expect((await readMembershipsForAuth(prisma, X)).map((r) => r.userId)).toEqual([xInT1]);
      const all = await readMembershipsForAuth(prisma, X, { includeDisabled: true });
      expect(all.map((r) => [r.userId, r.isDisabled])).toEqual([
        [xInT1, false],
        [xInT2, true],
      ]);
    } finally {
      await runAsTenant(T2, () =>
        prisma.appUser.update({ where: { userId: xInT2 }, data: { isDisabled: false } }),
      );
    }
  });

  it('readMembershipForAuth : la ligne du compte, null pour un userId d’un autre compte', async () => {
    expect((await readMembershipForAuth(prisma, X, xInT2))?.tenant.tenantId).toBe(T2);
    expect(await readMembershipForAuth(prisma, X, yInT1)).toBeNull();
    expect(await readMembershipForAuth(prisma, Y, xInT1)).toBeNull();
  });

  it('syncIdentityToMemberships dans une transaction : les copies des 2 tenants, pas celles d’un autre compte', async () => {
    const result = await runAsPlatform(() =>
      prisma.$transaction(async (tx) => {
        await tx.account.update({ where: { accountId: X }, data: { locale: 'en' } });
        return syncIdentityToMemberships(tx, X, { locale: 'en', mustChangePwd: true });
      }),
    );
    expect(result).toEqual({ count: 2 });
    const copy = (tenantId: number, accountId: number) =>
      runAsTenant(tenantId, () =>
        prisma.appUser.findFirst({
          where: { accountId },
          select: { locale: true, mustChangePwd: true },
        }),
      );
    expect(await copy(T1, X)).toEqual({ locale: 'en', mustChangePwd: true });
    expect(await copy(T2, X)).toEqual({ locale: 'en', mustChangePwd: true });
    expect(await copy(T1, Y)).toEqual({ locale: 'fr', mustChangePwd: false });
  });

  it('syncIdentityToMemberships : transaction annulée, rien n’est écrit', async () => {
    await expect(
      runAsPlatform(() =>
        prisma.$transaction(async (tx) => {
          await syncIdentityToMemberships(tx, Y, { locale: 'es' });
          throw new Error('annulation');
        }),
      ),
    ).rejects.toThrow('annulation');
    const y = await runAsTenant(T1, () =>
      prisma.appUser.findFirst({ where: { accountId: Y }, select: { locale: true } }),
    );
    expect(y?.locale).toBe('fr');
  });

  it('accès direct à AppUser en contexte plateforme : toujours refusé', async () => {
    await expect(runAsPlatform(() => prisma.appUser.findMany())).rejects.toBeInstanceOf(
      TenantViolationError,
    );
    await expect(
      runAsPlatform(() =>
        prisma.account.findUnique({ where: { accountId: X }, include: { memberships: true } }),
      ),
    ).rejects.toBeInstanceOf(TenantViolationError);
  });
});

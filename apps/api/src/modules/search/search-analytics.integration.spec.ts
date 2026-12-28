// Test d'intégration du cloisonnement par tenant de la recherche multicritère et du tableau de bord
// (SQL brut) sur une base PostgreSQL JETABLE et MIGRÉE : deux tenants aux libellés identiques, plus
// des lignes incohérentes d'un tenant qui référencent des identifiants de l'autre (les clés
// étrangères ne vérifient pas le tenant). Chaque tenant ne voit, ne compte et ne totalise que ses
// propres lignes.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont
// supprimées en fin de suite. À lancer en série (`--runInBand`).
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import type { AuthUser } from '../auth/auth.types';
import { AnalyticsService } from '../analytics/analytics.service';
import type { AnalyticsFilterDto } from '../analytics/analytics.dto';
import { SearchService } from './search.service';
import type { SearchDto } from './search.dto';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Recherche et tableau de bord — cloisonnement par tenant (PostgreSQL)'
  : 'Recherche et tableau de bord — cloisonnement par tenant (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `t5-it-${Date.now().toString(36)}`;

interface Seeded {
  tenantId: number;
  accountId: number;
  userId: number;
  userGroupId: number;
  groupId: number;
  typeId: number;
  dossierId: number;
  planId: number;
  locationId: number;
  fileTypeId: number;
  docMain: number;
  docNoType: number;
  docPending: number;
}

const page = (over: Partial<SearchDto> = {}): SearchDto => ({ page: 1, pageSize: 50, ...over });
const FILTER: AnalyticsFilterDto = { granularity: 'month', basis: 'created_at' };

suite(title, () => {
  let prisma: ExtendedPrismaClient;
  let search: SearchService;
  let analytics: AnalyticsService;
  let A: Seeded;
  let B: Seeded;
  // Lignes incohérentes (références vers l'autre tenant).
  let docAWithTypeOfB: number;
  let docBInDossierOfA: number;

  const admin = (s: Seeded): AuthUser => ({
    userId: s.userId,
    username: 'admin',
    isAdmin: true,
    userGroupId: s.userGroupId,
  });
  const ordinary = (s: Seeded): AuthUser => ({
    userId: s.userId,
    username: 'agent',
    isAdmin: false,
    userGroupId: s.userGroupId,
  });

  /** Mêmes libellés dans les deux tenants, sauf le type, le texte OCR et les volumes. */
  async function seedTenant(letter: 'A' | 'B', ocr: string, pages: number, batches: number[], target: number) {
    const [tenant, account] = await runAsPlatform(() =>
      Promise.all([
        prisma.tenant.create({ data: { name: `${TAG} ${letter}`, slug: `${TAG}-${letter.toLowerCase()}` } }),
        prisma.account.create({
          data: { login: `${TAG}-${letter}`, firstName: 'Agent', lastName: letter },
        }),
      ]),
    );
    return runAsTenant(tenant.tenantId, async (): Promise<Seeded> => {
      const group = await prisma.appGroup.create({ data: { name: 'Profil commun' } });
      const user = await prisma.appUser.create({
        data: {
          accountId: account.accountId,
          username: `${TAG}-${letter}`,
          firstName: 'Agent',
          lastName: letter,
        },
      });
      const ug = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId },
      });
      const type = await prisma.documentType.create({ data: { label: `Type ${letter}` } });
      const dossier = await prisma.dossier.create({ data: { label: 'Dossier commun', path: '/1' } });
      const plan = await prisma.classificationPlan.create({ data: { label: 'Plan commun', path: '/1' } });
      const location = await prisma.location.create({ data: { label: 'Magasin', path: '/1' } });
      const fileType = await prisma.fileType.create({ data: { extension: 'pdf', friendlyName: 'PDF' } });

      const docMain = await prisma.document.create({
        data: {
          label: 'Contrat commun',
          isArchived: true,
          documentTypeId: type.documentTypeId,
          dossierId: dossier.dossierId,
          planId: plan.planId,
          locationId: location.locationId,
          createdBy: ug.userGroupId,
          cote: 'C-1',
          documentDate: new Date('2026-06-01T00:00:00Z'),
        },
      });
      const version = await prisma.documentVersion.create({
        data: { documentId: docMain.documentId, isCurrent: true },
      });
      await prisma.documentFile.create({
        data: {
          documentVersionId: version.documentVersionId,
          fileTypeId: fileType.fileTypeId,
          fileExtension: 'pdf',
          pageCount: pages,
          byteLength: BigInt(pages * 1000),
          ocrText: `contenu ${ocr}`,
        },
      });
      const docNoType = await prisma.document.create({
        data: { label: 'Contrat commun bis', isArchived: true, createdBy: ug.userGroupId },
      });
      const docPending = await prisma.document.create({
        data: { label: 'Contrat commun brouillon', isArchived: false },
      });
      for (const status of batches) await prisma.acquisitionBatch.create({ data: { status } });

      const monthStart = new Date();
      monthStart.setUTCDate(1);
      monthStart.setUTCHours(0, 0, 0, 0);
      await prisma.analyticsTarget.create({
        data: { scope: 'global', periodKind: 'month', periodStart: monthStart, metric: 'documents', targetValue: target },
      });
      await prisma.analyticsTarget.create({
        data: {
          scope: 'programme',
          scopeRefId: dossier.dossierId,
          periodKind: 'month',
          periodStart: monthStart,
          metric: 'documents',
          targetValue: target,
        },
      });

      return {
        tenantId: tenant.tenantId,
        accountId: account.accountId,
        userId: user.userId,
        userGroupId: ug.userGroupId,
        groupId: group.groupId,
        typeId: type.documentTypeId,
        dossierId: dossier.dossierId,
        planId: plan.planId,
        locationId: location.locationId,
        fileTypeId: fileType.fileTypeId,
        docMain: docMain.documentId,
        docNoType: docNoType.documentId,
        docPending: docPending.documentId,
      };
    });
  }

  // Amorçage et nettoyage sur base réelle : délai élargi pour une machine chargée.
  jest.setTimeout(60_000);

  beforeAll(async () => {
    if (url && url === process.env.DATABASE_URL) {
      throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
    }
    prisma = createPrismaClient({ datasourceUrl: url });
    search = new SearchService(prisma as never);
    analytics = new AnalyticsService(prisma as never);

    // Niveaux de droits (catalogue commun) : refus (1) et consultation (2).
    await runAsPlatform(async () => {
      for (const [id, name] of [[1, 'Denied'], [2, 'Read']] as const) {
        await prisma.permissionLevel.upsert({
          where: { permissionLevelId: id },
          create: { permissionLevelId: id, name },
          update: {},
        });
      }
    });

    A = await seedTenant('A', 'alpha', 3, [1], 100);
    B = await seedTenant('B', 'bravo', 50, [2, 2, 2], 999);

    // Lignes incohérentes posées HORS API (comme une reprise) : par l'API, l'extension refuse ces
    // clés étrangères entre tenants ; ici elles servent à prouver qu'elles ne traversent jamais.
    const inconsistent = { unscoped: true, reason: 'lignes incohérentes de test' } as const;
    docAWithTypeOfB = (
      await runAsPlatform(
        () =>
          prisma.document.create({
            data: {
              tenantId: A.tenantId,
              label: 'Contrat commun type croisé',
              isArchived: true,
              documentTypeId: B.typeId,
            },
          }),
        inconsistent,
      )
    ).documentId;
    docBInDossierOfA = (
      await runAsPlatform(
        () =>
          prisma.document.create({
            data: {
              tenantId: B.tenantId,
              label: 'Contrat commun dossier croisé',
              isArchived: true,
              dossierId: A.dossierId,
            },
          }),
        inconsistent,
      )
    ).documentId;
    // Refus explicite posé DANS B sur un document de A pour le compte-groupe de A.
    await runAsPlatform(
      () =>
        prisma.documentPermission.create({
          data: {
            tenantId: B.tenantId,
            documentId: A.docMain,
            permissionLevelId: 1,
            userGroupId: A.userGroupId,
          },
        }),
      inconsistent,
    );
  });

  afterAll(async () => {
    if (!prisma) return;
    const seeded = [A, B].filter((s): s is Seeded => s !== undefined);
    for (const s of seeded) {
      await runAsTenant(s.tenantId, () => prisma.documentPermission.deleteMany({}));
    }
    for (const s of seeded) {
      await runAsTenant(s.tenantId, async () => {
        await prisma.documentFile.deleteMany({});
        await prisma.documentVersion.deleteMany({});
        await prisma.document.deleteMany({});
      });
    }
    for (const s of seeded) {
      await runAsTenant(s.tenantId, async () => {
        await prisma.analyticsTarget.deleteMany({});
        await prisma.acquisitionBatch.deleteMany({});
        await prisma.appUserGroup.deleteMany({});
        await prisma.appUser.deleteMany({});
        await prisma.appGroup.deleteMany({});
        await prisma.documentType.deleteMany({});
        await prisma.dossier.deleteMany({});
        await prisma.classificationPlan.deleteMany({});
        await prisma.location.deleteMany({});
        await prisma.fileType.deleteMany({});
      });
    }
    await runAsPlatform(async () => {
      await prisma.tenant.deleteMany({ where: { tenantId: { in: seeded.map((s) => s.tenantId) } } });
      await prisma.account.deleteMany({ where: { accountId: { in: seeded.map((s) => s.accountId) } } });
    });
    await prisma.$disconnect();
  });

  // ── Recherche ──

  it('recherche : chaque tenant ne liste et ne compte que ses documents archivés', async () => {
    const inA = await runAsTenant(A.tenantId, () => search.search(page(), admin(A)));
    const inB = await runAsTenant(B.tenantId, () => search.search(page(), admin(B)));
    expect(inA.rows.map((r) => r.documentId).sort()).toEqual(
      [A.docMain, A.docNoType, docAWithTypeOfB].sort(),
    );
    expect(inA.total).toBe(3);
    expect(inB.rows.map((r) => r.documentId).sort()).toEqual(
      [B.docMain, B.docNoType, docBInDossierOfA].sort(),
    );
    expect(inB.total).toBe(3);
  });

  it('recherche : une référence vers l’autre tenant ne ramène pas son libellé', async () => {
    const { rows } = await runAsTenant(A.tenantId, () => search.search(page(), admin(A)));
    expect(rows.find((r) => r.documentId === docAWithTypeOfB)?.documentType).toBeNull();
    expect(rows.find((r) => r.documentId === A.docMain)).toMatchObject({
      documentType: 'Type A',
      dossier: 'Dossier commun',
      plan: 'Plan commun',
      location: 'Magasin',
    });
  });

  it('recherche : un identifiant de filtre de l’autre tenant ne renvoie rien', async () => {
    const cases: Partial<SearchDto>[] = [
      { dossierId: B.dossierId },
      { planId: B.planId },
      { locationId: B.locationId },
      { fileTypeId: B.fileTypeId },
      { createdByUserId: B.userId },
    ];
    for (const over of cases) {
      const r = await runAsTenant(A.tenantId, () => search.search(page(over), admin(A)));
      expect({ over, total: r.total, rows: r.rows.length }).toEqual({ over, total: 0, rows: 0 });
    }
    // Le type de B ne ramène que le document de A qui le référence (ligne de A), jamais ceux de B.
    const byTypeOfB = await runAsTenant(A.tenantId, () =>
      search.search(page({ documentTypeId: B.typeId }), admin(A)),
    );
    expect(byTypeOfB.rows.map((r) => r.documentId)).toEqual([docAWithTypeOfB]);
    expect(byTypeOfB.total).toBe(1);
    // Le dossier de A ne ramène pas le document de B qui le référence.
    const own = await runAsTenant(A.tenantId, () =>
      search.search(page({ dossierId: A.dossierId }), admin(A)),
    );
    expect(own.rows.map((r) => r.documentId)).toEqual([A.docMain]);
  });

  it('recherche plein texte : le texte OCR de l’autre tenant est ignoré', async () => {
    const other = await runAsTenant(A.tenantId, () =>
      search.search(page({ fullText: 'bravo' }), admin(A)),
    );
    expect(other.total).toBe(0);
    const own = await runAsTenant(A.tenantId, () =>
      search.search(page({ fullText: 'alpha' }), admin(A)),
    );
    expect(own.rows.map((r) => r.documentId)).toEqual([A.docMain]);
  });

  it('droits : une ligne de droits enregistrée dans un autre tenant est sans effet', async () => {
    const r = await runAsTenant(A.tenantId, () => search.search(page(), ordinary(A)));
    expect(r.rows.map((x) => x.documentId)).toContain(A.docMain);
    expect(r.total).toBe(3);
  });

  // ── Tableau de bord ──

  it('tableau de bord : comptes, volumes, répartitions et pipeline du seul tenant', async () => {
    const a = await runAsTenant(A.tenantId, () => analytics.overview(FILTER, admin(A)));
    expect(a.kpis).toMatchObject({
      totalDocuments: 4,
      documentsArchived: 3,
      documentsPending: 1,
      totalPages: 3,
      totalBytes: 3000,
      documentTypes: 1,
      dossiers: 1,
    });
    // Le document de B rangé (à tort) dans le dossier de A n'y est pas compté.
    expect(a.byDossier).toEqual([
      { name: 'Dossier commun', value: 1 },
      { name: '— Sans dossier —', value: 3 },
    ]);
    expect(a.byType.map((s) => s.name)).not.toContain('Type B');
    expect(a.byType).toContainEqual({ name: '— Sans type —', value: 3 });
    expect(a.pipeline).toMatchObject({ total: 1, termines: 1, echecs: 0 });
    expect(a.objective).toMatchObject({ hasTarget: true, target: 100, realized: 4 });
    expect(a.timeline.reduce((n, p) => n + p.count, 0)).toBe(4);

    const b = await runAsTenant(B.tenantId, () => analytics.overview(FILTER, admin(B)));
    expect(b.kpis).toMatchObject({ totalDocuments: 4, totalPages: 50, documentTypes: 1, dossiers: 1 });
    expect(b.pipeline).toMatchObject({ total: 3, echecs: 3 });
    expect(b.objective).toMatchObject({ target: 999, realized: 4 });
    // Le document de B qui référence le dossier de A ne ramène pas son libellé : « sans dossier ».
    expect(b.byDossier).toEqual([
      { name: 'Dossier commun', value: 1 },
      { name: '— Sans dossier —', value: 3 },
    ]);
  });

  it('tableau de bord : un filtre de dimension de l’autre tenant ne compte rien', async () => {
    const r = await runAsTenant(A.tenantId, () =>
      analytics.overview({ ...FILTER, dossierId: B.dossierId }, admin(A)),
    );
    expect(r.kpis.totalDocuments).toBe(0);
    expect(r.kpis.totalPages).toBe(0);
  });

  it('objectifs : seules les cibles du tenant, réalisé calculé sur ses documents', async () => {
    const rows = await runAsTenant(A.tenantId, () =>
      analytics.targets({ periodKind: 'month' }, admin(A)),
    );
    expect(rows.map((r) => [r.scope, r.targetValue, r.realized, r.scopeLabel]).sort()).toEqual(
      [
        ['global', 100, 4, 'Global'],
        // Programme : seul le document de A rangé dans ce dossier (pas celui de B qui le référence).
        ['programme', 100, 1, 'Dossier commun'],
      ].sort(),
    );
  });
});

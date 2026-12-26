// Test d'intégration du cloisonnement multi-tenant du module Courriers sur une base PostgreSQL
// JETABLE et MIGRÉE : vrais services (MailSearchService, DashboardService, MailsService,
// NotificationsService), vrai SQL brut, deux tenants aux libellés identiques.
//
// Ne s'exécute que si MT_TEST_DATABASE_URL est définie (JAMAIS la base de développement : refus si
// elle est égale à DATABASE_URL). Les lignes créées portent une étiquette unique et sont
// supprimées en fin de suite. À lancer en série (`--runInBand`).
//
// Seuls l'envoi d'e-mail (désactivé) et la promotion de scan sont remplacés, sauf dans la dernière
// suite, qui promeut de vrais fichiers dans un coffre temporaire.
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import {
  createPrismaClient,
  runAsPlatform,
  runAsTenant,
  type ExtendedPrismaClient,
} from '@archivage/db';
import { listTree } from '@archivage/storage';
import { MailType } from '@archivage/types';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AuthUser } from '../auth/auth.types';
import { EmailService } from '../notifications/email.service';
import { NotificationsService } from '../notifications/notifications.service';
import type { PrismaService } from '../prisma/prisma.service';
import { nextReference } from './domain';
import { DashboardService } from './dashboard.service';
import { MailSearchService } from './mail-search.service';
import { MailScannedDocumentsService } from './mail-scanned.service';
import { ensureSystemInputationTypes } from './system-inputation-types';
import { MailDocumentsService } from './mail-documents.service';
import { MailsService } from './mails.service';
import { DocumentsService } from '../documents/documents.service';

const url = process.env.MT_TEST_DATABASE_URL;
const suite = url ? describe : describe.skip;
const title = url
  ? 'Courriers — cloisonnement multi-tenant (intégration PostgreSQL)'
  : 'Courriers — cloisonnement multi-tenant (IGNORÉ : définir MT_TEST_DATABASE_URL vers une base jetable migrée)';

const TAG = `mt-crr-${Date.now().toString(36)}`;
const unscoped = { unscoped: true, reason: 'test d’intégration du cloisonnement' } as const;
const MISSING_ID = 2_000_000_000;
const MAIL_TITLE = 'Facture fournisseur';

jest.setTimeout(120_000);

/** Identifiants des lignes de référence d'un tenant. */
interface TenantSeed {
  tenantId: number;
  accountId: number;
  organigrammeId: number;
  roleId: number;
  userId: number;
  userGroupId: number;
  externalEntityId: number;
  mailNatureId: number;
  mailObjetId: number;
  departTypeId: number;
  documentId: number;
  inputationTypeId: number;
}

/** Crée deux tenants (A, B) et leurs données de référence : mêmes libellés dans les deux. */
async function seedTwoTenants(
  prisma: ExtendedPrismaClient,
  suffix: string,
): Promise<{ A: TenantSeed; B: TenantSeed }> {
  const created = await runAsPlatform(async () => {
    const tenantA = await prisma.tenant.create({
      data: { name: `${TAG} ${suffix} A`, slug: `${TAG}-${suffix}-a` },
    });
    const tenantB = await prisma.tenant.create({
      data: { name: `${TAG} ${suffix} B`, slug: `${TAG}-${suffix}-b` },
    });
    const accountA = await prisma.account.create({
      data: { login: `${TAG}-${suffix}-a`, firstName: 'Agent', lastName: 'Test' },
    });
    const accountB = await prisma.account.create({
      data: { login: `${TAG}-${suffix}-b`, firstName: 'Agent', lastName: 'Test' },
    });
    return { tenantA, tenantB, accountA, accountB };
  }, unscoped);

  const seed = (tenantId: number, accountId: number): Promise<TenantSeed> =>
    runAsTenant(tenantId, async () => {
      // Libellés, chemins et noms identiques dans les deux tenants.
      const org = await prisma.organigramme.create({
        data: { label: 'Direction', depth: 0, path: '/1/' },
      });
      const role = await prisma.role.create({
        data: { name: 'Bureau d’ordre', organigrammeId: org.organigrammeId },
      });
      const group = await prisma.appGroup.create({ data: { name: 'Groupe' } });
      const user = await prisma.appUser.create({
        data: {
          accountId,
          username: 'agent',
          firstName: 'Agent',
          lastName: 'Test',
          fullName: 'Agent Test',
          roleId: role.roleId,
        },
      });
      const userGroup = await prisma.appUserGroup.create({
        data: { userId: user.userId, groupId: group.groupId, isDefault: true },
      });
      const entity = await prisma.externalEntity.create({ data: { label: 'Ministère' } });
      const nature = await prisma.mailNature.create({ data: { label: 'Facture' } });
      const objet = await prisma.mailObjet.create({ data: { label: 'Demande' } });
      const departType = await prisma.mailDepartType.create({ data: { label: 'Lettre' } });
      const document = await prisma.document.create({ data: { label: 'Contrat' } });
      const inputationType = await prisma.mailInputationType.create({
        data: { label: 'Pour suivi' },
      });
      return {
        tenantId,
        accountId,
        organigrammeId: org.organigrammeId,
        roleId: role.roleId,
        userId: user.userId,
        userGroupId: userGroup.userGroupId,
        externalEntityId: entity.externalEntityId,
        mailNatureId: nature.mailNatureId,
        mailObjetId: objet.mailObjetId,
        departTypeId: departType.mailDepartTypeId,
        documentId: document.documentId,
        inputationTypeId: inputationType.mailInputationTypeId,
      };
    });

  return {
    A: await seed(created.tenantA.tenantId, created.accountA.accountId),
    B: await seed(created.tenantB.tenantId, created.accountB.accountId),
  };
}

/** Supprime toutes les lignes créées par la suite (tenants, comptes compris). */
async function purge(prisma: ExtendedPrismaClient, seeds: TenantSeed[]): Promise<void> {
  if (seeds.length === 0) return;
  const tenantIds = seeds.map((s) => s.tenantId);
  const accountIds = seeds.map((s) => s.accountId);
  await runAsPlatform(async () => {
    const w = { tenantId: { in: tenantIds } };
    await prisma.notification.deleteMany({ where: w });
    await prisma.mailScannedDocument.deleteMany({ where: w });
    await prisma.mailActionLog.deleteMany({ where: w });
    await prisma.mailDocument.deleteMany({ where: w });
    await prisma.mailInputation.deleteMany({ where: w });
    await prisma.mail.deleteMany({ where: w });
    await prisma.mailInputationType.deleteMany({ where: w });
    await prisma.appUserGroup.deleteMany({ where: w });
    await prisma.appUser.deleteMany({ where: w });
    await prisma.appGroup.deleteMany({ where: w });
    await prisma.role.deleteMany({ where: w });
    await prisma.organigramme.deleteMany({ where: w });
    await prisma.externalEntity.deleteMany({ where: w });
    await prisma.mailNature.deleteMany({ where: w });
    await prisma.mailObjet.deleteMany({ where: w });
    await prisma.mailDepartType.deleteMany({ where: w });
    await prisma.documentFile.deleteMany({ where: w });
    await prisma.documentVersion.deleteMany({ where: w });
    await prisma.document.deleteMany({ where: w });
    await prisma.fileType.deleteMany({ where: w });
    await prisma.tenant.deleteMany({ where: { tenantId: { in: tenantIds } } });
    await prisma.account.deleteMany({ where: { accountId: { in: accountIds } } });
  }, unscoped);
}

function adminOf(s: TenantSeed): AuthUser {
  return {
    userId: s.userId,
    username: 'agent',
    isAdmin: true,
    userGroupId: s.userGroupId,
    tenantId: s.tenantId,
  };
}

function guard(): void {
  if (url && url === process.env.DATABASE_URL) {
    throw new Error('MT_TEST_DATABASE_URL ne doit pas désigner la base de DATABASE_URL.');
  }
}

/** Services réels câblés sur le client étendu ; seuls l'e-mail et la promotion de scan sont factices. */
function buildServices(prisma: ExtendedPrismaClient) {
  const svc = prisma as unknown as PrismaService;
  const email = { enabled: false, send: jest.fn() } as unknown as EmailService;
  const notifications = new NotificationsService(svc, email);
  const scanned = { promoteToDocument: jest.fn() } as unknown as MailScannedDocumentsService;
  const documents = new DocumentsService(svc, {} as never, {} as never);
  const mails = new MailsService(svc, notifications, scanned, undefined, undefined, documents);
  return {
    notifications,
    mails,
    search: new MailSearchService(svc),
    dashboard: new DashboardService(svc, mails),
  };
}

// ---------------------------------------------------------------------------------------------
// Lectures en SQL brut : recherche archivée et tableau de bord
// ---------------------------------------------------------------------------------------------
suite(`${title} — lectures SQL brut`, () => {
  let prisma: ExtendedPrismaClient;
  let A: TenantSeed;
  let B: TenantSeed;
  let search: MailSearchService;
  let dashboard: DashboardService;

  /** Données : A = 2 en cours + 2 archivés + 1 supprimé ; B = 1 en cours + 1 archivé. */
  async function seedMails(s: TenantSeed, open: number, archived: number, deleted: number) {
    await runAsTenant(s.tenantId, async () => {
      const base = {
        title: MAIL_TITLE,
        date: new Date('2026-01-10'),
        mailType: MailType.Arrivee,
        status: 0,
        dateEnregistrementCourrier: new Date(),
        destinataireRoleId: s.roleId,
        mailNatureId: s.mailNatureId,
        externalEntityId: s.externalEntityId,
        mailObjetId: s.mailObjetId,
      };
      for (let i = 0; i < open; i++) {
        const m = await prisma.mail.create({
          data: { ...base, organigrammeId: s.organigrammeId, nReference: `OPEN-${i + 1}` },
        });
        await prisma.mailInputation.create({
          data: {
            mailId: m.mailId,
            userId: s.userGroupId,
            mailInputationTypeId: s.inputationTypeId,
          },
        });
      }
      for (let i = 0; i < archived; i++) {
        await prisma.mail.create({
          data: { ...base, status: 3, dateTraited: new Date(), nReference: `ARCH-${i + 1}` },
        });
      }
      for (let i = 0; i < deleted; i++) {
        await prisma.mail.create({ data: { ...base, isDeleted: true } });
      }
    });
  }

  beforeAll(async () => {
    guard();
    prisma = createPrismaClient({ datasourceUrl: url });
    ({ A, B } = await seedTwoTenants(prisma, 'lec'));
    ({ search, dashboard } = buildServices(prisma));
    await seedMails(A, 2, 2, 1);
    await seedMails(B, 1, 1, 0);
    // Hygiène : notifications non lues (3 / 1) et correspondant en doublon (A seulement).
    await runAsTenant(A.tenantId, async () => {
      for (let i = 0; i < 3; i++) {
        await prisma.notification.create({
          data: { recipientUserGroupId: A.userGroupId, message: 'Message' },
        });
      }
      await prisma.externalEntity.create({ data: { label: 'Ministère' } });
    });
    await runAsTenant(B.tenantId, () =>
      prisma.notification.create({
        data: { recipientUserGroupId: B.userGroupId, message: 'Message' },
      }),
    );
  });

  afterAll(async () => {
    if (!prisma) return;
    await purge(prisma, [A, B].filter(Boolean));
    await prisma.$disconnect();
  });

  it('recherche archivée : chaque tenant ne trouve que ses courriers, à libellés identiques', async () => {
    const a = await runAsTenant(A.tenantId, () => search.search({ fullText: 'Facture' }));
    const b = await runAsTenant(B.tenantId, () => search.search({ fullText: 'Facture' }));
    expect(a.total).toBe(2);
    expect(a.rows).toHaveLength(2);
    expect(b.total).toBe(1);
    expect(b.rows).toHaveLength(1);
    // Les jointures (correspondant) restent dans le tenant : un libellé, jamais deux lignes.
    expect(a.rows.every((r) => r.externalEntity === 'Ministère')).toBe(true);
    expect(b.rows.every((r) => r.externalEntity === 'Ministère')).toBe(true);
    const idsA = new Set(a.rows.map((r) => r.mailId));
    expect(b.rows.some((r) => idsA.has(r.mailId))).toBe(false);
  });

  it('recherche archivée : filtre par identifiant de correspondant d’un autre tenant = aucun résultat', async () => {
    const crossed = await runAsTenant(A.tenantId, () =>
      search.search({ externalEntityId: B.externalEntityId }),
    );
    expect(crossed.total).toBe(0);
    expect(crossed.rows).toEqual([]);
  });

  it('tableau de bord — synthèse : comptes par tenant', async () => {
    const a = await runAsTenant(A.tenantId, () => dashboard.synthese(adminOf(A), {} as never));
    const b = await runAsTenant(B.tenantId, () => dashboard.synthese(adminOf(B), {} as never));
    expect(a.scope).toBe('all');
    expect(a.enCours).toBe(2);
    expect(a.enregistres.valeur).toBe(4);
    expect(a.parType.reduce((n, t) => n + t.enregistres, 0)).toBe(4);
    expect(b.enCours).toBe(1);
    expect(b.enregistres.valeur).toBe(2);
    expect(b.parType.reduce((n, t) => n + t.enregistres, 0)).toBe(2);
  });

  it('tableau de bord — répartition : totaux et libellés par tenant', async () => {
    const run = (s: TenantSeed, dimension: 'statut' | 'correspondant' | 'nature' | 'service') =>
      runAsTenant(s.tenantId, () =>
        dashboard.repartition(adminOf(s), { dimension, granularity: 'day' } as never),
      );
    expect((await run(A, 'statut')).total).toBe(4);
    expect((await run(B, 'statut')).total).toBe(2);
    const correspondantA = await run(A, 'correspondant');
    const correspondantB = await run(B, 'correspondant');
    expect(correspondantA.total).toBe(4);
    expect(correspondantB.total).toBe(2);
    // Un seul libellé « Ministère » (jointure cloisonnée) : pas de lignes dupliquées par l'autre tenant.
    expect(correspondantA.tranches).toHaveLength(1);
    expect(correspondantB.tranches).toHaveLength(1);
    expect((await run(A, 'nature')).total).toBe(4);
    expect((await run(B, 'nature')).total).toBe(2);
    // Dimension « service » : requête à base de sous-requêtes sur l'organigramme.
    await expect(run(A, 'service')).resolves.toBeDefined();
  });

  it('tableau de bord — charge : agents et services du seul tenant courant', async () => {
    const a = await runAsTenant(A.tenantId, () => dashboard.charge(adminOf(A), {} as never));
    const b = await runAsTenant(B.tenantId, () => dashboard.charge(adminOf(B), {} as never));
    expect(a.agents).toHaveLength(1);
    expect(a.agents[0]?.userGroupId).toBe(A.userGroupId);
    expect(a.agents[0]?.ouvertes).toBe(2);
    expect(b.agents).toHaveLength(1);
    expect(b.agents[0]?.userGroupId).toBe(B.userGroupId);
    expect(b.agents[0]?.ouvertes).toBe(1);
    // Un seul nœud « Direction » par tenant, avec les imputations ouvertes de ce tenant.
    expect(a.services.filter((s) => s.label === 'Direction')).toHaveLength(1);
    expect(a.services.find((s) => s.label === 'Direction')?.ouvertes).toBe(2);
    expect(b.services.filter((s) => s.label === 'Direction')).toHaveLength(1);
    expect(b.services.find((s) => s.label === 'Direction')?.ouvertes).toBe(1);
  });

  it('tableau de bord — hygiène : indicateurs calculés par tenant', async () => {
    const count = async (s: TenantSeed) => {
      const res = await runAsTenant(s.tenantId, () => dashboard.hygiene(adminOf(s), {} as never));
      return Object.fromEntries(res.indicateurs.map((i) => [i.cle, i.count]));
    };
    const a = await count(A);
    const b = await count(B);
    expect(a).toMatchObject({ g1: 2, g4: 1, g6: 1, g7: 3, g8: 1, g9: 2 });
    expect(b).toMatchObject({ g1: 1, g4: 1, g6: 0, g7: 1, g8: 0, g9: 1 });
  });

  it('tableau de bord — les autres méthodes s’exécutent (SQL valide) pour chaque tenant', async () => {
    for (const s of [A, B]) {
      const user = adminOf(s);
      await runAsTenant(s.tenantId, async () => {
        await expect(dashboard.alertes(user, {} as never)).resolves.toBeDefined();
        await expect(dashboard.files(user, {} as never)).resolves.toBeDefined();
        await expect(dashboard.flux(user, { granularity: 'day' } as never)).resolves.toBeDefined();
        await expect(dashboard.retards(user, {} as never)).resolves.toBeDefined();
        await expect(dashboard.delais(user, {} as never)).resolves.toBeDefined();
      });
    }
  });

  it('sans contexte tenant, la recherche et la synthèse sont refusées', async () => {
    await expect(search.search({})).rejects.toBeDefined();
    await expect(dashboard.hygiene(adminOf(A), {} as never)).rejects.toBeDefined();
  });
});

// ---------------------------------------------------------------------------------------------
// Écritures : numérotation et relecture des identifiants externes (R1)
// ---------------------------------------------------------------------------------------------
suite(`${title} — numérotation et identifiants externes`, () => {
  let prisma: ExtendedPrismaClient;
  let A: TenantSeed;
  let B: TenantSeed;
  let mails: MailsService;
  let notifications: NotificationsService;
  let mailOfB: number;
  let secondDepartTypeA: number;

  const userOf = (s: TenantSeed): AuthUser => ({
    userId: s.userId,
    username: 'agent',
    isAdmin: false,
    userGroupId: s.userGroupId,
    tenantId: s.tenantId,
  });
  const arrivee = (s: TenantSeed, extra: Record<string, unknown> = {}) =>
    runAsTenant(s.tenantId, () =>
      mails.createArrivee(
        {
          title: `${TAG} arrivée`,
          date: new Date('2026-02-01'),
          destinataireRoleId: s.roleId,
          ...extra,
        },
        userOf(s),
      ),
    );
  const depart = (s: TenantSeed, mailDepartTypeId: number, extra: Record<string, unknown> = {}) =>
    runAsTenant(s.tenantId, () =>
      mails.createDepart(
        { title: `${TAG} départ`, date: new Date('2026-02-01'), mailDepartTypeId, ...extra },
        userOf(s),
      ),
    );
  const countByTitle = (label: string) =>
    runAsPlatform(() => prisma.mail.count({ where: { title: label } }), unscoped);

  beforeAll(async () => {
    guard();
    prisma = createPrismaClient({ datasourceUrl: url });
    ({ A, B } = await seedTwoTenants(prisma, 'num'));
    ({ mails, notifications } = buildServices(prisma));
    mailOfB = (
      await runAsTenant(B.tenantId, () =>
        prisma.mail.create({
          data: {
            title: `${TAG} parent de B`,
            date: new Date('2026-01-10'),
            destinataireRoleId: B.roleId,
          },
        }),
      )
    ).mailId;
    // Les types d'imputation système (dont « En copie ») sont amorcés par tenant, avec des
    // identifiants propres à chacun : ils sont résolus par code et non par identifiant figé.
    for (const seed of [A, B]) {
      await runAsTenant(seed.tenantId, () =>
        ensureSystemInputationTypes(prisma as unknown as PrismaService),
      );
    }
    secondDepartTypeA = (
      await runAsTenant(A.tenantId, () => prisma.mailDepartType.create({ data: { label: 'Note' } }))
    ).mailDepartTypeId;
  });

  afterAll(async () => {
    if (!prisma) return;
    await purge(prisma, [A, B].filter(Boolean));
    await prisma.$disconnect();
  });

  it('arrivée : le premier courrier de chaque tenant reçoit le même n° de référence (numérotations indépendantes)', async () => {
    const first = nextReference([]);
    const a = await arrivee(A);
    const b = await arrivee(B);
    expect(a.nReference).toBe(first);
    expect(b.nReference).toBe(first);
    expect(a.tenantId).toBe(A.tenantId);
    expect(b.tenantId).toBe(B.tenantId);
  });

  it('arrivée : créations concurrentes dans les deux tenants, numéros distincts par tenant', async () => {
    const results = await Promise.all([
      arrivee(A),
      arrivee(B),
      arrivee(A),
      arrivee(B),
      arrivee(A),
      arrivee(B),
    ]);
    const refsA = results.filter((m) => m.tenantId === A.tenantId).map((m) => m.nReference);
    const refsB = results.filter((m) => m.tenantId === B.tenantId).map((m) => m.nReference);
    expect(new Set(refsA).size).toBe(3);
    expect(new Set(refsB).size).toBe(3);
    // Chaque tenant continue sa propre suite : mêmes numéros dans A et B.
    expect([...refsA].sort()).toEqual([...refsB].sort());
    // Aucun doublon dans la base pour un tenant donné.
    const all = await runAsTenant(A.tenantId, () =>
      prisma.mail.findMany({ where: { mailType: MailType.Arrivee }, select: { nReference: true } }),
    );
    const refs = all.map((m) => m.nReference);
    expect(new Set(refs).size).toBe(refs.length);
  });

  it('départ : numérotation par type et par tenant, créations concurrentes distinctes', async () => {
    const first = nextReference([]);
    const a = await depart(A, A.departTypeId);
    const b = await depart(B, B.departTypeId);
    expect(a.nReference).toBe(first);
    expect(b.nReference).toBe(first);
    // Autre type dans le même tenant : sa propre suite.
    const otherType = await depart(A, secondDepartTypeA);
    expect(otherType.nReference).toBe(first);

    const results = await Promise.all([
      depart(A, A.departTypeId),
      depart(B, B.departTypeId),
      depart(A, A.departTypeId),
      depart(B, B.departTypeId),
      depart(A, A.departTypeId),
    ]);
    const refsA = results.filter((m) => m.tenantId === A.tenantId).map((m) => m.nReference);
    const refsB = results.filter((m) => m.tenantId === B.tenantId).map((m) => m.nReference);
    expect(new Set(refsA).size).toBe(3);
    expect(new Set(refsB).size).toBe(2);
    expect(refsA).not.toContain(first);
    expect(refsB).not.toContain(first);
  });

  it('aperçu du prochain n° : calculé dans le tenant courant', async () => {
    const a = await runAsTenant(A.tenantId, () => mails.previewNextArriveeReference());
    const b = await runAsTenant(B.tenantId, () => mails.previewNextArriveeReference());
    // A et B ont chacun 4 arrivées numérotées : même aperçu.
    expect(a).toBe(b);
    expect(a).not.toBe(nextReference([]));
    const departA = await runAsTenant(A.tenantId, () =>
      mails.previewNextDepartReference(A.departTypeId),
    );
    const departB = await runAsTenant(B.tenantId, () =>
      mails.previewNextDepartReference(B.departTypeId),
    );
    expect(departA).not.toBe(departB);
  });

  it('création avec les identifiants du tenant courant : acceptée, document rattaché', async () => {
    const mail = await arrivee(A, {
      externalEntityId: A.externalEntityId,
      mailNatureId: A.mailNatureId,
      mailObjetId: A.mailObjetId,
      documentId: A.documentId,
      enCopieUserGroupIds: [A.userGroupId],
    });
    const links = await runAsTenant(A.tenantId, () =>
      prisma.mailDocument.findMany({ where: { mailId: mail.mailId } }),
    );
    expect(links.map((l) => [l.documentId, l.tenantId])).toEqual([[A.documentId, A.tenantId]]);
  });

  it('décharge réservée au courrier départ ; courrier supprimé : liens introuvables', async () => {
    const svc = prisma as unknown as PrismaService;
    const documents = new MailDocumentsService(
      svc,
      new DocumentsService(svc, {} as never, {} as never),
    );
    const user = userOf(A);
    const inTenant = <T>(fn: () => Promise<T>) => runAsTenant(A.tenantId, async () => await fn());
    const refus = new BadRequestException('La décharge ne s’intègre que sur un courrier départ');
    const introuvable = new NotFoundException('Courrier introuvable');

    const received = await arrivee(A, { documentId: A.documentId });
    await expect(inTenant(() => mails.dechargeCourrier(received.mailId, user))).rejects.toThrow(refus);
    await expect(
      inTenant(() => documents.link(received.mailId, A.documentId, true, user)),
    ).rejects.toThrow(refus);

    const sent = await depart(A, secondDepartTypeA);
    await expect(inTenant(() => mails.dechargeCourrier(sent.mailId, user))).resolves.toMatchObject({
      decharge: true,
    });

    await inTenant(() => mails.softDelete(received.mailId, user));
    await expect(
      inTenant(() => documents.link(received.mailId, A.documentId, false, user)),
    ).rejects.toThrow(introuvable);
    await expect(inTenant(() => documents.unlink(received.mailId, A.documentId))).rejects.toThrow(
      introuvable,
    );
    expect(
      await inTenant(() => prisma.mailDocument.count({ where: { mailId: received.mailId } })),
    ).toBe(1);
  });

  it('types d’imputation système : identifiants propres à chaque tenant, imputation « En copie » rattachée au type du tenant', async () => {
    const typeOf = (tenantId: number) =>
      runAsTenant(tenantId, () =>
        prisma.mailInputationType.findFirst({
          where: { systemCode: 17 },
          select: { mailInputationTypeId: true, tenantId: true },
        }),
      );
    const typeA = await typeOf(A.tenantId);
    const typeB = await typeOf(B.tenantId);
    expect(typeA?.tenantId).toBe(A.tenantId);
    expect(typeB?.tenantId).toBe(B.tenantId);
    expect(typeA?.mailInputationTypeId).not.toBe(typeB?.mailInputationTypeId);

    const mail = await arrivee(B, { enCopieUserGroupIds: [B.userGroupId] });
    const imputations = await runAsTenant(B.tenantId, () =>
      prisma.mailInputation.findMany({ where: { mailId: mail.mailId } }),
    );
    expect(imputations.map((i) => i.mailInputationTypeId)).toEqual([typeB?.mailInputationTypeId]);
  });

  it('arrivée : identifiants d’un autre tenant refusés comme des inexistants, rien n’est écrit', async () => {
    const cases: Array<[string, Record<string, unknown>, Record<string, unknown>]> = [
      ['correspondant', { externalEntityId: B.externalEntityId }, { externalEntityId: MISSING_ID }],
      ['nature', { mailNatureId: B.mailNatureId }, { mailNatureId: MISSING_ID }],
      ['objet', { mailObjetId: B.mailObjetId }, { mailObjetId: MISSING_ID }],
      ['document', { documentId: B.documentId }, { documentId: MISSING_ID }],
      [
        'acteur en copie',
        { enCopieUserGroupIds: [B.userGroupId] },
        { enCopieUserGroupIds: [MISSING_ID] },
      ],
    ];
    const before = await countByTitle(`${TAG} arrivée`);
    for (const [kind, foreign, missing] of cases) {
      const crossed = await arrivee(A, foreign).catch((e: unknown) => e);
      const absent = await arrivee(A, missing).catch((e: unknown) => e);
      // Un document désigné répond comme à sa consultation dans la GED (404).
      const refused = kind === 'document' ? NotFoundException : BadRequestException;
      expect(crossed).toBeInstanceOf(refused);
      expect(absent).toBeInstanceOf(refused);
      expect((crossed as BadRequestException).message).toBe(
        (absent as BadRequestException).message,
      );
    }
    expect(await countByTitle(`${TAG} arrivée`)).toBe(before);
    // Aucun lien document créé vers le document de B.
    const links = await runAsPlatform(
      () => prisma.mailDocument.count({ where: { documentId: B.documentId } }),
      unscoped,
    );
    expect(links).toBe(0);
  });

  it('arrivée : rôle destinataire d’un autre tenant refusé comme un rôle inexistant', async () => {
    const crossed = await arrivee(A, { destinataireRoleId: B.roleId }).catch((e: unknown) => e);
    const absent = await arrivee(A, { destinataireRoleId: MISSING_ID }).catch((e: unknown) => e);
    expect(crossed).toBeInstanceOf(BadRequestException);
    expect((crossed as BadRequestException).message).toBe((absent as BadRequestException).message);
  });

  it('départ : identifiants d’un autre tenant refusés comme des inexistants, rien n’est écrit', async () => {
    const cases: Array<[Record<string, unknown>, Record<string, unknown>]> = [
      [{ externalEntityId: B.externalEntityId }, { externalEntityId: MISSING_ID }],
      [{ documentId: B.documentId }, { documentId: MISSING_ID }],
      [{ parentMailId: mailOfB }, { parentMailId: MISSING_ID }],
      [{ destinataireUserGroupId: B.userGroupId }, { destinataireUserGroupId: MISSING_ID }],
    ];
    const before = await countByTitle(`${TAG} départ`);
    for (const [foreign, missing] of cases) {
      const crossed = await depart(A, A.departTypeId, foreign).catch((e: unknown) => e);
      const absent = await depart(A, A.departTypeId, missing).catch((e: unknown) => e);
      const refused = 'documentId' in foreign ? NotFoundException : BadRequestException;
      expect(crossed).toBeInstanceOf(refused);
      expect(absent).toBeInstanceOf(refused);
      expect((crossed as BadRequestException).message).toBe(
        (absent as BadRequestException).message,
      );
    }
    const crossedType = await depart(A, B.departTypeId).catch((e: unknown) => e);
    const absentType = await depart(A, MISSING_ID).catch((e: unknown) => e);
    expect(crossedType).toBeInstanceOf(BadRequestException);
    expect((crossedType as BadRequestException).message).toBe(
      (absentType as BadRequestException).message,
    );
    expect(await countByTitle(`${TAG} départ`)).toBe(before);
    // Le courrier parent de B n'a pas été archivé ni modifié.
    const parent = await runAsTenant(B.tenantId, () =>
      prisma.mail.findUnique({ where: { mailId: mailOfB } }),
    );
    expect(parent?.dateTraited).toBeNull();
  });

  it('notifications émises par la création : seulement vers les acteurs du tenant courant', async () => {
    const forA = await runAsTenant(A.tenantId, () =>
      notifications.list(A.userGroupId, { pageSize: 100 }),
    );
    expect(forA.total).toBeGreaterThan(0);
    const ofB = await runAsTenant(B.tenantId, () =>
      prisma.notification.count({ where: { recipientUserGroupId: A.userGroupId } }),
    );
    expect(ofB).toBe(0);
  });
});

// ---------------------------------------------------------------------------------------------
// Enregistrement d'un document scanné : vrai service de scan, vrais fichiers
// ---------------------------------------------------------------------------------------------
suite(`${title} — enregistrement d’un document scanné`, () => {
  let prisma: ExtendedPrismaClient;
  let A: TenantSeed;
  let B: TenantSeed;
  let archives: string;
  let scanned: MailScannedDocumentsService;
  let mails: MailsService;
  const emit = jest.fn();
  let sequence = 0;

  const userA = (): AuthUser => adminOf(A);
  const inA = <T>(fn: () => Promise<T>) => runAsTenant(A.tenantId, async () => await fn());

  beforeAll(async () => {
    guard();
    archives = await mkdtemp(join(tmpdir(), 'courriers-scan-it-'));
    prisma = createPrismaClient({ datasourceUrl: url });
    ({ A, B } = await seedTwoTenants(prisma, 'scan'));
    await inA(() => prisma.fileType.create({ data: { extension: '.pdf', friendlyName: 'PDF' } }));
    await inA(() => ensureSystemInputationTypes(prisma as unknown as PrismaService));
    const svc = prisma as unknown as PrismaService;
    const config = { getOrThrow: () => archives } as unknown as ConfigService;
    const email = { enabled: false, send: jest.fn() } as unknown as EmailService;
    scanned = new MailScannedDocumentsService(svc, config, { emit } as never);
    mails = new MailsService(
      svc,
      new NotificationsService(svc, email),
      scanned,
      undefined,
      undefined,
      new DocumentsService(svc, {} as never, {} as never),
    );
  });

  afterAll(async () => {
    if (prisma) {
      await purge(prisma, [A, B].filter(Boolean));
      await prisma.$disconnect();
    }
    if (archives) await rm(archives, { recursive: true, force: true });
  });

  beforeEach(() => emit.mockClear());
  afterEach(() => jest.restoreAllMocks());

  const upload = () =>
    inA(() => {
      const buffer = Buffer.from(`%PDF-1.4 scan ${++sequence}`);
      return scanned.upload(
        { originalname: 'scan.pdf', buffer, size: buffer.length },
        null,
        userA(),
      );
    });

  /** Fichiers du coffre, hors file des scans. */
  const vaultFiles = async () =>
    (await listTree(join(archives, String(A.tenantId)))).filter(
      (f) => !f.relativePath.startsWith('_courriers-scans/'),
    ).length;

  const counts = async () => ({
    mails: await inA(() => prisma.mail.count()),
    documents: await inA(() => prisma.document.count()),
    documentFiles: await inA(() => prisma.documentFile.count()),
    links: await inA(() => prisma.mailDocument.count()),
    files: await vaultFiles(),
  });

  const scanRow = (mailScannedDocumentId: number) =>
    inA(() => prisma.mailScannedDocument.findUniqueOrThrow({ where: { mailScannedDocumentId } }));

  const depart = () =>
    inA(() =>
      mails.createDepart({ title: `${TAG} départ scan`, date: new Date('2026-02-01') }, userA()),
    );

  interface Path {
    /** Courriers créés par un enregistrement réussi. */
    created: number;
    prepare: () => Promise<(scannedDocumentId: number) => Promise<{ mailId: number }>>;
  }
  const paths: Array<[string, Path]> = [
    [
      'arrivée',
      {
        created: 1,
        prepare: async () => (scannedDocumentId) =>
          inA(() =>
            mails.createArrivee(
              {
                title: `${TAG} arrivée scan`,
                date: new Date('2026-02-01'),
                destinataireRoleId: A.roleId,
                scannedDocumentId,
              },
              userA(),
            ),
          ),
      },
    ],
    [
      'départ',
      {
        created: 1,
        prepare: async () => (scannedDocumentId) =>
          inA(() =>
            mails.createDepart(
              { title: `${TAG} départ scan`, date: new Date('2026-02-01'), scannedDocumentId },
              userA(),
            ),
          ),
      },
    ],
    [
      'décharge',
      {
        created: 0,
        prepare: async () => {
          const { mailId } = await depart();
          return (scannedDocumentId) =>
            inA(() => mails.integrateDecharge(mailId, { scannedDocumentId }, userA()));
        },
      },
    ],
  ];

  it.each(paths)(
    '%s : deux enregistrements simultanés du même scan — un seul aboutit, l’autre 409',
    async (_name, path) => {
      const register = await path.prepare();
      const scan = await upload();
      const before = await counts();
      emit.mockClear();

      // Les deux appels passent le contrôle préalable avant que l'un ou l'autre n'écrive.
      const internals = mails as unknown as {
        assertScanPending: (id: number) => Promise<void>;
      };
      const original = internals.assertScanPending.bind(mails);
      let arrived = 0;
      let release!: () => void;
      const both = new Promise<void>((resolve) => (release = resolve));
      jest.spyOn(internals, 'assertScanPending').mockImplementation(async (id) => {
        await original(id);
        if (++arrived === 2) release();
        await both;
      });

      const results = await Promise.allSettled([
        register(scan.mailScannedDocumentId),
        register(scan.mailScannedDocumentId),
      ]);

      const done = results.filter((r) => r.status === 'fulfilled');
      const refused = results.filter((r) => r.status === 'rejected');
      expect(done).toHaveLength(1);
      expect(refused).toHaveLength(1);
      expect((refused[0] as PromiseRejectedResult).reason).toBeInstanceOf(ConflictException);

      expect(await counts()).toEqual({
        mails: before.mails + path.created,
        documents: before.documents + 1,
        documentFiles: before.documentFiles + 1,
        links: before.links + 1,
        files: before.files + 1,
      });
      const row = await scanRow(scan.mailScannedDocumentId);
      expect(row.isTraite).toBe(true);
      expect(row.mailId).toBe((done[0] as PromiseFulfilledResult<{ mailId: number }>).value.mailId);
      expect(row.documentId).not.toBeNull();
      expect(emit).toHaveBeenCalledTimes(1);
    },
  );

  it('échec après réservation et écriture du fichier : rien ne reste, le scan se réenregistre', async () => {
    const scan = await upload();
    const before = await counts();
    const discard = jest.spyOn(scanned, 'discardPromoted');
    const register = (extra: Record<string, unknown>) =>
      inA(() =>
        mails.createArrivee(
          {
            title: `${TAG} arrivée reprise`,
            date: new Date('2026-02-01'),
            destinataireRoleId: A.roleId,
            scannedDocumentId: scan.mailScannedDocumentId,
            ...extra,
          },
          userA(),
        ),
      );

    // Numéro plus long que sa colonne : la base refuse le courrier, après la promotion du scan.
    await expect(register({ nReference: 'x'.repeat(2000) })).rejects.toBeDefined();

    expect(discard.mock.calls[0]?.[0]).toHaveLength(1);
    expect(await counts()).toEqual(before);
    expect(await scanRow(scan.mailScannedDocumentId)).toMatchObject({
      isTraite: false,
      mailId: null,
      documentId: null,
    });
    expect(emit).not.toHaveBeenCalled();

    const mail = await register({});
    expect(await counts()).toEqual({
      mails: before.mails + 1,
      documents: before.documents + 1,
      documentFiles: before.documentFiles + 1,
      links: before.links + 1,
      files: before.files + 1,
    });
    expect(await scanRow(scan.mailScannedDocumentId)).toMatchObject({
      isTraite: true,
      mailId: mail.mailId,
    });
    expect(emit).toHaveBeenCalledTimes(1);
  });
});

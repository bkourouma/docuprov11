// Jeu de données de la campagne d'étanchéité : DEUX tenants (A et B) aux données comparables, aux
// libellés IDENTIQUES (mêmes noms de dossiers, de documents, de rôles, mêmes cotes), de sorte
// qu'une fuite ne puisse pas être masquée par une différence de libellé. Seuls les identifiants,
// les marqueurs (`ForbiddenSet`), le texte indexé (`xyloamarqueur` / `xylobmarqueur`) et le contenu
// des binaires diffèrent d'un tenant à l'autre.
//
// Base JETABLE uniquement. Les lignes créées sont rattachées aux deux tenants de la campagne ; le
// nettoyage (`destroyWorld`) supprime TOUT ce qui porte leur identifiant, puis les comptes et les
// tenants. Les catalogues communs (niveaux de droit, catégories d'intercalaires) sont insérés s'ils
// manquent et ne sont jamais supprimés.
import { createHash } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { listModelClassification, runAsPlatform, runAsTenant } from '@archivage/db';
import { TenantFileStore } from '@archivage/storage';
import type { AuthUser } from '../../../modules/auth/auth.types';
import type { PrismaService } from '../../../modules/prisma/prisma.service';
import type { ForbiddenSet } from './assertions.fake';

const unscoped = { unscoped: true, reason: 'campagne d’étanchéité : amorçage et nettoyage sur base jetable' } as const;

export type TenantKey = 'A' | 'B';
export type SeedUserKey = 'admin' | 'member' | 'reader' | 'shared';

export interface SeedUser {
  key: SeedUserKey;
  userId: number;
  accountId: number;
  userGroupId: number;
  groupId: number;
  username: string;
  fullName: string;
  isAdmin: boolean;
  sessionEpoch: number;
  /** Identité telle que `JwtAuthGuard` la pose sur la requête (appel de SERVICE). */
  auth: AuthUser;
}

export interface DocFixture {
  documentId: number;
  label: string;
  cote: string | null;
  versionId: number;
  /** Identifiant de version précédente (non courante), s'il y en a une. */
  previousVersionId?: number;
  fileId: number;
  previousFileId?: number;
  fileExtension: string;
  originalName: string;
  content: Buffer;
  previousContent?: Buffer;
}

export interface TenantWorld {
  key: TenantKey;
  tenantId: number;
  slug: string;
  name: string;
  sessionEpoch: number;
  users: { admin: SeedUser; member: SeedUser; reader: SeedUser; shared: SeedUser };
  role: { roleId: number; name: string };
  group: { groupId: number; name: string };
  confidentialite: { confidentialiteId: number; label: string };
  documentType: { documentTypeId: number; label: string };
  secondDocumentType: { documentTypeId: number; label: string };
  plan: { planId: number; label: string };
  location: { locationId: number; label: string };
  dossier: { dossierId: number; label: string };
  subDossier: { dossierId: number; label: string };
  fileType: { fileTypeId: number; extension: string };
  /** `alpha` : 2 versions ; `beta` : écritures ; `gamma` : suppression ; `delta` : prêté ; `epsilon` : épuré. */
  docs: { alpha: DocFixture; beta: DocFixture; gamma: DocFixture; delta: DocFixture; epsilon: DocFixture };
  archives: {
    lendingMotiveId: number;
    destructionModeId: number;
    finalFateId: number;
    metaDataId: number;
    metaDataListItemId: number;
    lendingDocumentId: number;
    lendingDetailId: number;
    lendingCommentId: number;
    typeLifeCycleId: number;
    documentLifeCycleId: number;
  };
  audit: { dataChangeAuditId: number; navigationAuditId: number };
  emailSetting: { emailTemplateSettingId: number; orgName: string };
  /** Mot unique indexé en texte intégral dans ce tenant (absent de l'autre). */
  searchTerm: string;
  /** Marqueur texte présent dans les noms de fichiers et le contenu des binaires. */
  marker: string;
  /** Tout ce que l'AUTRE tenant ne doit jamais voir de celui-ci. */
  forbidden: ForbiddenSet;
  store: TenantFileStore;
  /** Chemin du dossier de fichiers du tenant. */
  vaultDir: string;
}

export interface CampaignWorld {
  tag: string;
  archivesPath: string;
  A: TenantWorld;
  B: TenantWorld;
  /** Compte (une seule identité) ayant une appartenance dans A ET dans B. */
  sharedAccountId: number;
  accountIds: number[];
  tenantIds: number[];
}

export const FIXED_LABELS = {
  dossier: 'Marchés 2026',
  subDossier: 'Marchés 2026 - Lot 1',
  documentType: 'Contrat',
  secondDocumentType: 'Facture',
  plan: 'Plan général',
  location: 'Salle des archives 1',
  confidentialite: 'Interne',
  role: 'Gestionnaire',
  group: 'Équipe projet',
  docs: {
    alpha: { label: 'Marché Alpha', cote: 'ALPHA-001' },
    beta: { label: 'Rapport Beta', cote: 'BETA-002' },
    gamma: { label: 'Brouillon Gamma', cote: 'GAMMA-003' },
    delta: { label: 'Dossier Delta', cote: 'DELTA-004' },
    epsilon: { label: 'Archive Epsilon', cote: 'EPS-005' },
  },
  lendingMotive: 'Consultation sur place',
  destructionMode: 'Broyage',
  finalFate: 'Conservation définitive',
  metaData: 'Numéro de marché',
  metaDataListItem: 'Procédure ouverte',
  orgName: 'Cabinet Exemple',
} as const;

/** Menus accordés au rôle « Gestionnaire » (les autres routes de menu restent refusées). */
export const MEMBER_MENUS = [
  '/search',
  '/archives/dua-expirees',
  '/archives/documents-epures',
  '/archives/communiquer',
  '/archives/documents-communiques',
  '/archives/mes-documents-communiques',
  '/archives/historique-communications',
] as const;

const PERMISSION_LEVELS = [
  { permissionLevelId: 1, name: 'Denied' },
  { permissionLevelId: 2, name: 'Consultation' },
  { permissionLevelId: 3, name: 'Modification' },
  { permissionLevelId: 4, name: 'Administration' },
  { permissionLevelId: 5, name: 'Archivistique' },
];

const INTERCALAIRE_CATEGORIES = [
  { categoryCode: 'TYPE_DOCUMENT', targetTable: 'document_type', targetColumn: 'document_type_id', isBlank: false, label: 'Type de document' },
  { categoryCode: 'PLAN', targetTable: 'classification_plan', targetColumn: 'plan_id', isBlank: false, label: 'Plan de classement' },
  { categoryCode: 'LOCALISATION', targetTable: 'location', targetColumn: 'location_id', isBlank: false, label: 'Localisation' },
  { categoryCode: 'DOSSIER', targetTable: 'dossier', targetColumn: 'dossier_id', isBlank: false, label: 'Dossier' },
  { categoryCode: 'BLANK', targetTable: null, targetColumn: null, isBlank: true, label: 'Séparateur vierge' },
];

const sha256 = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const pdf = (marker: string, note: string): Buffer =>
  Buffer.from(`%PDF-1.4\n% ${marker} ${note}\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF\n`, 'latin1');

/** Dossier racine d'archives jetable (jamais le coffre réel). */
export function makeArchivesDir(): string {
  return mkdtempSync(join(tmpdir(), 'tenancy-campaign-archives-'));
}

export function removeArchivesDir(path: string): void {
  rmSync(path, { recursive: true, force: true });
}

async function ensureCatalogues(prisma: PrismaService): Promise<void> {
  await runAsPlatform(async () => {
    await prisma.permissionLevel.createMany({ data: PERMISSION_LEVELS, skipDuplicates: true });
    await prisma.intercalaireCategory.createMany({
      data: INTERCALAIRE_CATEGORIES.map((c) => ({ ...c, isIngestHandled: true })),
      skipDuplicates: true,
    });
  }, unscoped);
}

interface AccountSeed {
  login: string;
  firstName: string;
  lastName: string;
  verified: boolean;
}

async function createAccount(prisma: PrismaService, seed: AccountSeed): Promise<{ accountId: number; sessionEpoch: number }> {
  const row = await runAsPlatform(
    () =>
      prisma.account.create({
        data: {
          login: seed.login,
          firstName: seed.firstName,
          lastName: seed.lastName,
          passwordHash: `campagne-non-utilisable-${seed.login}`,
          ...(seed.verified ? { email: seed.login.toLowerCase(), emailVerifiedAt: new Date() } : {}),
        },
        select: { accountId: true, sessionEpoch: true },
      }),
    unscoped,
  );
  return row;
}

async function newAccount(
  prisma: PrismaService,
  login: string,
): Promise<{ accountId: number; sessionEpoch: number; login: string }> {
  const row = await createAccount(prisma, { login, firstName: 'Test', lastName: login, verified: false });
  return { ...row, login };
}

async function createMember(
  prisma: PrismaService,
  p: {
    tenantId: number;
    key: SeedUserKey;
    accountId: number;
    login: string;
    isAdmin: boolean;
    roleId: number | null;
    groupId: number;
    confidentialiteId: number | null;
    accountEpoch: number;
    tenantEpoch: number;
  },
): Promise<SeedUser> {
  const fullName = `Test ${p.key}`;
  return runAsTenant(p.tenantId, async () => {
    const user = await prisma.appUser.create({
      data: {
        accountId: p.accountId,
        username: p.login,
        firstName: 'Test',
        lastName: p.key,
        fullName,
        passwordHash: `campagne-non-utilisable-${p.login}`,
        isAdmin: p.isAdmin,
        roleId: p.roleId,
        confidentialiteId: p.confidentialiteId,
      },
      select: { userId: true, sessionEpoch: true },
    });
    const ug = await prisma.appUserGroup.create({
      data: { userId: user.userId, groupId: p.groupId, isDefault: true },
      select: { userGroupId: true },
    });
    const auth: AuthUser = {
      userId: user.userId,
      username: p.login,
      isAdmin: p.isAdmin,
      userGroupId: ug.userGroupId,
      fullName,
      tenantId: p.tenantId,
      accountId: p.accountId,
      isOperator: false,
      tokenType: 'tenant',
    };
    return {
      key: p.key,
      userId: user.userId,
      accountId: p.accountId,
      userGroupId: ug.userGroupId,
      groupId: p.groupId,
      username: p.login,
      fullName,
      isAdmin: p.isAdmin,
      sessionEpoch: user.sessionEpoch,
      auth,
    };
  });
}

interface SeedContext {
  prisma: PrismaService;
  tag: string;
  archivesPath: string;
  sharedAccountId: number;
  sharedAccountEpoch: number;
}

async function seedTenant(ctx: SeedContext, key: TenantKey): Promise<TenantWorld> {
  const { prisma, tag, archivesPath } = ctx;
  const lower = key.toLowerCase();
  const tenant = await runAsPlatform(
    () =>
      prisma.tenant.create({
        data: { name: `Campagne ${tag} ${key}`, slug: `camp-${tag}-${lower}` },
        select: { tenantId: true, sessionEpoch: true },
      }),
    unscoped,
  );
  const tenantId = tenant.tenantId;
  const marker = `MARQ-${key}-${tag}`;
  const searchTerm = `xylo${lower}marqueur`;
  const store = new TenantFileStore(archivesPath, tenantId);

  // Comptes : un compte propre par utilisateur, hors compte partagé.
  const accounts: Record<'admin' | 'member' | 'reader', { accountId: number; sessionEpoch: number; login: string }> = {
    admin: await newAccount(prisma, `${tag}-${lower}-admin`),
    member: await newAccount(prisma, `${tag}-${lower}-member`),
    reader: await newAccount(prisma, `${tag}-${lower}-reader`),
  };

  const base = await runAsTenant(tenantId, async () => {
    const role = await prisma.role.create({ data: { name: FIXED_LABELS.role, description: 'Rôle de la campagne' }, select: { roleId: true } });
    await prisma.roleMenuPermission.createMany({ data: MEMBER_MENUS.map((menuKey) => ({ roleId: role.roleId, menuKey })) });
    const group = await prisma.appGroup.create({ data: { name: FIXED_LABELS.group }, select: { groupId: true } });
    const conf = await prisma.confidentialite.create({ data: { label: FIXED_LABELS.confidentialite, rank: 1 }, select: { confidentialiteId: true } });
    return { role, group, conf };
  });

  const common = { tenantId, groupId: base.group.groupId, tenantEpoch: tenant.sessionEpoch };
  const admin = await createMember(prisma, { ...common, key: 'admin', accountId: accounts.admin.accountId, login: accounts.admin.login, isAdmin: true, roleId: null, confidentialiteId: null, accountEpoch: accounts.admin.sessionEpoch });
  const member = await createMember(prisma, { ...common, key: 'member', accountId: accounts.member.accountId, login: accounts.member.login, isAdmin: false, roleId: base.role.roleId, confidentialiteId: base.conf.confidentialiteId, accountEpoch: accounts.member.sessionEpoch });
  const reader = await createMember(prisma, { ...common, key: 'reader', accountId: accounts.reader.accountId, login: accounts.reader.login, isAdmin: false, roleId: null, confidentialiteId: null, accountEpoch: accounts.reader.sessionEpoch });
  const shared = await createMember(prisma, { ...common, key: 'shared', accountId: ctx.sharedAccountId, login: `${tag}-shared@campagne.test`, isAdmin: false, roleId: base.role.roleId, confidentialiteId: null, accountEpoch: ctx.sharedAccountEpoch });

  const ref = await runAsTenant(tenantId, async () => {
    const documentType = await prisma.documentType.create({ data: { label: FIXED_LABELS.documentType, code: 'CTR' }, select: { documentTypeId: true } });
    const secondDocumentType = await prisma.documentType.create({ data: { label: FIXED_LABELS.secondDocumentType, code: 'FAC' }, select: { documentTypeId: true } });
    const plan = await prisma.classificationPlan.create({ data: { label: FIXED_LABELS.plan, code: 'PG', path: '/', depth: 0 }, select: { planId: true } });
    await prisma.classificationPlan.update({ where: { planId: plan.planId }, data: { path: `/${plan.planId}/` } });
    const location = await prisma.location.create({ data: { label: FIXED_LABELS.location, code: 'S1', path: '/', depth: 0 }, select: { locationId: true } });
    await prisma.location.update({ where: { locationId: location.locationId }, data: { path: `/${location.locationId}/` } });
    const dossier = await prisma.dossier.create({ data: { label: FIXED_LABELS.dossier, code: 'M26', path: '/', depth: 0 }, select: { dossierId: true } });
    await prisma.dossier.update({ where: { dossierId: dossier.dossierId }, data: { path: `/${dossier.dossierId}/` } });
    const sub = await prisma.dossier.create({ data: { label: FIXED_LABELS.subDossier, code: 'M26-1', parentId: dossier.dossierId, depth: 1, path: '/' }, select: { dossierId: true } });
    await prisma.dossier.update({ where: { dossierId: sub.dossierId }, data: { path: `/${dossier.dossierId}/${sub.dossierId}/` } });
    const fileType = await prisma.fileType.create({ data: { extension: '.pdf', friendlyName: 'PDF' }, select: { fileTypeId: true } });
    await prisma.documentTypePermission.create({
      data: { documentTypeId: documentType.documentTypeId, permissionLevelId: 3, roleId: base.role.roleId },
    });
    return { documentType, secondDocumentType, plan, location, dossier, sub, fileType };
  });

  const makeDoc = async (
    which: keyof typeof FIXED_LABELS.docs,
    opts: { versions: number; documentState?: number } = { versions: 1 },
  ): Promise<DocFixture> => {
    const { label, cote } = FIXED_LABELS.docs[which];
    const originalName = `${which}-${marker}.pdf`;
    return runAsTenant(tenantId, async () => {
      const doc = await prisma.document.create({
        data: {
          label,
          cote,
          documentTypeId: ref.documentType.documentTypeId,
          planId: ref.plan.planId,
          locationId: ref.location.locationId,
          dossierId: ref.dossier.dossierId,
          isArchived: true,
          documentState: opts.documentState ?? 1,
          documentDate: new Date('2026-01-15T00:00:00Z'),
          createdBy: admin.userGroupId,
          overview: `${searchTerm} ${label}`,
        },
        select: { documentId: true },
      });
      let previous: { versionId: number; fileId: number; content: Buffer } | undefined;
      let current!: { versionId: number; fileId: number; content: Buffer };
      for (let n = 1; n <= opts.versions; n++) {
        const isCurrent = n === opts.versions;
        const content = pdf(marker, `${which} v${n}`);
        const version = await prisma.documentVersion.create({
          data: { documentId: doc.documentId, versionNumber: n, isCurrent, isValidated: true, createdBy: admin.userGroupId },
          select: { documentVersionId: true },
        });
        const file = await prisma.documentFile.create({
          data: {
            documentVersionId: version.documentVersionId,
            fileTypeId: ref.fileType.fileTypeId,
            originalName,
            fileExtension: '.pdf',
            byteLength: BigInt(content.length),
            pageCount: 1,
            ocrText: `${searchTerm} ${label} contenu indexé`,
            hash: sha256(content),
            hashComputedAt: new Date(),
          },
          select: { fileId: true },
        });
        await store.write(file.fileId, '.pdf', content);
        const entry = { versionId: version.documentVersionId, fileId: file.fileId, content };
        if (isCurrent) current = entry;
        else previous = entry;
      }
      return {
        documentId: doc.documentId,
        label,
        cote,
        versionId: current.versionId,
        previousVersionId: previous?.versionId,
        fileId: current.fileId,
        previousFileId: previous?.fileId,
        fileExtension: '.pdf',
        originalName,
        content: current.content,
        previousContent: previous?.content,
      };
    });
  };

  const docs = {
    alpha: await makeDoc('alpha', { versions: 2 }),
    beta: await makeDoc('beta'),
    gamma: await makeDoc('gamma'),
    delta: await makeDoc('delta'),
    epsilon: await makeDoc('epsilon', { versions: 1, documentState: 3 }),
  };

  const rest = await runAsTenant(tenantId, async () => {
    const motive = await prisma.lendingMotive.create({ data: { label: FIXED_LABELS.lendingMotive }, select: { lendingMotiveId: true } });
    const mode = await prisma.destructionMode.create({ data: { label: FIXED_LABELS.destructionMode }, select: { destructionModeId: true } });
    const fate = await prisma.finalFate.create({ data: { label: FIXED_LABELS.finalFate }, select: { finalFateId: true } });
    const meta = await prisma.metaData.create({ data: { label: FIXED_LABELS.metaData, dataType: 0 }, select: { metaDataId: true } });
    const item = await prisma.metaDataListItem.create({ data: { metaDataId: meta.metaDataId, label: FIXED_LABELS.metaDataListItem }, select: { metaDataListItemId: true } });
    await prisma.metaDataDocumentType.create({ data: { documentTypeId: ref.documentType.documentTypeId, metaDataId: meta.metaDataId } });
    const typeLc = await prisma.documentTypeLifeCycle.create({
      data: { documentTypeId: ref.documentType.documentTypeId, usefulnessLifespan: 0, complianceLifespan: 12, finalFateId: fate.finalFateId, destructionModeId: mode.destructionModeId },
      select: { documentTypeLifeCycleId: true },
    });
    const docLc = await prisma.documentLifeCycle.create({
      data: { documentId: docs.beta.documentId, usefulnessLifespan: new Date('2026-02-01T00:00:00Z'), complianceLifespan: new Date('2027-02-01T00:00:00Z'), finalFateId: fate.finalFateId, destructionModeId: mode.destructionModeId, createdBy: admin.userGroupId },
      select: { documentLifeCycleId: true },
    });
    const lending = await prisma.lendingDocument.create({
      data: {
        startDate: new Date('2026-03-01T00:00:00Z'),
        projectedReturnDate: new Date('2026-04-01T00:00:00Z'),
        lendingMotiveId: motive.lendingMotiveId,
        userGroupId: member.userGroupId,
        createdBy: admin.userGroupId,
        details: { create: [{ documentId: docs.delta.documentId }] },
        comments: { create: [{ userGroupId: admin.userGroupId, comments: 'Prêt de la campagne' }] },
      },
      select: { lendingDocumentId: true, details: { select: { lendingDocumentDetailId: true } }, comments: { select: { lendingDocumentCommentId: true } } },
    });
    const dca = await prisma.dataChangeAudit.create({
      data: { userGroupId: admin.userGroupId, actorFullName: admin.fullName, objectRef: 'document:campagne', newValue: 'created' },
      select: { dataChangeAuditId: true },
    });
    const nav = await prisma.navigationAudit.create({
      data: { userGroupId: admin.userGroupId, actorFullName: admin.fullName, activity: 'Consultation de la campagne', url: '/campagne' },
      select: { auditId: true },
    });
    const email = await prisma.emailTemplateSetting.create({
      data: { orgName: FIXED_LABELS.orgName, contactEmail: 'contact@campagne.test', websiteUrl: 'https://campagne.test', updatedBy: admin.userGroupId },
      select: { emailTemplateSettingId: true },
    });
    return { motive, mode, fate, meta, item, typeLc, docLc, lending, dca, nav, email };
  });

  const numberKeys = (...docsList: DocFixture[]) => docsList.map((d) => d.documentId);
  const allDocs = Object.values(docs);
  const forbidden: ForbiddenSet = {
    ids: {
      documentId: numberKeys(...allDocs),
      dossierId: [ref.dossier.dossierId, ref.sub.dossierId],
      documentTypeId: [ref.documentType.documentTypeId, ref.secondDocumentType.documentTypeId],
      planId: [ref.plan.planId],
      locationId: [ref.location.locationId],
      confidentialiteId: [base.conf.confidentialiteId],
      roleId: [base.role.roleId],
      groupId: [base.group.groupId],
      userGroupId: [admin.userGroupId, member.userGroupId, reader.userGroupId, shared.userGroupId],
      userId: [admin.userId, member.userId, reader.userId, shared.userId],
      fileId: allDocs.flatMap((d) => [d.fileId, ...(d.previousFileId ? [d.previousFileId] : [])]),
      documentVersionId: allDocs.flatMap((d) => [d.versionId, ...(d.previousVersionId ? [d.previousVersionId] : [])]),
      lendingMotiveId: [rest.motive.lendingMotiveId],
      destructionModeId: [rest.mode.destructionModeId],
      finalFateId: [rest.fate.finalFateId],
      metaDataId: [rest.meta.metaDataId],
      lendingDocumentId: [rest.lending.lendingDocumentId],
      tenantId: [tenantId],
    },
    strings: [marker, searchTerm, `camp-${tag}-${lower}`, `${tag}-${lower}-`],
  };

  return {
    key,
    tenantId,
    slug: `camp-${tag}-${lower}`,
    name: `Campagne ${tag} ${key}`,
    sessionEpoch: tenant.sessionEpoch,
    users: { admin, member, reader, shared },
    role: { roleId: base.role.roleId, name: FIXED_LABELS.role },
    group: { groupId: base.group.groupId, name: FIXED_LABELS.group },
    confidentialite: { confidentialiteId: base.conf.confidentialiteId, label: FIXED_LABELS.confidentialite },
    documentType: { documentTypeId: ref.documentType.documentTypeId, label: FIXED_LABELS.documentType },
    secondDocumentType: { documentTypeId: ref.secondDocumentType.documentTypeId, label: FIXED_LABELS.secondDocumentType },
    plan: { planId: ref.plan.planId, label: FIXED_LABELS.plan },
    location: { locationId: ref.location.locationId, label: FIXED_LABELS.location },
    dossier: { dossierId: ref.dossier.dossierId, label: FIXED_LABELS.dossier },
    subDossier: { dossierId: ref.sub.dossierId, label: FIXED_LABELS.subDossier },
    fileType: { fileTypeId: ref.fileType.fileTypeId, extension: '.pdf' },
    docs,
    archives: {
      lendingMotiveId: rest.motive.lendingMotiveId,
      destructionModeId: rest.mode.destructionModeId,
      finalFateId: rest.fate.finalFateId,
      metaDataId: rest.meta.metaDataId,
      metaDataListItemId: rest.item.metaDataListItemId,
      lendingDocumentId: rest.lending.lendingDocumentId,
      lendingDetailId: rest.lending.details[0].lendingDocumentDetailId,
      lendingCommentId: rest.lending.comments[0].lendingDocumentCommentId,
      typeLifeCycleId: rest.typeLc.documentTypeLifeCycleId,
      documentLifeCycleId: rest.docLc.documentLifeCycleId,
    },
    audit: { dataChangeAuditId: Number(rest.dca.dataChangeAuditId), navigationAuditId: Number(rest.nav.auditId) },
    emailSetting: { emailTemplateSettingId: rest.email.emailTemplateSettingId, orgName: FIXED_LABELS.orgName },
    searchTerm,
    marker,
    forbidden,
    store,
    vaultDir: join(archivesPath, String(tenantId)),
  };
}

/** Crée les deux tenants A et B, leurs utilisateurs, leurs données et leurs binaires (dossier temporaire). */
export async function seedWorld(prisma: PrismaService, archivesPath: string): Promise<CampaignWorld> {
  const tag = Date.now().toString(36);
  await ensureCatalogues(prisma);
  const shared = await createAccount(prisma, { login: `${tag}-shared@campagne.test`, firstName: 'Compte', lastName: 'partagé', verified: true });
  const ctx: SeedContext = { prisma, tag, archivesPath, sharedAccountId: shared.accountId, sharedAccountEpoch: shared.sessionEpoch };
  const A = await seedTenant(ctx, 'A');
  const B = await seedTenant(ctx, 'B');
  const accountIds = [
    shared.accountId,
    ...[A, B].flatMap((w) => [w.users.admin.accountId, w.users.member.accountId, w.users.reader.accountId]),
  ];
  return { tag, archivesPath, A, B, sharedAccountId: shared.accountId, accountIds, tenantIds: [A.tenantId, B.tenantId] };
}

const lowerFirst = (s: string): string => s.charAt(0).toLowerCase() + s.slice(1);

/**
 * Supprime tout ce qui porte l'identifiant des deux tenants (toutes les tables « tenant »), puis
 * les comptes et les tenants de la campagne. Les contrôles de clé étrangère et les déclencheurs
 * sont suspendus pour la durée de la transaction (`session_replication_role`, base jetable
 * uniquement : superutilisateur requis).
 */
export async function destroyWorld(prisma: PrismaService, world: CampaignWorld | undefined): Promise<void> {
  if (!world) return;
  const models = listModelClassification()
    .filter((m) => m.kind === 'tenant')
    .map((m) => lowerFirst(m.name));
  await runAsPlatform(async () => {
    await prisma.$transaction(
      async (tx) => {
        await tx.$executeRawUnsafe('SET LOCAL session_replication_role = replica');
        const client = tx as unknown as Record<string, { deleteMany(args: unknown): Promise<unknown> } | undefined>;
        for (const model of models) {
          const delegate = client[model];
          if (delegate) await delegate.deleteMany({ where: { tenantId: { in: world.tenantIds } } });
        }
        await tx.account.deleteMany({ where: { accountId: { in: world.accountIds } } });
        await tx.tenant.deleteMany({ where: { tenantId: { in: world.tenantIds } } });
      },
      { timeout: 120_000, maxWait: 30_000 },
    );
  }, unscoped);
}

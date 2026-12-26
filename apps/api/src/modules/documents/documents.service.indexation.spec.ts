import { ForbiddenException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import type { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from './documents.service';

jest.mock('@archivage/db', () => ({
  ...jest.requireActual('@archivage/db'),
  // Pas de contexte tenant ici : la requête de verrou est elle-même simulée.
  sqlTenantFilter: () => 'TRUE',
}));

/**
 * `PATCH /documents/:id/indexation` (`DocumentsService.indexDocument`) : `canAccess` AVANT le
 * niveau effectif. Il faut pouvoir ouvrir la pièce (confidentialité, droits et refus explicites)
 * PUIS tenir le niveau « Modification ».
 *
 * Base en mémoire : `canAccess` et `getEffectivePermissionLevel` tournent pour de vrai sur ces
 * lignes (les filtres Prisma utilisés — égalité, `in`, `gte`, `lte`, `OR`, `AND` — sont évalués).
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

/** Évalue un `where` Prisma simple (ceux de `DocumentsService`) sur une ligne. */
function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    const value = row[key] ?? null;
    if (cond === null) return value === null;
    if (typeof cond === 'object' && !(cond instanceof Date)) {
      const c = cond as { in?: unknown[]; notIn?: unknown[]; gte?: number | Date; lte?: number | Date };
      if (c.in && !c.in.includes(value)) return false;
      if (c.notIn && c.notIn.includes(value)) return false;
      if (c.gte !== undefined && (value === null || (value as number) < (c.gte as number))) return false;
      if (c.lte !== undefined && (value === null || (value as number) > (c.lte as number))) return false;
      return true;
    }
    return value === cond;
  });
}

interface Fixture {
  documents: Row[];
  userGroups: Array<{ userGroupId: number; userId: number; groupId: number }>;
  docPermissions: Row[];
  typePermissions: Row[];
  /** confidentialiteId -> rang requis */
  confidentialites: Record<number, number>;
  /** userId -> compte (rôle, rang d'habilitation) */
  users: Record<number, { roleId: number | null; rank: number | null }>;
}

function build(f: Fixture) {
  const count = (rows: Row[]) => jest.fn(async ({ where }: { where: Where }) => rows.filter((r) => matches(r, where)).length);
  const findMany = (rows: Row[]) => jest.fn(async ({ where }: { where: Where }) => rows.filter((r) => matches(r, where)));
  const findDocument = jest.fn(async ({ where }: { where: { documentId: number } }) =>
    f.documents.find((d) => d.documentId === where.documentId) ?? null,
  );
  const tx = {
    $queryRaw: jest.fn(async () => []),
    document: { findUnique: findDocument, update: jest.fn(async ({ where }: { where: { documentId: number } }) => ({ documentId: where.documentId, isArchived: true })) },
    documentVersion: { updateMany: jest.fn(async () => ({ count: 1 })) },
    metaDataDocumentType: { findMany: jest.fn(async () => []) },
    documentMetadataValue: { deleteMany: jest.fn(async () => ({ count: 0 })) },
    metaDataListItem: { findUnique: jest.fn(async () => null) },
  };
  const prisma = {
    document: { findUnique: findDocument },
    appUserGroup: {
      findMany: findMany(f.userGroups as unknown as Row[]),
      count: count(f.userGroups as unknown as Row[]),
      findUnique: jest.fn(async ({ where }: { where: { userGroupId: number } }) =>
        f.userGroups.find((g) => g.userGroupId === where.userGroupId) ?? null,
      ),
    },
    documentPermission: { count: count(f.docPermissions), findMany: findMany(f.docPermissions) },
    documentTypePermission: { count: count(f.typePermissions), findMany: findMany(f.typePermissions) },
    confidentialite: {
      findUnique: jest.fn(async ({ where }: { where: { confidentialiteId: number } }) =>
        where.confidentialiteId in f.confidentialites ? { rank: f.confidentialites[where.confidentialiteId] } : null,
      ),
    },
    appUser: {
      findUnique: jest.fn(async ({ where }: { where: { userId: number } }) => {
        const u = f.users[where.userId];
        if (!u) return null;
        return { roleId: u.roleId, confidentialite: u.rank == null ? null : { rank: u.rank } };
      }),
    },
    $transaction: jest.fn(async (fn: (t: typeof tx) => Promise<unknown>) => fn(tx)),
  };
  const audit = { dataChange: jest.fn(async () => undefined) };
  const service = new DocumentsService(
    prisma as unknown as PrismaService,
    audit as unknown as AuditService,
    {} as ConfigService,
  );
  return { service, prisma, tx, audit };
}

const SECRET_CONF = 9; // confidentialité « Secret », rang 3
const TYPE = 4;
const ROLE_ARCHIVISTE = 50;

/** L'opérateur d'acquisition (créateur du lot) et un archiviste qui tient son droit du TYPE. */
const OPERATOR: AuthUser = { userId: 1, username: 'operateur', isAdmin: false, userGroupId: 11 };
const ARCHIVIST: AuthUser = { userId: 2, username: 'archiviste', isAdmin: false, userGroupId: 22 };

/**
 * Pièce telle que la crée l'acquisition (`apps/worker/src/processors/ingestion.ts`) : non archivée,
 * `created_by` = compte-groupe du lot, droit Consultation (2) posé pour ce créateur
 * (`grantConsultation`), confidentialité du lot ou du type.
 */
function acquisitionFixture(overrides: Partial<Fixture> = {}): Fixture {
  return {
    documents: [
      { documentId: 100, confidentialiteId: SECRET_CONF, createdBy: 11, documentTypeId: TYPE, isArchived: false },
    ],
    userGroups: [
      { userGroupId: 11, userId: 1, groupId: 101 },
      { userGroupId: 22, userId: 2, groupId: 102 },
    ],
    docPermissions: [{ documentId: 100, userGroupId: 11, groupId: null, permissionLevelId: 2 }],
    // L'archiviste tient « Modification » (3) sur le TYPE par son rôle.
    typePermissions: [{ documentTypeId: TYPE, userGroupId: null, roleId: ROLE_ARCHIVISTE, permissionLevelId: 3 }],
    confidentialites: { [SECRET_CONF]: 3 },
    users: {
      1: { roleId: null, rank: 1 }, // opérateur sous-habilité : seul le passe-droit du créateur joue
      2: { roleId: ROLE_ARCHIVISTE, rank: 1 }, // archiviste habilité « 1 » seulement
    },
    ...overrides,
  };
}

describe('DocumentsService.indexDocument : canAccess avant le niveau effectif', () => {
  it('droit par type >= 3 mais sous-habilité en confidentialité => 404, rien n’est écrit', async () => {
    const { service, tx, audit } = build(acquisitionFixture());
    // Les deux axes sont indépendants : niveau suffisant, ouverture refusée.
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(3);
    await expect(service.canAccess(100, ARCHIVIST)).resolves.toBe(false);

    const err = await service.indexDocument(100, { validate: true }, ARCHIVIST).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe('Document introuvable');
    expect(tx.document.update).not.toHaveBeenCalled();
    expect(audit.dataChange).not.toHaveBeenCalled();
  });

  it('refus explicite (Denied) en vigueur malgré un droit par type >= 3 => 404', async () => {
    const f = acquisitionFixture({
      documents: [{ documentId: 100, confidentialiteId: null, createdBy: 11, documentTypeId: TYPE }],
      docPermissions: [
        { documentId: 100, userGroupId: 11, groupId: null, permissionLevelId: 2 },
        { documentId: 100, userGroupId: 22, groupId: null, permissionLevelId: 1 },
      ],
    });
    const { service, tx } = build(f);
    await expect(service.indexDocument(100, { label: 'Autre' }, ARCHIVIST)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(tx.document.update).not.toHaveBeenCalled();
  });

  it('contrôle qualité de l’acquisition : l’opérateur créateur, même sous-habilité, indexe et valide', async () => {
    const { service, tx, audit } = build(acquisitionFixture());
    await expect(service.canAccess(100, OPERATOR)).resolves.toBe(true);
    await expect(service.indexDocument(100, { validate: true }, OPERATOR)).resolves.toEqual({
      documentId: 100,
      isArchived: true,
    });
    expect(tx.document.update).toHaveBeenCalledTimes(1);
    expect(tx.documentVersion.updateMany).toHaveBeenCalledTimes(1);
    expect(audit.dataChange).toHaveBeenCalledWith(
      expect.objectContaining({ objectRef: 'document:100', newValue: 'indexed+validated' }),
    );
  });

  it('archiviste habilité (rang suffisant) avec droit par type >= 3 : indexation acceptée', async () => {
    const f = acquisitionFixture();
    f.users[2] = { roleId: ROLE_ARCHIVISTE, rank: 3 };
    const { service, tx } = build(f);
    await expect(service.indexDocument(100, { label: 'Facture' }, ARCHIVIST)).resolves.toBeDefined();
    expect(tx.document.update).toHaveBeenCalledTimes(1);
  });

  it('visible mais Consultation seule => 403 inchangé (après canAccess)', async () => {
    const f = acquisitionFixture({
      documents: [{ documentId: 100, confidentialiteId: null, createdBy: 11, documentTypeId: TYPE }],
      docPermissions: [
        { documentId: 100, userGroupId: 11, groupId: null, permissionLevelId: 2 },
        { documentId: 100, userGroupId: 22, groupId: null, permissionLevelId: 2 },
      ],
      typePermissions: [],
    });
    const { service, tx } = build(f);
    const err = await service.indexDocument(100, { label: 'Autre' }, ARCHIVIST).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ForbiddenException);
    expect((err as ForbiddenException).message).toBe('Modification non autorisée sur ce document');
    expect(tx.document.update).not.toHaveBeenCalled();
  });

  it('document inconnu => 404', async () => {
    const { service } = build(acquisitionFixture());
    await expect(service.indexDocument(999, { validate: true }, OPERATOR)).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('ordre : canAccess est consulté AVANT le niveau effectif', async () => {
    const { service } = build(acquisitionFixture());
    const access = jest.spyOn(service, 'canAccess').mockResolvedValue(false);
    const level = jest.spyOn(service, 'getEffectivePermissionLevel');
    await expect(service.indexDocument(100, { validate: true }, ARCHIVIST)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(access).toHaveBeenCalledWith(100, ARCHIVIST);
    expect(level).not.toHaveBeenCalled();
  });

  it('administrateur : passe-droit inchangé', async () => {
    const { service, tx } = build(acquisitionFixture());
    const admin: AuthUser = { userId: 3, username: 'admin', isAdmin: true, userGroupId: 33 };
    await expect(service.indexDocument(100, { validate: true }, admin)).resolves.toBeDefined();
    expect(tx.document.update).toHaveBeenCalledTimes(1);
  });
});

/** Les deux autres routes `:id…` dont la garde d'ouverture vit dans le service (voir `documents.controller.spec.ts`). */
describe('DocumentsService : ouverture appliquée par le service', () => {
  it.each([
    ['getDetail', (s: DocumentsService) => s.getDetail(100, ARCHIVIST)],
    ['getFileForDownload', (s: DocumentsService) => s.getFileForDownload(100, 1, ARCHIVIST)],
  ])('%s : document non ouvrable => 404 « Document introuvable »', async (_name, call) => {
    const { service } = build(acquisitionFixture());
    const err = await call(service).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(NotFoundException);
    expect((err as NotFoundException).message).toBe('Document introuvable');
  });
});

describe('DocumentsService.getEffectivePermissionLevel : période de validité des droits', () => {
  const DAY = 86_400_000;
  const past = () => new Date(Date.now() - 2 * DAY);
  const yesterday = () => new Date(Date.now() - DAY);
  const tomorrow = () => new Date(Date.now() + DAY);

  /** Pièce d'un autre : l'archiviste ne tient que le droit posé par la fixture. */
  const fixture = (grants: { doc?: Row; type?: Row }) =>
    acquisitionFixture({
      documents: [
        { documentId: 100, confidentialiteId: null, createdBy: 11, documentTypeId: TYPE, isArchived: false },
      ],
      docPermissions: grants.doc
        ? [{ documentId: 100, userGroupId: 22, groupId: null, permissionLevelId: 3, ...grants.doc }]
        : [],
      typePermissions: grants.type
        ? [{ documentTypeId: TYPE, userGroupId: null, roleId: ROLE_ARCHIVISTE, permissionLevelId: 3, ...grants.type }]
        : [],
    });

  it.each(['doc', 'type'] as const)('droit (%s) en cours de validité : compté', async (kind) => {
    const { service } = build(fixture({ [kind]: { startDate: past(), endDate: tomorrow() } }));
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(3);
  });

  it.each(['doc', 'type'] as const)('droit (%s) échu : non compté', async (kind) => {
    const { service } = build(fixture({ [kind]: { startDate: past(), endDate: yesterday() } }));
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(2);
  });

  it.each(['doc', 'type'] as const)('droit (%s) à venir : non compté', async (kind) => {
    const { service } = build(fixture({ [kind]: { startDate: tomorrow(), endDate: null } }));
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(2);
  });

  it('indexation : permise avec un droit en vigueur, refusée (403) quand le droit d’écriture est échu', async () => {
    const valid = build(fixture({ doc: { startDate: null, endDate: tomorrow() } }));
    await expect(valid.service.indexDocument(100, { label: 'x' }, ARCHIVIST)).resolves.toBeDefined();

    // Consultation encore en vigueur (la pièce s'ouvre), Modification échue.
    const f = fixture({ doc: { startDate: past(), endDate: yesterday() } });
    f.docPermissions.push({ documentId: 100, userGroupId: 22, groupId: null, permissionLevelId: 2 });
    const { service, tx } = build(f);
    await expect(service.indexDocument(100, { label: 'x' }, ARCHIVIST)).rejects.toBeInstanceOf(ForbiddenException);
    expect(tx.document.update).not.toHaveBeenCalled();
  });
});

describe('DocumentsService.getEffectivePermissionLevel : droits de la personne', () => {
  const DAY = 86_400_000;
  /** La personne porte deux comptes-groupes ; le jeton ne désigne que le premier (22). */
  const fixture = (grants: Partial<Fixture>) =>
    acquisitionFixture({
      documents: [{ documentId: 100, confidentialiteId: null, createdBy: 11, documentTypeId: TYPE, isArchived: false }],
      userGroups: [
        { userGroupId: 11, userId: 1, groupId: 101 },
        { userGroupId: 22, userId: 2, groupId: 102 },
        { userGroupId: 23, userId: 2, groupId: 103 },
      ],
      docPermissions: [],
      typePermissions: [],
      ...grants,
    });

  it.each([
    ['compte-groupe, sur le document', { docPermissions: [{ documentId: 100, userGroupId: 23, groupId: null, permissionLevelId: 3 }] }],
    ['profil, sur le document', { docPermissions: [{ documentId: 100, userGroupId: null, groupId: 103, permissionLevelId: 3 }] }],
    ['compte-groupe, sur le type', { typePermissions: [{ documentTypeId: TYPE, userGroupId: 23, roleId: null, permissionLevelId: 3 }] }],
  ])('droit porté par le second groupe (%s) : compté, indexation permise', async (_name, grants) => {
    const { service } = build(fixture(grants));
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(3);
    await expect(service.indexDocument(100, { label: 'x' }, ARCHIVIST)).resolves.toBeDefined();
  });

  it('droit échu du second groupe : non compté', async () => {
    const { service } = build(
      fixture({
        docPermissions: [
          { documentId: 100, userGroupId: 23, groupId: null, permissionLevelId: 3, endDate: new Date(Date.now() - DAY) },
        ],
      }),
    );
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(2);
  });

  it('aucun droit : aucun niveau au-delà de la consultation, écriture refusée', async () => {
    const { service, tx } = build(
      fixture({ docPermissions: [{ documentId: 100, userGroupId: 11, groupId: null, permissionLevelId: 5 }] }),
    );
    await expect(service.getEffectivePermissionLevel(100, ARCHIVIST)).resolves.toBe(2);
    await expect(service.indexDocument(100, { label: 'x' }, ARCHIVIST)).rejects.toBeInstanceOf(NotFoundException);
    expect(tx.document.update).not.toHaveBeenCalled();
  });
});

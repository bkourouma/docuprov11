import type { AuthUser } from '../../auth/auth.types';

/**
 * Doublure Prisma limitée aux lectures de `DocumentsService.canAccess`, pour exercer la règle
 * réelle. Documents : 1 sans restriction, 2 confidentiel, 3 réservé par droit sur le type ; tous
 * déposés par le compte-groupe 10 (utilisateur 1), qui reçoit la consultation comme à l'ingestion.
 */
const DOCUMENTS = [
  { documentId: 1, confidentialiteId: null, createdBy: 10, documentTypeId: 100 },
  { documentId: 2, confidentialiteId: 7, createdBy: 10, documentTypeId: 100 },
  { documentId: 3, confidentialiteId: null, createdBy: 10, documentTypeId: 200 },
];
const DOCUMENT_GRANTS = [2, 3].map((documentId) => ({ documentId, userGroupId: 10 }));
const TYPE_GRANTS = [{ documentTypeId: 200, userGroupId: 30 }];
const GROUPS = [
  { userId: 1, userGroupId: 10, groupId: 1 },
  { userId: 2, userGroupId: 20, groupId: 2 },
  { userId: 3, userGroupId: 30, groupId: 3 },
];
/** Habilitation par utilisateur ; le niveau exigé par la confidentialité 7 est 5. */
const RANKS: Record<number, number> = { 1: 1, 2: 1, 3: 1 };

export const DOCUMENT_IDS = DOCUMENTS.map((d) => d.documentId);

const actor = (userId: number, extra: Partial<AuthUser> = {}): AuthUser => ({
  userId,
  username: `u${userId}`,
  isAdmin: false,
  userGroupId: userId * 10,
  ...extra,
});

export const ACTORS = {
  creator: actor(1),
  admin: actor(9, { isAdmin: true }),
  scanAgent: actor(9, { isScanAgent: true, userGroupId: null }),
  /** Aucun droit sur les documents restreints. */
  stranger: actor(2),
  /** Droit sur le type du document 3, habilitation insuffisante pour le document 2. */
  typeGrantee: actor(3),
};

type Where = {
  documentId?: number;
  documentTypeId?: number;
  permissionLevelId: number | { gte: number };
  OR?: Array<{ userGroupId?: { in: number[] } }>;
};

function countGrants(
  rows: Array<{ documentId?: number; documentTypeId?: number; userGroupId: number }>,
  where: Where,
): number {
  if (where.permissionLevelId === 1) return 0; // aucun refus explicite dans ce jeu
  return rows.filter(
    (r) =>
      r.documentId === where.documentId &&
      r.documentTypeId === where.documentTypeId &&
      (!where.OR || where.OR.some((c) => c.userGroupId?.in.includes(r.userGroupId))),
  ).length;
}

export function accessPrismaFake() {
  return {
    document: {
      findUnique: async ({ where }: { where: { documentId: number } }) =>
        DOCUMENTS.find((d) => d.documentId === where.documentId) ?? null,
    },
    documentPermission: {
      count: async ({ where }: { where: Where }) => countGrants(DOCUMENT_GRANTS, where),
    },
    documentTypePermission: {
      count: async ({ where }: { where: Where }) => countGrants(TYPE_GRANTS, where),
    },
    appUserGroup: {
      count: async ({ where }: { where: { userGroupId: number; userId: number } }) =>
        GROUPS.filter((g) => g.userGroupId === where.userGroupId && g.userId === where.userId)
          .length,
      findMany: async ({ where }: { where: { userId: number } }) =>
        GROUPS.filter((g) => g.userId === where.userId),
    },
    confidentialite: { findUnique: async () => ({ rank: 5 }) },
    appUser: {
      findUnique: async ({ where }: { where: { userId: number } }) => ({
        roleId: null,
        confidentialite: { rank: RANKS[where.userId] ?? 0 },
      }),
    },
  };
}

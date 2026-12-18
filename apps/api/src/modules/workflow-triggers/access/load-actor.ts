import { requireTenantContext } from '@archivage/db';
import type { AuthUser } from '../../auth/auth.types';
import type { PrismaService } from '../../prisma/prisma.service';
import type { SubjectActor } from '../../workflows/extension/subject-access';

/** Acteur reconstruit depuis la base (jamais depuis l'appelant). */
export interface LoadedActor {
  authUser: AuthUser;
  /** Rôle de l'utilisateur, null s'il n'en a pas ou si le rôle est INACTIF. */
  activeRoleId: number | null;
}

/** Identifiant d'objet : entier décimal strictement positif de 1 à 9 chiffres (sinon null). */
export function parseSubjectId(subjectId: string): number | null {
  if (typeof subjectId !== 'string' || !/^\d{1,9}$/.test(subjectId)) return null;
  const n = Number(subjectId);
  return n > 0 ? n : null;
}

/**
 * Charge l'acteur depuis la base, DANS le tenant courant : le compte-groupe puis l'utilisateur sont relus par deux
 * requêtes cloisonnées (jamais atteints par une relation à partir d'un identifiant non vérifié). Renvoie null
 * (refus) si le compte-groupe ou l'utilisateur n'existe pas dans ce tenant, si le compte est désactivé, ou si un
 * `userId` fourni diffère de celui de la base. Hors contexte tenant : refus par exception.
 */
export async function loadActor(prisma: PrismaService, actor: SubjectActor): Promise<LoadedActor | null> {
  requireTenantContext();
  if (!Number.isInteger(actor?.userGroupId) || actor.userGroupId <= 0) return null;
  const group = await prisma.appUserGroup.findUnique({
    where: { userGroupId: actor.userGroupId },
    select: { userId: true },
  });
  if (!group) return null;
  const user = await prisma.appUser.findUnique({
    where: { userId: group.userId },
    select: {
      userId: true,
      username: true,
      isAdmin: true,
      isDisabled: true,
      roleId: true,
      role: { select: { isActive: true } },
    },
  });
  if (!user || user.isDisabled) return null;
  if (actor.userId !== undefined && actor.userId !== user.userId) return null;
  return {
    authUser: {
      userId: user.userId,
      username: user.username,
      isAdmin: user.isAdmin,
      userGroupId: actor.userGroupId,
    },
    activeRoleId: user.roleId != null && user.role?.isActive ? user.roleId : null,
  };
}

/** Le compte-groupe existe dans le tenant courant et son compte n'est pas désactivé. */
export async function isUserGroupActive(prisma: PrismaService, userGroupId: number | null): Promise<boolean> {
  requireTenantContext();
  if (userGroupId == null) return false;
  const group = await prisma.appUserGroup.findUnique({ where: { userGroupId }, select: { userId: true } });
  if (!group) return false;
  const user = await prisma.appUser.findUnique({ where: { userId: group.userId }, select: { isDisabled: true } });
  return !!user && !user.isDisabled;
}

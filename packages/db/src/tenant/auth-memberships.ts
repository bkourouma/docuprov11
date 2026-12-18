// Helpers d'authentification : lecture des appartenances d'un compte dans tous ses tenants, et
// recopie de son identité sur ces appartenances. SEULE voie d'accès à `AppUser` hors d'un
// contexte tenant : l'exploitant n'a aucun accès général à ce modèle, et l'auth n'a besoin
// d'aucun `runAsPlatform({ unscoped: true })`.
//
// Chaque helper pose le contexte INTERNE de recherche d'authentification (`auth-lookup.ts`) ;
// l'extension y vérifie elle-même le modèle, l'opération, `where.accountId`, la sélection et les
// champs écrits. Réservé au module d'authentification : jamais dans un contrôleur métier.
//
// Le premier argument est le client étendu (`createPrismaClient`) ou le client `tx` d'une
// transaction interactive de ce client : `syncIdentityToMemberships(tx, …)` s'exécute alors dans
// la transaction, par exemple juste après l'écriture de `account`.
import type { Prisma } from '@prisma/client';

import { runInAuthLookupScope } from './context';
import type { ExtendedPrismaClient } from './extension';

/** Sélection FIXE d'une appartenance lue pour l'authentification. */
export const MEMBERSHIP_AUTH_SELECT = {
  userId: true,
  tenantId: true,
  accountId: true,
  isAdmin: true,
  isDisabled: true,
  sessionEpoch: true,
  lastLoginAt: true,
  userGroups: { select: { userGroupId: true, isDefault: true } },
  tenant: {
    select: {
      tenantId: true,
      name: true,
      slug: true,
      logoFileName: true,
      status: true,
      sessionEpoch: true,
    },
  },
} as const satisfies Prisma.AppUserSelect;

/** Appartenance (ligne `AppUser`) telle que lue pour l'authentification. */
export type MembershipAuthRow = Prisma.AppUserGetPayload<{ select: typeof MEMBERSHIP_AUTH_SELECT }>;

/** Champs d'identité recopiés du compte vers ses appartenances (copies de compatibilité). */
export interface MembershipIdentitySync {
  locale?: string;
  passwordHash?: string | null;
  mustChangePwd?: boolean;
}

/** Client accepté : client étendu, ou client `tx` d'une de ses transactions interactives. */
export type MembershipAuthClient = Pick<ExtendedPrismaClient, 'appUser'>;

/**
 * Appartenances du compte, tous tenants confondus, triées par `userId`. Par défaut, seules les
 * appartenances actives (`isDisabled: false`) ; l'état du tenant (`tenant.status`) est rendu
 * tel quel et reste à juger par l'appelant.
 */
export function readMembershipsForAuth(
  prisma: MembershipAuthClient,
  accountId: number,
  opts?: { includeDisabled?: boolean },
): Promise<MembershipAuthRow[]> {
  const where = opts?.includeDisabled === true ? { accountId } : { accountId, isDisabled: false };
  return runInAuthLookupScope(accountId, () =>
    prisma.appUser.findMany({ where, select: MEMBERSHIP_AUTH_SELECT, orderBy: { userId: 'asc' } }),
  ) as Promise<MembershipAuthRow[]>;
}

/**
 * L'appartenance `userId` si elle appartient au compte `accountId`, sinon `null` (y compris
 * quand `userId` appartient à un autre compte). Une appartenance désactivée est rendue :
 * `isDisabled` est à juger par l'appelant.
 */
export function readMembershipForAuth(
  prisma: MembershipAuthClient,
  accountId: number,
  userId: number,
): Promise<MembershipAuthRow | null> {
  return runInAuthLookupScope(accountId, () =>
    prisma.appUser.findFirst({ where: { accountId, userId }, select: MEMBERSHIP_AUTH_SELECT }),
  ) as Promise<MembershipAuthRow | null>;
}

/**
 * Recopie `locale`, `passwordHash` et `mustChangePwd` sur TOUTES les appartenances du compte
 * (`appUser.updateMany({ where: { accountId }, data })`). Seuls les champs fournis sont écrits ;
 * sans champ, rien n'est écrit (`{ count: 0 }`).
 */
export async function syncIdentityToMemberships(
  prisma: MembershipAuthClient,
  accountId: number,
  data: MembershipIdentitySync,
): Promise<{ count: number }> {
  const fields: MembershipIdentitySync = {};
  if (data.locale !== undefined) fields.locale = data.locale;
  if (data.passwordHash !== undefined) fields.passwordHash = data.passwordHash;
  if (data.mustChangePwd !== undefined) fields.mustChangePwd = data.mustChangePwd;
  if (Object.keys(fields).length === 0) return { count: 0 };
  return runInAuthLookupScope(accountId, () =>
    prisma.appUser.updateMany({ where: { accountId }, data: fields }),
  );
}

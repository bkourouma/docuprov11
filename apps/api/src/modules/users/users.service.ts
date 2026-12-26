import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { currentTenantId, type Prisma, runAsPlatform } from '@archivage/db';
import bcrypt from 'bcrypt';
import { normalizeLocale } from '../../i18n/config';
import { PasswordResetService } from '../account/password-reset.service';
import { AuditService } from '../audit/audit.service';
import { invalidateAuthCache } from '../auth/auth-cache';
import type { AuthUser } from '../auth/auth.types';
import { PrismaService } from '../prisma/prisma.service';
import type { CreateUserDto, UpdateUserDto } from './users.dto';

/** Coût bcrypt des mots de passe écrits par l'application (même valeur que l'authentification). */
const BCRYPT_ROUNDS = 12;

/** Forme d'une adresse : un identifiant libre ne doit pas l'avoir (FR-023). */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

/**
 * Clé du verrou consultatif transactionnel qui sérialise, par tenant, toute opération pouvant
 * retirer un administrateur actif. Le déclencheur `app_user_keep_one_admin`
 * (prisma/sql/membership-admin-guard.sql) prend le MÊME verrou : `(hashtext(clé), tenant_id)`.
 */
const ADMIN_LOCK_KEY = 'app_user_admin';

/** Codes stables des refus (champ `errorCode` de la réponse, voir `AllExceptionsFilter`). */
export const USERS_ERROR = {
  IDENTIFIER_UNAVAILABLE: 'IDENTIFIER_UNAVAILABLE',
  IDENTIFIER_ADDRESS_FORM: 'IDENTIFIER_ADDRESS_FORM',
  LAST_ADMIN: 'LAST_ADMIN',
  SELF_ACTION_FORBIDDEN: 'SELF_ACTION_FORBIDDEN',
  ADMIN_REQUIRED: 'ADMIN_REQUIRED',
  IDENTITY_NOT_EDITABLE: 'IDENTITY_NOT_EDITABLE',
  TEMPORARY_PASSWORD_REQUIRED: 'TEMPORARY_PASSWORD_REQUIRED',
} as const;

/**
 * Réponse UNIQUE à tout conflit d'identifiant (FR-056) : l'identifiant de connexion est unique sur
 * toute la plateforme, et rien dans la réponse ne doit révéler si le conflit vient de ce tenant ou
 * d'un autre. Texte conservé tel quel (il est traduit par le catalogue de l'API).
 */
const IDENTIFIER_UNAVAILABLE = 'Cet identifiant est déjà utilisé';
const USER_NOT_FOUND = 'Utilisateur introuvable';
/** Même réponse que `TenantForeignKeyError` : référence absente, sans dire laquelle. */
const REFERENCE_NOT_FOUND = 'Élément introuvable';

const notFound = () => new NotFoundException(USER_NOT_FOUND);
const identifierUnavailable = () =>
  new ConflictException({ code: USERS_ERROR.IDENTIFIER_UNAVAILABLE, message: IDENTIFIER_UNAVAILABLE });
const identifierAddressForm = () =>
  new BadRequestException({
    code: USERS_ERROR.IDENTIFIER_ADDRESS_FORM,
    message: "Un identifiant libre ne peut pas avoir la forme d'une adresse e-mail.",
  });
const lastAdmin = () =>
  new ConflictException({
    code: USERS_ERROR.LAST_ADMIN,
    message: "L'organisation doit garder au moins un administrateur actif.",
  });
const selfAction = () =>
  new ForbiddenException({
    code: USERS_ERROR.SELF_ACTION_FORBIDDEN,
    message:
      "Vous ne pouvez pas vous désactiver, vous supprimer ni retirer votre propre qualité d'administrateur.",
  });
const adminRequired = () =>
  new ForbiddenException({
    code: USERS_ERROR.ADMIN_REQUIRED,
    message: "Seul un administrateur peut agir sur un administrateur ou attribuer cette qualité.",
  });
/** Même code que ci-dessus : le refus est de même nature, seul le texte précise le motif. */
const systemRoleAdminRequired = () =>
  new ForbiddenException({
    code: USERS_ERROR.ADMIN_REQUIRED,
    message: 'Seul un administrateur peut attribuer le rôle système.',
  });
const identityNotEditable = () =>
  new ForbiddenException({
    code: USERS_ERROR.IDENTITY_NOT_EDITABLE,
    message: "L'identité de ce compte ne peut pas être modifiée ici.",
  });
const temporaryPasswordRequired = () =>
  new BadRequestException({
    code: USERS_ERROR.TEMPORARY_PASSWORD_REQUIRED,
    message: 'Saisissez un mot de passe provisoire pour ce compte.',
  });

/** Violation d'unicité Prisma (identifiant déjà pris, dans ce tenant ou ailleurs sur la plateforme). */
function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

/**
 * Violation de clé étrangère (le compte garde une appartenance ailleurs, ou des données sont liées
 * à l'appartenance). Selon la forme de la contrainte, Prisma la remonte en `P2003` ou en erreur
 * inconnue portant le code PostgreSQL `23001` (restrict_violation) / `23503`
 * (foreign_key_violation) dans son message.
 */
function isForeignKeyViolation(error: unknown): boolean {
  const e = error as { code?: string; message?: string } | null;
  if (e?.code === 'P2003') return true;
  return /code: "(23001|23503)"/.test(e?.message ?? '');
}

/** Ligne à écrire disparue entre sa relecture et l'écriture. */
function isRecordNotFound(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2025';
}

/** Refus du déclencheur `app_user_keep_one_admin` (repère stable dans son message). */
function isLastAdminViolation(error: unknown): boolean {
  return /app_user_last_admin/.test((error as { message?: string } | null)?.message ?? '');
}

/** Erreurs d'écriture traduites en réponses stables ; les refus HTTP passent tels quels. */
function mapWriteError(error: unknown): unknown {
  if (error instanceof HttpException) return error;
  if (isUniqueViolation(error)) return identifierUnavailable();
  if (isLastAdminViolation(error)) return lastAdmin();
  // Suppression simultanée du collaborateur, ou d'une référence déjà contrôlée (rôle, niveau, profil).
  if (isRecordNotFound(error)) return notFound();
  if (isForeignKeyViolation(error)) return new NotFoundException(REFERENCE_NOT_FOUND);
  return error;
}

type Tx = Prisma.TransactionClient;

/** Acteur d'une opération : l'appartenance connectée (jeton de tenant). */
export type UsersActor = Pick<AuthUser, 'userId' | 'isAdmin' | 'userGroupId' | 'username' | 'fullName'>;

/** Appartenance visée, telle que relue dans le tenant courant avant toute décision. */
const TARGET_SELECT = {
  userId: true,
  accountId: true,
  username: true,
  firstName: true,
  lastName: true,
  email: true,
  isAdmin: true,
  isDisabled: true,
  roleId: true,
  role: { select: { isActive: true, isSystem: true } },
  confidentialiteId: true,
} as const satisfies Prisma.AppUserSelect;

type Target = Prisma.AppUserGetPayload<{ select: typeof TARGET_SELECT }>;

const RESULT_SELECT = {
  userId: true,
  username: true,
  isDisabled: true,
  isAdmin: true,
  roleId: true,
  confidentialiteId: true,
} as const satisfies Prisma.AppUserSelect;

/**
 * Appartenance que seul un administrateur peut gérer : un administrateur, ou le titulaire du rôle
 * système actif, qui a tous les menus (même règle que `effectiveMenuKeys`).
 */
const isAdminManaged = (m: Pick<Target, 'isAdmin' | 'role'>): boolean =>
  m.isAdmin || (m.role?.isSystem === true && m.role.isActive);

const isActiveAdmin = (m: { isAdmin: boolean; isDisabled: boolean }) => m.isAdmin && !m.isDisabled;

/** Groupe effectif d'une appartenance, comme à l'émission du jeton (groupe par défaut, sinon le premier). */
function effectiveGroupId(groups: { userGroupId: number; isDefault: boolean }[]): number | null {
  return (groups.find((g) => g.isDefault) ?? groups[0])?.userGroupId ?? null;
}

/**
 * Gestion des collaborateurs d'un tenant (Story 4, FR-033 à FR-039, FR-053 à FR-056).
 *
 * Toutes les lectures et écritures d'appartenance passent par le client étendu, dans le contexte
 * du tenant de la requête : une appartenance d'un autre tenant est « introuvable », exactement
 * comme un identifiant inexistant. Le compte (identité, modèle plateforme) n'est lu ou écrit que
 * pour l'appartenance déjà relue dans ce tenant.
 */
@Injectable()
export class UsersService {
  private readonly logger = new Logger(UsersService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwordReset: PasswordResetService,
    private readonly audit: AuditService,
  ) {}

  // ── Liste ─────────────────────────────────────────────────────────────────────────────────

  /**
   * Collaborateurs du tenant (FR-039) : état, rôle, dernière connexion à CE tenant, nature de
   * l'identifiant. Rien d'un autre tenant, ni identifiant de compte ni empreinte. L'identité
   * (identifiant, nom, mot de passe à changer) est lue sur le compte, sa source de vérité.
   */
  async listUsers() {
    const rows = await this.prisma.appUser.findMany({
      select: {
        userId: true,
        username: true,
        firstName: true,
        lastName: true,
        fullName: true,
        email: true,
        isAdmin: true,
        isDisabled: true,
        mustChangePwd: true,
        createdAt: true,
        lastLoginAt: true,
        roleId: true,
        role: { select: { roleId: true, name: true, isSystem: true, isActive: true } },
        confidentialiteId: true,
        confidentialite: { select: { confidentialiteId: true, label: true, rank: true } },
        // Groupes de l'appartenance (un seul bloc de lecture : avis « aucun groupe affecté »).
        userGroups: { select: { groupId: true }, orderBy: { groupId: 'asc' } },
        account: {
          select: {
            login: true,
            email: true,
            firstName: true,
            lastName: true,
            fullName: true,
            mustChangePwd: true,
          },
        },
      },
      orderBy: { username: 'asc' },
    });
    return rows.map(({ account, userGroups, ...m }) => ({
      ...m,
      groupIds: (userGroups ?? []).map((g) => g.groupId),
      username: account?.login ?? m.username,
      firstName: account?.firstName ?? m.firstName,
      lastName: account?.lastName ?? m.lastName,
      fullName: account?.fullName ?? m.fullName,
      email: account?.email ?? m.email,
      mustChangePwd: account?.mustChangePwd ?? m.mustChangePwd,
      state: m.isDisabled ? ('disabled' as const) : ('active' as const),
      identifierKind: account?.email ? ('address' as const) : ('identifier' as const),
    }));
  }

  // ── Création directe (FR-033) ─────────────────────────────────────────────────────────────

  /**
   * Crée un compte à identifiant libre et son appartenance à ce tenant, avec un mot de passe
   * provisoire à changer à la première connexion. L'adresse fournie est une adresse de CONTACT,
   * jamais prouvée ni utilisée pour rattacher un compte existant (FR-054).
   */
  async createUser(actor: UsersActor, input: CreateUserDto) {
    const username = input.username.trim();
    if (ADDRESS_FORM.test(username)) throw identifierAddressForm();
    if (input.isAdmin === true && !actor.isAdmin) throw adminRequired();

    // Empreinte calculée AVANT tout contrôle de disponibilité : un identifiant libre et un
    // identifiant pris ont des temps de réponse comparables.
    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
    const { systemRole } = await this.assertReferences({
      roleId: input.roleId,
      confidentialiteId: input.confidentialiteId,
      groupId: input.groupId,
    });
    if (systemRole && !actor.isAdmin) throw systemRoleAdminRequired();

    const dup = await this.prisma.appUser.findFirst({ where: { username }, select: { userId: true } });
    if (dup) throw identifierUnavailable();

    const email = input.email ?? null;
    let user: { userId: number; username: string };
    try {
      user = await this.prisma.$transaction(async (tx) => {
        // Le compte et l'appartenance naissent ensemble (jamais l'un sans l'autre). L'unicité de
        // `account.login` sur la plateforme donne la même réponse qu'un conflit local.
        const account = await runAsPlatform(() =>
          tx.account.create({
            data: {
              login: username,
              contactEmail: email,
              passwordHash,
              firstName: input.firstName,
              lastName: input.lastName,
              mustChangePwd: true,
            },
            select: { accountId: true },
          }),
        );
        const created = await tx.appUser.create({
          data: {
            accountId: account.accountId,
            username,
            firstName: input.firstName,
            lastName: input.lastName,
            fullName: `${input.firstName} ${input.lastName}`,
            email,
            passwordHash,
            isAdmin: input.isAdmin ?? false,
            roleId: input.roleId ?? null,
            confidentialiteId: input.confidentialiteId ?? null,
            mustChangePwd: true,
          },
          select: { userId: true, username: true },
        });
        if (input.groupId != null) {
          await tx.appUserGroup.create({
            data: { userId: created.userId, groupId: input.groupId, isDefault: true },
          });
        }
        return created;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
    await this.record(actor, user.userId, input.isAdmin ? 'created:admin' : 'created');
    return { userId: user.userId, username: user.username };
  }

  // ── Mise à jour ───────────────────────────────────────────────────────────────────────────

  /**
   * Mise à jour d'une appartenance. Une valeur égale à l'actuelle n'est pas un changement.
   *  - Rôle, habilitation : effet immédiat (les menus sont relus en base à chaque requête). Passer
   *    au rôle système exige d'être administrateur.
   *  - `isAdmin`, `isDisabled` : mêmes contrôles que la désactivation (dernier administrateur,
   *    soi-même) ; un changement ferme les sessions de CETTE appartenance (le jeton porte la
   *    qualité d'administrateur).
   *  - Identité (identifiant, nom, adresse de contact, mot de passe provisoire) : seulement pour
   *    un compte à identifiant libre, non exploitant, propre à ce tenant (FR-053), contrôlé dans
   *    la transaction qui écrit.
   */
  async updateUser(actor: UsersActor, userId: number, input: UpdateUserDto) {
    const { systemRole } = await this.assertReferences({
      roleId: input.roleId,
      confidentialiteId: input.confidentialiteId,
    });
    // Calcul coûteux hors transaction : aucun verrou n'est tenu pendant bcrypt.
    const passwordHash = input.password ? await bcrypt.hash(input.password, BCRYPT_ROUNDS) : undefined;
    const mayRemoveAdmin = input.isAdmin === false || input.isDisabled === true;

    let outcome: {
      before: Target;
      after: Prisma.AppUserGetPayload<{ select: typeof RESULT_SELECT }>;
      changed: boolean;
      adminChange: boolean;
      disabledChange: boolean;
      roleChange: boolean;
      identityChange: boolean;
    };
    try {
      outcome = await this.prisma.$transaction(async (tx) => {
        if (mayRemoveAdmin) await this.lockTenantAdmins(tx);
        const target = await tx.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
        if (!target) throw notFound();

        const adminChange = input.isAdmin !== undefined && input.isAdmin !== target.isAdmin;
        const disabledChange = input.isDisabled !== undefined && input.isDisabled !== target.isDisabled;
        const roleChange = input.roleId !== undefined && input.roleId !== target.roleId;
        const confChange =
          input.confidentialiteId !== undefined && input.confidentialiteId !== target.confidentialiteId;
        const trimmed = input.username?.trim();
        const username = trimmed !== undefined && trimmed !== target.username ? trimmed : undefined;
        const renaming = username !== undefined;
        const firstChange = input.firstName !== undefined && input.firstName !== target.firstName;
        const lastChange = input.lastName !== undefined && input.lastName !== target.lastName;
        const emailChange = input.email !== undefined && (input.email ?? null) !== target.email;
        const identityChange =
          renaming || firstChange || lastChange || emailChange || passwordHash !== undefined;

        this.assertActorMayAct(actor, target, adminChange);
        if (roleChange && systemRole && !actor.isAdmin) throw systemRoleAdminRequired();
        if (
          target.userId === actor.userId &&
          ((disabledChange && input.isDisabled === true) || (adminChange && input.isAdmin === false))
        ) {
          throw selfAction();
        }
        const willBeActiveAdmin =
          (input.isAdmin ?? target.isAdmin) && !(input.isDisabled ?? target.isDisabled);
        if (isActiveAdmin(target) && !willBeActiveAdmin) {
          await this.assertAnotherActiveAdmin(tx, target.userId);
        }

        if (identityChange) {
          if (username !== undefined && ADDRESS_FORM.test(username)) throw identifierAddressForm();
          await this.lockEditableIdentity(tx, target.accountId);
          if (username !== undefined) {
            const dup = await tx.appUser.findFirst({
              where: { username, userId: { not: userId } },
              select: { userId: true },
            });
            if (dup) throw identifierUnavailable();
          }
        }

        const firstName = firstChange ? input.firstName : undefined;
        const lastName = lastChange ? input.lastName : undefined;
        const data: Prisma.AppUserUncheckedUpdateInput = {
          ...(username !== undefined ? { username } : {}),
          ...(firstName !== undefined ? { firstName } : {}),
          ...(lastName !== undefined ? { lastName } : {}),
          ...(firstChange || lastChange
            ? { fullName: `${firstName ?? target.firstName} ${lastName ?? target.lastName}` }
            : {}),
          ...(emailChange ? { email: input.email ?? null } : {}),
          ...(passwordHash !== undefined ? { passwordHash, mustChangePwd: true } : {}),
          ...(disabledChange ? { isDisabled: input.isDisabled } : {}),
          ...(adminChange ? { isAdmin: input.isAdmin } : {}),
          ...(roleChange ? { roleId: input.roleId } : {}),
          ...(confChange ? { confidentialiteId: input.confidentialiteId } : {}),
          // Le jeton porte la qualité d'administrateur : un changement ferme les sessions de cette
          // appartenance (et d'elle seule), comme une désactivation.
          ...(adminChange || (disabledChange && input.isDisabled === true)
            ? { sessionEpoch: { increment: 1 } }
            : {}),
        };
        const changed = Object.keys(data).length > 0;
        const after = changed
          ? await tx.appUser.update({ where: { userId }, data, select: RESULT_SELECT })
          : {
              userId: target.userId,
              username: target.username,
              isDisabled: target.isDisabled,
              isAdmin: target.isAdmin,
              roleId: target.roleId,
              confidentialiteId: target.confidentialiteId,
            };

        if (identityChange) {
          // Source de vérité de l'identité : le compte, écrit dans la MÊME transaction.
          await runAsPlatform(() =>
            tx.account.update({
              where: { accountId: target.accountId },
              data: {
                ...(username !== undefined ? { login: username } : {}),
                ...(firstName !== undefined ? { firstName } : {}),
                ...(lastName !== undefined ? { lastName } : {}),
                ...(emailChange ? { contactEmail: input.email ?? null } : {}),
                ...(passwordHash !== undefined ? { passwordHash, mustChangePwd: true } : {}),
              },
              select: { accountId: true },
            }),
          );
        }
        return { before: target, after, changed, adminChange, disabledChange, roleChange, identityChange };
      });
    } catch (error) {
      throw mapWriteError(error);
    }

    if (outcome.changed) {
      invalidateAuthCache();
      const { before, after } = outcome;
      if (outcome.disabledChange) await this.record(actor, userId, after.isDisabled ? 'disabled' : 'enabled');
      if (outcome.adminChange) await this.record(actor, userId, after.isAdmin ? 'admin:granted' : 'admin:revoked');
      if (outcome.roleChange) {
        await this.record(actor, userId, `role:${after.roleId ?? 'none'}`, `role:${before.roleId ?? 'none'}`);
      }
      if (outcome.identityChange) await this.record(actor, userId, 'identity:updated');
    }
    return outcome.after;
  }

  /**
   * Affecte (ou retire, avec `null`) un niveau de confidentialité à plusieurs utilisateurs d'un
   * coup — écran « Confidentialité des utilisateurs ». Seules les appartenances du tenant courant
   * sont touchées (les autres identifiants sont ignorés) ; le niveau est relu dans ce tenant.
   * Changer le niveau d'un administrateur suit la règle commune (`assertActorMayAct`) : la demande
   * est alors refusée en entier, jamais appliquée à moitié.
   */
  async setConfidentialite(actor: UsersActor, userIds: number[], confidentialiteId: number | null) {
    await this.assertReferences({ confidentialiteId });
    let count: number;
    try {
      count = await this.prisma.$transaction(async (tx) => {
        if (!actor.isAdmin) {
          const targets = await tx.appUser.findMany({
            where: { userId: { in: userIds } },
            select: TARGET_SELECT,
          });
          for (const target of targets) {
            if (target.confidentialiteId !== confidentialiteId) this.assertActorMayAct(actor, target, false);
          }
        }
        const updated = await tx.appUser.updateMany({
          where: { userId: { in: userIds } },
          data: { confidentialiteId },
        });
        return updated.count;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
    if (count > 0) invalidateAuthCache();
    return { updated: count };
  }

  // ── Désactivation, réactivation, sessions (FR-034, FR-035, FR-038) ─────────────────────────

  /**
   * Désactive l'appartenance (ce tenant seulement) et ferme ses sessions : l'époque de session de
   * l'APPARTENANCE est incrémentée, jamais celle du compte (FR-053). Rien n'est supprimé.
   */
  async disableUser(actor: UsersActor, userId: number) {
    let changed: boolean;
    try {
      changed = await this.prisma.$transaction(async (tx) => {
        await this.lockTenantAdmins(tx);
        const target = await tx.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
        if (!target) throw notFound();
        this.assertActorMayAct(actor, target, false);
        if (target.userId === actor.userId) throw selfAction();
        if (target.isDisabled) return false;
        if (target.isAdmin) await this.assertAnotherActiveAdmin(tx, target.userId);
        await tx.appUser.update({
          where: { userId },
          data: { isDisabled: true, sessionEpoch: { increment: 1 } },
          select: { userId: true },
        });
        return true;
      });
    } catch (error) {
      throw mapWriteError(error);
    }
    invalidateAuthCache();
    if (changed) await this.record(actor, userId, 'disabled');
    return { userId, isDisabled: true };
  }

  /** Réactive l'appartenance : elle retrouve les mêmes droits (rien n'avait été supprimé). */
  async enableUser(actor: UsersActor, userId: number) {
    const target = await this.prisma.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
    if (!target) throw notFound();
    this.assertActorMayAct(actor, target, false);
    if (target.isDisabled) {
      await this.prisma.appUser
        .update({ where: { userId }, data: { isDisabled: false }, select: { userId: true } })
        .catch((error: unknown) => {
          throw mapWriteError(error);
        });
      invalidateAuthCache();
      await this.record(actor, userId, 'enabled');
    }
    return { userId, isDisabled: false };
  }

  /** Ferme toutes les sessions de l'appartenance dans CE tenant (les autres tenants du compte ne sont pas touchés). */
  async closeSessions(actor: UsersActor, userId: number) {
    const target = await this.prisma.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
    if (!target) throw notFound();
    this.assertActorMayAct(actor, target, false);
    await this.prisma.appUser
      .update({ where: { userId }, data: { sessionEpoch: { increment: 1 } }, select: { userId: true } })
      .catch((error: unknown) => {
        throw mapWriteError(error);
      });
    invalidateAuthCache();
    await this.record(actor, userId, 'sessions:closed');
    return { userId, sessionsClosed: true };
  }

  // ── Suppression ───────────────────────────────────────────────────────────────────────────

  /** Supprime l'appartenance (mêmes refus que la désactivation), puis le compte devenu orphelin. */
  async deleteUser(actor: UsersActor, userId: number) {
    let accountId: number;
    try {
      accountId = await this.prisma.$transaction(async (tx) => {
        await this.lockTenantAdmins(tx);
        const target = await tx.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
        if (!target) throw notFound();
        this.assertActorMayAct(actor, target, false);
        if (target.userId === actor.userId) throw selfAction();
        if (isActiveAdmin(target)) await this.assertAnotherActiveAdmin(tx, target.userId);
        await tx.appUser.delete({ where: { userId }, select: { userId: true } });
        return target.accountId;
      });
    } catch (error) {
      if (!(error instanceof HttpException) && isForeignKeyViolation(error)) {
        // Contrainte FK : l'utilisateur a des données liées (documents, lots, audits…).
        throw new BadRequestException(
          'Suppression impossible : des données (documents, lots…) sont liées à cet utilisateur.',
        );
      }
      throw mapWriteError(error);
    }
    invalidateAuthCache();
    await this.deleteOrphanAccount(accountId);
    await this.record(actor, userId, 'deleted');
    return { deleted: true };
  }

  /**
   * Supprime le compte SEULEMENT s'il n'a plus aucune appartenance (sinon la base refuse : clé
   * étrangère, on laisse le compte). Jamais un compte exploitant. Une recréation du même
   * identifiant ne trouve ainsi aucun login orphelin. Le nettoyage ne fait jamais échouer la
   * suppression de l'appartenance, déjà effective.
   */
  private async deleteOrphanAccount(accountId: number): Promise<void> {
    try {
      await runAsPlatform(() =>
        this.prisma.account.deleteMany({ where: { accountId, isOperator: false } }),
      );
    } catch (error) {
      if (!isForeignKeyViolation(error)) throw error;
    }
  }

  // ── Réinitialisation du mot de passe (FR-036, FR-053) ─────────────────────────────────────

  /**
   * Compte à adresse prouvée (seul cas possible d'un compte partagé entre tenants) : un lien part à
   * cette adresse, l'administrateur ne voit ni ne fixe aucun mot de passe. Compte à identifiant
   * libre : `newPassword` devient le mot de passe PROVISOIRE (à changer à la première connexion),
   * écrit sur le compte et sur la copie de l'appartenance dans une seule transaction. Les sessions
   * ne sont pas fermées.
   */
  async resetPassword(actor: UsersActor, userId: number, newPassword?: string) {
    const target = await this.prisma.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
    if (!target) throw notFound();
    this.assertActorMayAct(actor, target, false);
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId: target.accountId },
        select: { email: true, isOperator: true, locale: true },
      }),
    );
    if (!account) throw identityNotEditable();

    if (account.email !== null) {
      // Tenant lu AVANT d'entrer dans le contexte plateforme (qui n'en porte aucun).
      const tenantId = currentTenantId();
      const tenant = await runAsPlatform(() =>
        this.prisma.tenant.findUnique({
          where: { tenantId },
          select: { name: true, locale: true },
        }),
      );
      const { sent } = await this.passwordReset.sendLink({
        accountId: target.accountId,
        tenantName: tenant?.name ?? '',
        locale: normalizeLocale(tenant?.locale ?? account.locale),
      });
      await this.record(actor, userId, 'password_reset:link');
      return { reset: true, method: 'link' as const, sent };
    }

    if (account.isOperator) throw identityNotEditable();
    if (!newPassword) throw temporaryPasswordRequired();
    const passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    try {
      await this.prisma.$transaction(async (tx) => {
        // Recontrôle sous verrou du compte : toujours sans adresse prouvée et propre à ce tenant.
        await this.lockEditableIdentity(tx, target.accountId);
        await tx.appUser.update({
          where: { userId },
          data: { passwordHash, mustChangePwd: true },
          select: { userId: true },
        });
        await runAsPlatform(() =>
          tx.account.update({
            where: { accountId: target.accountId },
            data: { passwordHash, mustChangePwd: true },
            select: { accountId: true },
          }),
        );
      });
    } catch (error) {
      throw mapWriteError(error);
    }
    await this.record(actor, userId, 'password_reset:temporary');
    return { reset: true, method: 'temporary' as const };
  }

  // ── Profils (groupes) ─────────────────────────────────────────────────────────────────────

  /**
   * Rattache l'appartenance à un profil du tenant. Si le groupe effectif (celui que porte le
   * jeton) change, les sessions de cette appartenance sont fermées pour que le nouveau soit pris.
   */
  async assignGroup(actor: UsersActor, userId: number, groupId: number, isDefault: boolean) {
    const assign = this.prisma.$transaction(async (tx) => {
      const target = await tx.appUser.findUnique({ where: { userId }, select: TARGET_SELECT });
      if (!target) throw notFound();
      this.assertActorMayAct(actor, target, false);
      const group = await tx.appGroup.findFirst({ where: { groupId }, select: { groupId: true } });
      if (!group) throw new NotFoundException('Profil introuvable');
      const groupsOf = () =>
        tx.appUserGroup.findMany({
          where: { userId },
          select: { userGroupId: true, isDefault: true },
          orderBy: { userGroupId: 'asc' },
        });
      const before = effectiveGroupId(await groupsOf());
      await tx.appUserGroup.upsert({
        where: { userId_groupId: { userId, groupId } },
        update: { isDefault },
        create: { userId, groupId, isDefault },
      });
      if (effectiveGroupId(await groupsOf()) !== before) {
        await tx.appUser.update({
          where: { userId },
          data: { sessionEpoch: { increment: 1 } },
          select: { userId: true },
        });
      }
    });
    try {
      await assign;
    } catch (error) {
      // L'unicité porte ici sur le rattachement, pas sur l'identifiant de connexion.
      throw isUniqueViolation(error) ? error : mapWriteError(error);
    }
    invalidateAuthCache();
    return { assigned: true };
  }

  listGroups() {
    return this.prisma.appGroup.findMany({ where: { isActive: true }, orderBy: { name: 'asc' } });
  }

  createGroup(name: string) {
    return this.prisma.appGroup.create({ data: { name } });
  }

  // ── Contrôles communs ─────────────────────────────────────────────────────────────────────

  /**
   * Agir sur un administrateur ou un titulaire du rôle système (`isAdminManaged`), ou changer la
   * qualité d'administrateur, est réservé à un administrateur.
   */
  private assertActorMayAct(
    actor: UsersActor,
    target: Pick<Target, 'isAdmin' | 'role'>,
    adminChange: boolean,
  ): void {
    if ((isAdminManaged(target) || adminChange) && !actor.isAdmin) throw adminRequired();
  }

  /**
   * Verrou consultatif transactionnel du tenant courant, PARTAGÉ avec le déclencheur
   * `app_user_keep_one_admin` : deux retraits simultanés s'exécutent l'un après l'autre et le
   * second relit l'état laissé par le premier. Requête sans table, donc sans filtre de tenant.
   * `$executeRaw` : `pg_advisory_xact_lock` rend `void`, que `$queryRaw` ne sait pas lire.
   */
  private async lockTenantAdmins(tx: Tx): Promise<void> {
    const tenantId = currentTenantId();
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${ADMIN_LOCK_KEY}), ${tenantId}::int)`;
  }

  /** Refuse de laisser le tenant sans administrateur actif (à appeler sous `lockTenantAdmins`). */
  private async assertAnotherActiveAdmin(tx: Tx, userId: number): Promise<void> {
    const others = await tx.appUser.count({
      where: { isAdmin: true, isDisabled: false, userId: { not: userId } },
    });
    if (others === 0) throw lastAdmin();
  }

  /**
   * L'administrateur d'un tenant ne modifie l'identité (identifiant, nom, adresse de contact, mot
   * de passe) que d'un compte à identifiant libre, non exploitant, rattaché à ce seul tenant
   * (FR-053). La ligne du compte est verrouillée jusqu'à la fin de la transaction : aucun
   * rattachement ni preuve d'adresse ne peut s'intercaler entre ce contrôle et l'écriture. La
   * réponse est la même dans tous les cas de refus. Les appartenances des autres tenants ne sont
   * pas lisibles depuis un tenant : le comptage passe par le contexte plateforme.
   */
  private async lockEditableIdentity(tx: Tx, accountId: number): Promise<void> {
    await runAsPlatform(
      () => tx.$executeRaw`SELECT 1 FROM "account" WHERE "account_id" = ${accountId} FOR UPDATE`,
    );
    const account = await runAsPlatform(() =>
      tx.account.findUnique({
        where: { accountId },
        select: { isOperator: true, email: true, _count: { select: { memberships: true } } },
      }),
    );
    if (!account || account.isOperator || account.email !== null || account._count.memberships !== 1) {
      throw identityNotEditable();
    }
  }

  /**
   * Relit dans le tenant courant les références venues du client (R1) : introuvable sinon. Dit
   * aussi si le rôle visé est le rôle système, dont l'attribution est réservée.
   */
  private async assertReferences(refs: {
    roleId?: number | null;
    confidentialiteId?: number | null;
    groupId?: number | null;
  }): Promise<{ systemRole: boolean }> {
    let systemRole = false;
    if (refs.roleId != null) {
      const role = await this.prisma.role.findFirst({
        where: { roleId: refs.roleId },
        select: { roleId: true, isSystem: true },
      });
      if (!role) throw new NotFoundException('Rôle introuvable');
      systemRole = role.isSystem;
    }
    if (refs.confidentialiteId != null) {
      const level = await this.prisma.confidentialite.findFirst({
        where: { confidentialiteId: refs.confidentialiteId },
        select: { confidentialiteId: true },
      });
      if (!level) throw new NotFoundException('Niveau de confidentialité introuvable');
    }
    if (refs.groupId != null) {
      const group = await this.prisma.appGroup.findFirst({
        where: { groupId: refs.groupId },
        select: { groupId: true },
      });
      if (!group) throw new NotFoundException('Profil introuvable');
    }
    return { systemRole };
  }

  /** Journal du tenant (FR-063) : nature de l'action seulement ; un échec ne défait pas l'action. */
  private async record(actor: UsersActor, userId: number, newValue: string, oldValue?: string): Promise<void> {
    try {
      await this.audit.record(actor, {
        objectRef: `app_user:${userId}`,
        newValue,
        ...(oldValue !== undefined ? { oldValue } : {}),
      });
    } catch (error) {
      this.logger.warn(`Journal non écrit (app_user:${userId}, ${newValue}) : ${(error as Error).message}`);
    }
  }
}

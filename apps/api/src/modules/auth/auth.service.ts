import {
  type MembershipAuthRow,
  Prisma,
  readMembershipsForAuth,
  runAsPlatform,
  runAsTenant,
  syncIdentityToMemberships,
} from '@archivage/db';
import { BadRequestException, Injectable, Logger, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import bcrypt from 'bcrypt';
import { randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { asAuthClient } from './auth-db';
import { authCached } from './auth-cache';
import {
  noTenantAccess,
  platformTokenRequired,
  sessionRevoked,
  tenantNotFound,
  tenantSuspended,
} from './auth-errors';
import type { AuthUser, JwtPayload, SelectionJwtPayload } from './auth.types';
import { effectiveMenuKeys } from './menu-access';
import { type Locale, normalizeLocale } from '../../i18n/config';

/** Coût bcrypt des mots de passe écrits par l'application (et du calcul factice du login). */
const BCRYPT_ROUNDS = 12;
/** Durée de validité du jeton de sélection du tenant. */
const SELECTION_TOKEN_TTL = '5m';
const INVALID_CREDENTIALS = 'Identifiants invalides';
/** Forme d'une adresse : un identifiant de cette forme se compare sans tenir compte de la casse. */
const ADDRESS_FORM = /^[^\s@]+@[^\s@]+$/;

export interface TenantSummary {
  tenantId: number;
  name: string;
  slug: string;
}

export interface TenantChoice extends TenantSummary {
  logoFileName: string | null;
  lastUsedAt: Date | null;
}

/** Connexion qui aboutit dans un tenant (forme historique + tenant). */
export interface TenantSessionResult {
  accessToken: string;
  mustChangePwd: boolean;
  isAdmin: boolean;
  tenant: TenantSummary;
  /** Présent seulement si au moins un autre tenant du compte est suspendu (FR-064). */
  suspendedTenants?: { tenantId: number; name: string }[];
  /** Présent (true) pour un exploitant qui a aussi des appartenances. */
  canOpenPlatform?: true;
}

/** Plusieurs tenants accessibles : le client choisit, puis appelle `POST /auth/switch-tenant`. */
export interface SelectionRequiredResult {
  selectionRequired: true;
  selectionToken: string;
  mustChangePwd: boolean;
  /** Triés par dernière connexion décroissante : le dernier utilisé est le premier. */
  tenants: TenantChoice[];
  suspendedTenants?: { tenantId: number; name: string }[];
  canOpenPlatform?: true;
}

/** Session d'exploitant (console de la plateforme), sans tenant. */
export interface PlatformSessionResult {
  accessToken: string;
  mustChangePwd: boolean;
  isAdmin: false;
  isOperator: true;
  platform: true;
  suspendedTenants?: { tenantId: number; name: string }[];
}

export type LoginResult = TenantSessionResult | SelectionRequiredResult | PlatformSessionResult;

/** Compte seul : ses appartenances se lisent par `readMembershipsForAuth` (AppUser est un modèle tenant). */
const ACCOUNT_AUTH_SELECT = {
  accountId: true,
  login: true,
  firstName: true,
  lastName: true,
  fullName: true,
  passwordHash: true,
  mustChangePwd: true,
  isOperator: true,
  isDisabled: true,
  sessionEpoch: true,
} satisfies Prisma.AccountSelect;

type AuthAccount = Prisma.AccountGetPayload<{ select: typeof ACCOUNT_AUTH_SELECT }>;
type AuthMembership = MembershipAuthRow;

let dummyHash: Promise<string> | undefined;
/** Empreinte factice (valeur aléatoire propre au processus) : jamais une valeur connue ni stockée. */
const getDummyHash = (): Promise<string> =>
  (dummyHash ??= bcrypt.hash(randomBytes(16).toString('hex'), BCRYPT_ROUNDS));

function requireAccountId(user: Pick<AuthUser, 'accountId'>): number {
  const { accountId } = user;
  if (typeof accountId !== 'number' || !Number.isSafeInteger(accountId) || accountId <= 0) {
    throw sessionRevoked();
  }
  return accountId;
}

/** Dernier utilisé d'abord ; jamais connecté en dernier ; à égalité, par nom. */
function byLastUsed(a: TenantChoice, b: TenantChoice): number {
  const ta = a.lastUsedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  const tb = b.lastUsedAt?.getTime() ?? Number.NEGATIVE_INFINITY;
  if (ta !== tb) return tb - ta;
  return a.name.localeCompare(b.name);
}

const toChoice = (m: AuthMembership): TenantChoice => ({
  tenantId: m.tenant.tenantId,
  name: m.tenant.name,
  slug: m.tenant.slug,
  logoFileName: m.tenant.logoFileName,
  lastUsedAt: m.lastLoginAt,
});

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  // ── Connexion ─────────────────────────────────────────────────────────────────────────────

  /**
   * Valide l'identifiant et le mot de passe, puis émet : une session de tenant (un seul tenant
   * actif), un jeton de sélection (plusieurs) ou une session d'exploitant (aucune appartenance
   * active). Le refus est le même — message et durée de calcul — pour un compte inconnu, un
   * mot de passe faux et un compte désactivé.
   */
  async login(identifier: string, password: string): Promise<LoginResult> {
    const account = await this.findAccountForLogin(identifier.trim());
    // Calcul bcrypt toujours exécuté : un compte inconnu ne se distingue pas par le temps de réponse.
    const hash = account?.passwordHash ?? (await getDummyHash());
    const matches = await bcrypt.compare(password, hash);
    if (!account || !account.passwordHash || account.isDisabled || !matches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    // Appartenances non désactivées seulement : une personne désactivée dans un tenant n'y entre
    // pas, et ce tenant ne figure ni dans les choix ni dans les tenants suspendus.
    const memberships = await readMembershipsForAuth(asAuthClient(this.prisma), account.accountId);
    return this.openSession(account, memberships);
  }

  /**
   * Retrouve le compte par son identifiant, par une comparaison PARAMÉTRÉE (aucun joker `%` ou
   * `_` n'est interprété). Un identifiant libre se compare EXACTEMENT ; seule la forme adresse est
   * insensible à la casse (`lower(login) = lower(?)`). Ordre stable : le plus ancien compte.
   * Le limiteur de débit normalise (NFKC, espaces, minuscules) au moins autant : toute écriture
   * qui trouve le même compte partage donc son compteur.
   */
  private async findAccountForLogin(login: string): Promise<AuthAccount | null> {
    return runAsPlatform(async () => {
      const rows = ADDRESS_FORM.test(login)
        ? await this.prisma.$queryRaw<{ account_id: number }[]>(
            Prisma.sql`SELECT account_id FROM account WHERE lower(login) = lower(${login}) ORDER BY account_id ASC LIMIT 1`,
          )
        : await this.prisma.$queryRaw<{ account_id: number }[]>(
            Prisma.sql`SELECT account_id FROM account WHERE login = ${login} ORDER BY account_id ASC LIMIT 1`,
          );
      const accountId = rows[0]?.account_id;
      if (accountId === undefined) return null;
      return this.prisma.account.findUnique({ where: { accountId }, select: ACCOUNT_AUTH_SELECT });
    });
  }

  private async openSession(
    account: AuthAccount,
    memberships: AuthMembership[],
  ): Promise<LoginResult> {
    const active = memberships.filter((m) => m.tenant.status === 'active');
    const suspended = memberships.filter((m) => m.tenant.status !== 'active');
    const extras = {
      ...(suspended.length > 0
        ? { suspendedTenants: suspended.map((m) => ({ tenantId: m.tenant.tenantId, name: m.tenant.name })) }
        : {}),
    };
    const canOpenPlatform = account.isOperator && memberships.length > 0;

    if (active.length === 1) {
      const session = await this.tenantSession(account, active[0]!);
      return { ...session, ...extras, ...(canOpenPlatform ? { canOpenPlatform: true as const } : {}) };
    }

    if (active.length >= 2) {
      const selection: SelectionJwtPayload = {
        sub: 0,
        accountId: account.accountId,
        aep: account.sessionEpoch,
        typ: 'select',
      };
      return {
        selectionRequired: true,
        selectionToken: await this.jwt.signAsync(selection, { expiresIn: SELECTION_TOKEN_TTL }),
        mustChangePwd: account.mustChangePwd,
        tenants: active.map(toChoice).sort(byLastUsed),
        ...extras,
        ...(canOpenPlatform ? { canOpenPlatform: true as const } : {}),
      };
    }

    // Aucun tenant actif.
    if (account.isOperator) return { ...(await this.platformSession(account)), ...extras };
    if (suspended.length > 0) throw tenantSuspended();
    throw noTenantAccess();
  }

  /** Émet le jeton de tenant et enregistre la connexion (appartenance et activité du tenant). */
  private async tenantSession(
    account: AuthAccount,
    membership: AuthMembership,
  ): Promise<TenantSessionResult> {
    const defaultGroup = membership.userGroups.find((g) => g.isDefault) ?? membership.userGroups[0];
    const payload: JwtPayload = {
      sub: membership.userId,
      userId: membership.userId,
      accountId: account.accountId,
      tenantId: membership.tenantId,
      isOperator: account.isOperator,
      username: account.login,
      isAdmin: membership.isAdmin,
      userGroupId: defaultGroup?.userGroupId ?? null,
      fullName: account.fullName ?? `${account.firstName} ${account.lastName}`.trim(),
      ep: membership.sessionEpoch,
      tep: membership.tenant.sessionEpoch,
      aep: account.sessionEpoch,
      typ: 'tenant',
    };
    await this.recordLogin(account, membership);
    return {
      accessToken: await this.jwt.signAsync(payload),
      mustChangePwd: account.mustChangePwd,
      isAdmin: membership.isAdmin,
      tenant: { tenantId: membership.tenant.tenantId, name: membership.tenant.name, slug: membership.tenant.slug },
    };
  }

  private async platformSession(
    account: Pick<AuthAccount, 'accountId' | 'login' | 'fullName' | 'firstName' | 'lastName' | 'mustChangePwd' | 'sessionEpoch'>,
  ): Promise<PlatformSessionResult> {
    const payload: JwtPayload = {
      sub: 0,
      userId: null,
      accountId: account.accountId,
      tenantId: null,
      isOperator: true,
      username: account.login,
      isAdmin: false,
      userGroupId: null,
      fullName: account.fullName ?? `${account.firstName} ${account.lastName}`.trim(),
      ep: 0,
      tep: 0,
      aep: account.sessionEpoch,
      typ: 'platform',
    };
    return {
      accessToken: await this.jwt.signAsync(payload),
      mustChangePwd: account.mustChangePwd,
      isAdmin: false,
      isOperator: true,
      platform: true,
    };
  }

  /** Dernière connexion de l'appartenance et dernière activité du tenant ; sans effet sur l'accès si l'écriture échoue. */
  private async recordLogin(account: AuthAccount, membership: AuthMembership): Promise<void> {
    const now = new Date();
    try {
      await runAsTenant(
        {
          tenantId: membership.tenantId,
          userId: membership.userId,
          accountId: account.accountId,
          isOperator: account.isOperator,
        },
        () =>
          this.prisma.appUser.update({
            where: { userId: membership.userId },
            data: { lastLoginAt: now },
            select: { userId: true },
          }),
      );
      await runAsPlatform(() =>
        this.prisma.tenant.update({
          where: { tenantId: membership.tenantId },
          data: { lastActivityAt: now },
          select: { tenantId: true },
        }),
      );
    } catch (error) {
      this.logger.warn(`Dernière connexion non enregistrée : ${(error as Error).message}`);
    }
  }

  // ── Changement de tenant ──────────────────────────────────────────────────────────────────

  /**
   * Émet un jeton de tenant sans ressaisie du mot de passe, depuis un jeton de sélection ou un
   * jeton de tenant. « Pas membre », « appartenance désactivée » et « tenant inconnu » donnent la
   * même réponse (404) : rien n'est révélé sur les tenants dont la personne n'est pas membre.
   */
  async switchTenant(user: AuthUser, tenantId: number): Promise<TenantSessionResult> {
    const account = await this.loadAccountForSession(requireAccountId(user));
    const memberships = await readMembershipsForAuth(asAuthClient(this.prisma), account.accountId);
    const membership = memberships.find((m) => m.tenantId === tenantId);
    if (!membership) throw tenantNotFound();
    if (membership.tenant.status !== 'active') throw tenantSuspended();

    const session = await this.tenantSession(account, membership);
    const suspended = memberships.filter((m) => m.tenant.status !== 'active');
    return {
      ...session,
      ...(suspended.length > 0
        ? { suspendedTenants: suspended.map((m) => ({ tenantId: m.tenant.tenantId, name: m.tenant.name })) }
        : {}),
      ...(account.isOperator ? { canOpenPlatform: true as const } : {}),
    };
  }

  /** Session d'exploitant pour un compte exploitant déjà authentifié (jeton de sélection ou de tenant). */
  async openPlatform(user: AuthUser): Promise<PlatformSessionResult> {
    const account = await this.loadAccountForSession(requireAccountId(user));
    if (!account.isOperator) throw platformTokenRequired();
    return this.platformSession(account);
  }

  /** Tenants accessibles du compte connecté (le sélecteur n'est affiché que s'il y en a au moins deux). */
  async listTenants(user: AuthUser): Promise<{
    tenants: (TenantChoice & { current: boolean })[];
    multiTenant: boolean;
    suspendedTenants?: { tenantId: number; name: string }[];
  }> {
    const accountId = requireAccountId(user);
    const { active, suspended } = await this.accessibleTenants(accountId);
    return {
      tenants: active.map((t) => ({ ...t, current: t.tenantId === user.tenantId })),
      multiTenant: active.length >= 2,
      ...(suspended.length > 0 ? { suspendedTenants: suspended } : {}),
    };
  }

  private async loadAccountForSession(accountId: number): Promise<AuthAccount> {
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({ where: { accountId }, select: ACCOUNT_AUTH_SELECT }),
    );
    if (!account || account.isDisabled) throw sessionRevoked();
    return account;
  }

  /** Tenants actifs et suspendus du compte (appartenances non désactivées), cache de 10 s. */
  private accessibleTenants(
    accountId: number,
  ): Promise<{ active: TenantChoice[]; suspended: { tenantId: number; name: string }[] }> {
    return authCached(`tenants:${accountId}`, async () => {
      const memberships = await readMembershipsForAuth(asAuthClient(this.prisma), accountId);
      const active = memberships
        .filter((m) => m.tenant.status === 'active')
        .map(
          (m): TenantChoice => ({
            tenantId: m.tenant.tenantId,
            name: m.tenant.name,
            slug: m.tenant.slug,
            logoFileName: m.tenant.logoFileName,
            lastUsedAt: m.lastLoginAt,
          }),
        )
        .sort(byLastUsed);
      const suspended = memberships
        .filter((m) => m.tenant.status !== 'active')
        .map((m) => ({ tenantId: m.tenant.tenantId, name: m.tenant.name }));
      return { active, suspended };
    });
  }

  // ── Profil ────────────────────────────────────────────────────────────────────────────────

  /**
   * Fiche complete du compte connecte, pour l'ecran « Mon profil ».
   *
   * Distincte de `/auth/me`, appelee a CHAQUE chargement de page par le garde d'authentification :
   * on n'y ajoute pas des jointures (role, organigramme, habilitation, profils) qui ne servent
   * qu'a un seul ecran. Aucune permission de menu requise — un utilisateur consulte toujours
   * son propre compte.
   */
  async getProfile(userId: number) {
    const row = await this.prisma.appUser.findUnique({
      where: { userId },
      select: {
        userId: true,
        accountId: true,
        username: true,
        firstName: true,
        lastName: true,
        fullName: true,
        email: true,
        phone: true,
        matricule: true,
        isAdmin: true,
        isDisabled: true,
        mustChangePwd: true,
        locale: true,
        createdAt: true,
        // Source de vérité de l'identité : le compte (les champs de l'appartenance en sont des copies).
        account: {
          select: {
            login: true,
            firstName: true,
            lastName: true,
            fullName: true,
            mustChangePwd: true,
            locale: true,
          },
        },
        tenant: { select: { tenantId: true, name: true, slug: true } },
        role: {
          select: {
            roleId: true,
            name: true,
            description: true,
            isActive: true,
            isSystem: true,
            organigramme: { select: { organigrammeId: true, label: true, path: true } },
            menus: { select: { menuKey: true } },
          },
        },
        confidentialite: { select: { confidentialiteId: true, label: true, rank: true } },
        userGroups: {
          select: { userGroupId: true, isDefault: true, group: { select: { groupId: true, name: true } } },
        },
      },
    });
    if (!row) throw new UnauthorizedException('Compte introuvable');

    const { role, userGroups, account, tenant, accountId, ...rest } = row;
    const identity = account
      ? {
          username: account.login,
          firstName: account.firstName,
          lastName: account.lastName,
          fullName: account.fullName,
          mustChangePwd: account.mustChangePwd,
          locale: account.locale,
        }
      : {};
    const merged = { ...rest, ...identity };
    return {
      ...merged,
      locale: normalizeLocale(merged.locale),
      tenant: tenant ?? null,
      multiTenant: await this.isMultiTenant(accountId),
      role: role
        ? {
            roleId: role.roleId,
            name: role.name,
            description: role.description,
            isActive: role.isActive,
            isSystem: role.isSystem,
            organigramme: role.organigramme,
          }
        : null,
      // Nombre de menus REELLEMENT accessibles : un admin les a tous, un role n'a que les siens.
      menuCount: effectiveMenuKeys(row.isAdmin, role).length,
      groups: userGroups.map((ug) => ({
        userGroupId: ug.userGroupId,
        groupId: ug.group.groupId,
        name: ug.group.name,
        isDefault: ug.isDefault,
      })),
    };
  }

  /** `GET /auth/me` : identité effective, menus et tenant courant. */
  async me(user: AuthUser) {
    const row = await this.prisma.appUser.findUnique({
      where: { userId: user.userId },
      select: {
        userId: true,
        accountId: true,
        username: true,
        firstName: true,
        lastName: true,
        fullName: true,
        isAdmin: true,
        mustChangePwd: true,
        locale: true,
        account: {
          select: {
            login: true,
            firstName: true,
            lastName: true,
            fullName: true,
            mustChangePwd: true,
            locale: true,
          },
        },
        tenant: { select: { tenantId: true, name: true, slug: true } },
        role: {
          select: {
            roleId: true,
            name: true,
            isActive: true,
            isSystem: true,
            menus: { select: { menuKey: true } },
          },
        },
      },
    });
    if (!row) return row;

    // Menus effectifs : même règle que le MenuPermissionGuard (accès au menu ⟹ accès aux données).
    const { role, account, tenant, accountId, ...rest } = row;
    const identity = account
      ? {
          username: account.login,
          firstName: account.firstName,
          lastName: account.lastName,
          fullName: account.fullName,
          mustChangePwd: account.mustChangePwd,
          locale: account.locale,
        }
      : {};
    const merged = { ...rest, ...identity };
    return {
      ...merged,
      locale: normalizeLocale(merged.locale),
      // Identité effective (§08 acteur) : le front en a besoin pour savoir « est-ce mon
      // imputation ? » (bouton Supprimer) sans dupliquer cette logique côté serveur.
      userGroupId: user.userGroupId,
      tenant: tenant ?? null,
      // Seule condition d'affichage du sélecteur d'organisation (FR-052).
      multiTenant: await this.isMultiTenant(accountId),
      role: role ? { roleId: role.roleId, name: role.name } : null,
      menuKeys: effectiveMenuKeys(row.isAdmin, role),
    };
  }

  private async isMultiTenant(accountId: number | undefined): Promise<boolean> {
    if (typeof accountId !== 'number') return false;
    return (await this.accessibleTenants(accountId)).active.length >= 2;
  }

  // ── Langue et mot de passe (identité du compte, copiée sur ses appartenances) ──────────────

  /** Langue d'interface du compte connecte uniquement (preference : pas d'ecriture au journal d'audit). */
  async updateLocale(userId: number, locale: Locale): Promise<{ locale: Locale }> {
    let row: { locale: string; accountId?: number };
    try {
      row = await this.prisma.appUser.update({
        where: { userId },
        data: { locale },
        select: { locale: true, accountId: true },
      });
    } catch (e) {
      if ((e as { code?: string }).code === 'P2025') throw new UnauthorizedException('Compte introuvable');
      throw e;
    }
    if (typeof row.accountId === 'number') {
      await this.writeAccountIdentity(row.accountId, { locale });
    }
    return { locale: normalizeLocale(row.locale) };
  }

  /** Change the current user's password after verifying the current one (clears must_change_pwd). */
  async changePassword(
    user: Pick<AuthUser, 'accountId'>,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const accountId = requireAccountId(user);
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({ where: { accountId }, select: { passwordHash: true } }),
    );
    if (!account?.passwordHash) throw new UnauthorizedException(INVALID_CREDENTIALS);
    if (!(await bcrypt.compare(currentPassword, account.passwordHash))) {
      throw new BadRequestException('Mot de passe actuel incorrect');
    }
    await this.writeAccountIdentity(accountId, {
      passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS),
      mustChangePwd: false,
    });
  }

  /**
   * Écrit une donnée d'identité sur le compte (source de vérité), puis recopie la même valeur sur
   * TOUTES ses appartenances (copies de compatibilité) par le helper d'authentification du socle,
   * qui est la seule voie vers `AppUser` hors d'un tenant. Les deux écritures sont atomiques
   * (une seule transaction interactive).
   */
  private async writeAccountIdentity(
    accountId: number,
    data: { locale?: string; passwordHash?: string; mustChangePwd?: boolean },
  ): Promise<void> {
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        await tx.account.update({ where: { accountId }, data, select: { accountId: true } });
        await syncIdentityToMemberships(asAuthClient(tx), accountId, data);
      }),
    );
  }
}

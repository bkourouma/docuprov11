import { Prisma, runAsPlatform, runAsTenant } from '@archivage/db';
import {
  ConflictException,
  ForbiddenException,
  GoneException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import { normalizeLocale } from '../../i18n';
import { hashSecureToken, isWellFormedToken } from '../account/secure-token';
import { AuditService } from '../audit/audit.service';
import { invalidateAuthCache } from '../auth/auth-cache';
import type { AuthUser } from '../auth/auth.types';
import { AuthService, type LoginResult } from '../auth/auth.service';
import { PrismaService } from '../prisma/prisma.service';
import { STARTER_ADMIN_GROUP_NAME } from '../tenants/provisioning/tenant-starter-pack';
import { recordInvitationEvent } from './invitation-journal';
import { isLegitimateInvitation, LEGITIMACY_SELECT, type LegitimacyDb } from './invitation-legitimacy';
import {
  isAcceptable,
  normalizeInvitationEmail,
  provenAddressMatches,
} from './invitation-rules';
import type { AcceptAuthenticatedDto, AcceptInvitationDto, InspectInvitationDto } from './invitations.dto';
import { isUniqueViolation } from './invitations.service';

/** Coût bcrypt des mots de passe écrits par l'application (aligné sur le service d'authentification). */
const BCRYPT_ROUNDS = 12;

export const ACCEPT_ERROR = {
  INVITATION_INVALID: 'INVITATION_INVALID',
  ACCOUNT_EXISTS: 'ACCOUNT_EXISTS',
  IDENTIFIER_UNAVAILABLE: 'IDENTIFIER_UNAVAILABLE',
  ALREADY_MEMBER: 'ALREADY_MEMBER',
  INVITATION_NOT_FOR_ACCOUNT: 'INVITATION_NOT_FOR_ACCOUNT',
} as const;

/**
 * Réponse UNIQUE d'un lien mal formé, inconnu, expiré, révoqué, déjà utilisé, d'un tenant suspendu ou
 * dont l'émetteur n'est plus habilité.
 */
const gone = () =>
  new GoneException({
    code: ACCEPT_ERROR.INVITATION_INVALID,
    message: "Cette invitation n'est plus valable. Demandez-en une nouvelle à votre administrateur.",
  });

const accountExists = () =>
  new ConflictException({
    code: ACCEPT_ERROR.ACCOUNT_EXISTS,
    message: 'Un compte existe déjà pour cette adresse. Connectez-vous pour accepter l\'invitation.',
  });

const identifierUnavailable = () =>
  new ConflictException({
    code: ACCEPT_ERROR.IDENTIFIER_UNAVAILABLE,
    message:
      "Cet identifiant est indisponible. Contactez votre administrateur, ou convertissez l'identifiant de votre compte en adresse e-mail.",
  });

const alreadyMember = () =>
  new ConflictException({
    code: ACCEPT_ERROR.ALREADY_MEMBER,
    message: 'Ce compte est déjà membre de cette organisation',
  });

const notForAccount = () =>
  new ForbiddenException({
    code: ACCEPT_ERROR.INVITATION_NOT_FOR_ACCOUNT,
    message: "Cette invitation n'est pas destinée à votre compte.",
  });

const INVITATION_SELECT = {
  ...LEGITIMACY_SELECT,
  email: true,
  status: true,
  expiresAt: true,
} satisfies Prisma.TenantInvitationSelect;

type OpenInvitation = Prisma.TenantInvitationGetPayload<{ select: typeof INVITATION_SELECT }>;

interface OpenContext {
  invitation: OpenInvitation;
  tenant: { name: string; slug: string; locale: string };
  tokenHash: string;
  /** Adresse invitée, en minuscules. */
  email: string;
}

export interface InvitationPreview {
  tenantName: string;
  email: string;
  /** Un compte à adresse PROUVÉE existe pour cette adresse : se connecter plutôt que créer un compte. */
  accountExists: boolean;
  expiresAt: Date;
}

export interface JoinedTenant {
  joined: true;
  tenant: { tenantId: number; name: string; slug: string };
}

/**
 * Consultation et acceptation d'une invitation, hors de tout contexte tenant (FR-031).
 *
 * Le jeton n'est jamais conservé : on ne manipule que son empreinte. Un jeton qui n'est plus valable,
 * quelle qu'en soit la raison, donne la même réponse (410). Une invitation d'un tenant SUSPENDU est
 * traitée de même tant qu'il l'est : par prudence, aucune appartenance n'est créée dans un tenant
 * suspendu (la réactivation rend les accès sans nouvelle invitation, FR-007). Il en va de même quand
 * l'émetteur n'est plus habilité (`isLegitimateInvitation`) : l'invitation n'est pas consommée, un
 * administrateur peut la renvoyer ou la révoquer.
 */
@Injectable()
export class InvitationAcceptanceService {
  private readonly logger = new Logger(InvitationAcceptanceService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly auth: AuthService,
    private readonly audit: AuditService,
  ) {}

  // ── Consultation ──────────────────────────────────────────────────────────────────────────

  async inspect(dto: InspectInvitationDto): Promise<InvitationPreview> {
    const { invitation, tenant, email } = await this.loadOpen(dto.token);
    const existing = await runAsPlatform(() =>
      this.prisma.account.findUnique({ where: { email }, select: { accountId: true } }),
    );
    return {
      tenantName: tenant.name,
      email,
      accountExists: existing !== null,
      expiresAt: invitation.expiresAt,
    };
  }

  // ── Nouveau compte ────────────────────────────────────────────────────────────────────────

  /**
   * Crée le compte (identifiant = adresse, adresse prouvée par le lien) et l'appartenance dans la
   * MÊME transaction que la consommation du jeton, puis ouvre la session comme une connexion.
   */
  async acceptNewAccount(dto: AcceptInvitationDto): Promise<LoginResult> {
    const { invitation, tenant, tokenHash, email } = await this.loadOpen(dto.token);
    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const locale = normalizeLocale(tenant.locale);
    const fullName = `${dto.firstName} ${dto.lastName}`;

    let accountId: number;
    try {
      accountId = await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          await this.consume(tx, tokenHash);
          await this.assertLegitimate(tx, invitation);

          const existing = await tx.account.findUnique({ where: { email }, select: { accountId: true } });
          if (existing) throw accountExists();
          // Un identifiant de la forme de l'adresse (compte repris), même d'une autre casse, reste à lui.
          const clash = await tx.$queryRaw<{ one: number }[]>(
            Prisma.sql`SELECT 1 AS one FROM account WHERE lower(login) = ${email} LIMIT 1`,
          );
          if (clash.length > 0) throw identifierUnavailable();

          const account = await tx.account.create({
            data: {
              login: email,
              email,
              emailVerifiedAt: new Date(),
              contactEmail: email,
              passwordHash,
              firstName: dto.firstName,
              lastName: dto.lastName,
              locale,
              mustChangePwd: false,
            },
            select: { accountId: true },
          });
          await this.createMembership(tx, invitation, {
            accountId: account.accountId,
            username: email,
            firstName: dto.firstName,
            lastName: dto.lastName,
            fullName,
            email,
            passwordHash,
            locale,
            mustChangePwd: false,
          });
          await tx.tenantInvitation.update({
            where: { tenantInvitationId: invitation.tenantInvitationId },
            data: { acceptedAccountId: account.accountId },
            select: { tenantInvitationId: true },
          });
          return account.accountId;
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw await this.conflictAfterRace(email);
      throw error;
    }

    await this.afterAcceptance(accountId, invitation, { fullName, username: email });
    return this.auth.login(email, dto.password);
  }

  // ── Compte existant ───────────────────────────────────────────────────────────────────────

  /**
   * Rattache le compte CONNECTÉ à l'invitation, sans nouveau mot de passe. L'invitation ne vaut que
   * pour l'adresse invitée : le compte doit avoir PROUVÉ cette adresse (FR-054), sinon refus.
   */
  async acceptAuthenticated(user: AuthUser, dto: AcceptAuthenticatedDto): Promise<JoinedTenant> {
    const accountId = user.accountId;
    if (typeof accountId !== 'number' || user.tokenType === 'platform') {
      throw new UnauthorizedException('Session expirée, veuillez vous reconnecter.');
    }
    const { invitation, tenant, tokenHash, email } = await this.loadOpen(dto.token);
    const account = await runAsPlatform(() =>
      this.prisma.account.findUnique({
        where: { accountId },
        select: {
          login: true,
          email: true,
          firstName: true,
          lastName: true,
          passwordHash: true,
          locale: true,
          mustChangePwd: true,
          isDisabled: true,
          isOperator: true,
        },
      }),
    );
    // L'exploitant n'entre dans aucun tenant par une invitation (FR-040, FR-066) : même réponse que
    // pour une adresse qui ne correspond pas.
    if (!account || account.isDisabled || account.isOperator || !provenAddressMatches(account.email, email)) throw notForAccount();

    const fullName = `${account.firstName} ${account.lastName}`;
    try {
      await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          await this.consume(tx, tokenHash);
          await this.assertLegitimate(tx, invitation);
          const already = await runAsTenant(invitation.tenantId, () =>
            tx.appUser.findFirst({ where: { accountId }, select: { userId: true } }),
          );
          if (already) throw alreadyMember();
          await this.createMembership(tx, invitation, {
            accountId,
            username: account.login,
            firstName: account.firstName,
            lastName: account.lastName,
            fullName,
            email,
            passwordHash: account.passwordHash,
            locale: account.locale,
            mustChangePwd: account.mustChangePwd,
          });
          await tx.tenantInvitation.update({
            where: { tenantInvitationId: invitation.tenantInvitationId },
            data: { acceptedAccountId: accountId },
            select: { tenantInvitationId: true },
          });
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw alreadyMember();
      throw error;
    }

    await this.afterAcceptance(accountId, invitation, { fullName, username: account.login });
    return {
      joined: true,
      tenant: { tenantId: invitation.tenantId, name: tenant.name, slug: tenant.slug },
    };
  }

  // ── Internes ──────────────────────────────────────────────────────────────────────────────

  /** Invitation encore acceptable et légitime d'un tenant actif, ou 410 uniforme. */
  private async loadOpen(token: string): Promise<OpenContext> {
    if (!isWellFormedToken(token)) throw gone();
    const tokenHash = hashSecureToken(token);
    const invitation = await runAsPlatform(() =>
      this.prisma.tenantInvitation.findUnique({ where: { tokenHash }, select: INVITATION_SELECT }),
    );
    if (!invitation || !isAcceptable(invitation)) throw gone();
    const tenant = await runAsPlatform(() =>
      this.prisma.tenant.findUnique({
        where: { tenantId: invitation.tenantId },
        select: { name: true, slug: true, locale: true, status: true },
      }),
    );
    if (!tenant || tenant.status !== 'active') throw gone();
    await this.assertLegitimate(this.prisma, invitation);
    return { invitation, tenant, tokenHash, email: normalizeInvitationEmail(invitation.email) };
  }

  /**
   * Émetteur toujours habilité, sinon la même réponse 410. Contrôlé à la lecture du lien, puis dans la
   * transaction d'acceptation (dont l'échec laisse l'invitation en attente). Le motif n'est écrit que
   * dans les journaux du serveur.
   */
  private async assertLegitimate(db: LegitimacyDb, invitation: OpenInvitation): Promise<void> {
    if (await isLegitimateInvitation(db, invitation)) return;
    this.logger.warn(
      `Invitation ${invitation.tenantInvitationId} (tenant ${invitation.tenantId}) non acceptable : son émetteur n'est plus habilité`,
    );
    throw gone();
  }

  /**
   * Consommation du jeton : une seule requête conditionnelle. Deux acceptations simultanées se
   * sérialisent sur la ligne ; la seconde ne retrouve plus `pending` et obtient 410 (usage unique).
   */
  private async consume(tx: Prisma.TransactionClient, tokenHash: string): Promise<void> {
    const now = new Date();
    const { count } = await tx.tenantInvitation.updateMany({
      where: { tokenHash, status: 'pending', expiresAt: { gt: now } },
      data: { status: 'accepted', acceptedAt: now },
    });
    if (count !== 1) throw gone();
  }

  /** Appartenance dans le tenant de l'invitation ; le rôle est relu DANS ce tenant (rôle disparu : aucun rôle). */
  private async createMembership(
    tx: Prisma.TransactionClient,
    invitation: OpenInvitation,
    identity: {
      accountId: number;
      username: string;
      firstName: string;
      lastName: string;
      fullName: string;
      email: string;
      passwordHash: string | null;
      locale: string;
      mustChangePwd: boolean;
    },
  ): Promise<void> {
    await runAsTenant(invitation.tenantId, async () => {
      const role =
        invitation.roleId === null
          ? null
          : await tx.role.findFirst({ where: { roleId: invitation.roleId }, select: { roleId: true } });
      const user = await tx.appUser.create({
        data: {
          accountId: identity.accountId,
          username: identity.username,
          firstName: identity.firstName,
          lastName: identity.lastName,
          fullName: identity.fullName,
          email: identity.email,
          passwordHash: identity.passwordHash,
          locale: identity.locale,
          mustChangePwd: identity.mustChangePwd,
          isAdmin: invitation.isAdmin,
          roleId: role?.roleId ?? null,
        },
        select: { userId: true },
      });
      if (invitation.isAdmin) await this.attachAdminGroup(tx, invitation.tenantId, user.userId);
    });
  }

  /**
   * Profil par défaut d'un administrateur invité, comme à la création directe : sans lui, rien de ce qui
   * porte un auteur (espace, workflow, courrier départ) ne peut être créé. Groupe introuvable (renommé,
   * installation reprise) : l'acceptation n'est pas bloquée.
   */
  private async attachAdminGroup(tx: Prisma.TransactionClient, tenantId: number, userId: number): Promise<void> {
    const group = await tx.appGroup.findFirst({
      where: { name: STARTER_ADMIN_GROUP_NAME },
      orderBy: { groupId: 'asc' },
      select: { groupId: true },
    });
    if (!group) {
      this.logger.warn(`Profil d'administration introuvable : administrateur sans profil par défaut (tenant ${tenantId})`);
      return;
    }
    await tx.appUserGroup.create({
      data: { userId, groupId: group.groupId, isDefault: true },
      select: { userGroupId: true },
    });
  }

  /** Conflit d'unicité : un compte à cette adresse est apparu entre-temps, ou l'identifiant est pris. */
  private async conflictAfterRace(email: string): Promise<ConflictException> {
    const existing = await runAsPlatform(() =>
      this.prisma.account.findUnique({ where: { email }, select: { accountId: true } }),
    );
    return existing ? accountExists() : identifierUnavailable();
  }

  /** Après validation : l'accès du compte change (cache d'auth) et l'événement entre au journal du tenant. */
  private async afterAcceptance(
    accountId: number,
    invitation: OpenInvitation,
    actor: { fullName: string; username: string },
  ): Promise<void> {
    invalidateAuthCache(`tenants:${accountId}`);
    await runAsTenant(invitation.tenantId, () =>
      recordInvitationEvent(
        this.audit,
        this.logger,
        { userGroupId: null, fullName: actor.fullName, username: actor.username },
        invitation.tenantInvitationId,
        'accepted',
      ),
    );
  }
}

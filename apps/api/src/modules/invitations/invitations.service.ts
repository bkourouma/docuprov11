import { currentTenantId, Prisma, runAsPlatform, sqlTenantFilter } from '@archivage/db';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { normalizeLocale } from '../../i18n';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { generateSecureToken } from '../account/secure-token';
import { EmailService } from '../notifications/email.service';
import { PrismaService } from '../prisma/prisma.service';
import { buildInvitationEmail } from './invitation-email';
import { type InvitationEvent, recordInvitationEvent } from './invitation-journal';
import {
  displayStatus,
  type InvitationStatus,
  invitationExpiry,
} from './invitation-rules';
import type { CreateInvitationDto, ListInvitationsDto } from './invitations.dto';

/** Codes texte renvoyés dans `errorCode`. */
export const INVITATION_ERROR = {
  ALREADY_MEMBER: 'ALREADY_MEMBER',
  INVITATION_PENDING: 'INVITATION_PENDING',
  INVITATION_CLOSED: 'INVITATION_CLOSED',
  /** Même code que la gestion des collaborateurs : seul le texte précise le motif. */
  ADMIN_REQUIRED: 'ADMIN_REQUIRED',
} as const;

const adminRequired = (message: string) =>
  new ForbiddenException({ code: INVITATION_ERROR.ADMIN_REQUIRED, message });

/** Violation d'unicité Prisma (`P2002`), dont l'index unique partiel des invitations en attente. */
export function isUniqueViolation(error: unknown): boolean {
  return (error as { code?: string } | null)?.code === 'P2002';
}

/** Invitation présentée à l'administrateur : jamais le jeton ni son empreinte. */
export interface InvitationView {
  id: number;
  email: string;
  roleId: number | null;
  roleName: string | null;
  isAdmin: boolean;
  kind: string;
  status: InvitationStatus;
  expiresAt: Date;
  createdAt: Date;
  acceptedAt: Date | null;
}

export interface InvitationWriteResult extends InvitationView {
  /** `false` si le canal e-mail est inactif ou en échec : l'administrateur peut renvoyer l'invitation. */
  emailSent: boolean;
}

const VIEW_SELECT = {
  tenantInvitationId: true,
  email: true,
  roleId: true,
  isAdmin: true,
  kind: true,
  status: true,
  expiresAt: true,
  createdAt: true,
  acceptedAt: true,
} satisfies Prisma.TenantInvitationSelect;

type InvitationRow = Prisma.TenantInvitationGetPayload<{ select: typeof VIEW_SELECT }>;

/**
 * Invitations émises par l'administrateur du tenant courant (FR-029 à FR-032).
 *
 * `TenantInvitation` est un modèle PLATEFORME : il n'est donc pas filtré par l'extension. Chaque
 * requête porte explicitement `tenantId` (capturé AVANT, `currentTenantId()`) ; une invitation d'un
 * autre tenant est « introuvable », comme une invitation inexistante.
 */
@Injectable()
export class InvitationsService {
  private readonly logger = new Logger(InvitationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
    private readonly audit: AuditService,
  ) {}

  // ── Lecture ───────────────────────────────────────────────────────────────────────────────

  async list(query: ListInvitationsDto = {}): Promise<InvitationView[]> {
    const tenantId = currentTenantId();
    const rows = await runAsPlatform(() =>
      this.prisma.tenantInvitation.findMany({
        where: {
          tenantId,
          ...(query.scope === 'all' ? {} : { status: { in: ['pending', 'expired'] } }),
        },
        select: VIEW_SELECT,
        orderBy: { createdAt: 'desc' },
        take: 500,
      }),
    );
    const roleNames = await this.roleNames(rows.map((r) => r.roleId));
    return rows.map((r) => this.toView(r, roleNames));
  }

  // ── Émission ──────────────────────────────────────────────────────────────────────────────

  /**
   * Invite une adresse. La réponse et les requêtes émises sont les mêmes que l'adresse ait ou non un
   * compte, ou appartienne à un autre tenant (FR-032) ; seuls refus : déjà membre de CE tenant
   * (adresse PROUVÉE seulement, FR-054) et invitation déjà en attente dans CE tenant. Inviter un
   * administrateur ou attribuer le rôle système est réservé à un administrateur.
   */
  async invite(actor: AuthUser, input: CreateInvitationDto): Promise<InvitationWriteResult> {
    const tenantId = currentTenantId();
    if (input.isAdmin === true && !actor.isAdmin) {
      throw adminRequired('Seul un administrateur peut inviter un administrateur');
    }
    const roleId = input.roleId ?? null;
    if (roleId !== null) {
      const role = await this.findRole(roleId);
      if (!role) throw new NotFoundException('Rôle introuvable');
      if (role.isSystem && !actor.isAdmin) {
        throw adminRequired('Seul un administrateur peut attribuer le rôle système.');
      }
    }

    const tenant = await this.loadTenant(tenantId);
    if (await this.isMember(input.email)) {
      throw new ConflictException({
        code: INVITATION_ERROR.ALREADY_MEMBER,
        message: 'Cette adresse est déjà membre de cette organisation',
      });
    }

    const { token, tokenHash } = generateSecureToken();
    const now = new Date();
    const expiresAt = invitationExpiry(now);
    let row: InvitationRow;
    try {
      row = await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          // Une invitation en attente mais échue ne bloque pas la nouvelle : elle passe à `expired`.
          await tx.tenantInvitation.updateMany({
            where: {
              tenantId,
              email: { equals: input.email, mode: 'insensitive' },
              status: 'pending',
              expiresAt: { lte: now },
            },
            data: { status: 'expired' },
          });
          return tx.tenantInvitation.create({
            data: {
              tenantId,
              email: input.email,
              roleId,
              isAdmin: input.isAdmin === true,
              kind: 'member',
              tokenHash,
              status: 'pending',
              expiresAt,
              invitedByAccountId: actor.accountId ?? null,
            },
            select: VIEW_SELECT,
          });
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw this.alreadyPending();
      throw error;
    }

    const emailSent = await this.sendEmail(input.email, token, row.expiresAt, tenant);
    await this.journal(actor, row.tenantInvitationId, 'invited');
    return this.toWriteResult(row, emailSent, await this.roleNames([row.roleId]));
  }

  // ── Renvoi et révocation ──────────────────────────────────────────────────────────────────

  /**
   * Nouveau jeton et nouvelle échéance de 7 jours SUR LA MÊME LIGNE : l'empreinte précédente
   * disparaît, l'ancien lien cesse donc de fonctionner à l'instant. La personne qui renvoie devient
   * l'émetteur : c'est son habilitation qui sera relue à l'acceptation.
   */
  async resend(actor: AuthUser, id: number): Promise<InvitationWriteResult> {
    const tenantId = currentTenantId();
    const current = await this.findOwn(tenantId, id);
    await this.assertCanManage(actor, current);
    if (current.kind !== 'member') {
      throw new ConflictException({
        code: INVITATION_ERROR.INVITATION_CLOSED,
        message: "Cette invitation est gérée par l'exploitant de la plateforme",
      });
    }
    const tenant = await this.loadTenant(tenantId);
    const { token, tokenHash } = generateSecureToken();
    const expiresAt = invitationExpiry();

    let count: number;
    try {
      ({ count } = await runAsPlatform(() =>
        this.prisma.tenantInvitation.updateMany({
          // Les droits contrôlés ci-dessus sont ceux de la ligne écrite.
          where: {
            tenantInvitationId: id,
            tenantId,
            kind: 'member',
            isAdmin: current.isAdmin,
            roleId: current.roleId,
            status: { in: ['pending', 'expired'] },
          },
          data: { tokenHash, expiresAt, status: 'pending', invitedByAccountId: actor.accountId ?? null },
        }),
      ));
    } catch (error) {
      if (isUniqueViolation(error)) throw this.alreadyPending();
      throw error;
    }
    if (count !== 1) throw this.closed();

    const row = await this.findOwn(tenantId, id);
    const emailSent = await this.sendEmail(row.email, token, row.expiresAt, tenant);
    await this.journal(actor, id, 'resent');
    return this.toWriteResult(row, emailSent, await this.roleNames([row.roleId]));
  }

  /** Révoque : statut `revoked`, lien invalidé aussitôt. Sans effet (idempotent) sur une invitation déjà révoquée. */
  async revoke(actor: AuthUser, id: number): Promise<InvitationView> {
    const tenantId = currentTenantId();
    const current = await this.findOwn(tenantId, id);
    await this.assertCanManage(actor, current);
    const { count } = await runAsPlatform(() =>
      this.prisma.tenantInvitation.updateMany({
        where: {
          tenantInvitationId: id,
          tenantId,
          isAdmin: current.isAdmin,
          roleId: current.roleId,
          status: { in: ['pending', 'expired'] },
        },
        data: { status: 'revoked' },
      }),
    );
    const row = await this.findOwn(tenantId, id);
    if (count === 1) {
      await this.journal(actor, id, 'revoked');
    } else if (row.status !== 'revoked') {
      throw this.closed();
    }
    return this.toView(row, await this.roleNames([row.roleId]));
  }

  // ── Internes ──────────────────────────────────────────────────────────────────────────────

  /**
   * Renvoyer ou révoquer une invitation d'administrateur, ou portant le rôle système, exige d'être
   * administrateur (comme l'émission).
   */
  private async assertCanManage(actor: AuthUser, row: Pick<InvitationRow, 'isAdmin' | 'roleId'>): Promise<void> {
    if (actor.isAdmin) return;
    if (row.isAdmin) {
      throw adminRequired('Seul un administrateur peut gérer une invitation d’administrateur');
    }
    if (row.roleId !== null && (await this.findRole(row.roleId))?.isSystem) {
      throw adminRequired('Seul un administrateur peut gérer une invitation portant le rôle système.');
    }
  }

  /** Invitation de CE tenant ; une autre (ou une inexistante) donne le même 404. */
  private async findOwn(tenantId: number, id: number): Promise<InvitationRow> {
    const row = await runAsPlatform(() =>
      this.prisma.tenantInvitation.findFirst({
        where: { tenantInvitationId: id, tenantId },
        select: VIEW_SELECT,
      }),
    );
    if (!row) throw new NotFoundException('Invitation introuvable');
    return row;
  }

  private async loadTenant(tenantId: number) {
    const tenant = await runAsPlatform(() =>
      this.prisma.tenant.findUnique({
        where: { tenantId },
        select: { name: true, locale: true, timeZone: true },
      }),
    );
    if (!tenant) throw new NotFoundException('Invitation introuvable');
    return tenant;
  }

  /** Rôle relu dans le contexte tenant (R1) : un rôle d'un autre tenant est « introuvable ». */
  private findRole(roleId: number): Promise<{ isSystem: boolean } | null> {
    return this.prisma.role.findFirst({ where: { roleId }, select: { isSystem: true } });
  }

  private async roleNames(roleIds: (number | null)[]): Promise<Map<number, string>> {
    const ids = [...new Set(roleIds.filter((id): id is number => id !== null))];
    if (ids.length === 0) return new Map();
    const roles = await this.prisma.role.findMany({
      where: { roleId: { in: ids } },
      select: { roleId: true, name: true },
    });
    return new Map(roles.map((r) => [r.roleId, r.name]));
  }

  /**
   * Une appartenance de CE tenant dont le compte a PROUVÉ cette adresse. Une seule requête, toujours
   * la même : aucune branche selon l'existence d'un compte ailleurs sur la plateforme.
   */
  private async isMember(email: string): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ one: number }[]>(
      Prisma.sql`SELECT 1 AS one FROM app_user u JOIN account a ON a.account_id = u.account_id WHERE ${sqlTenantFilter('u')} AND a.email = ${email} LIMIT 1`,
    );
    return rows.length > 0;
  }

  private sendEmail(
    to: string,
    token: string,
    expiresAt: Date,
    tenant: { name: string; locale: string; timeZone: string },
  ): Promise<boolean> {
    return this.email.send(
      buildInvitationEmail({
        to,
        token,
        expiresAt,
        tenantName: tenant.name,
        locale: normalizeLocale(tenant.locale),
        timeZone: tenant.timeZone,
      }),
    );
  }

  private journal(actor: AuthUser, id: number, event: InvitationEvent): Promise<void> {
    return recordInvitationEvent(
      this.audit,
      this.logger,
      { userGroupId: actor.userGroupId, fullName: actor.fullName, username: actor.username },
      id,
      event,
    );
  }

  private alreadyPending(): ConflictException {
    return new ConflictException({
      code: INVITATION_ERROR.INVITATION_PENDING,
      message: 'Une invitation est déjà en attente pour cette adresse',
    });
  }

  private closed(): ConflictException {
    return new ConflictException({
      code: INVITATION_ERROR.INVITATION_CLOSED,
      message: 'Cette invitation ne peut plus être modifiée',
    });
  }

  private toView(row: InvitationRow, roleNames: Map<number, string>): InvitationView {
    return {
      id: row.tenantInvitationId,
      email: row.email,
      roleId: row.roleId,
      roleName: row.roleId === null ? null : (roleNames.get(row.roleId) ?? null),
      isAdmin: row.isAdmin,
      kind: row.kind,
      status: displayStatus(row),
      expiresAt: row.expiresAt,
      createdAt: row.createdAt,
      acceptedAt: row.acceptedAt,
    };
  }

  private toWriteResult(
    row: InvitationRow,
    emailSent: boolean,
    roleNames: Map<number, string>,
  ): InvitationWriteResult {
    return { ...this.toView(row, roleNames), emailSent };
  }
}

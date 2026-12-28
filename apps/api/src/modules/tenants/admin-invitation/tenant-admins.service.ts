import {
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
  BadRequestException,
} from '@nestjs/common';
import { readTenantAdmins, readTenantUsageCounters, runAsPlatform, runAsTenant, type TenantAdminSummary } from '@archivage/db';
import { normalizeLocale, t, type Locale } from '../../../i18n';
import { PlatformAuditService } from '../../platform/platform-audit.service';
import type { OperatorActor } from '../../platform/platform-actor';
import { PrismaService } from '../../prisma/prisma.service';
import {
  TENANT_ADMIN_INVITATION_PORT,
  type CreateDirectAdminResult,
  type TenantAdminInvitationPort,
} from '../tenants.contracts';
import type { CreateDirectTenantAdminDto, InviteAdminResult, InviteTenantAdminDto, PendingInvitationView } from './tenant-admins.dto';
import { TENANT_INVITATION_MAILER, type TenantInvitationMailer } from './tenant-invitation-mailer';

/** Nom du groupe d'administration posé par le jeu de départ d'un tenant. */
const ADMIN_GROUP_NAME = 'Administrateurs';

interface TenantHead {
  tenantId: number;
  name: string;
  locale: Locale;
  contactEmail: string | null;
}

/**
 * Administrateurs d'un tenant vus par l'exploitant (FR-029..032, FR-066). Tout passe par le contexte
 * plateforme ; les seules lectures de données de tenant sont les lectures étroites de `@archivage/db`
 * et l'identifiant du rôle système / du groupe d'administration (nécessaires à l'attribution).
 */
@Injectable()
export class TenantAdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
    @Inject(TENANT_ADMIN_INVITATION_PORT) private readonly port: TenantAdminInvitationPort,
    @Inject(TENANT_INVITATION_MAILER) private readonly mailer: TenantInvitationMailer,
  ) {}

  private async loadTenant(tenantId: number): Promise<TenantHead> {
    const row = Number.isSafeInteger(tenantId) && tenantId > 0
      ? await runAsPlatform(() =>
          this.prisma.tenant.findUnique({
            where: { tenantId },
            select: { tenantId: true, name: true, locale: true, contactEmail: true },
          }),
        )
      : null;
    if (!row) throw new NotFoundException(t('Organisation introuvable'));
    return { tenantId: row.tenantId, name: row.name, locale: normalizeLocale(row.locale), contactEmail: row.contactEmail };
  }

  async listAdmins(tenantId: number): Promise<TenantAdminSummary[]> {
    await this.loadTenant(tenantId);
    return runAsPlatform(() => readTenantAdmins(this.prisma, tenantId));
  }

  async listPendingInvitations(tenantId: number): Promise<PendingInvitationView[]> {
    await this.loadTenant(tenantId);
    const rows = await runAsPlatform(() =>
      this.prisma.tenantInvitation.findMany({
        where: { tenantId, status: 'pending' },
        orderBy: { createdAt: 'asc' },
        // Jamais l'empreinte du jeton.
        select: {
          tenantInvitationId: true,
          email: true,
          kind: true,
          isAdmin: true,
          expiresAt: true,
          createdAt: true,
          invitedByAccountId: true,
        },
      }),
    );
    const now = Date.now();
    return rows.map((r) => ({
      invitationId: r.tenantInvitationId,
      email: r.email,
      kind: r.kind,
      isAdmin: r.isAdmin,
      expiresAt: r.expiresAt,
      createdAt: r.createdAt,
      invitedByAccountId: r.invitedByAccountId,
      expired: r.expiresAt.getTime() < now,
    }));
  }

  /** Rôle système et groupe d'administration du tenant, lus dans son contexte. */
  private async readAdminTargets(tenantId: number): Promise<{ roleId: number | null; groupId: number | null }> {
    return runAsTenant(tenantId, async () => {
      const role = await this.prisma.role.findFirst({ where: { isSystem: true }, orderBy: { roleId: 'asc' }, select: { roleId: true } });
      const group = await this.prisma.appGroup.findFirst({
        where: { name: ADMIN_GROUP_NAME },
        orderBy: { groupId: 'asc' },
        select: { groupId: true },
      });
      return { roleId: role?.roleId ?? null, groupId: group?.groupId ?? null };
    });
  }

  private async readState(tenantId: number) {
    return runAsPlatform(async () => {
      const counters = (await readTenantUsageCounters(this.prisma, [tenantId])).get(tenantId);
      const admins = await readTenantAdmins(this.prisma, tenantId);
      return { totalMembers: counters?.totalMembers ?? 0, admins };
    });
  }

  async inviteAdmin(tenantId: number, dto: InviteTenantAdminDto, actor: OperatorActor): Promise<InviteAdminResult> {
    const tenant = await this.loadTenant(tenantId);
    const { totalMembers, admins } = await this.readState(tenantId);

    let kind: 'member' | 'support_admin';
    let consent: string | null = null;
    if (totalMembers === 0) {
      kind = 'member';
    } else if (admins.some((a) => !a.membershipDisabled && !a.accountDisabled)) {
      throw new ConflictException({
        code: 'TENANT_ADMIN_REACHABLE',
        message: t("Cette organisation a encore un administrateur qui peut se connecter"),
      });
    } else {
      kind = 'support_admin';
      if (!tenant.contactEmail) {
        throw new UnprocessableEntityException({
          code: 'TENANT_CONTACT_MISSING',
          message: t("Cette organisation n'a pas d'adresse de contact : l'accord écrit ne peut pas être vérifié"),
        });
      }
      consent = dto.supportConsentRef?.trim() ?? '';
      if (consent.length < 10) {
        throw new BadRequestException({
          code: 'SUPPORT_CONSENT_REQUIRED',
          message: t("La référence de l'accord écrit du contact est obligatoire"),
          issues: [{ field: 'supportConsentRef', code: 'SUPPORT_CONSENT_REQUIRED' }],
        });
      }
    }

    const { roleId } = await this.readAdminTargets(tenantId);
    const email = dto.email.trim().toLowerCase();

    // L'invitation et sa trace sont validées ensemble ; l'envoi vient après.
    const record = runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        const p = await this.port.prepare(
          {
            tenantId,
            email,
            displayName: dto.name ?? null,
            roleId,
            kind,
            supportConsentRef: consent,
            invitedByAccountId: actor.accountId,
          },
          tx,
        );
        await this.audit.record(
          {
            actorAccountId: actor.accountId,
            action: 'tenant.admin_invite',
            objectType: 'tenant_invitation',
            objectId: p.invitationId,
            tenantId,
            details: { kind, invitedEmail: email, supportConsentRef: consent },
          },
          tx,
        );
        return p;
      }),
    );
    // Deux envois simultanés (double clic) : l'unicité des invitations en attente tranche.
    const prepared = await record.catch((error: unknown) => {
      if ((error as { code?: unknown } | null)?.code !== 'P2002') throw error;
      throw new ConflictException({
        code: 'INVITATION_PENDING',
        message: t('Une invitation est déjà en attente pour cette adresse'),
      });
    });

    const delivered = await this.safeDeliver(prepared.deliver);
    let contactNotified: boolean | null = null;
    if (kind === 'support_admin' && tenant.contactEmail) {
      contactNotified = await this.safeNotify(() =>
        this.mailer.notifyContact({
          tenantId,
          tenantName: tenant.name,
          locale: tenant.locale,
          to: tenant.contactEmail as string,
          invitedEmail: email,
          kind,
        }),
      );
    }
    const deliveryStatus = delivered ? 'sent' : 'not_sent';
    // Issue de l'envoi : connue seulement après validation, d'où une seconde trace.
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'tenant.admin_invite_delivery',
      objectType: 'tenant_invitation',
      objectId: prepared.invitationId,
      tenantId,
      details: { kind, invitedEmail: email, deliveryStatus, contactNotified },
    });
    return { invitationId: prepared.invitationId, expiresAt: prepared.expiresAt, kind, deliveryStatus };
  }

  async resendInvitation(
    tenantId: number,
    invitationId: number,
    actor: OperatorActor,
  ): Promise<{ invitationId: number; expiresAt: Date; deliveryStatus: 'sent' | 'not_sent' }> {
    await this.loadTenant(tenantId);
    const prepared = await this.port.resend(tenantId, invitationId, actor.accountId);
    const delivered = await this.safeDeliver(prepared.deliver);
    const deliveryStatus = delivered ? 'sent' : 'not_sent';
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'tenant.admin_invite_resend',
      objectType: 'tenant_invitation',
      objectId: prepared.invitationId,
      tenantId,
      details: { deliveryStatus },
    });
    return { invitationId: prepared.invitationId, expiresAt: prepared.expiresAt, deliveryStatus };
  }

  async revokeInvitation(tenantId: number, invitationId: number, actor: OperatorActor): Promise<void> {
    await this.loadTenant(tenantId);
    await this.port.revoke(tenantId, invitationId, actor.accountId);
    await this.audit.record({
      actorAccountId: actor.accountId,
      action: 'tenant.admin_invite_revoke',
      objectType: 'tenant_invitation',
      objectId: invitationId,
      tenantId,
    });
  }

  async createDirectAdmin(
    tenantId: number,
    dto: CreateDirectTenantAdminDto,
    actor: OperatorActor,
  ): Promise<CreateDirectAdminResult> {
    await this.loadTenant(tenantId);
    const { totalMembers } = await this.readState(tenantId);
    if (totalMembers > 0) {
      throw new ConflictException({
        code: 'TENANT_HAS_MEMBERS',
        message: t('Cette organisation a déjà des membres : la création directe est réservée à une organisation neuve'),
      });
    }
    const { roleId, groupId } = await this.readAdminTargets(tenantId);
    if (roleId === null || groupId === null) {
      throw new ConflictException({
        code: 'TENANT_STARTER_PACK_MISSING',
        message: t("Le jeu de départ de cette organisation est incomplet : rôle ou groupe d'administration introuvable"),
      });
    }
    return runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await this.port.createDirectAdmin(
          {
            tenantId,
            login: dto.login,
            firstName: dto.firstName,
            lastName: dto.lastName,
            roleId,
            groupId,
            createdByAccountId: actor.accountId,
          },
          tx,
        );
        // Le mot de passe provisoire n'entre jamais dans la trace.
        await this.audit.record(
          {
            actorAccountId: actor.accountId,
            action: 'tenant.admin_create_direct',
            objectType: 'account',
            objectId: created.accountId,
            tenantId,
            details: { login: created.login, userId: created.userId },
          },
          tx,
        );
        return created;
      }),
    );
  }

  private async safeDeliver(deliver: () => Promise<boolean>): Promise<boolean> {
    try {
      return await deliver();
    } catch {
      return false;
    }
  }

  private async safeNotify(send: () => Promise<boolean>): Promise<boolean> {
    try {
      return await send();
    } catch {
      return false;
    }
  }
}

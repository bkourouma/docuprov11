import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  readTenantAdmins,
  readTenantUsageCounters,
  runAsPlatform,
  type TenantAdminSummary,
  type TenantUsageCounters,
} from '@archivage/db';
import { t } from '../../i18n';
import { PlatformAuditService } from '../platform/platform-audit.service';
import type { OperatorActor } from '../platform/platform-actor';
import { PrismaService } from '../prisma/prisma.service';
import type { ListTenantsQuery, UpdateTenantDto } from './tenants.dto';

/** Les messages entrants perdus pendant une suspension sont tracés sous ce préfixe (FR-062). */
const INBOUND_NOTE_PREFIX = 'tenant.inbound_';
const MAX_NOTES = 50;
const MAX_SUSPENSIONS = 100;
const MAX_INVITATIONS = 100;

export interface TenantListItem {
  tenantId: number;
  name: string;
  slug: string;
  status: string;
  activeMembers: number;
  createdAt: Date;
  lastActivityAt: Date | null;
  /** Aucun collaborateur n'a jamais été rattaché. */
  neverUsed: boolean;
}

export interface TenantListResult {
  items: TenantListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TenantIdentity {
  tenantId: number;
  name: string;
  slug: string;
  legalName: string | null;
  logoFileName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  country: string | null;
  locale: string;
  timeZone: string;
  status: string;
  createdAt: Date;
  lastActivityAt: Date | null;
}

export interface TenantDetail extends TenantIdentity {
  counters: Pick<TenantUsageCounters, 'activeMembers' | 'totalMembers' | 'documents' | 'files' | 'fileBytes'>;
  admins: TenantAdminSummary[];
  pendingInvitations: {
    invitationId: number;
    email: string;
    kind: string;
    isAdmin: boolean;
    expiresAt: Date;
    createdAt: Date;
    expired: boolean;
  }[];
  suspensions: { action: string; reason: string; actorAccountId: number | null; createdAt: Date }[];
  notes: { auditId: string; action: string; reason: string | null; details: unknown; createdAt: Date }[];
  attention: { noLoginableAdmin: boolean; neverUsed: boolean };
}

const IDENTITY_SELECT = {
  tenantId: true,
  name: true,
  slug: true,
  legalName: true,
  logoFileName: true,
  contactEmail: true,
  contactPhone: true,
  address: true,
  country: true,
  locale: true,
  timeZone: true,
  status: true,
  createdAt: true,
  lastActivityAt: true,
} as const;

/** Champs d'identité modifiables ici (jamais le slug ni le statut). */
const EDITABLE_FIELDS = [
  'name',
  'legalName',
  'contactEmail',
  'contactPhone',
  'address',
  'country',
  'locale',
  'timeZone',
] as const;

/** Nom comparé sans tenir compte de la casse ni des espaces en trop. */
export const normalizeTenantName = (name: string): string => name.trim().replace(/\s+/g, ' ');

const notFound = () => new NotFoundException(t('Organisation introuvable'));

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

const nameTaken = () =>
  new ConflictException({
    code: 'TENANT_NAME_TAKEN',
    message: t("Ce nom d'organisation est déjà utilisé"),
    issues: [{ field: 'name', code: 'TENANT_NAME_TAKEN' }],
  });

/**
 * Liste et fiche des tenants pour la console de l'exploitant. Aucun contenu de tenant n'est lu :
 * les modèles de la plateforme (tenant, invitations, suspensions, journal) et les agrégats étroits
 * de `@archivage/db` suffisent (FR-040).
 */
@Injectable()
export class TenantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
  ) {}

  async list(query: ListTenantsQuery): Promise<TenantListResult> {
    const search = query.search?.trim();
    const where = {
      ...(query.status ? { status: query.status } : {}),
      ...(search ? { name: { contains: search, mode: 'insensitive' as const } } : {}),
    };
    const { rows, total, counters } = await runAsPlatform(async () => {
      const [rows, total] = await Promise.all([
        this.prisma.tenant.findMany({
          where,
          select: IDENTITY_SELECT,
          orderBy: [{ name: 'asc' }, { tenantId: 'asc' }],
          skip: (query.page - 1) * query.pageSize,
          take: query.pageSize,
        }),
        this.prisma.tenant.count({ where }),
      ]);
      const counters = await readTenantUsageCounters(
        this.prisma,
        rows.map((row) => row.tenantId),
      );
      return { rows, total, counters };
    });
    return {
      items: rows.map((row) => {
        const usage = counters.get(row.tenantId);
        return {
          tenantId: row.tenantId,
          name: row.name,
          slug: row.slug,
          status: row.status,
          activeMembers: usage?.activeMembers ?? 0,
          createdAt: row.createdAt,
          lastActivityAt: row.lastActivityAt,
          neverUsed: (usage?.totalMembers ?? 0) === 0,
        };
      }),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(tenantId: number): Promise<TenantDetail> {
    const now = new Date();
    const data = await runAsPlatform(async () => {
      const tenant = await this.prisma.tenant.findUnique({ where: { tenantId }, select: IDENTITY_SELECT });
      if (!tenant) return null;
      const [counters, admins, invitations, suspensions, notes] = await Promise.all([
        readTenantUsageCounters(this.prisma, [tenantId]),
        readTenantAdmins(this.prisma, tenantId),
        // `tokenHash` n'est jamais sélectionné : l'exploitant ne voit aucun jeton.
        this.prisma.tenantInvitation.findMany({
          where: { tenantId, status: 'pending' },
          select: { tenantInvitationId: true, email: true, kind: true, isAdmin: true, expiresAt: true, createdAt: true },
          orderBy: { tenantInvitationId: 'desc' },
          take: MAX_INVITATIONS,
        }),
        this.prisma.tenantSuspension.findMany({
          where: { tenantId },
          select: { action: true, reason: true, actorAccountId: true, createdAt: true },
          orderBy: [{ createdAt: 'desc' }, { tenantSuspensionId: 'desc' }],
          take: MAX_SUSPENSIONS,
        }),
        this.prisma.platformAudit.findMany({
          where: { tenantId, action: { startsWith: INBOUND_NOTE_PREFIX } },
          select: { auditId: true, action: true, reason: true, details: true, createdAt: true },
          orderBy: { auditId: 'desc' },
          take: MAX_NOTES,
        }),
      ]);
      return { tenant, usage: counters.get(tenantId), admins, invitations, suspensions, notes };
    });
    if (!data) throw notFound();

    const { tenant, usage, admins } = data;
    const totalMembers = usage?.totalMembers ?? 0;
    return {
      ...tenant,
      counters: {
        activeMembers: usage?.activeMembers ?? 0,
        totalMembers,
        documents: usage?.documents ?? 0,
        files: usage?.files ?? 0,
        fileBytes: usage?.fileBytes ?? 0,
      },
      admins,
      pendingInvitations: data.invitations.map((row) => ({
        invitationId: row.tenantInvitationId,
        email: row.email,
        kind: row.kind,
        isAdmin: row.isAdmin,
        expiresAt: row.expiresAt,
        createdAt: row.createdAt,
        expired: row.expiresAt.getTime() <= now.getTime(),
      })),
      suspensions: data.suspensions,
      notes: data.notes.map((row) => ({
        auditId: row.auditId.toString(),
        action: row.action,
        reason: row.reason,
        details: row.details,
        createdAt: row.createdAt,
      })),
      attention: {
        noLoginableAdmin: !admins.some((admin) => !admin.membershipDisabled && !admin.accountDisabled),
        neverUsed: totalMembers === 0,
      },
    };
  }

  /** Modifie l'identité (hors slug et statut) ; la trace porte, par champ, l'ancienne et la nouvelle valeur. */
  async update(tenantId: number, dto: UpdateTenantDto, actor: OperatorActor): Promise<TenantIdentity> {
    try {
      return await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          const current = await tx.tenant.findUnique({ where: { tenantId }, select: IDENTITY_SELECT });
          if (!current) throw notFound();

          const data: Record<string, string | null> = {};
          const changes: Record<string, { from: string | null; to: string | null }> = {};
          for (const field of EDITABLE_FIELDS) {
            const raw = dto[field];
            if (raw === undefined) continue;
            const next = field === 'name' && raw !== null ? normalizeTenantName(raw) : raw;
            if (next === current[field]) continue;
            data[field] = next;
            changes[field] = { from: current[field], to: next };
          }
          if (Object.keys(changes).length === 0) return current;

          if (data.name !== undefined && data.name !== null) {
            const clash = await tx.tenant.findFirst({
              where: { tenantId: { not: tenantId }, name: { equals: data.name, mode: 'insensitive' } },
              select: { tenantId: true },
            });
            if (clash) throw nameTaken();
          }

          const updated = await tx.tenant.update({ where: { tenantId }, data, select: IDENTITY_SELECT });
          await this.audit.record(
            {
              actorAccountId: actor.accountId,
              action: 'tenant.update',
              objectType: 'tenant',
              objectId: tenantId,
              tenantId,
              details: { changes },
            },
            tx,
          );
          return updated;
        }),
      );
    } catch (error) {
      // Deux modifications simultanées du même nom : la contrainte d'unicité tranche.
      if (isUniqueViolation(error)) throw nameTaken();
      throw error;
    }
  }
}

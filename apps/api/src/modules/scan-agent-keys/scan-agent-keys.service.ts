import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { t } from '../../i18n';
import { AuditService } from '../audit/audit.service';
import type { AuthUser } from '../auth/auth.types';
import { requireTenantId } from '../auth/auth.types';
import { invalidateAuthCache } from '../auth/auth-cache';
import { generateScanAgentKey } from '../auth/scan-agent-key';
import { PrismaService } from '../prisma/prisma.service';

/** Plafond de clés actives par tenant. */
export const MAX_ACTIVE_SCAN_AGENT_KEYS = 50;
/** Tenant de la clé historique quand `SCAN_AGENT_TENANT_ID` n'est pas renseigné (même règle que l'authentification). */
const DEFAULT_LEGACY_TENANT_ID = 1;

export interface ScanAgentKeyListItem {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: Date;
  lastUsedAt: Date | null;
  revokedAt: Date | null;
}

export interface ScanAgentKeyList {
  items: ScanAgentKeyListItem[];
  legacyKey: { active: boolean };
}

/** Réponse d'émission : `key` (clair) n'existe QUE ici. */
export interface IssuedScanAgentKey {
  id: number;
  name: string;
  keyPrefix: string;
  createdAt: Date;
  key: string;
  replacesLegacyKey: boolean;
  notice?: string;
}

const SELECT = {
  scanAgentKeyId: true,
  name: true,
  keyPrefix: true,
  createdAt: true,
  lastUsedAt: true,
  revokedAt: true,
} as const;

/**
 * Gestion, par l'administrateur du tenant, des clés d'agent de numérisation. Seule l'empreinte
 * SHA-256 est écrite ; la clé en clair n'est renvoyée qu'une fois et ne figure dans aucun journal.
 * Le contexte tenant de la requête est déjà ouvert : le client cloisonné filtre par tenant.
 */
@Injectable()
export class ScanAgentKeysService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async list(user: AuthUser): Promise<ScanAgentKeyList> {
    const tenantId = requireTenantId(user);
    const rows = await this.prisma.scanAgentKey.findMany({
      where: { tenantId },
      select: SELECT,
      orderBy: { scanAgentKeyId: 'asc' },
    });
    const hasActive = rows.some((r) => r.revokedAt === null);
    return {
      items: rows.map((r) => ({
        id: r.scanAgentKeyId,
        name: r.name,
        keyPrefix: r.keyPrefix,
        createdAt: r.createdAt,
        lastUsedAt: r.lastUsedAt,
        revokedAt: r.revokedAt,
      })),
      legacyKey: { active: this.legacyKeyBelongsTo(tenantId) && !hasActive },
    };
  }

  async create(user: AuthUser, name: string): Promise<IssuedScanAgentKey> {
    const tenantId = requireTenantId(user);
    const generated = generateScanAgentKey();

    const { row, firstOwnKey } = await this.prisma.$transaction(async (tx) => {
      const active = await tx.scanAgentKey.count({ where: { tenantId, revokedAt: null } });
      if (active >= MAX_ACTIVE_SCAN_AGENT_KEYS) throw this.limitReached();
      const created = await tx.scanAgentKey.create({
        data: {
          tenantId,
          name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          createdByUserId: user.userId,
        },
        select: SELECT,
      });
      return { row: created, firstOwnKey: active === 0 };
    });

    invalidateAuthCache();
    await this.record(user, row.scanAgentKeyId, 'émise');
    return this.issued(row, generated.plain, firstOwnKey && this.legacyKeyBelongsTo(tenantId));
  }

  async renew(user: AuthUser, id: number): Promise<IssuedScanAgentKey> {
    const tenantId = requireTenantId(user);
    const generated = generateScanAgentKey();

    const row = await this.prisma.$transaction(async (tx) => {
      const current = await tx.scanAgentKey.findFirst({
        where: { scanAgentKeyId: id, tenantId },
        select: { name: true, revokedAt: true },
      });
      if (!current) throw this.notFound();
      if (current.revokedAt) {
        throw new ConflictException({
          code: 'SCAN_AGENT_KEY_REVOKED',
          message: t('Cette clé est déjà révoquée : émettez une nouvelle clé.'),
        });
      }
      // Garde contre un renouvellement concurrent : une seule des deux requêtes révoque l'ancienne.
      const revoked = await tx.scanAgentKey.updateMany({
        where: { scanAgentKeyId: id, tenantId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (revoked.count === 0) throw this.notFound();
      return tx.scanAgentKey.create({
        data: {
          tenantId,
          name: current.name,
          keyPrefix: generated.keyPrefix,
          keyHash: generated.keyHash,
          createdByUserId: user.userId,
        },
        select: SELECT,
      });
    });

    invalidateAuthCache();
    await this.record(user, row.scanAgentKeyId, 'renouvelée');
    return this.issued(row, generated.plain, false);
  }

  /** Révocation idempotente : une clé déjà révoquée garde sa date et n'est pas retracée. */
  async revoke(user: AuthUser, id: number): Promise<void> {
    const tenantId = requireTenantId(user);
    const current = await this.prisma.scanAgentKey.findFirst({
      where: { scanAgentKeyId: id, tenantId },
      select: { revokedAt: true },
    });
    if (!current) throw this.notFound();
    if (current.revokedAt) return;

    const result = await this.prisma.scanAgentKey.updateMany({
      where: { scanAgentKeyId: id, tenantId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    invalidateAuthCache();
    if (result.count > 0) await this.record(user, id, 'révoquée');
  }

  // ── Internes ──────────────────────────────────────────────────────────────────────────────

  private issued(
    row: { scanAgentKeyId: number; name: string; keyPrefix: string; createdAt: Date },
    plain: string,
    replacesLegacyKey: boolean,
  ): IssuedScanAgentKey {
    return {
      id: row.scanAgentKeyId,
      name: row.name,
      keyPrefix: row.keyPrefix,
      createdAt: row.createdAt,
      key: plain,
      replacesLegacyKey,
      ...(replacesLegacyKey
        ? {
            notice: t(
              "Cette première clé remplace la clé d'installation : celle-ci cesse de valoir. Mettez à jour les agents de numérisation.",
            ),
          }
        : {}),
    };
  }

  /** Trace du journal du tenant : jamais de clé, seulement l'identifiant et l'action. */
  private record(user: AuthUser, id: number, action: 'émise' | 'révoquée' | 'renouvelée'): Promise<void> {
    return this.audit.dataChange({
      userGroupId: user.userGroupId,
      actorFullName: user.fullName ?? user.username,
      objectRef: `scan_agent_key:${id}`,
      newValue: action,
    });
  }

  /** La clé d'installation (variable d'environnement) est-elle rattachée à ce tenant ? */
  private legacyKeyBelongsTo(tenantId: number): boolean {
    if (!this.config.get<string>('SCAN_AGENT_API_KEY')) return false;
    const configured = this.config.get<string | number>('SCAN_AGENT_TENANT_ID');
    if (configured === undefined || configured === null || configured === '') {
      return tenantId === DEFAULT_LEGACY_TENANT_ID;
    }
    return Number(configured) === tenantId;
  }

  private notFound(): NotFoundException {
    return new NotFoundException(t('Clé introuvable'));
  }

  private limitReached(): ConflictException {
    return new ConflictException({
      code: 'SCAN_AGENT_KEY_LIMIT',
      message: t('Nombre maximal de clés actives atteint : révoquez une clé avant d’en émettre une autre.'),
    });
  }
}

import { readMembershipForAuth, runAsPlatform } from '@archivage/db';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { asAuthClient } from './auth-db';
import { authCached } from './auth-cache';
import { hashScanAgentKey } from './scan-agent-key';
import { NO_ACCESS, type TenantAccess } from './tenant-access';

/** Taille maximale acceptée pour un jeton ou une clé présentés (borne le travail sur une entrée hostile). */
const MAX_CREDENTIAL_LENGTH = 8192;
/** La date de dernière utilisation d'une clé d'agent n'est écrite qu'une fois par minute. */
const KEY_TOUCH_INTERVAL_MS = 60_000;
/** Tenant de la clé historique d'installation quand `SCAN_AGENT_TENANT_ID` n'est pas renseigné. */
const DEFAULT_LEGACY_TENANT_ID = 1;

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;
const isEpoch = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0;

function firstHeader(raw: string | string[] | undefined): string | undefined {
  const value = Array.isArray(raw) ? raw[0] : raw;
  return typeof value === 'string' && value.length > 0 && value.length <= MAX_CREDENTIAL_LENGTH
    ? value
    : undefined;
}

function bearerToken(raw: string | string[] | undefined): string | undefined {
  const header = firstHeader(raw);
  if (!header) return undefined;
  const match = /^Bearer\s+(\S+)$/i.exec(header);
  return match?.[1];
}

interface AccountSnapshot {
  accountId: number;
  isDisabled: boolean;
  isOperator: boolean;
  sessionEpoch: number;
}

interface MembershipSnapshot {
  account: AccountSnapshot;
  membership:
    | {
        userId: number;
        tenantId: number;
        isDisabled: boolean;
        sessionEpoch: number;
        tenant: { status: string; sessionEpoch: number };
      }
    | undefined;
}

interface AgentKeyRow {
  scanAgentKeyId: number;
  tenantId: number;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

/**
 * Calcule l'état d'accès d'une requête (jeton Bearer ou clé d'agent) à partir de la base, avec un
 * cache de 10 s (voir `auth-cache.ts`). Ne lève jamais pour un jeton ou une clé invalide : un
 * identifiant inexploitable donne l'état `none` et c'est le `JwtAuthGuard` qui répond 401. Seule
 * une panne de la base remonte (la requête échoue en 500 plutôt que d'ouvrir ou de fermer l'accès
 * à tort).
 */
@Injectable()
export class AuthAccessService {
  private readonly logger = new Logger(AuthAccessService.name);
  /** Dernière écriture de `lastUsedAt` par clé (identifiant de clé -> instant, en ms). */
  private readonly lastTouch = new Map<number, number>();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** La clé d'agent, quand elle est reconnue, l'emporte ; sinon le jeton Bearer. */
  async resolve(headers: Record<string, string | string[] | undefined>): Promise<TenantAccess> {
    const apiKey = firstHeader(headers['x-api-key']);
    if (apiKey) {
      const viaKey = await this.resolveApiKey(apiKey);
      if (viaKey.state !== 'none') return viaKey;
    }
    const token = bearerToken(headers['authorization']);
    return token ? this.resolveBearer(token) : NO_ACCESS;
  }

  // ── Jeton Bearer ──────────────────────────────────────────────────────────────────────────

  async resolveBearer(token: string): Promise<TenantAccess> {
    let raw: unknown;
    try {
      raw = await this.jwt.verifyAsync(token);
    } catch {
      return NO_ACCESS;
    }
    if (!isRecord(raw)) return NO_ACCESS;

    switch (raw.typ) {
      case 'select':
        return this.evaluateAccountToken(raw, 'select');
      case 'platform':
        return this.evaluateAccountToken(raw, 'platform');
      case 'tenant':
        return this.evaluateTenantToken(raw);
      default:
        // Jeton signé par nous mais d'avant les tenants (sans `typ`) : à réauthentifier.
        return { state: 'session_revoked', source: 'jwt' };
    }
  }

  private async evaluateAccountToken(
    raw: Record<string, unknown>,
    tokenType: 'select' | 'platform',
  ): Promise<TenantAccess> {
    const { accountId, aep } = raw;
    if (!isId(accountId) || !isEpoch(aep)) return { state: 'session_revoked', source: 'jwt', tokenType };
    const base: TenantAccess = { state: 'ok', source: 'jwt', tokenType, accountId, userId: null };

    const account = await this.loadAccount(accountId);
    if (!account) return { ...base, state: 'session_revoked' };
    if (account.isDisabled) return { ...base, state: 'account_disabled' };
    if (aep !== account.sessionEpoch) return { ...base, state: 'session_revoked' };
    if (tokenType === 'platform' && !account.isOperator) return { ...base, state: 'session_revoked' };
    return { ...base, isOperator: account.isOperator };
  }

  private async evaluateTenantToken(raw: Record<string, unknown>): Promise<TenantAccess> {
    const { userId, accountId, tenantId, ep, tep, aep } = raw;
    if (
      !isId(userId) ||
      !isId(accountId) ||
      !isId(tenantId) ||
      !isEpoch(ep) ||
      !isEpoch(tep) ||
      !isEpoch(aep)
    ) {
      return { state: 'session_revoked', source: 'jwt', tokenType: 'tenant' };
    }
    const base: TenantAccess = {
      state: 'ok',
      source: 'jwt',
      tokenType: 'tenant',
      tenantId,
      userId,
      accountId,
      isOperator: false,
    };

    const snapshot = await this.loadMembership(accountId, userId);
    const membership = snapshot?.membership;
    if (!snapshot || !membership || membership.tenantId !== tenantId) {
      return { ...base, state: 'session_revoked' };
    }
    // `isOperator` ne donne aucun droit dans un tenant (FR-040) : il est seulement transmis.
    const access: TenantAccess = { ...base, isOperator: snapshot.account.isOperator };
    if (snapshot.account.isDisabled) return { ...access, state: 'account_disabled' };
    if (membership.tenant.status !== 'active') return { ...access, state: 'tenant_suspended' };
    if (membership.isDisabled) return { ...access, state: 'membership_disabled' };
    if (
      aep !== snapshot.account.sessionEpoch ||
      tep !== membership.tenant.sessionEpoch ||
      ep !== membership.sessionEpoch
    ) {
      return { ...access, state: 'session_revoked' };
    }
    return access;
  }

  private loadAccount(accountId: number): Promise<AccountSnapshot | null> {
    return authCached(`acc:${accountId}`, () =>
      runAsPlatform(() =>
        this.prisma.account.findUnique({
          where: { accountId },
          select: { accountId: true, isDisabled: true, isOperator: true, sessionEpoch: true },
        }),
      ),
    );
  }

  /**
   * Compte (plateforme) puis appartenance et tenant (helper d'authentification du socle : l'appartenance
   * est cherchée dans CE compte, un `userId` d'un autre compte donne `null`).
   */
  private loadMembership(accountId: number, userId: number): Promise<MembershipSnapshot | null> {
    return authCached(`mem:${accountId}:${userId}`, async () => {
      const account = await runAsPlatform(() =>
        this.prisma.account.findUnique({
          where: { accountId },
          select: { accountId: true, isDisabled: true, isOperator: true, sessionEpoch: true },
        }),
      );
      if (!account) return null;
      const membership = await readMembershipForAuth(asAuthClient(this.prisma), accountId, userId);
      return { account, membership: membership ?? undefined };
    });
  }

  // ── Clé d'agent de numérisation ───────────────────────────────────────────────────────────

  /**
   * Rattache la clé présentée à un tenant : clé propre (table `scan_agent_key`, empreinte SHA-256)
   * ou clé historique d'installation (variable d'environnement, tenant `SCAN_AGENT_TENANT_ID`,
   * 1 par défaut). Aucun tenant par défaut pour une clé inconnue (FR-019).
   */
  async resolveApiKey(presented: string): Promise<TenantAccess> {
    const row = await this.findOwnKey(presented);
    if (row) {
      if (row.revokedAt) return NO_ACCESS;
      const access = await this.agentAccess(row.tenantId);
      if (access.state === 'ok') await this.touchKey(row);
      return access;
    }

    const legacyTenantId = this.matchLegacyKey(presented);
    if (legacyTenantId === undefined) return NO_ACCESS;
    // FR-059 : la clé d'installation cesse de valoir dès que le tenant a une clé propre active.
    if (await this.hasActiveOwnKey(legacyTenantId)) return NO_ACCESS;
    return this.agentAccess(legacyTenantId);
  }

  private findOwnKey(presented: string): Promise<AgentKeyRow | null> {
    const keyHash = hashScanAgentKey(presented);
    return authCached(`key:${keyHash}`, () =>
      runAsPlatform(() =>
        this.prisma.scanAgentKey.findUnique({
          where: { keyHash },
          select: { scanAgentKeyId: true, tenantId: true, revokedAt: true, lastUsedAt: true },
        }),
      ),
    );
  }

  private hasActiveOwnKey(tenantId: number): Promise<boolean> {
    return authCached(`ownkeys:${tenantId}`, async () => {
      const count = await runAsPlatform(() =>
        this.prisma.scanAgentKey.count({ where: { tenantId, revokedAt: null } }),
      );
      return count > 0;
    });
  }

  /** Tenant de la clé historique si `presented` en est la valeur (comparaison à temps constant). */
  private matchLegacyKey(presented: string): number | undefined {
    const expected = this.config.get<string>('SCAN_AGENT_API_KEY');
    if (!expected) return undefined;
    const a = Buffer.from(presented, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    // Comparaison à temps constant : un `===` laisse fuir la clé caractère par caractère à qui
    // sait mesurer le temps de réponse.
    if (a.length !== b.length || !timingSafeEqual(a, b)) return undefined;

    const configured = this.config.get<string | number>('SCAN_AGENT_TENANT_ID');
    if (configured === undefined || configured === null || configured === '') {
      return DEFAULT_LEGACY_TENANT_ID;
    }
    const tenantId = Number(configured);
    // Valeur illisible : on refuse plutôt que de rattacher la clé à un tenant au hasard.
    return isId(tenantId) ? tenantId : undefined;
  }

  /** Accès de l'agent dans un tenant : `ok` si le tenant existe et est actif, sinon refus. */
  private async agentAccess(tenantId: number): Promise<TenantAccess> {
    const tenant = await authCached(`tenant:${tenantId}`, () =>
      runAsPlatform(() =>
        this.prisma.tenant.findUnique({ where: { tenantId }, select: { status: true } }),
      ),
    );
    if (!tenant) return NO_ACCESS; // tenant inexistant : jamais de repli sur un autre
    return {
      state: tenant.status === 'active' ? 'ok' : 'tenant_suspended',
      source: 'api_key',
      tokenType: 'tenant',
      tenantId,
      userId: null,
      isOperator: false,
    };
  }

  private async touchKey(row: AgentKeyRow): Promise<void> {
    const now = Date.now();
    const last = this.lastTouch.get(row.scanAgentKeyId) ?? row.lastUsedAt?.getTime() ?? 0;
    if (now - last < KEY_TOUCH_INTERVAL_MS) return;
    this.lastTouch.set(row.scanAgentKeyId, now);
    try {
      await runAsPlatform(() =>
        this.prisma.scanAgentKey.update({
          where: { scanAgentKeyId: row.scanAgentKeyId },
          data: { lastUsedAt: new Date(now) },
        }),
      );
    } catch (error) {
      // Le suivi d'usage ne doit jamais refuser un dépôt.
      this.logger.warn(`Date d'usage de la clé d'agent non enregistrée : ${(error as Error).message}`);
    }
  }
}

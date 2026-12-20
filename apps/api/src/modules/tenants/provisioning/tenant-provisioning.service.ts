import { createHash } from 'node:crypto';
import { ConflictException, HttpException, Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { runAsPlatform, runAsTenant } from '@archivage/db';
import { t } from '../../../i18n';
import { PlatformAuditService } from '../../platform/platform-audit.service';
import type { OperatorActor } from '../../platform/platform-actor';
import { PrismaService } from '../../prisma/prisma.service';
import {
  SYSTEM_INPUTATION_TYPES_PORT,
  TENANT_ADMIN_INVITATION_PORT,
  type PreparedInvitation,
  type StarterPackResult,
  type SystemInputationTypesPort,
  type TenantAdminInvitationPort,
  type TenantCreationConflictCode,
} from '../tenants.contracts';
import type { CreateTenantDto, CreateTenantResult, FirstAdminOutcome } from './create-tenant.dto';
import { applyStarterPack } from './tenant-starter-pack';

const TRANSACTION_TIMEOUT_MS = 30_000;

type ConflictField = 'name' | 'slug' | 'firstAdmin.login';

const CONFLICTS: Record<
  Exclude<TenantCreationConflictCode, 'CREATION_KEY_REUSED'>,
  { field: ConflictField; message: () => string }
> = {
  TENANT_NAME_TAKEN: { field: 'name', message: () => t('Un tenant porte déjà ce nom') },
  TENANT_SLUG_TAKEN: { field: 'slug', message: () => t('Un tenant porte déjà cet identifiant court') },
  ADMIN_LOGIN_TAKEN: { field: 'firstAdmin.login', message: () => t("Cet identifiant d'administrateur est déjà utilisé") },
};

function conflict(codes: Array<keyof typeof CONFLICTS>): ConflictException {
  const first = CONFLICTS[codes[0]!];
  return new ConflictException({
    code: codes[0],
    message: first.message(),
    issues: codes.map((code) => ({ field: CONFLICTS[code].field, code })),
  });
}

function creationKeyReused(): ConflictException {
  return new ConflictException({
    code: 'CREATION_KEY_REUSED',
    message: t("Cette clé de création a déjà servi pour un autre tenant"),
    issues: [{ field: 'creationKey', code: 'CREATION_KEY_REUSED' }],
  });
}

/** Cibles d'une violation d'unicité Prisma (noms de colonnes ou d'index), en minuscules ; `null` si ce n'en est pas une. */
function uniqueViolationTargets(err: unknown): string[] | null {
  if (typeof err !== 'object' || err === null) return null;
  const { code, meta } = err as { code?: unknown; meta?: { target?: unknown; constraint?: unknown } };
  if (code !== 'P2002') return null;
  const raw = [meta?.target, meta?.constraint].flatMap((v) => (Array.isArray(v) ? v : v === undefined ? [] : [v]));
  return raw.filter((v): v is string => typeof v === 'string').map((v) => v.toLowerCase());
}

function conflictCodeOfTargets(targets: string[]): keyof typeof CONFLICTS | null {
  const has = (re: RegExp) => targets.some((x) => re.test(x));
  if (has(/^name$|tenant_name/)) return 'TENANT_NAME_TAKEN';
  if (has(/^slug$|tenant_slug/)) return 'TENANT_SLUG_TAKEN';
  if (has(/^login$|account_login/)) return 'ADMIN_LOGIN_TAKEN';
  return null;
}

/** Refus du port pour un identifiant déjà pris, quelle que soit la forme de l'erreur. */
function isLoginTakenError(err: unknown): boolean {
  const targets = uniqueViolationTargets(err);
  if (targets && conflictCodeOfTargets(targets) === 'ADMIN_LOGIN_TAKEN') return true;
  if (err instanceof HttpException) {
    const code = conflictCodeOfException(err);
    return code === 'ADMIN_LOGIN_TAKEN' || code === 'LOGIN_TAKEN';
  }
  return false;
}

/** Clé d'idempotence déduite du contenu de la demande (identité du premier administrateur comprise). */
export function deriveCreationKey(dto: CreateTenantDto): string {
  const admin =
    dto.firstAdmin.mode === 'invitation'
      ? ['invitation', dto.firstAdmin.email.trim().toLowerCase()]
      : ['direct', dto.firstAdmin.login.trim().toLowerCase()];
  const normalized = JSON.stringify([
    dto.name.trim(),
    dto.slug.trim().toLowerCase(),
    dto.locale,
    dto.timeZone,
    admin,
  ]);
  return `auto:${createHash('sha256').update(normalized).digest('hex')}`;
}

const sameName = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

interface ExistingTenant {
  tenantId: number;
  name: string;
  slug: string;
}

interface Created {
  tenant: ExistingTenant;
  firstAdmin: FirstAdminOutcome;
  prepared: PreparedInvitation | null;
}

/**
 * Ouverture d'un tenant en une opération (FR-001 à FR-005) : fiche, jeu de départ, premier
 * administrateur et trace dans le journal sont écrits dans UNE transaction ; la moindre erreur
 * annule tout. Seul l'envoi du message d'invitation a lieu après la validation.
 */
@Injectable()
export class TenantProvisioningService {
  private readonly logger = new Logger(TenantProvisioningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
    @Inject(TENANT_ADMIN_INVITATION_PORT) private readonly invitations: TenantAdminInvitationPort,
    /** Facultatif : fourni par le lot courrier ; absent, les types d'imputation de départ sont créés par libellé. */
    @Optional() @Inject(SYSTEM_INPUTATION_TYPES_PORT) private readonly inputationTypes?: SystemInputationTypesPort,
  ) {}

  async create(dto: CreateTenantDto, actor: OperatorActor): Promise<CreateTenantResult> {
    const name = dto.name.trim();
    const slug = dto.slug.trim().toLowerCase();
    const creationKey = dto.creationKey ?? deriveCreationKey(dto);

    const replay = await this.findByKey(creationKey);
    if (replay) return this.replayOf(replay, name, slug);

    let created: Created;
    try {
      created = await runAsPlatform(() =>
        this.prisma.$transaction((tx) => this.createInTransaction(tx, { dto, name, slug, creationKey, actor }), {
          timeout: TRANSACTION_TIMEOUT_MS,
        }),
      );
    } catch (err) {
      return this.resolveFailure(err, creationKey, name, slug);
    }

    const firstAdmin = created.prepared
      ? await this.deliver(created.prepared, created.firstAdmin, created.tenant.tenantId)
      : created.firstAdmin;
    return {
      tenantId: created.tenant.tenantId,
      slug: created.tenant.slug,
      name: created.tenant.name,
      status: 'active',
      replayed: false,
      firstAdmin,
    };
  }

  // --- transaction ---------------------------------------------------------------------------

  private async createInTransaction(
    tx: Parameters<Parameters<PrismaService['$transaction']>[0]>[0],
    input: { dto: CreateTenantDto; name: string; slug: string; creationKey: string; actor: OperatorActor },
  ): Promise<Created> {
    const { dto, name, slug, creationKey, actor } = input;

    // Contrôles préalables : l'exploitant voit TOUTES les causes de refus d'un coup.
    const taken: Array<keyof typeof CONFLICTS> = [];
    if (await tx.tenant.findFirst({ where: { name: { equals: name, mode: 'insensitive' } }, select: { tenantId: true } })) {
      taken.push('TENANT_NAME_TAKEN');
    }
    if (await tx.tenant.findUnique({ where: { slug }, select: { tenantId: true } })) taken.push('TENANT_SLUG_TAKEN');
    if (
      dto.firstAdmin.mode === 'direct' &&
      (await tx.account.findFirst({
        where: { login: { equals: dto.firstAdmin.login.trim(), mode: 'insensitive' } },
        select: { accountId: true },
      }))
    ) {
      taken.push('ADMIN_LOGIN_TAKEN');
    }
    if (taken.length > 0) throw conflict(taken);

    const tenant = await tx.tenant.create({
      data: {
        name,
        slug,
        legalName: dto.legalName,
        contactEmail: dto.contactEmail,
        contactPhone: dto.contactPhone,
        address: dto.address,
        country: dto.country,
        locale: dto.locale,
        timeZone: dto.timeZone,
        status: 'active',
        creationKey,
      },
      select: { tenantId: true, name: true, slug: true },
    });

    const inputationTypes = this.inputationTypes;
    const pack: StarterPackResult = await runAsTenant(tenant.tenantId, async () => {
      const result = await applyStarterPack(tx, tenant.tenantId, { skipInputationTypes: !!inputationTypes });
      if (inputationTypes) await inputationTypes.ensureSystemInputationTypes(tx);
      return result;
    });

    let firstAdmin: FirstAdminOutcome;
    let prepared: PreparedInvitation | null = null;
    if (dto.firstAdmin.mode === 'invitation') {
      prepared = await this.invitations.prepare(
        {
          tenantId: tenant.tenantId,
          email: dto.firstAdmin.email.trim().toLowerCase(),
          displayName: dto.firstAdmin.name,
          roleId: pack.adminRoleId,
          kind: 'member',
          invitedByAccountId: actor.accountId,
        },
        tx,
      );
      // Provisoire : l'état d'envoi est fixé après la validation.
      firstAdmin = {
        mode: 'invitation',
        invitationId: prepared.invitationId,
        expiresAt: prepared.expiresAt,
        deliveryStatus: 'not_sent',
      };
    } else {
      try {
        const direct = await this.invitations.createDirectAdmin(
          {
            tenantId: tenant.tenantId,
            login: dto.firstAdmin.login.trim(),
            firstName: dto.firstAdmin.firstName,
            lastName: dto.firstAdmin.lastName,
            roleId: pack.adminRoleId,
            groupId: pack.adminGroupId,
            createdByAccountId: actor.accountId,
          },
          tx,
        );
        firstAdmin = {
          mode: 'direct',
          userId: direct.userId,
          login: direct.login,
          provisionalPassword: direct.provisionalPassword,
        };
      } catch (err) {
        if (isLoginTakenError(err)) throw conflict(['ADMIN_LOGIN_TAKEN']);
        throw err;
      }
    }

    // Jamais de mot de passe ni de jeton dans la trace.
    await this.audit.record(
      {
        actorAccountId: actor.accountId,
        action: 'tenant.create',
        objectType: 'tenant',
        objectId: tenant.tenantId,
        tenantId: tenant.tenantId,
        details: { slug: tenant.slug, name: tenant.name, firstAdminMode: dto.firstAdmin.mode },
      },
      tx,
    );

    return { tenant, firstAdmin, prepared };
  }

  // --- après validation ----------------------------------------------------------------------

  private async deliver(
    prepared: PreparedInvitation,
    outcome: FirstAdminOutcome,
    tenantId: number,
  ): Promise<FirstAdminOutcome> {
    if (outcome.mode !== 'invitation') return outcome;
    let sent = false;
    try {
      sent = await prepared.deliver();
    } catch {
      // Le message d'erreur d'un transport peut contenir le lien : on ne journalise que le fait.
      this.logger.warn(`Envoi de l'invitation du premier administrateur impossible (tenant ${tenantId})`);
    }
    return { ...outcome, deliveryStatus: sent ? 'sent' : 'not_sent' };
  }

  // --- idempotence et traduction des refus -----------------------------------------------------

  private findByKey(creationKey: string): Promise<ExistingTenant | null> {
    return runAsPlatform(() =>
      this.prisma.tenant.findUnique({
        where: { creationKey },
        select: { tenantId: true, name: true, slug: true },
      }),
    );
  }

  /** Même clé : demande identique (nom et identifiant court) = rejeu ; sinon refus. */
  private replayOf(existing: ExistingTenant, name: string, slug: string): CreateTenantResult {
    if (!sameName(existing.name, name) || existing.slug !== slug) throw creationKeyReused();
    return { tenantId: existing.tenantId, slug: existing.slug, name: existing.name, status: 'active', replayed: true };
  }

  /**
   * Traduit une erreur de la transaction. Deux demandes identiques simultanées : la perdante échoue
   * sur une unicité (nom, identifiant court ou clé selon l'index qui l'attrape) ; on relit alors le
   * tenant par sa clé et on rejoue la réponse. Rend le rejeu, ou lève le refus à montrer.
   */
  private async resolveFailure(err: unknown, creationKey: string, name: string, slug: string): Promise<CreateTenantResult> {
    const targets = uniqueViolationTargets(err);
    const raceCandidate =
      targets !== null || (err instanceof ConflictException && conflictCodeOfException(err) !== 'ADMIN_LOGIN_TAKEN');
    if (raceCandidate) {
      const existing = await this.findByKey(creationKey);
      if (existing) return this.replayOf(existing, name, slug);
    }
    const code = targets ? conflictCodeOfTargets(targets) : null;
    if (code) throw conflict([code]);
    throw err;
  }
}

function conflictCodeOfException(err: HttpException): unknown {
  const body = err.getResponse();
  return typeof body === 'object' && body !== null ? (body as { code?: unknown }).code : undefined;
}

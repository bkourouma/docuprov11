import { realpathSync } from 'node:fs';
import * as path from 'node:path';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { currentTenantId, Prisma, runAsPlatform } from '@archivage/db';
import { t } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import { PlatformAuditService } from '../platform/platform-audit.service';
import type { OperatorActor } from '../platform/platform-actor';
import {
  isPathWithin,
  normalizeFolderRoot,
  normalizeHostRoot,
  pathsOverlap,
  RootValueError,
} from './connector-root-path';
import type { CreateConnectorRootDto } from './connector-roots.dto';

/** Jeton facultatif : résolution des liens symboliques (tests : faux). */
export const CONNECTOR_ROOT_REALPATH = Symbol('CONNECTOR_ROOT_REALPATH');
export type RealpathFn = (value: string) => string;

/** Verrou consultatif qui sérialise les créations de racines (contrôle de recouvrement inter-tenants). */
export const CONNECTOR_ROOT_LOCK = 7_340_033;

export interface ConnectorRootView {
  connectorRootId: number;
  tenantId: number;
  kind: string;
  value: string;
  label: string | null;
  createdAt: Date;
}

const SELECT = {
  connectorRootId: true,
  tenantId: true,
  kind: true,
  value: true,
  label: true,
  createdAt: true,
} as const;

/** Résout les liens symboliques ; lève si le chemin n'existe pas (le service remonte alors à l'ancêtre existant). */
const defaultRealpath: RealpathFn = (value) => realpathSync(value);

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002';
}

function taken(): ConflictException {
  return new ConflictException({
    code: 'CONNECTOR_ROOT_TAKEN',
    message: t('Cette racine est déjà attribuée'),
    issues: [{ field: 'value', code: 'CONNECTOR_ROOT_TAKEN' }],
  });
}

/**
 * Racines de dossiers partagés et hôtes internes autorisés, par tenant. Écriture réservée à
 * l'exploitant ; la consultation (`isFolderAllowed`, `isHostAllowed`) s'exécute dans le contexte
 * du tenant courant et ne voit jamais les racines d'un autre tenant.
 */
@Injectable()
export class ConnectorRootsService {
  private readonly realpath: RealpathFn;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: PlatformAuditService,
    @Optional() @Inject(CONNECTOR_ROOT_REALPATH) realpath?: RealpathFn,
  ) {
    this.realpath = realpath ?? defaultRealpath;
  }

  list(tenantId?: number): Promise<ConnectorRootView[]> {
    return runAsPlatform(() =>
      this.prisma.connectorRoot.findMany({
        where: tenantId !== undefined ? { tenantId } : {},
        orderBy: { connectorRootId: 'asc' },
        select: SELECT,
      }),
    );
  }

  async create(dto: CreateConnectorRootDto, actor: OperatorActor): Promise<ConnectorRootView> {
    const value = this.normalize(dto.kind, dto.value);
    const label = dto.label?.trim() ? dto.label.trim() : null;
    // Formes à comparer : la valeur saisie et sa résolution sur le disque (liens symboliques).
    const candidates = dto.kind === 'folder' ? this.folderForms(value) : [];
    const vaultForms = dto.kind === 'folder' ? this.vaultForms() : [];

    try {
      return await runAsPlatform(() =>
        this.prisma.$transaction(async (tx) => {
          // $executeRaw : pg_advisory_xact_lock() renvoie `void`, que $queryRaw ne sait pas désérialiser.
          await tx.$executeRaw(Prisma.sql`SELECT pg_advisory_xact_lock(${CONNECTOR_ROOT_LOCK}::bigint)`);

          const tenant = await tx.tenant.findUnique({
            where: { tenantId: dto.tenantId },
            select: { tenantId: true },
          });
          if (!tenant) throw new NotFoundException(t('Organisation introuvable'));

          const same = await tx.connectorRoot.findUnique({
            where: { kind_value: { kind: dto.kind, value } },
            select: { connectorRootId: true },
          });
          if (same) throw taken();

          if (dto.kind === 'folder') {
            if (vaultForms.length === 0 || candidates.some((c) => vaultForms.some((v) => pathsOverlap(c, v)))) {
              throw new ConflictException({
                code: 'CONNECTOR_ROOT_ARCHIVE_VAULT',
                message: t('Ce dossier recouvre le coffre des archives (ARCHIVES_PATH) : choisissez un dossier distinct.'),
                issues: [{ field: 'value', code: 'CONNECTOR_ROOT_ARCHIVE_VAULT' }],
              });
            }
            const others = await tx.connectorRoot.findMany({
              where: { kind: 'folder', tenantId: { not: dto.tenantId } },
              select: { value: true },
            });
            // Formes de chaque racine stockée : valeur normalisée + forme résolue (repli : la valeur normalisée).
            const overlaps = others.some((o) => {
              const stored = this.folderForms(o.value);
              return candidates.some((c) => stored.some((s) => pathsOverlap(c, s)));
            });
            if (overlaps) {
              throw new ConflictException({
                code: 'CONNECTOR_ROOT_OVERLAP',
                message: t('Ce dossier recoupe la racine d’une autre organisation.'),
                issues: [{ field: 'value', code: 'CONNECTOR_ROOT_OVERLAP' }],
              });
            }
          }

          const created = await tx.connectorRoot.create({
            data: { tenantId: dto.tenantId, kind: dto.kind, value, label },
            select: SELECT,
          });
          await this.audit.record(
            {
              actorAccountId: actor.accountId,
              action: 'connector_root.create',
              objectType: 'connector_root',
              objectId: created.connectorRootId,
              tenantId: dto.tenantId,
              details: { kind: dto.kind, value },
            },
            tx,
          );
          return created;
        }),
      );
    } catch (error) {
      if (isUniqueViolation(error)) throw taken();
      throw error;
    }
  }

  async remove(id: number, actor: OperatorActor): Promise<void> {
    await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        const root = await tx.connectorRoot.findUnique({ where: { connectorRootId: id }, select: SELECT });
        if (!root) throw new NotFoundException(t('Racine introuvable'));
        // `deleteMany` : une suppression simultanée (double clic) donne « introuvable », pas une erreur.
        const { count } = await tx.connectorRoot.deleteMany({ where: { connectorRootId: id } });
        if (count === 0) throw new NotFoundException(t('Racine introuvable'));
        await this.audit.record(
          {
            actorAccountId: actor.accountId,
            action: 'connector_root.delete',
            objectType: 'connector_root',
            objectId: id,
            tenantId: root.tenantId,
            details: { kind: root.kind, value: root.value },
          },
          tx,
        );
      }),
    );
  }

  /** Consultation (contexte tenant courant) : le chemin est-il égal à une racine du tenant, ou sous elle ? */
  async isFolderAllowed(candidate: string): Promise<boolean> {
    let normalized: string;
    try {
      normalized = normalizeFolderRoot(candidate);
    } catch {
      return false;
    }
    const roots = await this.prisma.connectorRoot.findMany({
      where: { tenantId: currentTenantId(), kind: 'folder' },
      select: { value: true },
    });
    return roots.some((r) => isPathWithin(normalized, r.value));
  }

  /** Consultation (contexte tenant courant) : l'hôte est-il égal à un hôte autorisé du tenant ? */
  async isHostAllowed(candidate: string): Promise<boolean> {
    let host: string;
    try {
      host = normalizeHostRoot(candidate);
    } catch {
      return false;
    }
    const roots = await this.prisma.connectorRoot.findMany({
      where: { tenantId: currentTenantId(), kind: 'host' },
      select: { value: true },
    });
    return roots.some((r) => r.value === host);
  }

  private normalize(kind: 'folder' | 'host', raw: string): string {
    try {
      return kind === 'folder' ? normalizeFolderRoot(raw) : normalizeHostRoot(raw);
    } catch (error) {
      if (error instanceof RootValueError) throw new BadRequestException(t(error.message));
      throw error;
    }
  }

  /** Valeur normalisée + sa forme résolue (liens symboliques) quand elle diffère. */
  private folderForms(value: string): string[] {
    const resolved = this.resolveFolder(value);
    return resolved !== null && resolved.toLowerCase() !== value.toLowerCase() ? [value, resolved] : [value];
  }

  /**
   * Forme résolue d'un chemin : `realpath` du plus proche ancêtre existant, puis ré-ajout de la queue
   * qui n'existe pas encore. `null` si rien n'est résoluble (la valeur normalisée sert alors seule).
   */
  private resolveFolder(value: string): string | null {
    const tail: string[] = [];
    let current = value;
    for (;;) {
      try {
        const base = this.realpath(current).replace(/[\\/]+$/, '');
        return normalizeFolderRoot([base, ...tail].join('/') || '/');
      } catch (error) {
        if (error instanceof RootValueError) return null;
      }
      const index = current.lastIndexOf('/');
      const isUnc = current.startsWith('//');
      const depth = current.split('/').filter((part) => part !== '').length;
      if (index < 0 || current === '/' || (isUnc && depth <= 2) || /^[A-Za-z]:\/?$/.test(current)) return null;
      tail.unshift(current.slice(index + 1));
      current = index === 0 ? '/' : current.slice(0, index);
      if (/^[A-Za-z]:$/.test(current)) current = `${current}/`;
    }
  }

  /** Formes du coffre des archives ; vide si le coffre est inexploitable (refus par prudence). */
  private vaultForms(): string[] {
    const configured = this.config.get<string>('ARCHIVES_PATH');
    if (!configured) return [];
    try {
      return this.folderForms(normalizeFolderRoot(path.resolve(configured)));
    } catch {
      return [];
    }
  }
}

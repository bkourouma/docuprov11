import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Prisma, runAsPlatform } from '@archivage/db';
import { t } from '../../i18n';
import { invalidateAuthCache } from '../auth/auth-cache';
import type { OperatorActor } from '../platform/platform-actor';
import { PlatformAuditService } from '../platform/platform-audit.service';
import { PrismaService } from '../prisma/prisma.service';
import type { TenantLifecycleEvent, TenantLifecycleListener } from './tenants.contracts';

export interface TenantTransitionResult {
  tenantId: number;
  status: 'active' | 'suspended';
  /** `false` : le tenant était déjà dans l'état demandé (rien n'a changé, la demande est tracée). */
  changed: boolean;
  at: Date;
}

type Transition = 'suspend' | 'reactivate';

const TARGET_STATUS = { suspend: 'suspended', reactivate: 'active' } as const;

/**
 * Suspension et réactivation d'un tenant (FR-005..FR-007). L'état est verrouillé le temps de la
 * transition : deux demandes simultanées s'enchaînent, la dernière l'emporte et les deux sont
 * journalisées. La date enregistrée est prise une fois le verrou obtenu : l'attente n'est jamais
 * comptée, et les dates suivent l'ordre des transitions (le worker en déduit les échéances à retenir). `sessionEpoch` n'est pas touché : une réactivation rend l'accès sans reconnexion.
 */
@Injectable()
export class TenantLifecycleService {
  private readonly logger = new Logger(TenantLifecycleService.name);
  private readonly listeners: TenantLifecycleListener[] = [];

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: PlatformAuditService,
  ) {}

  /** Abonne un traitement aux changements d'état (suspension, réactivation). */
  registerListener(listener: TenantLifecycleListener): void {
    this.listeners.push(listener);
  }

  suspend(tenantId: number, reason: string, actor: OperatorActor): Promise<TenantTransitionResult> {
    return this.transition('suspend', tenantId, reason, actor);
  }

  reactivate(tenantId: number, reason: string, actor: OperatorActor): Promise<TenantTransitionResult> {
    return this.transition('reactivate', tenantId, reason, actor);
  }

  private async transition(
    kind: Transition,
    tenantId: number,
    reason: string,
    actor: OperatorActor,
  ): Promise<TenantTransitionResult> {
    const target = TARGET_STATUS[kind];

    const outcome = await runAsPlatform(() =>
      this.prisma.$transaction(async (tx) => {
        const rows = await tx.$queryRaw<{ status: string }[]>(
          Prisma.sql`SELECT status FROM tenant WHERE tenant_id = ${tenantId} FOR UPDATE`,
        );
        const row = rows[0];
        if (!row) throw new NotFoundException(t('Organisation introuvable'));
        const at = new Date();

        const changed = row.status !== target;
        let suspendedAt: Date | null = null;
        if (changed) {
          if (kind === 'reactivate') {
            const last = await tx.tenantSuspension.findFirst({
              where: { tenantId, action: 'suspend' },
              select: { createdAt: true },
              orderBy: [{ createdAt: 'desc' }, { tenantSuspensionId: 'desc' }],
            });
            suspendedAt = last?.createdAt ?? null;
          } else {
            suspendedAt = at;
          }
          await tx.tenant.update({ where: { tenantId }, data: { status: target }, select: { tenantId: true } });
          await tx.tenantSuspension.create({
            data: { tenantId, action: kind, reason, actorAccountId: actor.accountId, createdAt: at },
            select: { tenantSuspensionId: true },
          });
        }

        // Tracé dans tous les cas : une demande sans effet reste une action de l'exploitant.
        await this.audit.record(
          {
            actorAccountId: actor.accountId,
            action: `tenant.${kind}`,
            objectType: 'tenant',
            objectId: tenantId,
            tenantId,
            reason,
            details: { changed, from: row.status, to: target },
          },
          tx,
        );
        return { changed, suspendedAt, at };
      }),
    );

    // Effet immédiat sur cette instance ; les autres appliquent le changement à l'expiration du cache.
    invalidateAuthCache();

    const { changed, suspendedAt, at } = outcome;
    if (changed) {
      await this.notify(kind, { tenantId, suspendedAt, at, actorAccountId: actor.accountId });
    }
    return { tenantId, status: target, changed, at };
  }

  /** Un abonné en erreur n'annule pas la transition et n'empêche pas les suivants. */
  private async notify(kind: Transition, event: TenantLifecycleEvent): Promise<void> {
    for (const listener of this.listeners) {
      const handler = kind === 'suspend' ? listener.onSuspended : listener.onReactivated;
      if (!handler) continue;
      try {
        await handler.call(listener, event);
      } catch (error) {
        this.logger.error(
          `Abonné du cycle de vie en erreur (${kind}, tenant ${event.tenantId}) : ${
            error instanceof Error ? error.message : 'erreur inconnue'
          }`,
        );
      }
    }
  }
}

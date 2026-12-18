import { Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { getTenantContext, runAsTenant } from '@archivage/db';
import { type Locale, localeOfUserRecord, tFor } from '../../../i18n';
import { NotificationsService } from '../../notifications/notifications.service';
import { PrismaService } from '../../prisma/prisma.service';
import type { WfAssigneeRef, WfEngineEvent } from '../engine/engine.types';
import { WorkflowEventsPublisher } from './workflow-events';

/** Plafond de destinataires par événement (bénéficiaire groupe / rôle étendu à ses membres). */
export const MAX_NOTIFIED_MEMBERS = 200;
/** `notification.target_id` est un INT : au-delà, on n'ajoute pas de lien. */
const INT32_MAX = 2_147_483_647;

const INSTANCE_MESSAGES: Record<string, string> = {
  'instance.completed': 'Votre workflow est terminé.',
  'instance.failed': "Votre workflow a échoué : consultez le détail de l'instance.",
  'instance.cancelled': 'Votre workflow a été annulé.',
  'instance.suspended': 'Votre workflow a été suspendu.',
};

/** Message d'un événement dans la langue du destinataire (clé + variables si le moteur les fournit). */
function eventMessage(event: WfEngineEvent, locale: Locale): string {
  if (event.messageKey !== undefined) return tFor(locale, event.messageKey, event.messageVars);
  return event.message ?? '';
}

/**
 * Notifie via `NotificationsService` APRÈS commit (appelé par `WorkflowEventsPublisher`) :
 *  - task.assigned / task.delegated : le bénéficiaire ; un groupe ou un rôle est étendu à ses membres
 *    actifs (plafond {@link MAX_NOTIFIED_MEMBERS}) ;
 *  - instance.completed / failed / cancelled / suspended : le lanceur.
 * Un échec de notification (un destinataire ou tous) est journalisé et n'interrompt rien.
 */
@Injectable()
export class WorkflowNotificationsListener implements OnModuleInit {
  private readonly logger = new Logger(WorkflowNotificationsListener.name);

  constructor(
    private readonly publisher: WorkflowEventsPublisher,
    private readonly notifications: NotificationsService,
    private readonly prisma: PrismaService,
  ) {}

  onModuleInit(): void {
    this.publisher.subscribe((events) => this.handle(events));
  }

  async handle(events: readonly WfEngineEvent[]): Promise<void> {
    // Écouteur exécuté dans le contexte du tenant de l'événement ; sans contexte, rien n'est notifié.
    const tenant = getTenantContext();
    if (!tenant) {
      this.logger.error('notifications workflow ignorées : aucun contexte tenant');
      return;
    }
    await runAsTenant(tenant, () => this.handleAll(events));
  }

  private async handleAll(events: readonly WfEngineEvent[]): Promise<void> {
    for (const event of events) {
      try {
        await this.handleOne(event);
      } catch (err) {
        this.logger.error(
          `notification workflow ${event.type} en échec (ignorée) : ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }

  private async handleOne(event: WfEngineEvent): Promise<void> {
    if (event.type === 'task.assigned' || event.type === 'task.delegated') {
      if (!event.assignee) return;
      const recipients = await this.expandAssignee(event.assignee);
      const title = event.title;
      const render = (locale: Locale): string => {
        if (event.message !== undefined) return eventMessage(event, locale);
        const shown = title ?? tFor(locale, 'Tâche de workflow');
        return tFor(
          locale,
          event.type === 'task.delegated' ? 'Une tâche vous a été déléguée : {title}.' : 'Nouvelle tâche à traiter : {title}.',
          { title: shown },
        );
      };
      await this.notifyAll(recipients, render, event.taskId);
      return;
    }
    const fallback = INSTANCE_MESSAGES[event.type];
    if (fallback && event.startedBy != null) {
      await this.notifyAll(
        [event.startedBy],
        (locale) => (event.message !== undefined ? eventMessage(event, locale) : tFor(locale, fallback)),
        undefined,
      );
    }
  }

  /**
   * Destinataires du tenant courant et leur langue (`user_group_id` -> `app_user.locale`). Un identifiant
   * absent du tenant n'est pas retourné : il n'est jamais notifié. Une erreur de lecture remonte (rien n'est envoyé).
   */
  private async localesOf(recipients: readonly number[]): Promise<Map<number, Locale>> {
    const locales = new Map<number, Locale>();
    if (recipients.length === 0) return locales;
    const rows = await this.prisma.appUserGroup.findMany({
      where: { userGroupId: { in: [...recipients] } },
      select: { userGroupId: true, user: { select: { locale: true } } },
    });
    for (const row of Array.isArray(rows) ? rows : []) {
      locales.set(row.userGroupId, localeOfUserRecord(row.user));
    }
    return locales;
  }

  /** Utilisateur => lui-même ; groupe / rôle => `user_group_id` des membres actifs (plafonné). */
  async expandAssignee(assignee: WfAssigneeRef): Promise<number[]> {
    if (assignee.userGroupId != null) return [assignee.userGroupId];
    if (assignee.groupId != null) {
      const rows = await this.prisma.appUserGroup.findMany({
        where: { groupId: assignee.groupId, group: { isActive: true }, user: { isDisabled: false } },
        select: { userGroupId: true },
        orderBy: { userGroupId: 'asc' },
        take: MAX_NOTIFIED_MEMBERS,
      });
      return [...new Set(rows.map((r) => r.userGroupId))];
    }
    if (assignee.roleId != null) {
      const rows = await this.prisma.appUserGroup.findMany({
        where: { user: { roleId: assignee.roleId, isDisabled: false, role: { isActive: true } } },
        select: { userGroupId: true },
        orderBy: { userGroupId: 'asc' },
        take: MAX_NOTIFIED_MEMBERS,
      });
      return [...new Set(rows.map((r) => r.userGroupId))];
    }
    return [];
  }

  private async notifyAll(
    recipients: readonly number[],
    message: (locale: Locale) => string,
    taskId: string | undefined,
  ): Promise<void> {
    const locales = await this.localesOf(recipients);
    const members = recipients.filter((id) => locales.has(id));
    const parsed = taskId !== undefined && /^\d{1,18}$/.test(taskId) ? Number(taskId) : null;
    const targetId = parsed !== null && parsed <= INT32_MAX ? parsed : null;
    const results = await Promise.allSettled(
      members.map((recipientUserGroupId) =>
        this.notifications.create({
          recipientUserGroupId,
          message: message(locales.get(recipientUserGroupId) ?? 'fr'),
          targetType: 'workflow_task',
          targetId,
        }),
      ),
    );
    for (const r of results) {
      if (r.status === 'rejected') {
        this.logger.error(
          `notification workflow non envoyée (ignorée) : ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`,
        );
      }
    }
  }
}

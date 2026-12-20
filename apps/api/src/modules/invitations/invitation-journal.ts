import type { Logger } from '@nestjs/common';
import type { AuditActor, AuditService } from '../audit/audit.service';

/** Natures d'événement inscrites au journal du tenant (`new_value`). */
export type InvitationEvent = 'invited' | 'resent' | 'revoked' | 'accepted';

/**
 * Inscrit un événement d'invitation au journal du tenant COURANT (FR-063). Aucun secret : seul
 * l'identifiant de l'invitation est écrit. Un échec du journal ne défait jamais l'action : il est
 * consigné puis avalé.
 */
export async function recordInvitationEvent(
  audit: AuditService,
  logger: Logger,
  actor: AuditActor | null,
  invitationId: number,
  event: InvitationEvent,
): Promise<void> {
  try {
    await audit.record(actor, { objectRef: `tenant_invitation:${invitationId}`, newValue: event });
  } catch (error) {
    logger.warn(`Journal des invitations non écrit (${event}) : ${(error as Error).message}`);
  }
}

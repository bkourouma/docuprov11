import { type Prisma, runAsPlatform, runAsTenant } from '@archivage/db';
import type { PrismaService } from '../prisma/prisma.service';

/**
 * Légitimité d'une invitation en attente, relue au moment où elle sert (consultation, acceptation) :
 * elle vaut tant que son dernier émetteur (`invitedByAccountId`, mis à jour au renvoi) est habilité.
 *
 *  - Invitation ordinaire : l'émetteur est toujours un membre actif du tenant (ni l'appartenance ni
 *    le compte ne sont désactivés).
 *  - Invitation d'administrateur, ou portant le rôle système : il est en plus toujours administrateur.
 *  - Invitation émise par l'exploitant de la plateforme : elle ne dépend d'aucune appartenance et
 *    reste acceptable, même si le compte exploitant a changé depuis.
 */

/** Client accepté : celui de l'application ou celui d'une transaction interactive. */
export type LegitimacyDb = Pick<PrismaService, 'tenantInvitation' | 'platformAudit' | 'appUser' | 'role'>;

/** Colonnes de l'invitation nécessaires au contrôle. */
export const LEGITIMACY_SELECT = {
  tenantInvitationId: true,
  tenantId: true,
  roleId: true,
  isAdmin: true,
  kind: true,
  invitedByAccountId: true,
} satisfies Prisma.TenantInvitationSelect;

export type LegitimacyRow = Prisma.TenantInvitationGetPayload<{ select: typeof LEGITIMACY_SELECT }>;

export async function isLegitimateInvitation(db: LegitimacyDb, invitation: LegitimacyRow): Promise<boolean> {
  if (await isPlatformIssued(db, invitation)) return true;
  const { invitedByAccountId: accountId, roleId } = invitation;
  if (accountId === null) return false;
  return runAsTenant(invitation.tenantId, async () => {
    const issuer = await db.appUser.findFirst({
      where: { accountId },
      select: { isAdmin: true, isDisabled: true, account: { select: { isDisabled: true } } },
    });
    if (!issuer || issuer.isDisabled || issuer.account.isDisabled) return false;
    if (issuer.isAdmin) return true;
    if (invitation.isAdmin) return false;
    if (roleId === null) return true;
    const role = await db.role.findFirst({ where: { roleId }, select: { isSystem: true } });
    return role?.isSystem !== true;
  });
}

/**
 * Invitation émise par l'exploitant. `support_admin` n'est écrit que par la console. Le premier
 * administrateur a la même nature (`member`) qu'une invitation de tenant : c'est le journal de la
 * plateforme, en ajout seul et écrit dans la même transaction que l'invitation, qui fait foi. La
 * qualité actuelle du compte (`isOperator`) ne suffirait pas : elle se retire, et elle ne donne aucun
 * droit dans un tenant (FR-040).
 */
async function isPlatformIssued(db: LegitimacyDb, invitation: LegitimacyRow): Promise<boolean> {
  if (invitation.kind === 'support_admin') return true;
  // L'exploitant n'émet que des invitations d'administrateur.
  if (!invitation.isAdmin || invitation.invitedByAccountId === null) return false;
  const { tenantInvitationId, tenantId, invitedByAccountId } = invitation;
  return runAsPlatform(async () => {
    // Création du tenant : sa trace ne nomme pas l'invitation, qui est la toute première du tenant.
    const first = await db.tenantInvitation.findFirst({
      where: { tenantId },
      orderBy: { tenantInvitationId: 'asc' },
      select: { tenantInvitationId: true },
    });
    const trace = await db.platformAudit.findFirst({
      where: {
        tenantId,
        actorAccountId: invitedByAccountId,
        OR: [
          { action: 'tenant.admin_invite', objectType: 'tenant_invitation', objectId: String(tenantInvitationId) },
          ...(first?.tenantInvitationId === tenantInvitationId
            ? [{ action: 'tenant.create', objectType: 'tenant', objectId: String(tenantId) }]
            : []),
        ],
      },
      select: { auditId: true },
    });
    return trace !== null;
  });
}

/**
 * Règles pures des invitations (FR-029 à FR-032) : adresse normalisée, échéance, statut affiché.
 * Aucune dépendance Nest ni base : testable seule.
 */

/** Validité d'une invitation, du renvoi compris (FR-029, FR-030). */
export const INVITATION_VALIDITY_DAYS = 7;

/** Statuts stockés (CHECK `ck_tenant_invitation_status`) ; `expired` s'y ajoute en lecture. */
export type InvitationStatus = 'pending' | 'accepted' | 'expired' | 'revoked';

/** Adresse comparée et stockée en minuscules, espaces retirés. */
export function normalizeInvitationEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** Échéance d'une invitation émise (ou renvoyée) à l'instant `from`. */
export function invitationExpiry(from: Date = new Date()): Date {
  return new Date(from.getTime() + INVITATION_VALIDITY_DAYS * 24 * 60 * 60 * 1000);
}

/**
 * Statut présenté : une invitation `pending` dont l'échéance est passée s'affiche `expired`
 * (l'échéance est exclusive : à l'instant exact elle est échue, comme `expiresAt > now` en base).
 */
export function displayStatus(
  row: { status: string; expiresAt: Date },
  now: Date = new Date(),
): InvitationStatus {
  if (row.status === 'pending' && row.expiresAt.getTime() <= now.getTime()) return 'expired';
  return row.status as InvitationStatus;
}

/** Une invitation peut encore être acceptée : en attente ET non échue. */
export function isAcceptable(row: { status: string; expiresAt: Date }, now: Date = new Date()): boolean {
  return displayStatus(row, now) === 'pending';
}

/**
 * Adresse PROUVÉE d'un compte comparée à l'adresse invitée (FR-054). Une adresse de contact non
 * prouvée n'est jamais transmise ici : l'appelant ne passe que `account.email`.
 */
export function provenAddressMatches(
  provenEmail: string | null | undefined,
  invitedEmail: string,
): boolean {
  if (!provenEmail) return false;
  return normalizeInvitationEmail(provenEmail) === normalizeInvitationEmail(invitedEmail);
}

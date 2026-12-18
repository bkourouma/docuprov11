/**
 * Invitations émises par l'administrateur d'un tenant : types, client d'API, règles d'affichage.
 * Aucun jeton d'invitation n'est jamais renvoyé ni affiché. Testé dans `invitations-admin.test.ts`.
 */

import { ApiError, apiJson, errorMessage } from './api';
import type { TFunction } from '../i18n/types';
import { createTranslator } from '../i18n/translate';
import type { MarkTone } from '../components/StateMark';
import type { Outcome } from './users-admin';

const frT: TFunction = createTranslator('fr').t;

/** `expired` est calculé à la lecture (en attente dont l'échéance est passée). */
export type InvitationStatus = 'pending' | 'accepted' | 'revoked' | 'expired';
export type InvitationScope = 'open' | 'all';

export interface Invitation {
  id: number;
  email: string;
  roleId: number | null;
  roleName: string | null;
  isAdmin: boolean;
  kind: string;
  status: InvitationStatus;
  expiresAt: string;
  createdAt: string;
  acceptedAt: string | null;
}

/** Réponse d'une émission ou d'un renvoi. */
export interface InvitationWriteResult extends Invitation {
  /** Faux : le canal e-mail est inactif, l'invitation existe mais aucun message n'est parti. */
  emailSent: boolean;
}

const STATUS_LABELS: Record<InvitationStatus, string> = {
  pending: 'En attente',
  accepted: 'Acceptée',
  revoked: 'Révoquée',
  expired: 'Expirée',
};

const STATUS_TONES: Record<InvitationStatus, MarkTone> = {
  pending: 'info',
  accepted: 'success',
  revoked: 'neutral',
  expired: 'warning',
};

export function invitationStatusLabel(status: string, t: TFunction = frT): string {
  return Object.hasOwn(STATUS_LABELS, status) ? t(STATUS_LABELS[status as InvitationStatus]) : status;
}

export function invitationStatusTone(status: string): MarkTone {
  return Object.hasOwn(STATUS_TONES, status) ? STATUS_TONES[status as InvitationStatus] : 'neutral';
}

/**
 * Renvoi et révocation : invitations de membre encore ouvertes (en attente ou échues). Les
 * invitations d'une autre nature (gérées par l'exploitant) n'ont pas d'action ici.
 */
export function invitationActions(inv: Pick<Invitation, 'status' | 'kind'>): {
  resend: boolean;
  revoke: boolean;
} {
  const open = inv.kind === 'member' && (inv.status === 'pending' || inv.status === 'expired');
  return { resend: open, revoke: open };
}

export const INVITATION_ERROR_TEXTS: Record<string, string> = {
  ALREADY_MEMBER: 'Cette personne est déjà membre de l’organisation.',
  INVITATION_PENDING: 'Une invitation est déjà en attente pour cette adresse. Renvoyez-la ou révoquez-la.',
  INVITATION_CLOSED: 'Cette invitation n’est plus ouverte : elle a été acceptée ou révoquée.',
};

export function invitationErrorMessage(e: unknown, t: TFunction = frT, fallback?: string): string {
  const code = e instanceof ApiError ? e.code : undefined;
  const text = code && Object.hasOwn(INVITATION_ERROR_TEXTS, code) ? INVITATION_ERROR_TEXTS[code] : undefined;
  if (text) return t(text);
  return errorMessage(e, fallback, t);
}

/** Message après émission ou renvoi : avertissement net quand le canal e-mail est inactif. */
export function invitationOutcome(r: Pick<InvitationWriteResult, 'emailSent'>, t: TFunction = frT): Outcome {
  return r.emailSent
    ? { level: 'success', text: t('Invitation envoyée.') }
    : {
        level: 'warning',
        text: t(
          'Le canal e-mail est inactif : l’invitation est créée mais aucun message n’a été envoyé.',
        ),
      };
}

export const invitationsAdminApi = {
  list: (scope: InvitationScope) => apiJson<Invitation[]>(`/invitations?scope=${scope}`),
  create: (body: { email: string; roleId?: number | null; isAdmin?: boolean }) =>
    apiJson<InvitationWriteResult>('/invitations', { method: 'POST', body: JSON.stringify(body) }),
  resend: (id: number) => apiJson<InvitationWriteResult>(`/invitations/${id}/resend`, { method: 'POST' }),
  revoke: (id: number) => apiJson<Invitation>(`/invitations/${id}/revoke`, { method: 'POST' }),
};

/** Charge utile d'émission : adresse nettoyée, rôle et qualité d'administrateur facultatifs. */
export function buildInvitePayload(f: { email: string; roleId: number | null; isAdmin: boolean }) {
  return {
    email: f.email.trim(),
    ...(f.roleId != null ? { roleId: f.roleId } : {}),
    ...(f.isAdmin ? { isAdmin: true } : {}),
  };
}

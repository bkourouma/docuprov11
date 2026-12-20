/**
 * Collaborateurs d'un tenant : types, client d'API et règles d'affichage de l'écran
 * `/admin/users`. Logique pure (sans React) : testée dans `users-admin.test.ts`.
 */

import { ApiError, apiJson, errorMessage } from './api';
import type { TFunction } from '../i18n/types';
import { createTranslator } from '../i18n/translate';

const frT: TFunction = createTranslator('fr').t;

export type UserState = 'active' | 'disabled';
/** `address` : compte identifié par une adresse e-mail prouvée ; `identifier` : identifiant libre. */
export type IdentifierKind = 'address' | 'identifier';

export interface AdminUser {
  userId: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string | null;
  email: string | null;
  isAdmin: boolean;
  isDisabled: boolean;
  mustChangePwd?: boolean;
  createdAt?: string;
  lastLoginAt: string | null;
  roleId: number | null;
  role: { roleId: number; name: string } | null;
  confidentialiteId: number | null;
  confidentialite: { confidentialiteId: number; label: string; rank: number } | null;
  state: UserState;
  identifierKind: IdentifierKind;
  /**
   * Identifiants des groupes du collaborateur (`GET /users`) ; `[]` = aucun groupe affecté. Absent
   * (serveur plus ancien) : information inconnue, aucun avertissement « sans groupe » n'est posé.
   */
  groupIds?: number[] | null;
}

export interface GroupOption {
  groupId: number;
  name: string;
}

export interface ResetPasswordResult {
  reset: boolean;
  method: 'link' | 'temporary';
  sent?: boolean;
}

// ---------------------------------------------------------------------------
// Erreurs : traduites par code applicatif (le serveur répond en français seulement).
// ---------------------------------------------------------------------------

export const USER_ERROR_TEXTS: Record<string, string> = {
  LAST_ADMIN: 'Le dernier administrateur ne peut être ni désactivé ni rétrogradé.',
  SELF_ACTION_FORBIDDEN: 'Vous ne pouvez pas effectuer cette action sur votre propre compte.',
  ADMIN_REQUIRED: 'Seul un administrateur peut agir sur un administrateur.',
  IDENTITY_NOT_EDITABLE: 'L’identité de ce compte n’est pas modifiable ici.',
  IDENTIFIER_ADDRESS_FORM:
    'Un identifiant libre ne peut pas avoir la forme d’une adresse e-mail. Invitez la personne par son adresse.',
  IDENTIFIER_UNAVAILABLE: 'Cet identifiant n’est pas disponible. Choisissez-en un autre.',
  TEMPORARY_PASSWORD_REQUIRED: 'Saisissez un mot de passe provisoire pour ce compte.',
};

/** Texte d'écran d'une erreur de la gestion des collaborateurs : par code, sinon le repli commun. */
export function userErrorMessage(e: unknown, t: TFunction = frT, fallback?: string): string {
  const code = e instanceof ApiError ? e.code : undefined;
  const text = code && Object.hasOwn(USER_ERROR_TEXTS, code) ? USER_ERROR_TEXTS[code] : undefined;
  if (text) return t(text);
  return errorMessage(e, fallback, t);
}

// ---------------------------------------------------------------------------
// Règles d'affichage
// ---------------------------------------------------------------------------

export interface ActionContext {
  /** La ligne est le compte connecté. */
  isSelf: boolean;
  /** Le compte connecté est administrateur. */
  actorIsAdmin: boolean;
}

export interface RowActions {
  edit: boolean;
  /** Prénom, nom, identifiant, e-mail et mot de passe provisoire modifiables. */
  editIdentity: boolean;
  disable: boolean;
  enable: boolean;
  closeSessions: boolean;
  resetPassword: boolean;
  remove: boolean;
  assignGroup: boolean;
}

/** Actions proposées sur une ligne, selon l'état, la nature de l'identifiant et le compte connecté. */
export function rowActions(u: AdminUser, ctx: ActionContext): RowActions {
  // Agir sur un administrateur exige d'être administrateur (le serveur le refuse sinon).
  const mayAct = !ctx.isSelf && (ctx.actorIsAdmin || !u.isAdmin);
  const active = u.state === 'active';
  return {
    edit: ctx.actorIsAdmin || !u.isAdmin,
    editIdentity: u.identifierKind === 'identifier',
    disable: mayAct && active,
    enable: mayAct && !active,
    closeSessions: mayAct,
    resetPassword: mayAct,
    remove: mayAct,
    assignGroup: true,
  };
}

/** Mode de réinitialisation : lien envoyé à l'adresse, ou mot de passe provisoire fixé par l'administrateur. */
export function resetMode(u: Pick<AdminUser, 'identifierKind'>): 'link' | 'temporary' {
  return u.identifierKind === 'address' ? 'link' : 'temporary';
}

export interface Outcome {
  level: 'success' | 'warning';
  text: string;
}

/** Message affiché après une réinitialisation de mot de passe. */
export function resetOutcome(r: ResetPasswordResult, t: TFunction = frT): Outcome {
  if (r.method === 'link') {
    return r.sent === false
      ? {
          level: 'warning',
          text: t('Le canal e-mail est inactif : le lien de réinitialisation n’a pas été envoyé.'),
        }
      : { level: 'success', text: t('Un lien de réinitialisation a été envoyé.') };
  }
  return {
    level: 'success',
    text: t('Mot de passe provisoire défini. La personne devra le changer à sa prochaine connexion.'),
  };
}

/** Actif sans aucun groupe : à signaler. Information absente (contrat) : pas d'avertissement. */
export function hasNoGroup(u: Pick<AdminUser, 'state' | 'groupIds'>): boolean {
  return u.state === 'active' && Array.isArray(u.groupIds) && u.groupIds.length === 0;
}

export function countWithoutGroup(users: Array<Pick<AdminUser, 'state' | 'groupIds'>>): number {
  return users.filter(hasNoGroup).length;
}

/** Date de dernière connexion ; `never` quand le compte ne s'est jamais connecté. */
export function lastLoginText(
  value: string | null | undefined,
  formatDateTime: (v: string) => string,
  t: TFunction = frT,
): string {
  return value ? formatDateTime(value) : t('Jamais');
}

// ---------------------------------------------------------------------------
// Charges utiles
// ---------------------------------------------------------------------------

export interface CreateUserFields {
  username: string;
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  roleId: number | null;
  groupId: number | null;
}

export function buildCreatePayload(f: CreateUserFields): Record<string, unknown> {
  const email = f.email.trim();
  return {
    username: f.username.trim(),
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
    ...(email ? { email } : {}),
    password: f.password,
    ...(f.roleId != null ? { roleId: f.roleId } : {}),
    ...(f.groupId != null ? { groupId: f.groupId } : {}),
  };
}

export interface UpdateUserFields extends Omit<CreateUserFields, 'groupId'> {
  confidentialiteId: number | null;
}

/** Un compte à adresse prouvée n'envoie jamais ses champs d'identité (le serveur les refuse). */
export function buildUpdatePayload(
  f: UpdateUserFields,
  kind: IdentifierKind,
): Record<string, unknown> {
  const base = { roleId: f.roleId, confidentialiteId: f.confidentialiteId };
  if (kind === 'address') return base;
  const email = f.email.trim();
  return {
    ...base,
    username: f.username.trim(),
    firstName: f.firstName.trim(),
    lastName: f.lastName.trim(),
    email: email || null,
    ...(f.password ? { password: f.password } : {}),
  };
}

// ---------------------------------------------------------------------------
// Client d'API
// ---------------------------------------------------------------------------

const post = <T>(path: string, body?: unknown) =>
  apiJson<T>(path, { method: 'POST', ...(body === undefined ? {} : { body: JSON.stringify(body) }) });

export const usersAdminApi = {
  list: () => apiJson<AdminUser[]>('/users'),
  create: (body: Record<string, unknown>) => post<AdminUser>('/users', body),
  update: (id: number, body: Record<string, unknown>) =>
    apiJson<AdminUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
  remove: (id: number) => apiJson(`/users/${id}`, { method: 'DELETE' }),
  disable: (id: number) => post(`/users/${id}/disable`),
  enable: (id: number) => post(`/users/${id}/enable`),
  closeSessions: (id: number) => post(`/users/${id}/close-sessions`),
  resetPassword: (id: number, newPassword?: string) =>
    post<ResetPasswordResult>(`/users/${id}/reset-password`, newPassword ? { newPassword } : {}),
  groups: () => apiJson<GroupOption[]>('/users/groups/all'),
  assignGroup: (id: number, groupId: number, isDefault = true) =>
    post(`/users/${id}/groups`, { groupId, isDefault }),
};

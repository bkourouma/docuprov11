/**
 * Client de la console exploitant : routes `platform/tenants` (jeton de type `platform` exigé ; l'API
 * reste seule juge). Aucune donnée métier d'un tenant n'y transite : identité, agrégats, administrateurs,
 * invitations (sans jeton), suspensions.
 *
 * Module sans React : types de réponse (dates en ISO), construction des requêtes et appels.
 */
import { apiJson } from './api';

/** Taille de page par défaut de la liste des tenants (celle du serveur). */
export const TENANT_LIST_PAGE_SIZE = 25;

export const TENANT_STATUSES = ['active', 'suspended'] as const;
export type TenantStatus = (typeof TENANT_STATUSES)[number];

export const TENANT_LOCALES = ['fr', 'en', 'es', 'ar'] as const;
export type TenantLocale = (typeof TENANT_LOCALES)[number];

export interface TenantListItem {
  tenantId: number;
  name: string;
  slug: string;
  status: string;
  activeMembers: number;
  createdAt: string;
  lastActivityAt: string | null;
  /** Aucun collaborateur n'a jamais été rattaché. */
  neverUsed: boolean;
}

export interface TenantListResult {
  items: TenantListItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface TenantIdentity {
  tenantId: number;
  name: string;
  slug: string;
  legalName: string | null;
  logoFileName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  country: string | null;
  locale: string;
  timeZone: string;
  status: string;
  createdAt: string;
  lastActivityAt: string | null;
}

export interface TenantCounters {
  activeMembers: number;
  totalMembers: number;
  documents: number;
  files: number;
  fileBytes: number;
}

export interface TenantAdminSummary {
  userId: number;
  accountId: number;
  login: string;
  fullName: string | null;
  membershipDisabled: boolean;
  accountDisabled: boolean;
  addressProven: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface PendingInvitation {
  invitationId: number;
  email: string;
  kind: string;
  isAdmin: boolean;
  expiresAt: string;
  createdAt: string;
  expired: boolean;
  invitedByAccountId?: number | null;
}

export interface TenantSuspensionEntry {
  action: string;
  reason: string;
  actorAccountId: number | null;
  createdAt: string;
}

export interface TenantNote {
  auditId: string;
  action: string;
  reason: string | null;
  details: unknown;
  createdAt: string;
}

export interface TenantDetail extends TenantIdentity {
  counters: TenantCounters;
  admins: TenantAdminSummary[];
  pendingInvitations: PendingInvitation[];
  suspensions: TenantSuspensionEntry[];
  notes: TenantNote[];
  attention: { noLoginableAdmin: boolean; neverUsed: boolean };
}

/** Champs modifiables de l'identité (jamais le slug ni l'état). `null` efface un champ facultatif. */
export interface TenantUpdateBody {
  name?: string;
  legalName?: string | null;
  contactEmail?: string | null;
  contactPhone?: string | null;
  address?: string | null;
  country?: string | null;
  locale?: TenantLocale;
  timeZone?: string;
}

export interface TenantTransitionResult {
  tenantId: number;
  status: 'active' | 'suspended';
  /** `false` : le tenant était déjà dans l'état demandé. */
  changed: boolean;
  at: string;
}

export type FirstAdminBody =
  | { mode: 'invitation'; name: string; email: string }
  | { mode: 'direct'; login: string; firstName: string; lastName: string };

export interface CreateTenantBody {
  name: string;
  slug: string;
  legalName?: string;
  contactEmail?: string;
  contactPhone?: string;
  address?: string;
  country?: string;
  locale: TenantLocale;
  timeZone: string;
  firstAdmin: FirstAdminBody;
}

export type FirstAdminOutcome =
  | { mode: 'invitation'; invitationId: number; expiresAt: string; deliveryStatus: 'sent' | 'not_sent' }
  | { mode: 'direct'; userId: number; login: string; provisionalPassword: string };

export interface CreateTenantResult {
  tenantId: number;
  slug: string;
  name: string;
  status: 'active';
  /** `true` : la demande répétait une ouverture déjà faite (aucun tenant créé en plus, pas de mot de passe). */
  replayed: boolean;
  firstAdmin?: FirstAdminOutcome;
}

export interface InviteAdminBody {
  email: string;
  name?: string;
  supportConsentRef?: string;
}

export interface InviteAdminResult {
  invitationId: number;
  expiresAt: string;
  kind: 'member' | 'support_admin';
  deliveryStatus: 'sent' | 'not_sent';
}

export interface ResendInvitationResult {
  invitationId: number;
  expiresAt: string;
  deliveryStatus: 'sent' | 'not_sent';
}

export interface DirectAdminBody {
  login: string;
  firstName: string;
  lastName: string;
}

export interface DirectAdminResult {
  accountId: number;
  userId: number;
  login: string;
  provisionalPassword: string;
}

/** Paramètres de la liste ; les valeurs par défaut du serveur (page 1, 25 par page) ne sont pas envoyées. */
export interface TenantListQuery {
  search?: string;
  status?: TenantStatus | '';
  page?: number;
  pageSize?: number;
}

const MAX_SEARCH = 200;

/** Chaîne de requête (`?a=b`, ou `''`) de la liste des tenants. */
export function buildTenantListQuery(query: TenantListQuery): string {
  const params = new URLSearchParams();
  const search = (query.search ?? '').trim().slice(0, MAX_SEARCH);
  if (search !== '') params.set('search', search);
  if (query.status === 'active' || query.status === 'suspended') params.set('status', query.status);
  const page = Number.isFinite(query.page) ? Math.max(1, Math.trunc(query.page as number)) : 1;
  if (page > 1) params.set('page', String(page));
  const size = Number.isFinite(query.pageSize)
    ? Math.min(100, Math.max(1, Math.trunc(query.pageSize as number)))
    : TENANT_LIST_PAGE_SIZE;
  if (size !== TENANT_LIST_PAGE_SIZE) params.set('pageSize', String(size));
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

/** Chemin d'un tenant ; refuse tout identifiant qui n'est pas un entier positif. */
export function tenantPath(tenantId: number, suffix = ''): string {
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) throw new RangeError('Identifiant de tenant invalide');
  return `/platform/tenants/${tenantId}${suffix}`;
}

const json = (body: unknown): string => JSON.stringify(body);

export const listTenants = (query: TenantListQuery, init?: RequestInit) =>
  apiJson<TenantListResult>(`/platform/tenants${buildTenantListQuery(query)}`, init);

export const getTenant = (tenantId: number, init?: RequestInit) =>
  apiJson<TenantDetail>(tenantPath(tenantId), init);

export const updateTenant = (tenantId: number, body: TenantUpdateBody) =>
  apiJson<TenantIdentity>(tenantPath(tenantId), { method: 'PATCH', body: json(body) });

export const suspendTenant = (tenantId: number, reason: string) =>
  apiJson<TenantTransitionResult>(tenantPath(tenantId, '/suspend'), { method: 'POST', body: json({ reason }) });

export const reactivateTenant = (tenantId: number, reason: string) =>
  apiJson<TenantTransitionResult>(tenantPath(tenantId, '/reactivate'), { method: 'POST', body: json({ reason }) });

/** Ouverture d'un tenant en une opération ; `idempotencyKey` rend une répétition à l'identique inoffensive. */
export const createTenant = (body: CreateTenantBody, idempotencyKey: string) =>
  apiJson<CreateTenantResult>('/platform/tenants', {
    method: 'POST',
    headers: { 'Idempotency-Key': idempotencyKey },
    body: json(body),
  });

export const listTenantAdmins = (tenantId: number, init?: RequestInit) =>
  apiJson<TenantAdminSummary[]>(tenantPath(tenantId, '/admins'), init);

export const listTenantInvitations = (tenantId: number, init?: RequestInit) =>
  apiJson<PendingInvitation[]>(tenantPath(tenantId, '/invitations'), init);

export const inviteTenantAdmin = (tenantId: number, body: InviteAdminBody) =>
  apiJson<InviteAdminResult>(tenantPath(tenantId, '/invitations'), { method: 'POST', body: json(body) });

export const resendTenantInvitation = (tenantId: number, invitationId: number) =>
  apiJson<ResendInvitationResult>(tenantPath(tenantId, `/invitations/${Math.trunc(invitationId)}/resend`), {
    method: 'POST',
  });

export const revokeTenantInvitation = (tenantId: number, invitationId: number) =>
  apiJson<void>(tenantPath(tenantId, `/invitations/${Math.trunc(invitationId)}`), { method: 'DELETE' });

export const createFirstAdmin = (tenantId: number, body: DirectAdminBody) =>
  apiJson<DirectAdminResult>(tenantPath(tenantId, '/first-admin'), { method: 'POST', body: json(body) });

/** Jeton d'exploitant pour un compte qui a aussi des appartenances (`POST /auth/open-platform`). */
export const openPlatformSession = () =>
  apiJson<{ accessToken: string; mustChangePwd?: boolean }>('/auth/open-platform', { method: 'POST' });

/** `POST /platform/operators/me/change-password` : jeton plateforme ; nouveau mot de passe de 12 à 72 caractères. */
export const changeOperatorPassword = (currentPassword: string, newPassword: string) =>
  apiJson<{ changed: boolean }>('/platform/operators/me/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

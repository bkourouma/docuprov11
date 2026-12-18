/**
 * Client de la console exploitant, volet « exploitation » : comptes exploitants, racines de
 * connecteurs, journal de la plateforme, réglages d'IA d'un tenant (part exploitant). Jeton de type
 * `platform` exigé ; l'API reste seule juge.
 *
 * Module sans React : types de réponse (dates en ISO), construction des requêtes et appels.
 */
import { apiJson } from './api';

const json = (body: unknown): string => JSON.stringify(body);

/** Entier strictement positif, ou `null`. */
function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : null;
}

// ---------------------------------------------------------------------------
// Exploitants : GET/POST platform/operators, POST platform/operators/:accountId/(de|re)activate
// ---------------------------------------------------------------------------

export interface OperatorItem {
  accountId: number;
  login: string;
  name: string;
  /** Qualité d'exploitant en cours. */
  isOperator: boolean;
  /** Compte désactivé (sans rapport avec la qualité d'exploitant). */
  isDisabled: boolean;
  createdAt: string;
  /** Non fourni par le serveur à ce jour : affiché seulement s'il l'est. */
  lastLoginAt?: string | null;
}

/** Ajout d'un exploitant : le serveur est strict sur les clés. */
export interface CreateOperatorBody {
  login: string;
  firstName: string;
  lastName: string;
  password: string;
}

export const OPERATORS_PATH = '/platform/operators';

/** Chemin d'une action sur un compte : identifiant entier positif exigé. */
export function operatorActionPath(accountId: number, action: 'deactivate' | 'reactivate'): string {
  const id = positiveInt(accountId);
  if (id === null) throw new RangeError('accountId invalide');
  return `${OPERATORS_PATH}/${id}/${action}`;
}

export const listOperators = (init?: RequestInit) => apiJson<OperatorItem[]>(OPERATORS_PATH, init);

export const createOperator = (body: CreateOperatorBody) =>
  apiJson<OperatorItem>(OPERATORS_PATH, { method: 'POST', body: json(body) });

export const deactivateOperator = (accountId: number) =>
  apiJson<OperatorItem>(operatorActionPath(accountId, 'deactivate'), { method: 'POST' });

export const reactivateOperator = (accountId: number) =>
  apiJson<OperatorItem>(operatorActionPath(accountId, 'reactivate'), { method: 'POST' });

// ---------------------------------------------------------------------------
// Racines de connecteurs : GET/POST/DELETE platform/connector-roots
// ---------------------------------------------------------------------------

export const CONNECTOR_ROOT_KINDS = ['folder', 'host'] as const;
export type ConnectorRootKind = (typeof CONNECTOR_ROOT_KINDS)[number];

export interface ConnectorRootItem {
  connectorRootId: number;
  tenantId: number;
  kind: string;
  value: string;
  label: string | null;
  createdAt: string;
}

export interface CreateConnectorRootBody {
  tenantId: number;
  kind: ConnectorRootKind;
  value: string;
  label?: string;
}

export const CONNECTOR_ROOTS_PATH = '/platform/connector-roots';

/** Requête de liste : `tenantId` seul filtre (entier positif ; sinon ignoré). */
export function buildConnectorRootsQuery(tenantId?: number | null): string {
  const id = positiveInt(tenantId);
  return id === null ? '' : `?tenantId=${id}`;
}

export function connectorRootPath(id: number): string {
  const n = positiveInt(id);
  if (n === null) throw new RangeError('connectorRootId invalide');
  return `${CONNECTOR_ROOTS_PATH}/${n}`;
}

export const listConnectorRoots = (tenantId?: number | null, init?: RequestInit) =>
  apiJson<ConnectorRootItem[]>(`${CONNECTOR_ROOTS_PATH}${buildConnectorRootsQuery(tenantId)}`, init);

export const createConnectorRoot = (body: CreateConnectorRootBody) =>
  apiJson<ConnectorRootItem>(CONNECTOR_ROOTS_PATH, { method: 'POST', body: json(body) });

export const deleteConnectorRoot = (id: number) =>
  apiJson<void>(connectorRootPath(id), { method: 'DELETE' });

// ---------------------------------------------------------------------------
// Journal : GET platform/audit (lecture seule, pagination par curseur `before`)
// ---------------------------------------------------------------------------

export interface AuditQuery {
  tenantId?: number | null;
  actorAccountId?: number | null;
  action?: string | null;
  /** Curseur : entrées d'identifiant strictement inférieur (chaîne de chiffres). */
  before?: string | null;
  limit?: number | null;
}

export interface AuditEntry {
  auditId: string;
  /** `null` : trace du système. */
  actorAccountId: number | null;
  action: string;
  objectType: string | null;
  objectId: string | null;
  tenantId: number | null;
  reason: string | null;
  details: unknown;
  createdAt: string;
}

export interface AuditPage {
  items: AuditEntry[];
  /** Curseur de la page suivante, `null` en fin de journal. */
  nextBefore: string | null;
}

export const AUDIT_PATH = '/platform/audit';
export const AUDIT_PAGE_SIZE = 50;
export const AUDIT_LIMIT_MAX = 200;
export const AUDIT_ACTION_MAX = 80;

/**
 * Requête du journal : seuls les filtres valides sont envoyés (le serveur est strict). Le nombre
 * d'entrées par page est omis s'il vaut la valeur par défaut du serveur.
 */
export function buildAuditQuery(query: AuditQuery): string {
  const params = new URLSearchParams();
  const tenantId = positiveInt(query.tenantId);
  if (tenantId !== null) params.set('tenantId', String(tenantId));
  const actor = positiveInt(query.actorAccountId);
  if (actor !== null) params.set('actorAccountId', String(actor));
  const action = (query.action ?? '').trim();
  if (action !== '' && action.length <= AUDIT_ACTION_MAX) params.set('action', action);
  const before = (query.before ?? '').trim();
  if (/^\d{1,18}$/.test(before)) params.set('before', before);
  const limit = positiveInt(query.limit);
  if (limit !== null && limit !== AUDIT_PAGE_SIZE) params.set('limit', String(Math.min(limit, AUDIT_LIMIT_MAX)));
  const text = params.toString();
  return text === '' ? '' : `?${text}`;
}

export const listAudit = (query: AuditQuery, init?: RequestInit) =>
  apiJson<AuditPage>(`${AUDIT_PATH}${buildAuditQuery(query)}`, init);

// ---------------------------------------------------------------------------
// Réglages d'IA d'un tenant, part exploitant : GET/PUT platform/tenants/:tenantId/ai-settings
// ---------------------------------------------------------------------------

/**
 * Vue exploitant. Le serveur y renvoie aussi `mode` et `maskingEnabled`, réservés au tenant : le
 * type ne les déclare pas, l'écran ne les lit ni ne les émet jamais.
 */
export interface OperatorAiSettings {
  tenantId: number;
  provider: string | null;
  model: string | null;
  embeddingModel: string | null;
  embeddingDimension: number;
  endpoint: string | null;
  /** NOM d'une variable d'environnement du serveur, jamais une clé. */
  apiKeyRef: string | null;
  autoApplyThreshold: number | null;
  timeoutSeconds: number;
  updatedAt: string | null;
  operatorConfigured: boolean;
}

/** Mise à jour partielle : exactement les champs que le serveur accepte de l'exploitant. */
export interface OperatorAiUpdateBody {
  provider?: string | null;
  model?: string | null;
  embeddingModel?: string | null;
  endpoint?: string | null;
  apiKeyRef?: string | null;
  autoApplyThreshold?: number | null;
  timeoutSeconds?: number;
}

export function operatorAiPath(tenantId: number): string {
  const id = positiveInt(tenantId);
  if (id === null) throw new RangeError('tenantId invalide');
  return `/platform/tenants/${id}/ai-settings`;
}

export const getOperatorAiSettings = (tenantId: number, init?: RequestInit) =>
  apiJson<OperatorAiSettings>(operatorAiPath(tenantId), init);

export const updateOperatorAiSettings = (tenantId: number, body: OperatorAiUpdateBody) =>
  apiJson<OperatorAiSettings>(operatorAiPath(tenantId), { method: 'PUT', body: json(body) });

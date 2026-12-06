// Filtres de la liste des propositions conservés dans l'URL (retour depuis une fiche de document).
// Logique pure : lit et écrit la partie `?…` sans toucher aux autres paramètres.
import { GOVERNANCE_KINDS, GOVERNANCE_STATUSES, type GovernanceKind } from '@archivage/types';

export type StatusFilter = number | 'all';

export interface ProposalsUrlState {
  /** Nature, `undefined` = toutes. */
  kind: GovernanceKind | undefined;
  /** Statut numérique, ou `'all'` pour tous. Par défaut 0 (en attente). */
  status: StatusFilter;
  /** Confiance minimale, 0 = toutes. */
  minConfidence: number;
  /** Groupe de doublons (« dup:123 »). */
  groupKey: string | undefined;
  page: number;
}

export const DEFAULT_PROPOSALS_STATE: ProposalsUrlState = {
  kind: undefined,
  status: 0,
  minConfidence: 0,
  groupKey: undefined,
  page: 1,
};

const KEYS = {
  kind: 'nature',
  status: 'statut',
  minConfidence: 'confiance',
  groupKey: 'groupe',
  page: 'page',
} as const;

const ALL_STATUSES = 'tous';
const MAX_GROUP_KEY = 100;

/** `search` : `window.location.search` (avec ou sans « ? »). Valeurs invalides ignorées. */
export function parseProposalsUrl(search: string): ProposalsUrlState {
  const p = new URLSearchParams(search);

  const rawKind = p.get(KEYS.kind);
  const kind = (GOVERNANCE_KINDS as readonly string[]).includes(rawKind ?? '')
    ? (rawKind as GovernanceKind)
    : undefined;

  const rawStatus = p.get(KEYS.status);
  let status: StatusFilter = DEFAULT_PROPOSALS_STATE.status;
  if (rawStatus === ALL_STATUSES) status = 'all';
  else if (rawStatus !== null && /^\d+$/.test(rawStatus) && (GOVERNANCE_STATUSES as readonly number[]).includes(Number(rawStatus))) {
    status = Number(rawStatus);
  }

  const rawConf = Number(p.get(KEYS.minConfidence));
  const minConfidence = p.get(KEYS.minConfidence) !== null && rawConf > 0 && rawConf <= 1 ? rawConf : 0;

  const rawGroup = p.get(KEYS.groupKey);
  const groupKey = rawGroup && rawGroup.length <= MAX_GROUP_KEY ? rawGroup : undefined;

  const rawPage = p.get(KEYS.page);
  const page = rawPage !== null && /^\d+$/.test(rawPage) && Number(rawPage) > 0 ? Number(rawPage) : 1;

  return { kind, status, minConfidence, groupKey, page };
}

/**
 * Nouvelle chaîne de requête (sans « ? », vide si rien) : écrit `state` en gardant les
 * paramètres étrangers ; les valeurs par défaut (statut en attente, page 1…) sont retirées.
 */
export function buildProposalsSearch(search: string, state: ProposalsUrlState): string {
  const p = new URLSearchParams(search);
  const put = (key: string, value: string | undefined) => {
    if (value === undefined || value === '') p.delete(key);
    else p.set(key, value);
  };
  put(KEYS.kind, state.kind);
  put(KEYS.status, state.status === DEFAULT_PROPOSALS_STATE.status ? undefined : String(state.status === 'all' ? ALL_STATUSES : state.status));
  put(KEYS.minConfidence, state.minConfidence > 0 ? String(state.minConfidence) : undefined);
  put(KEYS.groupKey, state.groupKey);
  put(KEYS.page, state.page > 1 ? String(state.page) : undefined);
  return p.toString();
}

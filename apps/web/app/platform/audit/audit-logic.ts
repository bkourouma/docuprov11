/**
 * Logique pure de l'écran du journal de la plateforme (lecture seule) : filtres, requête, pagination
 * par curseur, et présentation des détails (JSON affiché en texte, tronqué, sans champ de type
 * secret). Aucun HTML n'est jamais construit : l'écran n'affiche que du texte.
 */
import type { TFunction } from '../../i18n/types';
import { AUDIT_ACTION_MAX, AUDIT_PAGE_SIZE, type AuditQuery } from '../../lib/platform-ops-api';

// ---------------------------------------------------------------------------
// Filtres
// ---------------------------------------------------------------------------

export interface AuditFilterForm {
  tenantId: string;
  actorAccountId: string;
  action: string;
}

export type AuditFilterField = keyof AuditFilterForm;

export const emptyAuditFilters = (): AuditFilterForm => ({ tenantId: '', actorAccountId: '', action: '' });

function positive(raw: string): number | null {
  const text = raw.trim();
  if (!/^\d{1,15}$/.test(text)) return null;
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? n : null;
}

/** Erreurs de saisie par champ (clés françaises) ; objet vide = filtres valides. */
export function validateAuditFilters(form: AuditFilterForm): Partial<Record<AuditFilterField, string>> {
  const errors: Partial<Record<AuditFilterField, string>> = {};
  if (form.tenantId.trim() !== '' && positive(form.tenantId) === null) {
    errors.tenantId = 'Le numéro du tenant doit être un entier positif.';
  }
  if (form.actorAccountId.trim() !== '' && positive(form.actorAccountId) === null) {
    errors.actorAccountId = 'Le numéro du compte doit être un entier positif.';
  }
  if (form.action.trim().length > AUDIT_ACTION_MAX) {
    errors.action = 'Le code de l’action ne peut pas dépasser 80 caractères.';
  }
  return errors;
}

/** Filtres de la requête (sans curseur) ; les champs vides ou invalides sont omis. */
export function filtersToQuery(form: AuditFilterForm): AuditQuery {
  const query: AuditQuery = {};
  const tenantId = positive(form.tenantId);
  if (tenantId !== null) query.tenantId = tenantId;
  const actor = positive(form.actorAccountId);
  if (actor !== null) query.actorAccountId = actor;
  const action = form.action.trim();
  if (action !== '' && action.length <= AUDIT_ACTION_MAX) query.action = action;
  return query;
}

// ---------------------------------------------------------------------------
// Pagination par curseur : pile des curseurs « before » des pages déjà vues
// ---------------------------------------------------------------------------

export interface AuditCursors {
  /** Curseur de la page affichée (`null` : première page). */
  current: string | null;
  /** Curseurs des pages précédentes, de la plus ancienne vue à la plus récente. */
  previous: (string | null)[];
}

export const firstPage = (): AuditCursors => ({ current: null, previous: [] });

export function goNext(state: AuditCursors, nextBefore: string | null): AuditCursors {
  if (nextBefore === null || !/^\d{1,18}$/.test(nextBefore)) return state;
  return { current: nextBefore, previous: [...state.previous, state.current] };
}

export function goPrevious(state: AuditCursors): AuditCursors {
  if (state.previous.length === 0) return state;
  const previous = state.previous.slice(0, -1);
  return { current: state.previous[state.previous.length - 1] ?? null, previous };
}

/** Requête d'une page : filtres + curseur + taille de page par défaut. */
export function pageQuery(filters: AuditQuery, cursors: AuditCursors): AuditQuery {
  return { ...filters, before: cursors.current, limit: AUDIT_PAGE_SIZE };
}

// ---------------------------------------------------------------------------
// Détails : masquage des champs sensibles, troncature, texte
// ---------------------------------------------------------------------------

/**
 * Noms de champs dont la valeur n'est jamais montrée (mot de passe, jeton, clé, secret, empreinte,
 * accréditation, cookie). Le serveur les écarte déjà du journal : ceci est une seconde barrière.
 */
export const SENSITIVE_KEY = /pass(word|wd)?|pwd|secret|token|jeton|key|authorization|credential|hash|cookie|mot_?de_?passe/i;

export const isSensitiveKey = (key: string): boolean => SENSITIVE_KEY.test(key);

const MAX_DEPTH = 4;
const MAX_KEYS = 40;
const MAX_ITEMS = 40;
const MAX_STRING = 200;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Copie bornée de `value` sans aucun champ sensible ; les chaînes longues sont tronquées. */
export function sanitizeDetails(value: unknown, depth = 0): unknown {
  if (value === null || typeof value === 'boolean') return value;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value === 'string') return value.length > MAX_STRING ? `${value.slice(0, MAX_STRING)}…` : value;
  if (typeof value !== 'object') return undefined;
  if (depth >= MAX_DEPTH) return '…';
  if (Array.isArray(value)) return value.slice(0, MAX_ITEMS).map((item) => sanitizeDetails(item, depth + 1) ?? null);
  const out: Record<string, unknown> = {};
  let count = 0;
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (FORBIDDEN_KEYS.has(key) || isSensitiveKey(key)) continue;
    if (count++ >= MAX_KEYS) break;
    const clean = sanitizeDetails(item, depth + 1);
    if (clean !== undefined) out[key] = clean;
  }
  return out;
}

export const DETAILS_CELL_MAX = 160;
export const DETAILS_FULL_MAX = 2000;

/** Texte brut des détails (jamais du HTML), tronqué à `max` caractères ; `''` s'il n'y a rien à montrer. */
export function detailsText(details: unknown, max: number = DETAILS_CELL_MAX): string {
  if (details === null || details === undefined) return '';
  const clean = sanitizeDetails(details);
  if (clean === undefined) return '';
  if (typeof clean === 'object' && !Array.isArray(clean) && Object.keys(clean as object).length === 0) return '';
  let text: string;
  try {
    text = JSON.stringify(clean) ?? '';
  } catch {
    return '';
  }
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Détails mis en forme (retraits) pour la ligne dépliée, bornés. */
export function detailsPretty(details: unknown, max: number = DETAILS_FULL_MAX): string {
  const clean = sanitizeDetails(details);
  if (clean === undefined || clean === null) return '';
  let text: string;
  try {
    text = JSON.stringify(clean, null, 2) ?? '';
  } catch {
    return '';
  }
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Une ligne a-t-elle des détails à déplier ? */
export const hasDetails = (details: unknown): boolean => detailsText(details, 1) !== '';

/** Texte court d'un autre champ du journal (objet, motif) : une ligne, borné, sans retour à la ligne. */
export function shortText(value: string | null | undefined, max = 200): string {
  const flat = (value ?? '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? `${flat.slice(0, max)}…` : flat;
}

export const OBJECT_KEYS: Readonly<Record<string, string>> = {
  account: 'Compte n° {id}',
  tenant: 'Tenant n° {id}',
  connector_root: 'Racine n° {id}',
  tenant_invitation: 'Invitation n° {id}',
};

/** Objet concerné à l'écran : libellé traduit pour un type connu, sinon le code brut (`objectLabel`). */
export function objectText(objectType: string | null, objectId: string | null, t: TFunction): string {
  const id = shortText(objectId, 60);
  const key = objectType !== null && Object.prototype.hasOwnProperty.call(OBJECT_KEYS, objectType) ? OBJECT_KEYS[objectType] : undefined;
  return key && id !== '' ? t(key, { id }) : objectLabel(objectType, objectId);
}

/** Objet concerné, « type n° » : `''` si le journal n'en dit rien. */
export function objectLabel(objectType: string | null, objectId: string | null): string {
  const type = shortText(objectType, 60);
  const id = shortText(objectId, 60);
  return [type, id].filter((p) => p !== '').join(' ');
}

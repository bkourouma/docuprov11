// Logique pure de la recherche de courriers : les critères, le tri et la page vivent dans l'URL
// (retour d'une fiche = même recherche). Analyse tolérante, aucune valeur par défaut écrite.
import { MAIL_STATUS_LABELS, MAIL_TYPE_LABELS } from '@archivage/types';

export type RechercheSort = { field: string; dir: 'asc' | 'desc' };

/** Critères appliqués (sous-ensemble des paramètres de l'API de recherche). */
export interface RechercheCriteria {
  fullText?: string;
  mailType?: number;
  status?: number;
  externalEntityId?: number;
  mailNatureId?: number;
  dateFrom?: string;
  dateTo?: string;
}

export interface RechercheState {
  criteria: RechercheCriteria;
  page: number;
  pageSize: number;
  sort: RechercheSort[];
}

export const DEFAULT_PAGE_SIZE = 25;
export const PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
/** Colonnes triables (clés de colonne du tableau). */
export const SORTABLE_FIELDS = ['nReference', 'title', 'mailType', 'date'];
const MAX_PAGE = 100000;
const MAX_TEXT = 200;

type Source = { get(name: string): string | null };

function toInt(v: string | null): number | undefined {
  if (v == null || !/^\d{1,9}$/.test(v)) return undefined;
  return Number(v);
}

function toDate(v: string | null): string | undefined {
  if (v == null || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return undefined;
  const d = new Date(`${v}T00:00:00Z`);
  return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? undefined : v;
}

/** Lit l'état de recherche depuis l'URL ; toute valeur invalide est ignorée. */
export function parseRechercheQuery(source: Source | string): RechercheState {
  const p: Source = typeof source === 'string' ? new URLSearchParams(source) : source;
  const criteria: RechercheCriteria = {};

  const q = p.get('q')?.trim().slice(0, MAX_TEXT);
  if (q) criteria.fullText = q;

  const mailType = toInt(p.get('sens'));
  if (mailType != null && mailType in MAIL_TYPE_LABELS) criteria.mailType = mailType;

  const status = toInt(p.get('statut'));
  if (status != null && status in MAIL_STATUS_LABELS) criteria.status = status;

  const entity = toInt(p.get('correspondant'));
  if (entity != null && entity > 0) criteria.externalEntityId = entity;

  const nature = toInt(p.get('nature'));
  if (nature != null && nature > 0) criteria.mailNatureId = nature;

  const from = toDate(p.get('du'));
  const to = toDate(p.get('au'));
  if (from) criteria.dateFrom = from;
  if (to) criteria.dateTo = to;

  const rawPage = toInt(p.get('page'));
  const page = rawPage != null && rawPage >= 1 ? Math.min(rawPage, MAX_PAGE) : 1;

  const rawSize = toInt(p.get('taille'));
  const pageSize =
    rawSize != null && PAGE_SIZE_OPTIONS.includes(rawSize) ? rawSize : DEFAULT_PAGE_SIZE;

  const sort: RechercheSort[] = [];
  const tri = p.get('tri');
  if (tri) {
    const [field = '', dir] = tri.split('.');
    if (SORTABLE_FIELDS.includes(field) && (dir === 'asc' || dir === 'desc')) {
      sort.push({ field, dir });
    }
  }

  return { criteria, page, pageSize, sort };
}

/** Sérialise l'état (sans le « ? ») ; les valeurs par défaut et les critères vides sont omis. */
export function buildRechercheQuery(state: RechercheState): string {
  const p = new URLSearchParams();
  const c = state.criteria;
  if (c.fullText) p.set('q', c.fullText);
  if (c.mailType != null) p.set('sens', String(c.mailType));
  if (c.status != null) p.set('statut', String(c.status));
  if (c.externalEntityId != null) p.set('correspondant', String(c.externalEntityId));
  if (c.mailNatureId != null) p.set('nature', String(c.mailNatureId));
  if (c.dateFrom) p.set('du', c.dateFrom);
  if (c.dateTo) p.set('au', c.dateTo);
  if (state.page > 1) p.set('page', String(state.page));
  if (state.pageSize !== DEFAULT_PAGE_SIZE) p.set('taille', String(state.pageSize));
  const s = state.sort[0];
  if (s) p.set('tri', `${s.field}.${s.dir}`);
  return p.toString();
}

/** Vrai si l'URL porte déjà des critères (retour d'une fiche) : le champ ne vole pas le focus. */
export function hasCriteria(c: RechercheCriteria): boolean {
  return Object.values(c).some((v) => v !== undefined);
}

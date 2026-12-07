/**
 * (Dé)sérialisation de l’état de la recherche documentaire dans l’adresse de la page, pour que
 * critères, tri et page survivent à un aller-retour sur une fiche. Logique pure, sans React.
 *
 * Paramètres : `q`, `type`, `dossier`, `plan`, `ftype`, `from`, `to`, `sort` (`champ:asc|desc`),
 * `page`, `size`. Les valeurs par défaut (page 1, 20 par page, aucun tri) ne sont pas écrites ;
 * une valeur invalide est ignorée.
 */

export type SortDir = 'asc' | 'desc';
export type Sort = { field: string; dir: SortDir };

/** Critères réellement envoyés à l’API. */
export interface Criteria {
  fullText?: string;
  documentTypeId?: number;
  dossierId?: number;
  planId?: number;
  fileTypeId?: number;
  documentDateFrom?: string;
  documentDateTo?: string;
}

export interface SearchState {
  criteria: Criteria;
  sort: Sort[];
  page: number;
  pageSize: number;
}

export const DEFAULT_PAGE_SIZE = 20;
export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100];
/** Colonnes triables (clés des colonnes du tableau). */
export const SORT_FIELDS = ['label', 'documentType', 'createdAt', 'dossier', 'plan'];

type ParamsLike = { get(name: string): string | null };

function positiveInt(raw: string | null): number | undefined {
  if (raw == null || !/^\d+$/.test(raw)) return undefined;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n > 0 ? n : undefined;
}

function isoDate(raw: string | null): string | undefined {
  if (raw == null || !/^\d{4}-\d{2}-\d{2}$/.test(raw)) return undefined;
  const d = new Date(`${raw}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === raw ? raw : undefined;
}

export function parseSearchParams(params: ParamsLike): SearchState {
  const criteria: Criteria = {};
  const q = params.get('q')?.trim();
  if (q) criteria.fullText = q;
  const type = positiveInt(params.get('type'));
  if (type) criteria.documentTypeId = type;
  const dossier = positiveInt(params.get('dossier'));
  if (dossier) criteria.dossierId = dossier;
  const plan = positiveInt(params.get('plan'));
  if (plan) criteria.planId = plan;
  const ftype = positiveInt(params.get('ftype'));
  if (ftype) criteria.fileTypeId = ftype;
  const from = isoDate(params.get('from'));
  if (from) criteria.documentDateFrom = from;
  const to = isoDate(params.get('to'));
  if (to) criteria.documentDateTo = to;

  const sort: Sort[] = [];
  const rawSort = params.get('sort');
  if (rawSort) {
    const [field, dir] = rawSort.split(':');
    if (field && SORT_FIELDS.includes(field) && (dir === 'asc' || dir === 'desc')) {
      sort.push({ field, dir });
    }
  }

  const size = positiveInt(params.get('size'));
  return {
    criteria,
    sort,
    page: positiveInt(params.get('page')) ?? 1,
    pageSize: size && PAGE_SIZE_OPTIONS.includes(size) ? size : DEFAULT_PAGE_SIZE,
  };
}

/** Chaîne de requête sans `?` (vide si tout est par défaut). */
export function serializeSearchParams(state: SearchState): string {
  const p = new URLSearchParams();
  const c = state.criteria;
  if (c.fullText?.trim()) p.set('q', c.fullText.trim());
  if (c.documentTypeId) p.set('type', String(c.documentTypeId));
  if (c.dossierId) p.set('dossier', String(c.dossierId));
  if (c.planId) p.set('plan', String(c.planId));
  if (c.fileTypeId) p.set('ftype', String(c.fileTypeId));
  if (c.documentDateFrom) p.set('from', c.documentDateFrom);
  if (c.documentDateTo) p.set('to', c.documentDateTo);
  const s = state.sort[0];
  if (s && SORT_FIELDS.includes(s.field)) p.set('sort', `${s.field}:${s.dir}`);
  if (state.page > 1) p.set('page', String(state.page));
  if (state.pageSize !== DEFAULT_PAGE_SIZE) p.set('size', String(state.pageSize));
  return p.toString();
}

/** Ordre de tri d’AntD pour une colonne, d’après l’état (tri contrôlé). */
export function sortOrderFor(sort: Sort[], field: string): 'ascend' | 'descend' | null {
  const s = sort[0];
  if (!s || s.field !== field) return null;
  return s.dir === 'asc' ? 'ascend' : 'descend';
}

import { WF_DEFINITION_STATUS_VALUES } from '@archivage/types';

/** Clé de session des filtres et de la page de la liste des définitions (constat 9). */
export const DEFINITIONS_FILTERS_KEY = 'workflows.conception.filtres';

/** Filtres de la liste : statut (absent = tous), texte de recherche, page courante (à partir de 1). */
export interface DefinitionsFilters {
  status: number | undefined;
  search: string;
  page: number;
}

export const DEFAULT_DEFINITIONS_FILTERS: DefinitionsFilters = { status: undefined, search: '', page: 1 };

const MAX_SEARCH_LENGTH = 200;

export function serializeDefinitionsFilters(f: DefinitionsFilters): string {
  return JSON.stringify({ status: f.status ?? null, search: f.search, page: f.page });
}

/**
 * Relit des filtres enregistrés : toute valeur illisible ou hors domaine retombe sur sa valeur par défaut
 * (jamais d'exception : le stockage de session peut contenir n'importe quoi).
 */
export function parseDefinitionsFilters(raw: string | null | undefined): DefinitionsFilters {
  if (!raw) return { ...DEFAULT_DEFINITIONS_FILTERS };
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return { ...DEFAULT_DEFINITIONS_FILTERS };
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return { ...DEFAULT_DEFINITIONS_FILTERS };
  const o = data as Record<string, unknown>;
  const status =
    typeof o.status === 'number' && (WF_DEFINITION_STATUS_VALUES as readonly number[]).includes(o.status)
      ? o.status
      : undefined;
  const search = typeof o.search === 'string' ? o.search.slice(0, MAX_SEARCH_LENGTH) : '';
  const page = typeof o.page === 'number' && Number.isInteger(o.page) && o.page >= 1 ? o.page : 1;
  return { status, search, page };
}

/** Lit les filtres de la session ; stockage indisponible : valeurs par défaut. */
export function loadDefinitionsFilters(): DefinitionsFilters {
  try {
    return parseDefinitionsFilters(window.sessionStorage.getItem(DEFINITIONS_FILTERS_KEY));
  } catch {
    return { ...DEFAULT_DEFINITIONS_FILTERS };
  }
}

/** Enregistre les filtres ; un stockage indisponible ou plein est ignoré. */
export function saveDefinitionsFilters(f: DefinitionsFilters): void {
  try {
    window.sessionStorage.setItem(DEFINITIONS_FILTERS_KEY, serializeDefinitionsFilters(f));
  } catch {
    /* sans conséquence : les filtres ne seront simplement pas conservés */
  }
}

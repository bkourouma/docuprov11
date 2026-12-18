/**
 * Etat de pagination d'une file de courriers tel qu'il vit dans l'URL (`?page=2&pageSize=50`).
 * Logique pure : l'ecran la lit au montage et la reecrit a chaque changement, pour que la page
 * et la taille de page survivent a l'ouverture d'une fiche puis au retour arriere.
 */

export const WORKLIST_PAGE_SIZES = [10, 25, 50, 100] as const;
export const DEFAULT_WORKLIST_PAGE = 1;
export const DEFAULT_WORKLIST_PAGE_SIZE = 25;

export interface WorklistQuery {
  page: number;
  pageSize: number;
}

/** Entier strictement positif ecrit en chiffres, sinon `null` (« 2.5 », « abc », « -1 », « 0 »). */
function positiveInt(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw.trim())) return null;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : null;
}

/**
 * Lit la page et la taille de page dans une chaine de requete (`?page=2` ou `page=2`).
 * Bornes : page >= 1 ; taille parmi 10 / 25 / 50 / 100, sinon la taille par defaut.
 */
export function parseWorklistQuery(search: string): WorklistQuery {
  const params = new URLSearchParams(search);
  const page = positiveInt(params.get('page')) ?? DEFAULT_WORKLIST_PAGE;
  const size = positiveInt(params.get('pageSize'));
  const pageSize =
    size !== null && (WORKLIST_PAGE_SIZES as readonly number[]).includes(size)
      ? size
      : DEFAULT_WORKLIST_PAGE_SIZE;
  return { page, pageSize };
}

/**
 * Chaine de requete (avec son `?`, ou vide) portant l'etat donne. Seul ce qui s'ecarte du defaut
 * est ecrit ; les autres parametres de `currentSearch` sont conserves tels quels.
 */
export function serializeWorklistQuery(state: WorklistQuery, currentSearch = ''): string {
  const params = new URLSearchParams(currentSearch);
  params.delete('page');
  params.delete('pageSize');
  if (state.page !== DEFAULT_WORKLIST_PAGE) params.set('page', String(state.page));
  if (state.pageSize !== DEFAULT_WORKLIST_PAGE_SIZE) params.set('pageSize', String(state.pageSize));
  const out = params.toString();
  return out ? `?${out}` : '';
}

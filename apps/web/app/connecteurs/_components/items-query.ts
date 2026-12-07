// Filtres de l'onglet « Éléments » conservés dans l'URL (retour depuis une fiche de document).
// Logique pure : lit et écrit la partie `?…` sans toucher aux autres paramètres.
import { GedSourceItemState } from '../../lib/connecteurs';

const ITEM_STATES: readonly number[] = Object.values(GedSourceItemState);

export interface ItemsUrlState {
  /** Recherche libre. */
  q: string;
  /** Code d'état d'élément, `undefined` = tous. */
  state: number | undefined;
  page: number;
  /** Onglet actif de la fiche (« elements » ; l'onglet par défaut n'est pas écrit). */
  tab: string | undefined;
}

const KEYS = { q: 'q', state: 'etat', page: 'page', tab: 'onglet' } as const;

/** `search` : `window.location.search` (avec ou sans « ? »). Valeurs invalides ignorées. */
export function parseItemsUrl(search: string): ItemsUrlState {
  const p = new URLSearchParams(search);
  const rawState = p.get(KEYS.state);
  const parsedState = rawState !== null && /^\d+$/.test(rawState) ? Number(rawState) : undefined;
  // Une valeur hors de l'énumération des états d'élément est ignorée (comme « tous »).
  const state = parsedState !== undefined && ITEM_STATES.includes(parsedState) ? parsedState : undefined;
  const rawPage = p.get(KEYS.page);
  const page = rawPage !== null && /^\d+$/.test(rawPage) && Number(rawPage) > 0 ? Number(rawPage) : 1;
  const tab = p.get(KEYS.tab) || undefined;
  return { q: p.get(KEYS.q) ?? '', state, page, tab };
}

/**
 * Nouvelle chaîne de requête (sans « ? », vide si rien) : applique `patch` sur `search` en gardant
 * les paramètres étrangers ; les valeurs par défaut (q vide, état absent, page 1) sont retirées.
 */
export function buildItemsSearch(search: string, patch: Partial<ItemsUrlState>): string {
  const current = { ...parseItemsUrl(search), ...patch };
  const p = new URLSearchParams(search);
  const put = (key: string, value: string | undefined) => {
    if (value === undefined || value === '') p.delete(key);
    else p.set(key, value);
  };
  put(KEYS.q, current.q.trim() ? current.q : undefined);
  put(KEYS.state, current.state === undefined ? undefined : String(current.state));
  put(KEYS.page, current.page > 1 ? String(current.page) : undefined);
  put(KEYS.tab, current.tab);
  return p.toString();
}

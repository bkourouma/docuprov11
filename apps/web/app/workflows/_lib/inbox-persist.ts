// Docu-Flow : mémoire de session de la boîte de tâches (filtres, tri, statut et quantité chargée), pour
// les retrouver au retour d'un détail. Fonctions pures de (dé)sérialisation, testées par
// `inbox-persist.test.ts`, et trois accès au stockage qui ne font jamais échouer l'écran.
import {
  DEFAULT_FILTERS,
  DEFAULT_SORT,
  DEFAULT_STATUS_GROUP,
  DUE_OPTIONS,
  INBOX_PAGE_SIZE,
  INBOX_STATUS_GROUPS,
  NATURE_OPTIONS,
  SORT_OPTIONS,
  type InboxFilters,
  type InboxSort,
  type InboxStatusGroup,
} from './inbox-logic';

/** Clé de `sessionStorage`. */
export const INBOX_MEMORY_KEY = 'workflows.boite.filtres';
/** Plafond de la quantité rechargée au retour (une valeur altérée ne peut pas déclencher des centaines d'appels). */
export const INBOX_MEMORY_MAX_LOADED = 500;
/** Longueur maximale du texte de recherche relu. */
const TEXT_MAX = 200;

export interface InboxMemory {
  group: InboxStatusGroup;
  filters: InboxFilters;
  sort: InboxSort;
  /** Nombre d'éléments chargés (au moins une page). */
  loaded: number;
}

export const DEFAULT_MEMORY: InboxMemory = {
  group: DEFAULT_STATUS_GROUP,
  filters: DEFAULT_FILTERS,
  sort: DEFAULT_SORT,
  loaded: INBOX_PAGE_SIZE,
};

function pick<T extends string>(value: unknown, allowed: readonly { value: T }[], fallback: T): T {
  return allowed.find((o) => o.value === value)?.value ?? fallback;
}

/** Relit un contenu stocké : toute valeur absente ou invalide retombe sur son défaut. Ne lève jamais. */
export function parseInboxMemory(raw: string | null | undefined): InboxMemory {
  if (!raw) return DEFAULT_MEMORY;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return DEFAULT_MEMORY;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return DEFAULT_MEMORY;
  const d = data as Record<string, unknown>;
  const text = typeof d.text === 'string' ? d.text.slice(0, TEXT_MAX) : DEFAULT_FILTERS.text;
  const loadedRaw = typeof d.loaded === 'number' && Number.isFinite(d.loaded) ? Math.floor(d.loaded) : INBOX_PAGE_SIZE;
  return {
    group: pick(d.group, INBOX_STATUS_GROUPS, DEFAULT_STATUS_GROUP),
    filters: {
      nature: pick(d.nature, NATURE_OPTIONS, DEFAULT_FILTERS.nature),
      due: pick(d.due, DUE_OPTIONS, DEFAULT_FILTERS.due),
      text,
    },
    sort: pick(d.sort, SORT_OPTIONS, DEFAULT_SORT),
    loaded: Math.min(INBOX_MEMORY_MAX_LOADED, Math.max(INBOX_PAGE_SIZE, loadedRaw)),
  };
}

/** Vrai si l'état est celui d'une boîte neuve (rien à mémoriser). */
export function isDefaultMemory(m: InboxMemory): boolean {
  return (
    m.group === DEFAULT_MEMORY.group &&
    m.filters.nature === DEFAULT_FILTERS.nature &&
    m.filters.due === DEFAULT_FILTERS.due &&
    m.filters.text === DEFAULT_FILTERS.text &&
    m.sort === DEFAULT_MEMORY.sort &&
    m.loaded <= INBOX_PAGE_SIZE
  );
}

/** Texte à stocker ; `null` quand l'état est celui par défaut (la mémoire doit alors être effacée). */
export function serializeInboxMemory(m: InboxMemory): string | null {
  if (isDefaultMemory(m)) return null;
  return JSON.stringify({
    group: m.group,
    nature: m.filters.nature,
    due: m.filters.due,
    text: m.filters.text,
    sort: m.sort,
    loaded: m.loaded,
  });
}

/** Lit la mémoire de session ; défauts si le stockage est indisponible ou altéré. */
export function readInboxMemory(): InboxMemory {
  try {
    return parseInboxMemory(window.sessionStorage.getItem(INBOX_MEMORY_KEY));
  } catch {
    return DEFAULT_MEMORY;
  }
}

/** Écrit la mémoire de session (ou l'efface si tout est par défaut). Silencieux si le stockage est indisponible. */
export function writeInboxMemory(m: InboxMemory): void {
  try {
    const raw = serializeInboxMemory(m);
    if (raw === null) window.sessionStorage.removeItem(INBOX_MEMORY_KEY);
    else window.sessionStorage.setItem(INBOX_MEMORY_KEY, raw);
  } catch {
    /* stockage plein ou refusé : la boîte fonctionne sans mémoire */
  }
}

/** Efface la mémoire de session (bouton « Réinitialiser »). */
export function clearInboxMemory(): void {
  try {
    window.sessionStorage.removeItem(INBOX_MEMORY_KEY);
  } catch {
    /* sans effet */
  }
}

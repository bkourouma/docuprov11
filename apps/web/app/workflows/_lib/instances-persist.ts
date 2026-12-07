// Docu-Flow : filtres et page de la liste des instances, conservés au retour d'un détail (sessionStorage).
// Fonctions pures de sérialisation et de validation : la lecture du stockage reste dans l'écran.
import { WF_INSTANCE_STATUS_LABELS } from '@archivage/types';

export type InstancesScope = 'mine' | 'all';

/** Clé de stockage de session : une clé par portée, pour que « mes instances » et « toutes » ne s'écrasent pas. */
export function instancesFiltersKey(scope: InstancesScope): string {
  return `workflows.instances.filtres.${scope}`;
}

export interface InstancesFilters {
  status: number | undefined;
  definitionId: number | undefined;
  /** « Mes instances seulement » (administration uniquement). */
  mineOnly: boolean;
  page: number;
}

const PAGE_MAX = 100_000;

const isPositiveInt = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

/** Texte à ranger dans le stockage. */
export function serializeInstancesFilters(scope: InstancesScope, f: InstancesFilters): string {
  return JSON.stringify({
    scope,
    status: f.status ?? null,
    definitionId: f.definitionId ?? null,
    mineOnly: scope === 'all' && f.mineOnly,
    page: f.page,
  });
}

/**
 * Relit un texte du stockage. Toute valeur inattendue (texte altéré, autre écran, statut inconnu, page
 * absurde) est écartée champ par champ ; `null` si rien d'exploitable ou si le texte vient de l'autre écran.
 */
export function parseInstancesFilters(raw: string | null | undefined, scope: InstancesScope): InstancesFilters | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) return null;
  const o = data as Record<string, unknown>;
  if (o.scope !== scope) return null;
  const status =
    typeof o.status === 'number' && Object.prototype.hasOwnProperty.call(WF_INSTANCE_STATUS_LABELS, o.status)
      ? o.status
      : undefined;
  return {
    status,
    definitionId: isPositiveInt(o.definitionId) ? o.definitionId : undefined,
    mineOnly: scope === 'all' && o.mineOnly === true,
    page: isPositiveInt(o.page) && o.page <= PAGE_MAX ? o.page : 1,
  };
}

/** Vrai si les filtres sont ceux par défaut (rien à conserver). */
export function isDefaultInstancesFilters(f: InstancesFilters): boolean {
  return f.status === undefined && f.definitionId === undefined && !f.mineOnly && f.page === 1;
}

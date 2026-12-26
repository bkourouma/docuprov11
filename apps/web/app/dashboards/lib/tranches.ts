import type { TFunction } from '../../i18n/types';
import type { DistributionSlice } from './api';

/** Tranches synthétiques nommées en français par le serveur ; les autres noms sont des données. */
const SERVEUR = ['Autres', '— Sans type —', '— Sans dossier —', '— Sans plan —'];

export function translateSlices(data: readonly DistributionSlice[], t: TFunction): DistributionSlice[] {
  return data.map((d) => (SERVEUR.includes(d.name) ? { ...d, name: t(d.name) } : d));
}

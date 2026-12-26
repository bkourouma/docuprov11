import { spaceFiltersQuery, type SpaceFilters } from '../../lib/espaces-logic';

/** Ce qu'il faut de `window` pour écrire l'adresse (injecté par les tests). */
export interface UrlWindow {
  location: { pathname: string; search: string };
  history: { replaceState(data: unknown, unused: string, url: string): void };
}

/**
 * Recopie la recherche et le type de la liste des espaces dans l'adresse, tout de suite et sans
 * navigation du routeur (Next.js suit `history.replaceState`) : rien ne reste en attente qui puisse
 * annuler un clic sur un lien de la liste.
 */
export function writeFiltersToUrl(win: UrlWindow, filters: SpaceFilters): void {
  const query = spaceFiltersQuery(filters);
  if (query !== win.location.search) {
    win.history.replaceState(null, '', `${win.location.pathname}${query}`);
  }
}

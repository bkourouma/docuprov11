/**
 * Zones défilantes des tableaux, atteignables au clavier (axe `scrollable-region-focusable`) :
 * logique pure, sans DOM réel, montée par `DomAccessibility`.
 */

export const TABLE_SCROLL_SELECTOR = '.ant-table-content, .ant-table-body';

/** Marque les zones dont les attributs ont été posés ici : on ne retire jamais ceux d'un autre. */
export const MARKER = 'data-table-scroll-region';

export interface ScrollZone {
  scrollWidth: number;
  clientWidth: number;
  scrollHeight: number;
  clientHeight: number;
  getAttribute(name: string): string | null;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
}

export interface Scrollable {
  x: boolean;
  y: boolean;
}

/** Une zone n'est à parcourir que si elle défile (selon son CSS) et que son contenu dépasse. */
export function overflows(zone: ScrollZone, scrollable: Scrollable): boolean {
  // Un pixel de jeu : les largeurs fractionnaires sont arrondies par le navigateur.
  return (
    (scrollable.x && zone.scrollWidth - zone.clientWidth > 1) ||
    (scrollable.y && zone.scrollHeight - zone.clientHeight > 1)
  );
}

/** Pose ou retire `tabindex`, `role` et le nom ; n'écrit que ce qui change. */
export function syncScrollRegion(zone: ScrollZone, overflowing: boolean, name: string): void {
  const managed = zone.getAttribute(MARKER) !== null;
  if (!overflowing) {
    if (!managed) return;
    for (const attr of ['tabindex', 'role', 'aria-label', MARKER]) zone.removeAttribute(attr);
    return;
  }
  // Attributs déjà posés par un autre composant : la zone est laissée telle quelle.
  if (!managed && (zone.getAttribute('tabindex') !== null || zone.getAttribute('role') !== null)) return;
  const wanted: [string, string][] = [
    [MARKER, ''],
    ['tabindex', '0'],
    ['role', 'region'],
    ['aria-label', name],
  ];
  for (const [attr, value] of wanted) {
    if (zone.getAttribute(attr) !== value) zone.setAttribute(attr, value);
  }
}

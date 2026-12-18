/**
 * Clic « normal » sur un lien ? Le retour par l'historique (`back`) prend la main sur un lien : il
 * ne doit le faire que pour un clic simple du bouton principal. Avec Ctrl, Cmd, Maj, Alt ou un
 * autre bouton de la souris (clic du milieu), le navigateur fait son travail (nouvel onglet,
 * nouvelle fenêtre) : on sort sans rien empêcher.
 */
export interface LinkClickEvent {
  preventDefault: () => void;
  button?: number;
  ctrlKey?: boolean;
  metaKey?: boolean;
  shiftKey?: boolean;
  altKey?: boolean;
}

export function isModifiedClick(e: LinkClickEvent): boolean {
  return (
    (e.button !== undefined && e.button !== 0) ||
    e.ctrlKey === true ||
    e.metaKey === true ||
    e.shiftKey === true ||
    e.altKey === true
  );
}

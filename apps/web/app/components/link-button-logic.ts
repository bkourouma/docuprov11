/** Un chemin interne commence par un seul « / » (pas « // », qui désigne un hôte). */
export function isInternalPath(href: string): boolean {
  return href.startsWith('/') && !href.startsWith('//');
}

/** Ce qu'il faut savoir d'un clic pour décider de la navigation. */
export interface LinkClickInfo {
  href: string;
  /** `button` de l'événement souris (0 = principal, 1 = milieu). */
  button: number;
  ctrlKey: boolean;
  metaKey: boolean;
  shiftKey: boolean;
  altKey: boolean;
  /** Le clic a déjà été annulé (`preventDefault`) par l'appelant. */
  defaultPrevented: boolean;
  target?: string;
  download?: boolean | string;
  disabled?: boolean;
  loading?: boolean;
}

/**
 * Vrai si le clic doit être traité côté client (`router.push` ou `replace`) ; faux si le
 * navigateur doit faire son travail (nouvel onglet, lien externe, téléchargement) ou si rien ne
 * doit se passer (désactivé, en cours, déjà annulé).
 */
export function shouldNavigateClientSide(info: LinkClickInfo): boolean {
  if (info.disabled || info.loading || info.defaultPrevented) return false;
  if (info.button !== 0) return false;
  if (info.ctrlKey || info.metaKey || info.shiftKey || info.altKey) return false;
  if (info.target && info.target !== '_self') return false;
  if (info.download) return false;
  return isInternalPath(info.href);
}

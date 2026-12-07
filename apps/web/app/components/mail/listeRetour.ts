// Mémoire de l'adresse d'une liste de courriers (chemin + paramètres), pour que « Retour à la liste »
// rouvre la liste là où l'agent l'a quittée, quel que soit le chemin par lequel il est arrivé à la fiche.

/** Clé de stockage d'une liste, dérivée de son chemin (ex. `da:liste-retour:/courriers/controle`). */
export function cleListeRetour(listHref: string): string {
  return `da:liste-retour:${listHref}`;
}

/**
 * Adresse de retour : la valeur mémorisée si c'est un chemin interne de LA liste attendue
 * (`listHref` suivi de la fin de chaîne, de `?` ou de `#`), sinon `listHref`.
 */
export function choisirAdresseRetour(
  valeurMemorisee: string | null | undefined,
  listHref: string,
): string {
  if (!valeurMemorisee) return listHref;
  if (!valeurMemorisee.startsWith(listHref)) return listHref;
  const suite = valeurMemorisee.charAt(listHref.length);
  if (suite !== '' && suite !== '?' && suite !== '#') return listHref;
  return valeurMemorisee;
}

/** Sous-ensemble de `Storage` utilisé ici (facilite les tests). */
export type StockageRetour = Pick<Storage, 'getItem' | 'setItem'>;

/** `sessionStorage` si disponible (jamais au rendu serveur, ni si l'accès est refusé). */
export function stockageSession(): StockageRetour | null {
  try {
    return typeof window === 'undefined' ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

/** Mémorise l'adresse courante de la liste ; sans effet si le stockage est absent ou refusé. */
export function memoriserAdresse(
  storage: StockageRetour | null,
  listHref: string,
  adresse: string,
): void {
  if (!storage) return;
  try {
    storage.setItem(cleListeRetour(listHref), adresse);
  } catch {
    // stockage plein ou interdit : le retour retombera sur la liste par défaut
  }
}

/** Adresse à rouvrir pour « Retour à la liste ». */
export function choisirRetour(storage: StockageRetour | null, listHref: string): string {
  let valeur: string | null = null;
  if (storage) {
    try {
      valeur = storage.getItem(cleListeRetour(listHref));
    } catch {
      valeur = null;
    }
  }
  return choisirAdresseRetour(valeur, listHref);
}

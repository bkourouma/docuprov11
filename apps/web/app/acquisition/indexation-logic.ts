/**
 * Logique pure de l'écran d'acquisition : retrouver un document dans le lot.
 */

/**
 * Rang d'un document dans TOUT le lot, ou -1 s'il n'y est pas. Le rang d'une ligne de tableau
 * n'est que celui de la page affichée : la fenêtre d'indexation, elle, s'ouvre sur le lot entier.
 */
export function indexOfDocument(docs: ReadonlyArray<{ documentId: number }>, documentId: number): number {
  return docs.findIndex((d) => d.documentId === documentId);
}

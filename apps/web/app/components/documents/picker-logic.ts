// Logique pure du sélecteur de documents (testée dans picker-logic.test.ts).

/**
 * Compteur de séquence : chaque requête prend un numéro, seule la dernière est « courante ».
 * `invalidate()` rend courantes aucune des requêtes en vol (saisie devenue trop courte, démontage).
 */
export function createSequence() {
  let current = 0;
  return {
    next: () => ++current,
    invalidate: () => {
      current += 1;
    },
    isCurrent: (n: number) => n === current,
  };
}

/** Numéro de document tapé tel quel (texte entièrement numérique, entier strictement positif), sinon `null`. */
export function numericDocumentId(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,10}$/.test(t)) return null;
  const n = Number(t);
  return n >= 1 && n <= 2_147_483_647 ? n : null;
}

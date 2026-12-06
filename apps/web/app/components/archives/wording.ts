/**
 * Textes d’écran de Docu-Archives (logique pure, testable sous Node) : pluriels réels, plus de
 * « document(s) », et liste de noms pour une confirmation.
 */

/**
 * Nombre suivi du mot accordé : le français met le singulier à 0 et à 1.
 *
 * @example count(1, 'document', 'documents') // « 1 document »
 * @example count(3, 'document épuré', 'documents épurés') // « 3 documents épurés »
 */
export function count(n: number, one: string, many: string): string {
  return `${n} ${n > 1 ? many : one}`;
}

/** Nombre maximal de noms cités en toutes lettres dans une confirmation. */
export const MAX_NAMED = 5;

/** Les `max` premiers noms, et le nombre de ceux qui ne sont pas cités. */
export function splitNames(names: string[], max = MAX_NAMED): { shown: string[]; rest: number } {
  const shown = names.slice(0, max);
  return { shown, rest: names.length - shown.length };
}

/** « et 3 autres » / « et 1 autre ». */
export function restLabel(rest: number): string {
  return `et ${rest} ${rest > 1 ? 'autres' : 'autre'}`;
}

/**
 * Nomme ce sur quoi porte une action : les `max` premiers noms, puis « et n autres » (« et 1 autre »).
 * Sans nom, rend une chaîne vide.
 *
 * @example namesSummary(['A', 'B']) // « A, B »
 * @example namesSummary(['A','B','C','D','E','F','G']) // « A, B, C, D, E et 2 autres »
 */
export function namesSummary(names: string[], max = MAX_NAMED): string {
  if (names.length === 0) return '';
  const { shown, rest } = splitNames(names, max);
  if (rest <= 0) {
    return shown.length > 1
      ? `${shown.slice(0, -1).join(', ')} et ${shown[shown.length - 1]}`
      : shown[0]!;
  }
  return `${shown.join(', ')} ${restLabel(rest)}`;
}

/**
 * Nom d’un document dans une confirmation : son intitulé, suivi de son n° de pièce s’il en a un.
 *
 * @example documentName('Facture 12', 'C-004') // « Facture 12 (N° pièce C-004) »
 */
export function documentName(label: string, cote?: string | null): string {
  const l = label.trim();
  return cote && cote.trim() ? `${l} (N° pièce ${cote.trim()})` : l;
}

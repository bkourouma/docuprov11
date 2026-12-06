// Textes et validations pures de la gouvernance (testés dans gouvernance-text.test.ts).
import { GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS, type GovernanceAnalyzeResponse } from '@archivage/types';

/**
 * « 0 document », « 1 document », « 2 documents » : le français met 0 et 1 au singulier.
 * @example count(3, 'validée') // « 3 validées »
 */
export function count(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n > 1 ? plural : singular}`;
}

/** Message affiché sous le champ quand la sélection dépasse le plafond de l'API. */
export function tooManyDocumentsMessage(): string {
  return `Au plus ${GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS} documents à la fois.`;
}

/** Texte de résultat d'une demande d'analyse, avec de vrais pluriels. */
export function analyzeResultText(r: GovernanceAnalyzeResponse): string {
  const parts = [`${count(r.queued, 'document mis', 'documents mis')} en file`];
  if (r.ignored > 0) parts.push(count(r.ignored, 'document ignoré', 'documents ignorés'));
  return `${parts.join(', ')}.`;
}

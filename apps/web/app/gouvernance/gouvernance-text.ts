// Textes et validations pures de la gouvernance (testés dans gouvernance-text.test.ts).
import { GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS, type GovernanceAnalyzeResponse } from '@archivage/types';
import { createTranslator, type Translator } from '../i18n/translate';

/** Traducteur par défaut : le français (les tests et appels sans langue gardent le texte d'origine). */
const FRENCH = createTranslator('fr');

/**
 * « 0 document », « 1 document », « 2 documents » : le français met 0 et 1 au singulier.
 * Forme française seule ; pour une phrase traduite, passer par `tn` (voir les fichiers composants).
 * @example count(3, 'validée') // « 3 validées »
 */
export function count(n: number, singular: string, plural = `${singular}s`): string {
  return `${n} ${n > 1 ? plural : singular}`;
}

/** Message affiché sous le champ quand la sélection dépasse le plafond de l'API. */
export function tooManyDocumentsMessage(t: Translator['t'] = FRENCH.t): string {
  return t('Au plus {max} documents à la fois.', { max: GED_GOVERNANCE_ANALYZE_MAX_DOCUMENTS });
}

/** Texte de résultat d'une demande d'analyse, avec de vrais pluriels (dans la langue du traducteur). */
export function analyzeResultText(
  r: GovernanceAnalyzeResponse,
  tr: Pick<Translator, 't' | 'tn'> = FRENCH,
): string {
  const queued = tr.tn(r.queued, '{count} document mis en file', '{count} documents mis en file');
  if (r.ignored <= 0) return tr.t('{queued}.', { queued });
  const ignored = tr.tn(r.ignored, '{count} document ignoré', '{count} documents ignorés');
  return tr.t('{queued}, {ignored}.', { queued, ignored });
}

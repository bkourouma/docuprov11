import type { PipelinePhase } from './BatchPipeline';
import { getTranslator, type Translator } from '../i18n/translate';

/** Traducteur facultatif des phrases ci-dessous : sans lui, le français (comportement historique). */
type Tr = Pick<Translator, 't' | 'tn'>;
const FR: Tr = getTranslator('fr');

/** « 1 fichier » / « 3 fichiers » (0 et 1 au singulier, comme en français). */
export function plural(n: number, singular: string, pluralForm?: string): string {
  return `${n} ${n > 1 ? (pluralForm ?? `${singular}s`) : singular}`;
}

/**
 * Pourcentage réel d'avancement, ou `null` quand aucun signal du serveur ne permet d'en donner un
 * (total inconnu, ou file d'attente sans fichier encore traité) : l'écran affiche alors une barre
 * indéterminée, jamais un pourcentage inventé.
 */
export function realPercent(
  phase: PipelinePhase,
  processed: number,
  total: number | undefined,
): number | null {
  if (phase === 'ready') return 100;
  if (phase === 'failed') return null;
  if (!total) return null;
  if (phase === 'processing' && processed <= 0) return null;
  const pct = Math.round((Math.min(processed, total) / total) * 100);
  // Jamais 100 % tant que le serveur n'a pas dit « prêt » (assemblage final du PDF).
  return phase === 'processing' ? Math.min(pct, 99) : pct;
}

/** Phrase d'état du lot (aucun « (s) » : accords réels). */
export function pipelineMessage(
  phase: PipelinePhase,
  processed: number,
  total: number | undefined,
  documentCount: number,
  { t, tn }: Tr = FR,
): string {
  if (phase === 'failed') return t('Le traitement du lot a échoué.');
  if (phase === 'ready') {
    return tn(
      documentCount,
      'Traitement terminé — document prêt à être indexé.',
      'Traitement terminé — documents prêts à être indexés.',
    );
  }
  if (phase === 'uploading') {
    return total
      ? tn(total, 'Téléversement de {count} fichier…', 'Téléversement de {count} fichiers…')
      : t('Téléversement…');
  }
  return processed === 0
    ? t('Lot en file d’attente — le traitement démarre (les gros lots peuvent prendre plusieurs minutes)…')
    : t('Traitement en cours…');
}

/** Ligne de compte : « 2 / 5 fichiers traités · 1 document produit » (le « 2 » est rendu à part). */
export function pipelineCounts(
  phase: PipelinePhase,
  processed: number,
  total: number | undefined,
  documentCount: number,
  { tn }: Tr = FR,
): string {
  const n = total ?? processed;
  const files =
    phase === 'uploading'
      ? tn(n, 'fichier envoyé', 'fichiers envoyés')
      : tn(n, 'fichier traité', 'fichiers traités');
  const base = `${total ? ` / ${total}` : ''} ${files}`;
  const docs =
    documentCount > 0
      ? ` · ${tn(documentCount, '{count} document produit', '{count} documents produits')}`
      : '';
  return `${base}${docs}`;
}

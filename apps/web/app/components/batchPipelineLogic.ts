import type { PipelinePhase } from './BatchPipeline';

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
): string {
  if (phase === 'failed') return 'Le traitement du lot a échoué.';
  if (phase === 'ready') {
    return documentCount > 1
      ? 'Traitement terminé — documents prêts à être indexés.'
      : 'Traitement terminé — document prêt à être indexé.';
  }
  if (phase === 'uploading') {
    return `Téléversement${total ? ` de ${plural(total, 'fichier')}` : ''}…`;
  }
  return processed === 0
    ? 'Lot en file d’attente — le traitement démarre (les gros lots peuvent prendre plusieurs minutes)…'
    : 'Traitement en cours…';
}

/** Ligne de compte : « 2 / 5 fichiers traités · 1 document produit ». */
export function pipelineCounts(
  phase: PipelinePhase,
  processed: number,
  total: number | undefined,
  documentCount: number,
): string {
  const n = total ?? processed;
  const files = n > 1 ? 'fichiers' : 'fichier';
  const verb = phase === 'uploading' ? 'envoyé' : 'traité';
  const base = `${total ? ` / ${total}` : ''} ${files} ${verb}${n > 1 ? 's' : ''}`;
  const docs =
    documentCount > 0
      ? ` · ${documentCount} document${documentCount > 1 ? 's' : ''} produit${documentCount > 1 ? 's' : ''}`
      : '';
  return `${base}${docs}`;
}

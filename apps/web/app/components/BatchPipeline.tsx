'use client';

import { Progress, Typography } from 'antd';
import { icons } from '../theme/icons';
import { fontSize, radii } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';
import { StateMark } from './StateMark';
import { pipelineCounts, pipelineMessage, realPercent } from './batchPipelineLogic';

/**
 * Suivi du chargement d'un lot — barre de progression « X / N fichiers traités ».
 *
 * Pilotée par le statut du lot (0=en cours, 1=prêt, 2=échec) et le nombre de fichiers déjà
 * traités. Vaut pour les deux modes : « sans intercalaire » (tous les fichiers fusionnés en un
 * document) et « avec intercalaires » (QR + OCR, plusieurs documents). `documentCount` indique
 * le nombre de documents produits.
 */
export type PipelinePhase = 'uploading' | 'processing' | 'ready' | 'failed';

/** Étapes informatives du pipeline « avec intercalaires » (QR + OCR). Purement explicatif : on ne
 * dispose pas d'un signal par sous-étape côté API, seulement du statut global du lot. */
const QR_STAGES = [
  'Téléversement',
  'Analyse QR + OCR',
  'Découpage en documents',
  'Finalisation',
] as const;

function PipelineLegend({ phase }: { phase: PipelinePhase }) {
  const { t } = useT();
  const activeIndex =
    phase === 'uploading' ? 0 : phase === 'processing' ? 1 : phase === 'ready' ? 3 : 0;
  const Check = icons.validated;
  return (
    <div style={{ display: 'flex', gap: 16, marginTop: 14, flexWrap: 'wrap' }}>
      {QR_STAGES.map((label, i) => {
        const done = phase === 'ready' ? true : i < activeIndex;
        const active = i === activeIndex && phase !== 'ready' && phase !== 'failed';
        if (done && !active) {
          return (
            <StateMark key={label} tone="success" icon={<Check size={14} aria-hidden />}>
              {t(label)}
            </StateMark>
          );
        }
        return (
          <StateMark key={label} tone={active ? 'brand' : 'neutral'} spinning={active}>
            {t(label)}
          </StateMark>
        );
      })}
    </div>
  );
}

export function BatchPipeline({
  phase,
  processed,
  documentCount,
  fileCount,
  showQrStages = false,
  failureMessage,
}: {
  phase: PipelinePhase;
  processed: number;
  documentCount: number;
  fileCount?: number;
  /** Affiche la légende des étapes QR + OCR — pertinent seulement en mode « avec intercalaires ». */
  showQrStages?: boolean;
  /**
   * Phrase affichée à l'état `failed`, pour distinguer un échec d'envoi (« L’envoi des fichiers a
   * échoué. ») d'un échec de traitement. Non passée : « Le traitement du lot a échoué. ».
   */
  failureMessage?: string;
}) {
  const tr = useT();
  const { t } = tr;
  const total = fileCount && fileCount > 0 ? fileCount : undefined;
  // Avancement RÉEL uniquement (fichiers envoyés / traités signalés par le serveur) ; sans
  // signal, barre indéterminée : aucun pourcentage n'est inventé.
  const percent = realPercent(phase, processed, total);
  const status: 'active' | 'success' | 'exception' =
    phase === 'ready' ? 'success' : phase === 'failed' ? 'exception' : 'active';

  const Glyph = phase === 'failed' ? icons.alert : phase === 'ready' ? icons.validated : icons.scan;

  const message =
    phase === 'failed' && failureMessage
      ? failureMessage
      : pipelineMessage(phase, processed, total, documentCount, tr);

  return (
    <div
      style={{
        padding: '24px',
        borderRadius: radii.card,
        background: 'var(--ant-color-bg-layout)',
        border: '1px solid var(--ant-color-border)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <span
          style={{
            width: 40,
            height: 40,
            borderRadius: radii.base,
            display: 'grid',
            placeItems: 'center',
            flex: 'none',
            background:
              phase === 'failed' ? 'var(--ant-color-error-bg)' : 'var(--ant-color-primary-bg)',
            color: phase === 'failed' ? 'var(--ant-color-error)' : 'var(--ant-color-primary)',
          }}
        >
          <Glyph
            size={20}
            strokeWidth={2}
            style={
              phase === 'processing' ? { animation: 'da-spin 1.6s linear infinite' } : undefined
            }
          />
        </span>
        <div style={{ lineHeight: 1.3 }}>
          {phase === 'failed' ? (
            <div role="alert">
              <StateMark tone="danger" icon={<icons.alert size={14} aria-hidden />}>
                {message}
              </StateMark>
            </div>
          ) : (
            <div role="status" aria-live="polite">
              <Typography.Text strong style={{ display: 'block' }}>
                {message}
              </Typography.Text>
            </div>
          )}
          <Typography.Text type="secondary" style={{ fontSize: fontSize.sm }}>
            <span
              className="da-mono"
              style={{ fontWeight: 600, color: 'var(--ant-color-primary)' }}
            >
              {processed}
            </span>
            {pipelineCounts(phase, processed, total, documentCount, tr)}
          </Typography.Text>
        </div>
      </div>

      {percent === null && phase !== 'failed' ? (
        // Pas de valeur réelle : barre indéterminée native, nommée pour les lecteurs d'écran.
        <progress
          aria-label={t('Traitement du lot en cours')}
          style={{ width: '100%', height: 8, accentColor: 'var(--ant-color-primary)' }}
        />
      ) : (
        <Progress
          aria-label={t('Traitement du lot en cours')}
          percent={percent ?? 100}
          status={status}
          strokeColor={phase === 'failed' ? undefined : 'var(--ant-color-primary)'}
        />
      )}
      {showQrStages && phase !== 'failed' && <PipelineLegend phase={phase} />}
    </div>
  );
}

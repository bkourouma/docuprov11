'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Alert, Button, Descriptions, Drawer, Skeleton, Typography } from 'antd';
import {
  GovernanceKind,
  type GovernanceProposalDetail,
  type GovernanceProposalView,
  type GovernanceSensitivityReason,
} from '@archivage/types';
import { useT } from '../../i18n/LocaleProvider';
import { fontSize, space } from '../../theme/tokens';
import { GovernanceApiError, errorMessage, governanceApi } from '../gouvernance-api';
import { DuplicateComparison } from './DuplicateComparison';
import { PiiFindings } from './PiiFindings';
import { ReviewActions } from './ReviewActions';
import {
  KindTag,
  StatusTag,
  directionTag,
  docName,
  duplicateMethodLabel,
  formatDateTime,
  percent,
  sensitivityReasonLabel,
} from './labels';

const { Text } = Typography;

/**
 * Détail d'une proposition (Drawer : focus piégé, fermeture par Échap). L'extrait est MASQUÉ par
 * l'API et rendu comme TEXTE brut en police monospace ; rien n'est interprété comme HTML.
 */
export function ProposalDrawer({
  proposal,
  busy,
  busyAction = null,
  onClose,
  onValidate,
  onReject,
  onAskLowering,
}: {
  proposal: GovernanceProposalView | null;
  busy: boolean;
  /** Action en cours sur cette proposition. */
  busyAction?: 'validate' | 'reject' | null;
  onClose: () => void;
  onValidate: (view: GovernanceProposalView) => void;
  onReject: (view: GovernanceProposalView) => void;
  onAskLowering: (view: GovernanceProposalView) => void;
}) {
  const { t, locale } = useT();
  const [detail, setDetail] = useState<GovernanceProposalDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = proposal?.id ?? null;
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setDetail(null);
    setError(null);
    if (!id) return;
    const controller = new AbortController();
    setLoading(true);
    governanceApi
      .detail(id, controller.signal)
      .then((d) => setDetail(d))
      .catch((e) => {
        if (controller.signal.aborted) return;
        setError(errorMessage(e instanceof GovernanceApiError ? e : new GovernanceApiError('generic'), 'load', t));
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id, t]);

  // Les données de la ligne servent d'affichage immédiat ; le détail les complète (comparaison).
  const view: GovernanceProposalView | null = detail && detail.id === id ? detail : proposal;
  const out = view?.output;
  const isDuplicate = view?.kind === GovernanceKind.DoublonExact || view?.kind === GovernanceKind.QuasiDoublon;
  const hasAi = out && out.kind !== GovernanceKind.DoublonExact && out.kind !== GovernanceKind.QuasiDoublon;

  return (
    <Drawer
      open={proposal !== null}
      onClose={onClose}
      width="min(760px, 100vw)"
      destroyOnHidden
      keyboard
      // Focus initial : le premier élément interactif utile du détail (lien, bouton), pas le cadre du tiroir.
      afterOpenChange={(isOpen) => {
        if (isOpen) bodyRef.current?.querySelector<HTMLElement>('a[href], button:not([disabled])')?.focus();
      }}
      title={view ? <span>{docName(view.documentId, view.documentLabel, t)}</span> : t('Détail')}
      footer={
        view && (
          <ReviewActions
            view={view}
            busy={busy}
            busyAction={busyAction}
            placement="drawer"
            onValidate={onValidate}
            onReject={onReject}
            onAskLowering={onAskLowering}
          />
        )
      }
    >
      {view && out && (
        <div ref={bodyRef}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: space.sm, alignItems: 'center', marginBottom: space.lg }}>
            <KindTag kind={view.kind} />
            <StatusTag status={view.status} />
            {directionTag(view, t)}
            {view.documentId != null && (
              <Link href={`/documents/${view.documentId}`}>{t('Ouvrir le document')}</Link>
            )}
          </div>

          <Descriptions
            size="small"
            column={{ xs: 1, sm: 2 }}
            items={[
              { key: 'conf', label: t('Confiance'), children: percent(view.confidence, locale) },
              {
                key: 'model',
                label: (
                  <>
                    {t('Analyse produite par')}
                    <div style={{ fontWeight: 400, color: 'var(--ant-color-text-secondary)' }}>
                      {t('Modèle d’analyse, puis fournisseur, tels qu’enregistrés avec la proposition.')}
                    </div>
                  </>
                ),
                children: view.provider
                  ? t('{model} (fournisseur : {provider})', { model: view.model, provider: view.provider })
                  : view.model,
              },
              ...(hasAi
                ? [
                    {
                      key: 'detect',
                      label: t('Détection'),
                      children: out.kind === GovernanceKind.Sensibilite || out.kind === GovernanceKind.DonneesPersonnelles
                        ? out.detection.ai
                          ? t('Règles + IA')
                          : t('Règles')
                        : '',
                    },
                  ]
                : []),
              { key: 'date', label: t('Proposée le'), children: formatDateTime(view.createdAt, locale) },
              ...(view.validatedAt
                ? [{ key: 'vdate', label: t('Traitée le'), children: formatDateTime(view.validatedAt, locale) }]
                : []),
            ]}
          />

          {view.excerpt && (
            <>
              <h3 className="gov-section">{t('Extrait')}</h3>
              <pre className="gov-excerpt" aria-label={t('Extrait du texte analysé')}>
                {view.excerpt}
              </pre>
              <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {t('Valeurs personnelles masquées.')}
              </Text>
            </>
          )}

          {out.kind === GovernanceKind.DonneesPersonnelles && (
            <>
              <h3 className="gov-section">{t('Données personnelles trouvées')}</h3>
              <PiiFindings findings={out.findings} />
            </>
          )}

          {out.kind === GovernanceKind.Sensibilite && (
            <>
              <h3 className="gov-section">{t('Niveau de confidentialité')}</h3>
              <Text>
                {t('{current} → {proposed}', {
                  current: view.currentConfidentialiteLabel ?? t('Aucun niveau'),
                  proposed: view.proposedConfidentialiteLabel ?? t('Niveau proposé'),
                })}
              </Text>
              <h3 className="gov-section">{t('Raisons')}</h3>
              {out.reasons.length === 0 ? (
                <Text type="secondary">{t('Aucune raison détaillée.')}</Text>
              ) : (
                <ul style={{ margin: 0, paddingInlineStart: space.xl }}>
                  {out.reasons.map((r: GovernanceSensitivityReason) => (
                    <li key={r}>{sensitivityReasonLabel(r, t)}</li>
                  ))}
                </ul>
              )}
            </>
          )}

          {isDuplicate && (out.kind === GovernanceKind.DoublonExact || out.kind === GovernanceKind.QuasiDoublon) && (
            <>
              <h3 className="gov-section">{t('Comparaison')}</h3>
              <Text type="secondary" style={{ display: 'block', marginBottom: space.sm }}>
                {t('{method} · similarité {similarity}', {
                  method: duplicateMethodLabel(out.method, t),
                  similarity: percent(out.similarity, locale),
                })}
              </Text>
              {loading && <Skeleton active paragraph={{ rows: 5 }} />}
              {error && (
                <Alert
                  type="error"
                  showIcon
                  message={error}
                  action={
                    <Button
                      onClick={() => {
                        // Relance du chargement en réinitialisant l'état local.
                        setError(null);
                        setLoading(true);
                        governanceApi
                          .detail(view.id)
                          .then((d) => setDetail(d))
                          .catch((e) =>
                            setError(
                              errorMessage(e instanceof GovernanceApiError ? e : new GovernanceApiError('generic'), 'load', t),
                            ),
                          )
                          .finally(() => setLoading(false));
                      }}
                    >
                      {t('Réessayer')}
                    </Button>
                  }
                />
              )}
              {detail?.comparison && (
                <DuplicateComparison original={detail.comparison.original} duplicate={detail.comparison.duplicate} />
              )}
              {!loading && !error && detail && !detail.comparison && (
                <Text type="secondary">{t('La comparaison n’est pas disponible pour cette proposition.')}</Text>
              )}
            </>
          )}
        </div>
      )}
    </Drawer>
  );
}

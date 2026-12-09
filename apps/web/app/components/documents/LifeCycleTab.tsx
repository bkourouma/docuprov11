'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Col, Row, Space } from 'antd';
import { documentsApi, type DocumentLifeCycleView } from '../../lib/archives';
import { InfoCard, InfoRow } from '../InfoCard';
import { LoadFailure } from '../LoadFailure';
import { SectionTitle, StateTag, TabSkeleton, sectionDivider } from './shared';
import { useT } from '../../i18n/LocaleProvider';
import { space } from '../../theme/tokens';

/**
 * Onglet « Cycle de vie » : la règle du TYPE de document (référence) face au cycle de vie PROPRE
 * au document (dérogation), tous deux en LECTURE SEULE ici — leur saisie se fait ailleurs.
 *
 * Les deux sont montrés ensemble à dessein — c'est l'écart entre la règle générale et l'échéance
 * réellement retenue qui a une valeur archivistique. Chacun est regroupé en deux blocs (dates
 * d'un côté, sort final de l'autre), même mise en page que les onglets « Information »/« Indexation ».
 *
 * `failed` est distingué de « chargé, sans règle » : les deux laissent `data` à `null`, mais l'onglet
 * affirme dans le second cas que le TYPE n'a pas de règle et invite à aller la créer. Sur un simple
 * échec réseau (API redémarrée, coupure), ce message accuse à tort un paramétrage pourtant correct —
 * et le toast d'erreur, lui, a déjà disparu quand l'utilisateur lit l'écran.
 */
export function LifeCycleTab({
  documentId,
  documentTypeLabel,
}: {
  documentId: number;
  documentTypeLabel: string | null;
}) {
  const { t, tn, format } = useT();
  const fmt = (iso: string | null) => (iso ? format.date(iso) : '—');
  /** Durée en mois → années : l'écran « Cycles de vie » raisonne en années, on reste cohérent. */
  const years = (months: number) => {
    const y = Math.round(months / 12);
    return y === 0 ? t('immédiat') : tn(y, '{count} an', '{count} ans');
  };
  const [data, setData] = useState<DocumentLifeCycleView | null>(null);
  const [failed, setFailed] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const d = await documentsApi.lifeCycle(documentId);
      setData(d);
      setFailed(false);
    } catch {
      setData(null);
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return <TabSkeleton rows={5} />;
  }

  if (failed) {
    return (
      <LoadFailure
        title={t('Cycle de vie indisponible : les règles de conservation n’ont pas pu être chargées')}
        onRetry={load}
      />
    );
  }

  const rule = data?.typeRule ?? null;
  const own = data?.documentLifeCycle ?? null;

  return (
    <Space direction="vertical" size="large" style={{ width: '100%' }}>
      <div>
        <SectionTitle>
          {documentTypeLabel
            ? t('Règle du type « {label} »', { label: documentTypeLabel })
            : t('Règle du type')}
        </SectionTitle>
        {rule ? (
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <InfoCard icon="dates" title={t('Dates')}>
                <InfoRow
                  label={t('Durée d’utilité administrative')}
                  value={years(rule.usefulnessLifespanMonths)}
                />
                <InfoRow label={t('Durée de conformité')} value={years(rule.complianceLifespanMonths)} />
                <InfoRow label={t('Échéance DUA calculée')} value={fmt(rule.projectedUsefulness)} />
                <InfoRow
                  label={t('Échéance conformité calculée')}
                  value={fmt(rule.projectedCompliance)}
                />
              </InfoCard>
            </Col>
            <Col xs={24} lg={12}>
              <InfoCard icon="archive" title={t('Sort final')}>
                <InfoRow label={t('Sort final')} value={rule.finalFate?.label ?? '—'} />
                <InfoRow label={t('Mode de destruction')} value={rule.destructionMode?.label ?? '—'} />
              </InfoCard>
            </Col>
          </Row>
        ) : (
          <Alert
            type="info"
            showIcon
            message={t('Aucune règle de conservation pour ce type')}
            description={t(
              'Définissez-la dans « Cycles de vie des documents » pour que les échéances se calculent automatiquement.',
            )}
          />
        )}
      </div>

      {own && (
        <div style={sectionDivider}>
          {/* Badge PLEIN : la dérogation est l'information qui prime sur la règle du type juste
              au-dessus — en Tag pâle, elle se lisait comme un simple intitulé de bloc. */}
          <Space size={space.sm} style={{ marginBottom: space.sm }}>
            <StateTag tone="brand">{t('Dérogation active')}</StateTag>
          </Space>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <InfoCard icon="dates" title={t('Dates')}>
                <InfoRow label={t('Échéance DUA')} value={fmt(own.usefulnessLifespan)} />
                <InfoRow label={t('Échéance conformité')} value={fmt(own.complianceLifespan)} />
              </InfoCard>
            </Col>
            <Col xs={24} lg={12}>
              <InfoCard icon="archive" title={t('Sort final')}>
                <InfoRow label={t('Sort final')} value={own.finalFate?.label ?? '—'} />
                <InfoRow label={t('Mode de destruction')} value={own.destructionMode?.label ?? '—'} />
                <InfoRow label={t('Observations')} value={own.observations || '—'} />
              </InfoCard>
            </Col>
          </Row>
        </div>
      )}
    </Space>
  );
}

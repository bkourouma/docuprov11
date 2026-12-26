'use client';

import { Col, Row, Segmented, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { useT } from '../../../i18n/LocaleProvider';
import { fontSize } from '../../../theme/tokens';
import { EncoursAire, FluxColonnes } from './charts';
import type { FluxResponse, Granularity } from '../lib/api';

/**
 * Zone 4 — flux et encours.
 *
 * Le couple entrées/sorties dit le rythme ; la courbe d'encours dit la tendance. C'est la seconde
 * qui compte : une organisation peut traiter beaucoup et décrocher quand même, si les entrées
 * dépassent durablement les sorties.
 */
export function ZoneFlux({
  data,
  loading,
  failed,
  onRetry,
  granularity,
  onGranularityChange,
}: {
  data: FluxResponse | null;
  loading: boolean;
  /** La lecture de ce widget a échoué : les cartes disent l'échec, jamais « Aucune donnée ». */
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
  granularity: Granularity;
  onGranularityChange: (g: Granularity) => void;
}) {
  const { t, format } = useT();
  const pas: { label: string; value: Granularity }[] = [
    { label: t('Jour'), value: 'day' },
    { label: t('Semaine'), value: 'week' },
    { label: t('Mois'), value: 'month' },
  ];
  const vide = !loading && (!data || data.points.length === 0);
  const dernier = data?.points.at(-1);
  const evolution = data && dernier ? dernier.backlogNet - data.backlogInitial : null;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={14}>
        <ChartCard
          title={t('Entrées et sorties')}
          subtitle={t('Courriers enregistrés et courriers archivés sur la période')}
          height={260}
          loading={loading && !data}
          failed={failed}
          onRetry={onRetry}
          empty={vide}
          extra={
            <Segmented<Granularity>
              size="small"
              aria-label={t('Pas de temps')}
              options={pas}
              value={granularity}
              onChange={onGranularityChange}
            />
          }
        >
          {data && <FluxColonnes points={data.points} />}
        </ChartCard>
      </Col>

      <Col xs={24} lg={10}>
        <ChartCard
          title={t('Encours cumulé')}
          subtitle={
            data ? (
              <>
                <span className="da-mono">
                  {t('Départ de période : {n}', { n: format.number(data.backlogInitial) })}
                </span>
                {evolution !== null && (
                  <>
                    {' · '}
                    <Typography.Text
                      style={{
                        fontSize: fontSize.xs,
                        // Un encours qui grossit est une mauvaise nouvelle, quel que soit le volume traité.
                        color:
                          evolution > 0
                            ? 'var(--ant-color-error)'
                            : evolution < 0
                              ? 'var(--ant-color-success)'
                              : undefined,
                      }}
                    >
                      {t('{n} sur la période', {
                        n: format.number(evolution, { signDisplay: 'exceptZero' }),
                      })}
                    </Typography.Text>
                  </>
                )}
              </>
            ) : undefined
          }
          height={200}
          loading={loading && !data}
          failed={failed}
          onRetry={onRetry}
          empty={vide}
        >
          {data && <EncoursAire points={data.points} />}
        </ChartCard>
      </Col>
    </Row>
  );
}

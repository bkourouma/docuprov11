'use client';

import { Col, Row, Skeleton } from 'antd';
import { StatTile } from '../../components/StatTile';
import { useT } from '../../i18n/LocaleProvider';
import { ChartCard } from './ChartCard';
import { CumulativeArea, DistributionBars, TypeDonut } from './charts';
import type { AnalyticsOverview } from '../lib/api';
import { translateSlices } from '../lib/tranches';

/**
 * Zones du tableau de bord Docu-Archives — une par widget du catalogue serveur
 * (`analytics/dashboard-widgets.ts`).
 *
 * Toutes se nourrissent du **même** agrégat `POST /analytics/overview` : contrairement à
 * Docu-Courriers, où chaque zone a son endpoint, il n'y a donc pas de chargement à la carte. Elles
 * reçoivent l'agrégat entier et y puisent ce qui les concerne, ce qui les rend interchangeables
 * dans la grille sans que l'écran n'ait à réorganiser ses requêtes quand on ajoute ou retire un
 * widget.
 *
 * Chacune gère ses quatre états — chargement, échec, vide, garni — pour qu'un bloc lent ou sans
 * données ne laisse pas un trou muet dans une grille par ailleurs remplie. Un échec de lecture
 * (`failed`, sans donnée) ne s'annonce jamais vide : il se dit et se relance.
 */
export interface PropsZone {
  data: AnalyticsOverview | null;
  loading: boolean;
  /** La lecture a échoué et il n'y a rien à montrer. */
  failed?: boolean;
  /** Relance la lecture. */
  onRetry?: () => void;
}

/** Les widgets ne portent plus de titre propre : le cadre de la grille l'affiche déjà. */
const SANS_CADRE = { padding: 0 } as const;

export function ZoneKpis({ data, loading, failed, onRetry }: PropsZone) {
  const { t } = useT();
  if (loading && !data) return <Skeleton active paragraph={{ rows: 2 }} />;
  // Un chiffre non lu ne s'affiche pas « 0 » ni « — » : chaque tuile dit « Non chargé » et se relance.
  const error = !!failed && !data;
  const k = data?.kpis;

  return (
    <Row gutter={[12, 12]} style={SANS_CADRE}>
      <Col xs={12} lg={6}>
        <StatTile
          tone="sky"
          label={t('Documents archivés')}
          value={k?.documentsArchived ?? null}
          icon="validated"
          href="/search"
          error={error}
          onRetry={onRetry}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="violet"
          label={t('Types de document')}
          value={k?.documentTypes ?? null}
          icon="documentType"
          href="/admin/document-types"
          error={error}
          onRetry={onRetry}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="coral"
          label={t('Dossiers')}
          value={k?.dossiers ?? null}
          icon="dossier"
          href="/admin/dossiers"
          error={error}
          onRetry={onRetry}
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="ink"
          label={t("Taux d'indexation")}
          value={k ? Math.round(k.indexationRate * 100) : null}
          suffix="%"
          icon="analytics"
          error={error}
          onRetry={onRetry}
        />
      </Col>
    </Row>
  );
}

export function ZoneType({ data, loading, failed, onRetry }: PropsZone) {
  const { t } = useT();
  return (
    <ChartCard
      title={t('Par type de document')}
      failed={failed && !data}
      onRetry={onRetry}
      fit
      height={240}
      loading={loading}
      empty={!data?.byType.length}
    >
      {data && <TypeDonut data={translateSlices(data.byType, t)} height={230} titre={t('Par type de document')} />}
    </ChartCard>
  );
}

export function ZoneDossier({ data, loading, failed, onRetry }: PropsZone) {
  const { t } = useT();
  return (
    <ChartCard
      title={t('Par dossier')}
      failed={failed && !data}
      onRetry={onRetry}
      subtitle={t('Documents rangés dans chaque dossier')}
      fit
      height={240}
      loading={loading}
      empty={!data?.byDossier.length}
    >
      {data && <DistributionBars data={translateSlices(data.byDossier, t)} height={230} titre={t('Par dossier')} />}
    </ChartCard>
  );
}

export function ZonePlan({ data, loading, failed, onRetry }: PropsZone) {
  const { t } = useT();
  return (
    <ChartCard
      title={t('Par plan de classement')}
      failed={failed && !data}
      onRetry={onRetry}
      fit
      height={240}
      loading={loading}
      empty={!data?.byPlan.length}
    >
      {data && <DistributionBars data={translateSlices(data.byPlan, t)} height={230} titre={t('Par plan de classement')} />}
    </ChartCard>
  );
}

/**
 * Croissance du fonds. L'API renvoyait déjà `timeline` — production de la période et cumul — sans
 * qu'aucun écran ne l'affiche : la rendre disponible en widget ne coûte donc pas une requête de plus.
 */
export function ZoneEvolution({ data, loading, failed, onRetry }: PropsZone) {
  const { t } = useT();
  return (
    <ChartCard
      title={t('Croissance du fonds')}
      failed={failed && !data}
      onRetry={onRetry}
      subtitle={t('Fonds cumulé sur la période')}
      fit
      height={240}
      loading={loading}
      empty={!data?.timeline.length}
    >
      {data && <CumulativeArea data={data.timeline} height={230} titre={t('Croissance du fonds')} />}
    </ChartCard>
  );
}


'use client';

import { Col, Row, Skeleton } from 'antd';
import { LoadFailure } from '../../components/LoadFailure';
import { StatTile } from '../../components/StatTile';
import { ChartCard } from './ChartCard';
import { decrireCroissance, decrireRepartition } from './chiffres';
import { CumulativeArea, DistributionBars, TypeDonut } from './charts';
import type { AnalyticsOverview } from '../lib/api';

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
  if (loading && !data) return <Skeleton active paragraph={{ rows: 2 }} />;
  if (failed && !data) {
    return <LoadFailure compact title="Les chiffres n’ont pas pu être chargés" onRetry={onRetry} />;
  }
  const k = data?.kpis;

  return (
    <Row gutter={[12, 12]} style={SANS_CADRE}>
      <Col xs={12} lg={6}>
        <StatTile
          tone="sky"
          label="Documents archivés"
          value={k?.documentsArchived ?? null}
          icon="validated"
          href="/search"
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="violet"
          label="Types de document"
          value={k?.documentTypes ?? null}
          icon="documentType"
          href="/admin/document-types"
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="coral"
          label="Dossiers"
          value={k?.dossiers ?? null}
          icon="dossier"
          href="/admin/dossiers"
        />
      </Col>
      <Col xs={12} lg={6}>
        <StatTile
          tone="ink"
          label="Taux d'indexation"
          value={k ? Math.round(k.indexationRate * 100) : null}
          suffix="%"
          icon="analytics"
        />
      </Col>
    </Row>
  );
}

export function ZoneType({ data, loading, failed, onRetry }: PropsZone) {
  return (
    <ChartCard
      title="Par type de document"
      ariaLabel={data ? decrireRepartition('Par type de document', data.byType) : undefined}
      failed={failed && !data}
      onRetry={onRetry}
      height={240}
      loading={loading}
      empty={!data?.byType.length}
    >
      {data && <TypeDonut data={data.byType} height={230} titre="Par type de document" />}
    </ChartCard>
  );
}

export function ZoneDossier({ data, loading, failed, onRetry }: PropsZone) {
  return (
    <ChartCard
      title="Par dossier"
      ariaLabel={data ? decrireRepartition('Par dossier', data.byDossier) : undefined}
      failed={failed && !data}
      onRetry={onRetry}
      subtitle="Documents rangés dans chaque dossier"
      height={240}
      loading={loading}
      empty={!data?.byDossier.length}
    >
      {data && <DistributionBars data={data.byDossier} height={230} titre="Par dossier" />}
    </ChartCard>
  );
}

export function ZonePlan({ data, loading, failed, onRetry }: PropsZone) {
  return (
    <ChartCard
      title="Par plan de classement"
      ariaLabel={data ? decrireRepartition('Par plan de classement', data.byPlan) : undefined}
      failed={failed && !data}
      onRetry={onRetry}
      height={240}
      loading={loading}
      empty={!data?.byPlan.length}
    >
      {data && <DistributionBars data={data.byPlan} height={230} titre="Par plan de classement" />}
    </ChartCard>
  );
}

/**
 * Croissance du fonds. L'API renvoyait déjà `timeline` — production de la période et cumul — sans
 * qu'aucun écran ne l'affiche : la rendre disponible en widget ne coûte donc pas une requête de plus.
 */
export function ZoneEvolution({ data, loading, failed, onRetry }: PropsZone) {
  return (
    <ChartCard
      title="Croissance du fonds"
      ariaLabel={data ? decrireCroissance('Croissance du fonds', data.timeline) : undefined}
      failed={failed && !data}
      onRetry={onRetry}
      subtitle="Fonds cumulé sur la période"
      height={240}
      loading={loading}
      empty={!data?.timeline.length}
    >
      {data && <CumulativeArea data={data.timeline} height={230} titre="Croissance du fonds" />}
    </ChartCard>
  );
}


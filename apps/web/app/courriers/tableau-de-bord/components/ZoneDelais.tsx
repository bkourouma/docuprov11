'use client';

import Link from 'next/link';
import { Alert, Col, Progress, Row, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { StateMark } from '../../../components/StateMark';
import { fmtInt } from '../../../theme/charts';
import { fontSize, space } from '../../../theme/tokens';
import type { DelaiStat, DelaisResponse } from '../lib/api';
import { InfoTooltip } from '../../../components/InfoTooltip';
import { phraseDelai, type NatureDelai } from './phraseDelai';

/** Sous ce seuil, un percentile n'a pas de sens : on l'affiche mais on le signale. */
const EFFECTIF_MINIMAL = 5;

/**
 * Zone 6b — délais et respect des engagements.
 *
 * Trois choix qui portent la crédibilité de cette zone :
 *  - **jamais de moyenne** : médiane + délai des 9 courriers sur 10, sur de petits volumes une moyenne est ininterprétable ;
 *  - **l'effectif est affiché** : un délai médian calculé sur 2 dossiers doit se voir comme tel ;
 *  - **le délai d'imputation est ségrégé** auto/manuel, sinon l'auto-traitement à la lecture tire
 *    la médiane vers zéro et fait passer un artefact pour une performance.
 */
export function ZoneDelais({
  data,
  loading,
  failed,
  onRetry,
}: {
  data: DelaisResponse | null;
  loading: boolean;
  /** La lecture de ce widget a échoué : les cartes disent l'échec, jamais « Aucune donnée ». */
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const enAttente = loading && !data;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={12}>
        <ChartCard
          title="Délais de traitement"
          subtitle="Délai habituel (médiane), puis délai dans lequel 9 courriers sur 10 sont traités — la moyenne serait trompeuse sur ces volumes."
          height={200}
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && !data}
        >
          <LigneDelai
            libelle="Prise en charge"
            aide="De la date du courrier à son enregistrement au bureau d'ordre."
            stat={data?.priseEnCharge}
            nature="priseEnCharge"
          />
          <LigneDelai
            libelle="Traitement complet"
            aide="De l'enregistrement à l'archivage. Pour un Départ, la date d'archivage est celle de décharge."
            stat={data?.traitementGlobal}
            nature="traitement"
          />
          <div style={{ marginTop: space.md }}>
            <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
              Imputations — ségrégées, car les types « auto-traités » sont soldés à la simple
              lecture du courrier :
            </Typography.Text>
          </div>
          <LigneDelai
            libelle="Imputations (travail réel)"
            aide="Types sans auto-traitement : le délai reflète un traitement effectif."
            stat={data?.imputations.manuel}
            nature="imputations"
          />
          <LigneDelai
            libelle="Imputations (auto-traitées)"
            aide="Soldées à l'ouverture du courrier : un délai proche de zéro n'y est pas une performance."
            stat={data?.imputations.auto}
            nature="imputations"
            attenue
          />
        </ChartCard>
      </Col>

      <Col xs={24} lg={12}>
        <ChartCard
          title="Respect des délais"
          subtitle="Comparaison au délai de suivi paramétré sur l'objet du courrier."
          height={200}
          loading={enAttente}
          empty={!enAttente && !data}
          failed={failed}
          onRetry={onRetry}
        >
          {data && <BlocSla sla={data.sla} />}
        </ChartCard>
      </Col>
    </Row>
  );
}

function LigneDelai({
  libelle,
  aide,
  stat,
  nature,
  attenue,
}: {
  libelle: string;
  aide: string;
  stat?: DelaiStat;
  /** Ce que la ligne mesure : fixe le sujet et le verbe de la précision. */
  nature?: NatureDelai;
  attenue?: boolean;
}) {
  const faible = (stat?.n ?? 0) > 0 && (stat?.n ?? 0) < EFFECTIF_MINIMAL;
  // La ligne se règle sur la largeur de SA CARTE, pas sur celle de l'écran : un widget en
  // demi-largeur à 1440 px est aussi étroit qu'une carte pleine largeur sur un téléphone. Le
  // libellé ne se coupe jamais (`nowrap`) ; quand la phrase ne tient plus à sa droite, elle passe
  // dessous (`flex-wrap`), où elle peut se replier sur plusieurs lignes. Sans `nowrap`, le libellé
  // — qu'Ant Design laisse couper dans un mot — cède toute la place à la phrase et s'écrit une
  // lettre par ligne dès que la carte passe sous ~480 px.
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'baseline',
        justifyContent: 'space-between',
        gap: `${space.xs}px ${space.md}px`,
        padding: `${space.xs}px 0`,
      }}
    >
      <InfoTooltip title={aide}>
        <Typography.Text
          style={{ fontSize: fontSize.sm, whiteSpace: 'nowrap' }}
          type={attenue ? 'secondary' : undefined}
        >
          {libelle}
        </Typography.Text>
      </InfoTooltip>
      <span style={{ flex: '0 1 auto', minWidth: 0 }}>
        {stat && stat.medianeJours !== null ? (
          <>
            <span className="da-mono" style={{ fontSize: fontSize.base, fontWeight: 600 }}>
              {stat.medianeJours} j
            </span>
            <Typography.Text
              type="secondary"
              style={{ fontSize: fontSize.xs, marginLeft: space.sm }}
            >
              {phraseDelai(nature, stat.p90Jours, stat.n, fmtInt(stat.n))}
            </Typography.Text>
            {faible && (
              <StateMark
                tone="warning"
                icon={<span aria-hidden>⚠︎</span>}
                style={{ fontSize: fontSize.xs, marginLeft: space.sm }}
              >
                effectif faible
              </StateMark>
            )}
          </>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            Aucune donnée sur la période
          </Typography.Text>
        )}
      </span>
    </div>
  );
}

/**
 * Le délai cible n'est calculable que si l'objet du courrier porte une durée de suivi. Quand ce n'est le
 * cas nulle part, on affiche la CAUSE et le geste correctif — un graphique vide laisserait croire
 * à une absence de courriers, alors que c'est un défaut de paramétrage.
 */
function BlocSla({ sla }: { sla: DelaisResponse['sla'] }) {
  if (!sla.configure) {
    return (
      <Alert
        type="info"
        showIcon
        message="Délai cible non configuré"
        description={
          <>
            Aucun objet de courrier ne porte de durée de suivi exploitable
            {sla.objetsSansDuree > 0 && (
              <>
                {' '}({fmtInt(sla.objetsSansDuree)} {sla.objetsSansDuree > 1 ? 'objets' : 'objet'} à
                zéro)
              </>
            )}
            .{' '}
            {sla.lienConfiguration ? (
              <>
                Renseignez les durées dans{' '}
                <Link href={sla.lienConfiguration}>Objets de courrier</Link> pour activer cet
                indicateur.
              </>
            ) : (
              // L'écran de paramétrage est masqué : proposer un lien inatteignable pour un
              // non-admin serait pire que de n'en proposer aucun.
              <>
                Les durées se règlent sur l’objet du courrier, dont l’écran de paramétrage n’est pas
                ouvert : demandez à un administrateur de les renseigner.
              </>
            )}
          </>
        }
      />
    );
  }

  const evalues = sla.dansLesDelais + sla.horsDelais;
  const taux = evalues > 0 ? sla.dansLesDelais / evalues : 0;

  return (
    <div>
      <div
        style={{ display: 'flex', alignItems: 'baseline', gap: space.sm, marginBottom: space.sm }}
      >
        <span
          className="da-mono"
          style={{
            fontSize: fontSize.xxl,
            fontWeight: 600,
            color: taux >= 0.8 ? 'var(--ant-color-success)' : 'var(--ant-color-warning)',
          }}
        >
          {Math.round(taux * 100)} %
        </span>
        <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
          traités dans les délais
        </Typography.Text>
      </div>

      <Progress
        percent={Math.round(taux * 100)}
        showInfo={false}
        strokeColor={taux >= 0.8 ? 'var(--ant-color-success)' : 'var(--ant-color-warning)'}
      />

      <div style={{ marginTop: space.sm, fontSize: fontSize.xs }}>
        <Typography.Text type="secondary">
          {fmtInt(sla.dansLesDelais)} dans les délais · {fmtInt(sla.horsDelais)} hors délais
        </Typography.Text>
      </div>

      {sla.nonEvalues > 0 && (
        <div style={{ marginTop: space.xs }}>
          <InfoTooltip title="Ces courriers n'ont pas de durée de suivi paramétrée sur leur objet. Ils ne sont comptés ni en succès ni en échec — les compter en échec fausserait l'indicateur.">
            <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
              {fmtInt(sla.nonEvalues)}{' '}
              {sla.nonEvalues > 1 ? 'courriers non évalués' : 'courrier non évalué'}
              {sla.objetsSansDuree > 0 && (
                <>
                  {' · '}
                  {sla.lienConfiguration ? (
                    <Link href={sla.lienConfiguration}>
                      {fmtInt(sla.objetsSansDuree)}{' '}
                      {sla.objetsSansDuree > 1 ? 'objets sans durée' : 'objet sans durée'}
                    </Link>
                  ) : (
                    <>
                      {fmtInt(sla.objetsSansDuree)}{' '}
                      {sla.objetsSansDuree > 1 ? 'objets sans durée' : 'objet sans durée'}
                    </>
                  )}
                </>
              )}
            </Typography.Text>
          </InfoTooltip>
        </div>
      )}
    </div>
  );
}

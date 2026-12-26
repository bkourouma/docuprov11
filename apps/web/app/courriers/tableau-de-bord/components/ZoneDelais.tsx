'use client';

import Link from 'next/link';
import { Alert, Col, Progress, Row, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { StateMark } from '../../../components/StateMark';
import { useT } from '../../../i18n/LocaleProvider';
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
  const { t } = useT();
  const enAttente = loading && !data;

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={12}>
        <ChartCard
          title={t('Délais de traitement')}
          subtitle={t(
            'Délai habituel (médiane), puis délai dans lequel 9 courriers sur 10 sont traités — la moyenne serait trompeuse sur ces volumes.',
          )}
          height={200}
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && !data}
        >
          <LigneDelai
            libelle={t('Prise en charge')}
            aide={t("De la date du courrier à son enregistrement au bureau d'ordre.")}
            stat={data?.priseEnCharge}
            nature="priseEnCharge"
          />
          <LigneDelai
            libelle={t('Traitement complet')}
            aide={t(
              "De l'enregistrement à l'archivage. Pour un Départ, la date d'archivage est celle de décharge.",
            )}
            stat={data?.traitementGlobal}
            nature="traitement"
          />
          <div style={{ marginTop: space.md }}>
            <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
              {t(
                'Imputations — ségrégées, car les types « auto-traités » sont soldés à la simple lecture du courrier :',
              )}
            </Typography.Text>
          </div>
          <LigneDelai
            libelle={t('Imputations (travail réel)')}
            aide={t('Types sans auto-traitement : le délai reflète un traitement effectif.')}
            stat={data?.imputations.manuel}
            nature="imputations"
          />
          <LigneDelai
            libelle={t('Imputations (auto-traitées)')}
            aide={t(
              "Soldées à l'ouverture du courrier : un délai proche de zéro n'y est pas une performance.",
            )}
            stat={data?.imputations.auto}
            nature="imputations"
            attenue
          />
        </ChartCard>
      </Col>

      <Col xs={24} lg={12}>
        <ChartCard
          title={t('Respect des délais')}
          subtitle={t("Comparaison au délai de suivi paramétré sur l'objet du courrier.")}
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
  const { t, tn, format } = useT();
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
              {t('{n} j', { n: format.number(stat.medianeJours) })}
            </span>
            <Typography.Text
              type="secondary"
              style={{ fontSize: fontSize.xs, marginInlineStart: space.sm }}
            >
              {phraseDelai(nature, stat.p90Jours, stat.n, format.number(stat.n), { t, tn })}
            </Typography.Text>
            {faible && (
              <StateMark
                tone="warning"
                icon={<span aria-hidden>⚠︎</span>}
                style={{ fontSize: fontSize.xs, marginInlineStart: space.sm }}
              >
                {t('effectif faible')}
              </StateMark>
            )}
          </>
        ) : (
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            {t('Aucune donnée sur la période')}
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
  const { t, tn, format } = useT();
  if (!sla.configure) {
    // Phrase à lien : la traduction place le marqueur où elle veut, on coupe autour.
    const MARQUEUR = '\u0001';
    const [avantLien = '', apresLien = ''] = t(
      'Renseignez les durées dans {lien} pour activer cet indicateur.',
      { lien: MARQUEUR },
    ).split(MARQUEUR);
    return (
      <Alert
        type="info"
        showIcon
        message={t('Délai cible non configuré')}
        description={
          <>
            {sla.objetsSansDuree > 0
              ? tn(
                  sla.objetsSansDuree,
                  'Aucun objet de courrier ne porte de durée de suivi exploitable ({n} objet à zéro).',
                  'Aucun objet de courrier ne porte de durée de suivi exploitable ({n} objets à zéro).',
                  { n: format.number(sla.objetsSansDuree) },
                )
              : t('Aucun objet de courrier ne porte de durée de suivi exploitable.')}{' '}
            {sla.lienConfiguration ? (
              <>
                {avantLien}
                <Link href={sla.lienConfiguration}>{t('Objets de courrier')}</Link>
                {apresLien}
              </>
            ) : (
              // L'écran de paramétrage est masqué : proposer un lien inatteignable pour un
              // non-admin serait pire que de n'en proposer aucun.
              t(
                'Les durées se règlent sur l’objet du courrier, dont l’écran de paramétrage n’est pas ouvert : demandez à un administrateur de les renseigner.',
              )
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
          {format.percent(Math.round(taux * 100) / 100)}
        </span>
        <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
          {t('traités dans les délais')}
        </Typography.Text>
      </div>

      <Progress
        aria-label={t('traités dans les délais')}
        percent={Math.round(taux * 100)}
        showInfo={false}
        strokeColor={taux >= 0.8 ? 'var(--ant-color-success)' : 'var(--ant-color-warning)'}
      />

      <div style={{ marginTop: space.sm, fontSize: fontSize.xs }}>
        <Typography.Text type="secondary">
          {t('{dans} dans les délais · {hors} hors délais', {
            dans: format.number(sla.dansLesDelais),
            hors: format.number(sla.horsDelais),
          })}
        </Typography.Text>
      </div>

      {sla.nonEvalues > 0 && (
        <div style={{ marginTop: space.xs }}>
          <InfoTooltip
            title={t(
              "Ces courriers n'ont pas de durée de suivi paramétrée sur leur objet. Ils ne sont comptés ni en succès ni en échec — les compter en échec fausserait l'indicateur.",
            )}
          >
            <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
              {tn(sla.nonEvalues, '{n} courrier non évalué', '{n} courriers non évalués', {
                n: format.number(sla.nonEvalues),
              })}
              {sla.objetsSansDuree > 0 && (
                <>
                  {' · '}
                  {sla.lienConfiguration ? (
                    <Link href={sla.lienConfiguration}>
                      {tn(sla.objetsSansDuree, '{n} objet sans durée', '{n} objets sans durée', {
                        n: format.number(sla.objetsSansDuree),
                      })}
                    </Link>
                  ) : (
                    tn(sla.objetsSansDuree, '{n} objet sans durée', '{n} objets sans durée', {
                      n: format.number(sla.objetsSansDuree),
                    })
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

'use client';

import { Col, Row, Table, Typography } from 'antd';
import { KpiCard } from '../../../components/KpiCard';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { fontSize } from '../../../theme/tokens';
import { useT } from '../../../i18n/LocaleProvider';
import { MAIL_TYPE_LABELS, type SyntheseParType, type SyntheseResponse } from '../lib/api';

/**
 * Zone 3 — chiffres clés de la période.
 *
 * Deux partis pris :
 *  - **« En cours » ignore la période** : c'est un stock, pas un flux. Le soumettre au filtre ferait
 *    disparaître un courrier ouvert depuis trois mois d'une vue « 30 derniers jours » — exactement
 *    celui qu'il faut voir.
 *  - **Le délai est donné en médiane ET en P90**, jamais en moyenne : sur de petits volumes avec
 *    des valeurs extrêmes, une moyenne est ininterprétable.
 */
export function ZoneSynthese({
  data,
  loading,
  failed,
  onRetry,
}: {
  data: SyntheseResponse | null;
  loading: boolean;
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t } = useT();
  // Un échec ne se lit jamais « Aucun courrier » ni comme des chiffres vides : chaque tuile dit
  // « Non chargé » et propose « Réessayer ».
  const echec = Boolean(failed) && !data;
  const enAttente = loading && !data && !echec;
  const reprise = { error: echec, onRetry } as const;

  return (
    <>
      <Row gutter={[16, 16]}>
        <Col xs={12} lg={6} data-testid="tdb-kpi-enregistres">
          <KpiCard
            icon="add"
            label={t('Enregistrés')}
            value={data ? data.enregistres.valeur : null}
            variation={data?.enregistres}
            hint={t('Sur la période sélectionnée')}
            loading={enAttente}
            {...reprise}
          />
        </Col>
        <Col xs={12} lg={6} data-testid="tdb-kpi-archives">
          <KpiCard
            icon="validated"
            label={t('Archivés')}
            value={data ? data.traites.valeur : null}
            variation={data?.traites}
            hint={t('Sur la période sélectionnée')}
            loading={enAttente}
            {...reprise}
          />
        </Col>
        <Col xs={12} lg={6} data-testid="tdb-kpi-en-cours">
          <KpiCard
            icon="pending"
            label={t('En cours')}
            value={data ? data.enCours : null}
            hint={t('Stock total — indépendant de la période')}
            href="/courriers/suivi"
            loading={enAttente}
            {...reprise}
          />
        </Col>
        <Col xs={12} lg={6} data-testid="tdb-kpi-delai">
          <KpiCard
            icon="analytics"
            label={t('Délai de traitement')}
            value={data?.delaiMedianJours ?? null}
            suffix={t('j (médiane)')}
            hint={
              data?.delaiP90Jours != null
                ? t('9 courriers sur 10 traités en {jours} j ou moins', {
                    jours: data.delaiP90Jours,
                  })
                : t('Aucun courrier archivé sur la période')
            }
            // Un délai qui s'allonge est une mauvaise nouvelle.
            hausseDefavorable
            loading={enAttente}
            {...reprise}
          />
        </Col>
      </Row>

      <div style={{ marginTop: 16 }}>
        <DetailParType
          lignes={data?.parType ?? []}
          loading={enAttente}
          failed={echec}
          onRetry={onRetry}
        />
      </div>
    </>
  );
}

/**
 * Ventilation par type. Elle n'est pas décorative : Arrivées et Départs n'ont pas le même cycle de
 * vie. Un Départ reçoit sa date d'archivage dès sa rédaction, si bien qu'il peut compter à la fois
 * comme « archivé » et comme « en cours ». Additionner les deux flux dans un chiffre unique masque
 * cette ambiguïté ; les séparer la rend lisible.
 */
function DetailParType({
  lignes,
  loading,
  failed,
  onRetry,
}: {
  lignes: SyntheseParType[];
  loading: boolean;
  failed: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t, dir, format } = useT();
  const alignFin = dir === 'rtl' ? 'left' : 'right';
  return (
    <ChartCard
      title={t('Détail par type de courrier')}
      subtitle={t(
        'Arrivées et Départs suivent des cycles distincts — les totaux agrégés peuvent se recouper.',
      )}
      height={180}
      loading={loading}
      failed={failed}
      onRetry={onRetry}
      empty={!loading && !failed && lignes.length === 0}
      emptyText={t('Aucun courrier sur la période.')}
    >
      <Table<SyntheseParType>
        size="small"
        pagination={false}
        rowKey="mailType"
        dataSource={lignes}
        columns={[
          {
            title: t('Type'),
            dataIndex: 'mailType',
            render: (type: number) => {
              const libelle = MAIL_TYPE_LABELS[type];
              return libelle ? t(libelle) : t('Type {n}', { n: type });
            },
          },
          {
            title: t('Enregistrés'),
            dataIndex: 'enregistres',
            align: alignFin,
            render: (n: number) => <span className="da-mono">{format.number(n)}</span>,
          },
          {
            title: t('Archivés'),
            dataIndex: 'traites',
            align: alignFin,
            render: (n: number) => <span className="da-mono">{format.number(n)}</span>,
          },
          {
            title: t('En cours'),
            dataIndex: 'enCours',
            align: alignFin,
            render: (n: number) => <span className="da-mono">{format.number(n)}</span>,
          },
        ]}
        footer={() => (
          <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
            {t(
              '« Enregistrés » et « Archivés » portent sur la période ; « En cours » est un stock.',
            )}
          </Typography.Text>
        )}
      />
    </ChartCard>
  );
}

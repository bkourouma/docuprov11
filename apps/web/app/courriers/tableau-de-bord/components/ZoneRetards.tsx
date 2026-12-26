'use client';

import Link from 'next/link';
import { Alert, Col, Progress, Row, Table, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { useListePlafonnee } from '../../../components/dashboard/VoirTout';
import { StateMark } from '../../../components/StateMark';
import { useT } from '../../../i18n/LocaleProvider';
import { fontSize, space } from '../../../theme/tokens';
import type { RetardsBucket, RetardsResponse, TopRetard } from '../lib/api';
import { autoDirCell } from '../../../components/mail/textDirection';

/**
 * Zone 6a — retards.
 *
 * Les paliers reprennent EXACTEMENT les bornes de `bucketPalier` (domaine testé) ; l'ancienneté,
 * celles de `bucketAnciennete`. Aucune borne n'est réécrite ici : les deux définitions ne peuvent
 * donc pas diverger.
 */
export function ZoneRetards({
  data,
  loading,
  failed,
  onRetry,
}: {
  data: RetardsResponse | null;
  loading: boolean;
  /** La lecture de ce widget a échoué : les cartes disent l'échec, jamais « Aucun courrier ». */
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t, tn, dir, format } = useT();
  const enAttente = loading && !data;
  const totalPaliers = data?.paliers.reduce((a, b) => a + b.count, 0) ?? 0;
  const totalAge = data?.anciennete.reduce((a, b) => a + b.count, 0) ?? 0;
  // Le serveur renvoie jusqu'à 20 retards, les plus anciens d'abord : les premiers suffisent à la
  // lecture d'ensemble, « Voir tout » déplie le reste sans défilement dans la carte.
  const top = useListePlafonnee(data?.top ?? []);

  return (
    <>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={12}>
          <ChartCard
            title={t('Échéances des courriers en cours')}
            subtitle={t(
              'Les relances automatiques ne se déclenchent que dans 7 jours, dans 3 jours, dans 1 jour et le jour même : tout le reste est muet.',
            )}
            height={200}
            loading={enAttente}
            failed={failed}
            onRetry={onRetry}
            empty={!enAttente && totalPaliers === 0}
            emptyText={t('Aucun courrier en cours avec une échéance.')}
          >
            <Barres buckets={data?.paliers ?? []} total={totalPaliers} alerteSur={['retard']} />
          </ChartCard>
        </Col>

        <Col xs={24} lg={12}>
          <ChartCard
            title={t('Ancienneté des courriers en attente')}
            subtitle={t(
              "Indépendante de l'échéance — seul filet pour les courriers qui n'en ont pas.",
            )}
            height={200}
            loading={enAttente}
            failed={failed}
            onRetry={onRetry}
            empty={!enAttente && totalAge === 0}
            emptyText={t('Aucun courrier en cours.')}
          >
            <Barres buckets={data?.anciennete ?? []} total={totalAge} alerteSur={['plus_30']} />
          </ChartCard>
        </Col>
      </Row>

      {!failed && data && data.sansEcheance > 0 && (
        <Alert
          style={{ marginTop: space.lg }}
          type="warning"
          showIcon
          message={
            <strong>
              {tn(
                data.sansEcheance,
                '{n} courrier en cours sans date butoir',
                '{n} courriers en cours sans date butoir',
                { n: format.number(data.sansEcheance) },
              )}
            </strong>
          }
          description={t(
            "Sans échéance, ils ne sont jamais « en retard » : aucune relance ne les signalera, et ils n'apparaissent pas dans les paliers ci-dessus. Seule leur ancienneté les rattrape.",
          )}
        />
      )}

      <div style={{ marginTop: space.lg }}>
        <ChartCard
          title={t('Retards les plus anciens')}
          subtitle={t('Cliquez un titre pour ouvrir le courrier.')}
          height={240}
          flush
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && (data?.top.length ?? 0) === 0}
          emptyText={t('Aucun courrier en retard.')}
        >
          <Table<TopRetard>
            id={top.idRegion}
            size="small"
            rowKey="mailId"
            pagination={false}
            // Largeur minimale du tableau : en dessous (téléphone), il défile en largeur dans sa
            // carte au lieu d'élargir la page. Pas de hauteur imposée (`scroll.y`) : toutes les
            // lignes affichées sont visibles.
            scroll={{ x: 480 }}
            dataSource={top.visibles}
            columns={[
              {
                title: t('Courrier'),
                dataIndex: 'title',
                ellipsis: true,
                onCell: autoDirCell(dir),
                render: (titre: string, r) => (
                  <Link href={`/courriers/suivi/${r.mailId}`}>{titre}</Link>
                ),
              },
              { title: t('Référence'), dataIndex: 'reference', width: 130, ellipsis: true, onCell: autoDirCell(dir) },
              {
                title: t('Retard'),
                dataIndex: 'joursRetard',
                width: 130,
                align: dir === 'rtl' ? 'left' : 'right',
                render: (j: number) => (
                  <StateMark tone="danger">
                    <span className="da-mono">{t('retard {n} j', { n: format.number(j) })}</span>
                  </StateMark>
                ),
              },
            ]}
          />
          {top.lien && <div style={{ padding: `${space.xs}px ${space.xl}px` }}>{top.lien}</div>}
        </ChartCard>
      </div>
    </>
  );
}

/**
 * Barres proportionnelles. Les tranches à zéro restent affichées : une tranche absente se lit
 * « pas de données », une tranche à zéro se lit « rien dans cet état » — ce n'est pas pareil.
 */
function Barres({
  buckets,
  total,
  alerteSur,
}: {
  buckets: RetardsBucket[];
  total: number;
  alerteSur: string[];
}) {
  const { t, format } = useT();
  return (
    <div>
      {buckets.map((b) => {
        const part = total > 0 ? b.count / total : 0;
        const alerte = alerteSur.includes(b.cle) && b.count > 0;
        return (
          <div key={b.cle} style={{ marginBottom: space.md }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.sm }}>
              <Typography.Text style={{ fontSize: fontSize.xs }} type={alerte ? undefined : 'secondary'}>
                {t(b.label)}
              </Typography.Text>
              <span
                className="da-mono"
                style={{ fontSize: fontSize.xs, color: alerte ? 'var(--ant-color-error)' : undefined }}
              >
                {format.number(b.count)}
              </span>
            </div>
            <Progress
              aria-label={t(b.label)}
              percent={Math.round(part * 100)}
              showInfo={false}
              size="small"
              strokeColor={alerte ? 'var(--ant-color-error)' : undefined}
            />
          </div>
        );
      })}
    </div>
  );
}

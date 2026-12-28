'use client';

import { Col, Progress, Row, Table, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { useListePlafonnee } from '../../../components/dashboard/VoirTout';
import { useT } from '../../../i18n/LocaleProvider';
import { fontSize, space } from '../../../theme/tokens';
import type { AgentCharge, ChargeResponse, ServiceCharge } from '../lib/api';
import { autoDirCell, textDirection } from '../../../components/mail/textDirection';

/**
 * Zone 7 — charge de travail, en restitution nominative (arbitrage du commanditaire).
 *
 * L'écran n'est monté qu'en périmètre global ; l'API renvoie de toute façon 403 sinon, de sorte
 * qu'un appel direct ne contourne pas ce que l'interface ne montre pas.
 *
 * Deux précautions de lecture, qui évitent qu'un tableau devienne un jugement :
 *  - le **délai médian est tu sous le seuil d'effectif** — un percentile sur deux dossiers n'est
 *    pas une performance, et un classement le rendrait tranchant ;
 *  - la colonne **« traités »** figure à côté de « ouvertes » : une charge élevée sans débit et un
 *    débit élevé avec charge résiduelle ne racontent pas la même histoire.
 */
export function ZoneCharge({
  data,
  loading,
  failed,
  onRetry,
}: {
  data: ChargeResponse | null;
  loading: boolean;
  /** La lecture de ce widget a échoué : les cartes disent l'échec, jamais « Aucune imputation ». */
  failed?: boolean;
  onRetry?: () => void | Promise<void>;
}) {
  const { t, tn, dir, format } = useT();
  const alignFin = dir === 'rtl' ? 'left' : 'right';
  const enAttente = loading && !data;
  const maxService = Math.max(1, ...(data?.services.map((s) => s.ouvertes) ?? [1]));
  // Ni les agents ni les services ne sont bornés par le serveur : chaque liste montre ses
  // premières lignes et « Voir tout » déplie le reste, au lieu d'un défilement dans la carte.
  const agents = useListePlafonnee(data?.agents ?? []);
  const services = useListePlafonnee(data?.services ?? []);

  return (
    <Row gutter={[16, 16]}>
      <Col xs={24} lg={14}>
        <ChartCard
          title={t('Charge par agent')}
          subtitle={
            data
              ? t(
                  "Imputations ouvertes et traitées sur la période. Le délai médian n'est affiché qu'à partir de {seuil} dossiers traités.",
                  { seuil: format.number(data.seuilEffectif) },
                )
              : undefined
          }
          height={280}
          flush
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && (data?.agents.length ?? 0) === 0}
          emptyText={t('Aucune imputation sur la période.')}
        >
          <Table<AgentCharge>
            id={agents.idRegion}
            size="small"
            rowKey="userGroupId"
            pagination={false}
            // Largeur minimale du tableau : en dessous (téléphone), il défile en largeur dans sa
            // carte au lieu d'élargir la page. Pas de hauteur imposée (`scroll.y`) : toutes les
            // lignes affichées sont visibles.
            scroll={{ x: 520 }}
            dataSource={agents.visibles}
            columns={[
              {
                title: t('Agent'),
                dataIndex: 'label',
                ellipsis: true,
                // Nom complet au survol ; il reste entier dans la page (troncature visuelle seule).
                onCell: (r) => ({ ...autoDirCell(dir)(), title: r.label }),
              },
              {
                title: t('Ouvertes'),
                dataIndex: 'ouvertes',
                width: 90,
                align: alignFin,
                render: (n: number) => <span className="da-mono">{format.number(n)}</span>,
              },
              {
                title: t('Traitées'),
                dataIndex: 'traitees',
                width: 90,
                align: alignFin,
                render: (n: number) => <span className="da-mono">{format.number(n)}</span>,
              },
              {
                title: t('En retard'),
                dataIndex: 'enRetard',
                width: 95,
                align: alignFin,
                render: (n: number) => (
                  <span
                    className="da-mono"
                    style={{ color: n > 0 ? 'var(--ant-color-error)' : undefined }}
                  >
                    {format.number(n)}
                  </span>
                ),
              },
              {
                title: t('Délai médian'),
                dataIndex: 'delaiMedianJours',
                width: 160,
                align: alignFin,
                render: (v: number | null, r) =>
                  v === null ? (
                    <span>
                      <Typography.Text type="secondary">{t('Effectif insuffisant')}</Typography.Text>
                      <br />
                      <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                        {tn(r.n, '{count} dossier traité', '{count} dossiers traités')}
                      </Typography.Text>
                    </span>
                  ) : (
                    <span className="da-mono">{t('{n} j', { n: format.number(v) })}</span>
                  ),
              },
            ]}
          />
          {agents.lien && (
            <div style={{ padding: `${space.xs}px ${space.xl}px` }}>{agents.lien}</div>
          )}
        </ChartCard>
      </Col>

      <Col xs={24} lg={10}>
        <ChartCard
          title={t('Charge par service')}
          subtitle={t(
            "Un service inclut ses sous-services. Arrivées uniquement — les Départs ne portent pas d'organigramme.",
          )}
          height={280}
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && (data?.services.length ?? 0) === 0}
          emptyText={t('Aucun rattachement organisationnel.')}
        >
          <div id={services.idRegion}>
            {services.visibles.map((s) => (
              <LigneService key={s.organigrammeId ?? 'null'} service={s} max={maxService} />
            ))}
          </div>
          {services.lien}
        </ChartCard>
      </Col>
    </Row>
  );
}

function LigneService({ service, max }: { service: ServiceCharge; max: number }) {
  const { t, format } = useT();
  const nonRattache = service.organigrammeId === null;
  // Le libellé « non rattaché » est fixé par le serveur ; les autres sont des noms de services.
  const libelle = nonRattache ? t(service.label) : service.label;
  return (
    <div style={{ marginBottom: space.md, paddingInlineStart: service.depth * space.lg }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.sm }}>
        <Typography.Text
          type={nonRattache ? 'secondary' : undefined}
          ellipsis={{ tooltip: libelle }}
          // Style et non `dir` : la feuille RTL de Typography l'emporterait sur l'attribut.
          style={{ fontSize: fontSize.xs, direction: textDirection(libelle) }}
        >
          {libelle}
        </Typography.Text>
        <span className="da-mono" style={{ fontSize: fontSize.xs, flex: 'none' }}>
          {format.number(service.ouvertes)}
        </span>
      </div>
      <Progress
        aria-label={libelle}
        percent={Math.round((service.ouvertes / max) * 100)}
        showInfo={false}
        size="small"
        strokeColor={nonRattache ? 'var(--ant-color-warning)' : undefined}
      />
    </div>
  );
}

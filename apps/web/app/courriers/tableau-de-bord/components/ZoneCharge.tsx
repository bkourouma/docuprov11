'use client';

import { Col, Progress, Row, Table, Typography } from 'antd';
import { ChartCard } from '../../../dashboards/components/ChartCard';
import { useListePlafonnee } from '../../../components/dashboard/VoirTout';
import { fmtInt } from '../../../theme/charts';
import { fontSize, space } from '../../../theme/tokens';
import type { AgentCharge, ChargeResponse, ServiceCharge } from '../lib/api';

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
          title="Charge par agent"
          subtitle={
            data
              ? `Imputations ouvertes et traitées sur la période. Le délai médian n'est affiché qu'à partir de ${data.seuilEffectif} dossiers traités.`
              : undefined
          }
          height={280}
          flush
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && (data?.agents.length ?? 0) === 0}
          emptyText="Aucune imputation sur la période."
        >
          <Table<AgentCharge>
            id={agents.idRegion}
            size="small"
            rowKey="userGroupId"
            pagination={false}
            // Largeur minimale du tableau : en dessous (téléphone), il défile en largeur dans sa
            // carte au lieu d'élargir la page. Pas de hauteur imposée (`scroll.y`) : toutes les
            // lignes affichées sont visibles.
            scroll={{ x: 600 }}
            dataSource={agents.visibles}
            columns={[
              { title: 'Agent', dataIndex: 'label', ellipsis: true },
              {
                title: 'Ouvertes',
                dataIndex: 'ouvertes',
                width: 90,
                align: 'right',
                render: (n: number) => <span className="da-mono">{fmtInt(n)}</span>,
              },
              {
                title: 'Traitées',
                dataIndex: 'traitees',
                width: 90,
                align: 'right',
                render: (n: number) => <span className="da-mono">{fmtInt(n)}</span>,
              },
              {
                title: 'En retard',
                dataIndex: 'enRetard',
                width: 95,
                align: 'right',
                render: (n: number) => (
                  <span
                    className="da-mono"
                    style={{ color: n > 0 ? 'var(--ant-color-error)' : undefined }}
                  >
                    {fmtInt(n)}
                  </span>
                ),
              },
              {
                title: 'Délai médian',
                dataIndex: 'delaiMedianJours',
                width: 160,
                align: 'right',
                render: (v: number | null, r) =>
                  v === null ? (
                    <span>
                      <Typography.Text type="secondary">Effectif insuffisant</Typography.Text>
                      <br />
                      <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                        {r.n > 1 ? `${r.n} dossiers traités` : `${r.n} dossier traité`}
                      </Typography.Text>
                    </span>
                  ) : (
                    <span className="da-mono">{v} j</span>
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
          title="Charge par service"
          subtitle="Un service inclut ses sous-services. Arrivées uniquement — les Départs ne portent pas d'organigramme."
          height={280}
          loading={enAttente}
          failed={failed}
          onRetry={onRetry}
          empty={!enAttente && (data?.services.length ?? 0) === 0}
          emptyText="Aucun rattachement organisationnel."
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
  const nonRattache = service.organigrammeId === null;
  return (
    <div style={{ marginBottom: space.md, paddingLeft: service.depth * space.lg }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: space.sm }}>
        <Typography.Text
          style={{ fontSize: fontSize.xs }}
          type={nonRattache ? 'secondary' : undefined}
          ellipsis={{ tooltip: service.label }}
        >
          {service.label}
        </Typography.Text>
        <span className="da-mono" style={{ fontSize: fontSize.xs, flex: 'none' }}>
          {fmtInt(service.ouvertes)}
        </span>
      </div>
      <Progress
        percent={Math.round((service.ouvertes / max) * 100)}
        showInfo={false}
        size="small"
        strokeColor={nonRattache ? 'var(--ant-color-warning)' : undefined}
      />
    </div>
  );
}

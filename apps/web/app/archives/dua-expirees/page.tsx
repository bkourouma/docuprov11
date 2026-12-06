'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, Select, Space, Table, Typography } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import dayjs from 'dayjs';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';
import { useConfirm, useNotify } from '../../components/feedback';
import { StateMark } from '../../components/StateMark';
import { ListBody } from '../../components/archives/ListBody';
import { formatDuaDelay } from '../../components/archives/delay';
import { count, documentName, restLabel, splitNames } from '../../components/archives/wording';
import { icons } from '../../theme/icons';
import { SELECTION_COLUMN_WIDTH } from '../../theme/tokens';
import { complianceApi, type ComplianceResult, type ComplianceRow } from '../../lib/archives';
import { InfoTooltip } from '../../components/InfoTooltip';
import { isForbidden } from '../../components/archives/forbidden';

const fmt = (iso: string | null) => (iso ? dayjs(iso).format('DD/MM/YYYY') : '—');

/** Fenêtres d'anticipation proposées — au-delà de l'échu strict, on prépare une campagne. */
const HORIZONS = [
  { value: 0, label: 'Échu aujourd’hui' },
  { value: 3, label: 'Échu dans les 3 mois' },
  { value: 6, label: 'Échu dans les 6 mois' },
  { value: 12, label: 'Échu dans les 12 mois' },
];

/**
 * Docu-Archives §1 — DUA expirés.
 *
 * Liste les documents dont la durée d'utilité administrative est atteinte, d'après le cycle de vie
 * propre au document s'il en a un, sinon d'après la règle de son type. C'est depuis cet écran que
 * l'on déclare des documents « épurés ».
 *
 * L'épuration est un changement d'ÉTAT, pas une suppression : le binaire reste sur le coffre
 * disque et le document reste consultable dans « Documents épurés ». La destruction physique
 * relève du mode de destruction et demeure une opération distincte.
 */
export default function DuaExpireesPage() {
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [data, setData] = useState<ComplianceResult>({
    total: 0,
    page: 1,
    pageSize: 25,
    cutoff: '',
    rows: [],
  });
  const [loading, setLoading] = useState(true);
  const [purging, setPurging] = useState(false);
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 25,
    sorting: 'usefulnessLifespan',
    sortDirection: 'asc' as 'asc' | 'desc',
    monthsAhead: 0,
    search: undefined as string | undefined,
  });

  // Au moins une lecture a réussi : avant, squelette ; un échec n'est jamais dit « aucun document ».
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await complianceApi.expired(query));
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      setLoadFailed(true);
      setDenied(isForbidden(e));
      notify.error(e, 'Chargement de la liste impossible.');
    } finally {
      setLoading(false);
    }
  }, [query, notify]);

  useEffect(() => {
    void load();
  }, [load]);

  /** Un échec remonte à la confirmation, qui le dit dans sa fenêtre et reste ouverte. */
  const purge = async () => {
    if (!selected.length) return;
    setPurging(true);
    try {
      const r = await complianceApi.purge(selected);
      setSelected([]);
      await load();
      const done = count(r.purged, 'document épuré', 'documents épurés');
      if (r.blocked.length > 0) {
        notify.warning(
          `${done}. ${r.blocked.length > 1 ? 'Non épurés, encore communiqués' : 'Non épuré, encore communiqué'} : ${r.blocked
            .map((b) => b.label)
            .join(', ')}`,
        );
      } else {
        notify.success(done);
      }
    } finally {
      setPurging(false);
    }
  };

  /**
   * La sélection ne survit pas à un changement de filtre, de recherche, de tri ou de page : elle
   * pourrait porter sur des lignes qui ne sont plus à l'écran, et l'épuration s'applique à ce qui
   * est coché.
   */
  const resetQuery = (patch: (q: typeof query) => typeof query) => {
    setSelected([]);
    setQuery(patch);
  };

  /** La confirmation NOMME ce qui va être épuré (cinq noms, puis « et n autres »). */
  const askPurge = () => {
    const byId = new Map(data.rows.map((r) => [r.documentId, r]));
    const names = selected.map((id) => {
      const r = byId.get(id);
      return r ? documentName(r.label, r.cote) : `Document n° ${id}`;
    });
    const { shown, rest } = splitNames(names);
    const one = selected.length === 1;
    confirm({
      title: one ? 'Déclarer épuré ce document ?' : `Déclarer épurés ces ${selected.length} documents ?`,
      content: (
        <div>
          <ul style={{ margin: '0 0 8px', paddingInlineStart: 20 }}>
            {shown.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
            {rest > 0 && <li>{restLabel(rest)}</li>}
          </ul>
          {one
            ? 'Il quittera cette liste et rejoindra « Documents épurés ».'
            : 'Ils quitteront cette liste et rejoindront « Documents épurés ».'}
        </div>
      ),
      okText: 'Épurer',
      onOk: purge,
    });
  };

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<ComplianceRow> | SorterResult<ComplianceRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    resetQuery((q) => ({
      ...q,
      page: pagination.current ?? 1,
      pageSize: pagination.pageSize ?? 25,
      ...(s?.columnKey
        ? {
            sorting: String(s.columnKey),
            sortDirection: (s.order === 'descend' ? 'desc' : 'asc') as 'asc' | 'desc',
          }
        : {}),
    }));
  };

  const dash = <Typography.Text type="secondary">—</Typography.Text>;

  const columns: TableColumnsType<ComplianceRow> = [
    {
      title: 'Document',
      key: 'label',
      sorter: true,
      // Une ligne, tronquée avec « … » (le libellé complet est en infobulle) : toutes les colonnes
      // tiennent dans la carte sans défilement horizontal.
      ellipsis: true,
      render: (_, r) => r.label,
    },
    {
      title: 'Type',
      key: 'documentType',
      width: 110,
      sorter: true,
      render: (_, r) => r.documentTypeName ?? dash,
    },
    { title: 'Dossier', key: 'dossier', width: 120, render: (_, r) => r.dossierName ?? dash },
    {
      title: 'Départ',
      key: 'startDate',
      width: 100,
      sorter: true,
      render: (_, r) => (
        <InfoTooltip title="Date du document, à défaut sa date de création — point de départ du décompte.">
          <span>{fmt(r.startDate)}</span>
        </InfoTooltip>
      ),
    },
    {
      title: 'Échéance DUA',
      key: 'usefulnessLifespan',
      width: 140,
      sorter: true,
      defaultSortOrder: 'ascend',
      // La date, puis le délai écrit : « échue depuis 3 j » (rouge, seul l'échu est un problème),
      // « échue aujourd’hui » (rouge : le serveur compte le jour même comme échu) ou « dans 2 j » (ambre à trois jours ou moins). La couleur ne porte jamais
      // seule l'information.
      render: (_, r) => {
        if (!r.usefulnessLifespan) return dash;
        const delay = formatDuaDelay(r.usefulnessLifespan);
        return (
          <Space direction="vertical" size={0}>
            <span>{fmt(r.usefulnessLifespan)}</span>
            {delay && <StateMark tone={delay.tone}>{delay.text}</StateMark>}
          </Space>
        );
      },
    },
    {
      // Terme métier gardé en entier : l'en-tête passe sur deux lignes (retour à la ligne permis).
      title: 'Échéance conformité',
      key: 'complianceLifespan',
      width: 120,
      sorter: true,
      render: (_, r) => fmt(r.complianceLifespan),
    },
    { title: 'Sort final', key: 'finalFate', width: 110, render: (_, r) => r.finalFateName ?? dash },
    {
      title: 'Mode de destruction',
      key: 'destructionMode',
      width: 130,
      render: (_, r) => r.destructionModeName ?? dash,
    },
  ];

  // Largeur minimale chiffrée : colonnes à largeur fixe + sélection + 200 px pour « Document ».
  // En dessous, le tableau défile dans sa carte (jamais la page) ; au-dessus, tout tient.
  const minTableWidth =
    columns.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 0), 0) +
    SELECTION_COLUMN_WIDTH +
    200;

  return (
    <div>
      <PageHeader
        title="DUA expirés"
        actions={
          <Button icon={<icons.refresh size={16} />} onClick={() => void load()}>
            Actualiser
          </Button>
        }
      />

      <Card className="da-ref-card" styles={{ body: { padding: 0 } }}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Space wrap>
            <Select
              aria-label="Fenêtre d’échéance"
              style={{ minWidth: 220 }}
              value={query.monthsAhead}
              onChange={(v) => resetQuery((q) => ({ ...q, monthsAhead: v, page: 1 }))}
              options={HORIZONS}
            />
            <Input.Search
              aria-label="Rechercher un document échu"
              allowClear
              style={{ width: 420, maxWidth: '100%' }}
              placeholder="Rechercher un document, un n° de pièce, un type…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              onSearch={(v) =>
                resetQuery((q) => ({ ...q, search: v.trim() || undefined, page: 1 }))
              }
            />
            {data.cutoff && (
              <Typography.Text type="secondary">
                Échéance au plus tard le {fmt(data.cutoff)}
              </Typography.Text>
            )}
          </Space>

          <ListBody
            loading={loading}
            loaded={loaded}
            failed={loadFailed}
            accessDenied={denied}
            onRetry={load}
            columns={columns.length}
          >
            <Table<ComplianceRow>
              rowKey="documentId"
              dataSource={data.rows}
              columns={columns}
              loading={loading}
              size="small"
              scroll={{ x: minTableWidth }}
              onChange={onTableChange}
              rowSelection={{
                selectedRowKeys: selected,
                onChange: (keys) => setSelected(keys as number[]),
              }}
              locale={{
                emptyText: (
                  <EmptyState compact icon="archive" title="Aucun document échu sur cette période" />
                ),
              }}
              pagination={{
                current: data.page,
                pageSize: data.pageSize,
                total: data.total,
                showSizeChanger: true,
                pageSizeOptions: ['10', '25', '50', '100'],
                showTotal: (t) => count(t, 'document', 'documents'),
              }}
            />
          </ListBody>
        </Space>
      </Card>

      {/* Barre de sélection COLLANTE : posée en flux, elle décalait la mise en page à chaque
          coche et sortait du viewport en bas d'une longue campagne. Le débord latéral suit la
          gouttière de .da-page (--da-page-pad-x), sinon il se désynchronise du padding. */}
      {selected.length > 0 && (
        <div className="da-sticky-actions">
          <Typography.Text strong>
            {count(selected.length, 'document sélectionné', 'documents sélectionnés')}
          </Typography.Text>
          <Space>
            <Button onClick={() => setSelected([])}>Tout désélectionner</Button>
            <Button
              type="primary"
              danger
              loading={purging}
              icon={<icons.archive size={16} />}
              onClick={askPurge}
            >
              Épurer la sélection
            </Button>
          </Space>
        </div>
      )}
    </div>
  );
}

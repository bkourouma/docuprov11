'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Card, Input, Space, Table, Typography } from 'antd';
import type { TableColumnsType, TablePaginationConfig } from 'antd';
import type { SorterResult } from 'antd/es/table/interface';
import dayjs from 'dayjs';
import { PageHeader } from '../../components/PageHeader';
import { EmptyState } from '../../components/EmptyState';
import { LinkButton } from '../../components/LinkButton';
import { useNotify } from '../../components/feedback';
import { ListBody } from '../../components/archives/ListBody';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { complianceApi, type ComplianceResult, type ComplianceRow } from '../../lib/archives';
import { isForbidden } from '../../components/archives/forbidden';

/**
 * Docu-Archives §2 — Documents épurés.
 *
 * Documents déjà passés à l'état « Épuré » depuis l'écran « DUA expirés ». Consultation seule :
 * l'épuration est une décision de conservation, la défaire depuis une simple liste en ferait un
 * geste anodin. Le sort final et le mode de destruction restent affichés — ce sont eux qui disent
 * ce qu'il reste à faire de chaque document.
 */
export default function DocumentsEpuresPage() {
  const { t, tn, format } = useT();
  const notify = useNotify();
  const fmt = (iso: string | null) => (iso ? format.date(dayjs(iso).toDate()) || '—' : '—');
  const [data, setData] = useState<ComplianceResult>({
    total: 0,
    page: 1,
    pageSize: 25,
    cutoff: '',
    rows: [],
  });
  const [loading, setLoading] = useState(true);
  // Au moins une lecture a réussi : avant, squelette ; un échec n'est jamais dit « aucun document ».
  const [loaded, setLoaded] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  const [denied, setDenied] = useState(false);
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState({
    page: 1,
    pageSize: 25,
    sorting: 'label',
    sortDirection: 'asc' as 'asc' | 'desc',
    search: undefined as string | undefined,
  });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await complianceApi.purged(query));
      setLoaded(true);
      setLoadFailed(false);
      setDenied(false);
    } catch (e) {
      setLoadFailed(true);
      setDenied(isForbidden(e));
      notify.error(e, t('Chargement de la liste impossible.'));
    } finally {
      setLoading(false);
    }
  }, [query, notify, t]);

  useEffect(() => {
    void load();
  }, [load]);

  const onTableChange = (
    pagination: TablePaginationConfig,
    _filters: unknown,
    sorter: SorterResult<ComplianceRow> | SorterResult<ComplianceRow>[],
  ) => {
    const s = Array.isArray(sorter) ? sorter[0] : sorter;
    setQuery((q) => ({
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
      title: t('Document'),
      key: 'label',
      sorter: true,
      defaultSortOrder: 'ascend',
      // Une ligne, tronquée avec « … » (le libellé complet est en infobulle) : toutes les colonnes
      // tiennent dans la carte sans défilement horizontal.
      ellipsis: true,
      render: (_, r) => r.label,
    },
    {
      title: t('Type'),
      key: 'documentType',
      width: 120,
      sorter: true,
      render: (_, r) => r.documentTypeName ?? dash,
    },
    { title: t('Dossier'), key: 'dossier', width: 130, render: (_, r) => r.dossierName ?? dash },
    {
      // Terme métier gardé en entier : l'en-tête passe sur deux lignes (retour à la ligne permis).
      title: t('Date du document'),
      key: 'documentDate',
      width: 112,
      sorter: true,
      render: (_, r) => fmt(r.documentDate),
    },
    {
      title: t('Échéance DUA'),
      key: 'usefulnessLifespan',
      width: 140,
      render: (_, r) => fmt(r.usefulnessLifespan),
    },
    { title: t('Sort final'), key: 'finalFate', width: 130, render: (_, r) => r.finalFateName ?? dash },
    {
      title: t('Mode de destruction'),
      key: 'destructionMode',
      width: 130,
      render: (_, r) => r.destructionModeName ?? dash,
    },
  ];

  // Largeur minimale chiffrée : colonnes à largeur fixe + 200 px pour « Document ». En dessous, le
  // tableau défile dans sa carte (jamais la page) ; au-dessus, tout tient sans défilement.
  const minTableWidth =
    columns.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 0), 0) + 200;

  return (
    <div>
      <PageHeader
        title={t('Documents épurés')}
        actions={
          <Button icon={<icons.refresh size={16} />} onClick={() => void load()}>
            {t('Actualiser')}
          </Button>
        }
      />

      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <Space direction="vertical" size="middle" style={{ width: '100%' }}>
          <Input.Search
            aria-label={t('Rechercher un document épuré')}
            allowClear
            style={{ maxWidth: 420 }}
            placeholder={t('Rechercher un document, un n° de pièce, un type…')}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onSearch={(v) => setQuery((q) => ({ ...q, search: v.trim() || undefined, page: 1 }))}
          />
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
              // Registre de consultation, faible volumétrie : densité aérée (cf. plan §5.3).
              size="middle"
              scroll={{ x: minTableWidth }}
              onChange={onTableChange}
              locale={{
                emptyText: (
                  <EmptyState
                    compact
                    icon="delete"
                    title={t('Aucun document épuré à ce jour')}
                    action={
                      <LinkButton icon={<icons.arrowRight size={16} className="rtl:-scale-x-100" />} href="/archives/dua-expirees">
                        {t('Voir les DUA expirés')}
                      </LinkButton>
                    }
                  />
                ),
              }}
              pagination={{
                current: data.page,
                pageSize: data.pageSize,
                total: data.total,
                showSizeChanger: true,
                pageSizeOptions: ['10', '25', '50', '100'],
                showTotal: (total) => tn(total, '{count} document', '{count} documents'),
              }}
            />
          </ListBody>
        </Space>
      </Card>
    </div>
  );
}

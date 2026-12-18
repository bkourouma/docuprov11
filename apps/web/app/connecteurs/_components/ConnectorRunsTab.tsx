'use client';

import { useCallback, useEffect, useState } from 'react';
import { Table, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { useT } from '../../i18n/LocaleProvider';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { TableSkeleton } from '../../components/skeletons';
import { space as spacing } from '../../theme/tokens';
import {
  connecteursApi,
  formatDateTime,
  truncate,
  type GedSourceSyncRunView,
} from '../../lib/connecteurs';
import { RunStatusTag } from './ConnectorBadges';

const dash = <Typography.Text type="secondary">—</Typography.Text>;
const ERROR_PREVIEW = 80;

const count = (
  title: string,
  key: keyof GedSourceSyncRunView,
  align: 'left' | 'right',
  fmt: (n: number) => string,
) => ({
  title,
  dataIndex: key,
  align,
  render: (v: unknown) => (typeof v === 'number' ? fmt(v) : (v as string | null)),
});

/** Historique des passes de synchronisation (les plus récentes d'abord). */
export function ConnectorRunsTab({
  connectorId,
  refreshKey,
}: {
  connectorId: number;
  refreshKey: number;
}) {
  const { t, dir, locale, format } = useT();
  const [rows, setRows] = useState<GedSourceSyncRunView[]>([]);
  const [loading, setLoading] = useState(true);
  // Échec de lecture mémorisé : il ne doit jamais se lire comme « Aucune synchronisation ».
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await connecteursApi.runs(connectorId));
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  }, [connectorId]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const numAlign = dir === 'rtl' ? 'left' : 'right';
  const fmt = (n: number) => format.number(n);
  const columns: TableColumnsType<GedSourceSyncRunView> = [
    { title: t('Début'), dataIndex: 'startedAt', render: (v: string) => formatDateTime(v, locale) },
    {
      title: t('Fin'),
      dataIndex: 'finishedAt',
      render: (v: string | null) => (v ? formatDateTime(v, locale) : dash),
    },
    { title: t('Statut'), dataIndex: 'status', render: (s) => <RunStatusTag status={s} /> },
    count(t('Vus'), 'itemsSeen', numAlign, fmt),
    count(t('Créés'), 'itemsCreated', numAlign, fmt),
    count(t('Mis à jour'), 'itemsUpdated', numAlign, fmt),
    count(t('Supprimés'), 'itemsDeleted', numAlign, fmt),
    count(t('Doublons'), 'itemsDuplicate', numAlign, fmt),
    count(t('Erreurs'), 'itemsFailed', numAlign, fmt),
    {
      title: t('Message'),
      dataIndex: 'errorMessage',
      render: (v: string | null) =>
        v ? (
          <Tooltip title={v}>
            <Typography.Text type="danger">{truncate(v, ERROR_PREVIEW)}</Typography.Text>
          </Tooltip>
        ) : (
          dash
        ),
    },
  ];

  const gutter = `${spacing.lg}px ${spacing.xl}px`;
  if (loading && rows.length === 0) {
    return (
      <div style={{ padding: gutter }}>
        <TableSkeleton rows={4} columns={8} />
      </div>
    );
  }
  if (failed && rows.length === 0) {
    return (
      <LoadFailure
        compact
        title={t('Les synchronisations n’ont pas pu être chargées')}
        onRetry={load}
      />
    );
  }

  return (
    <>
      {failed && (
        <div style={{ padding: `${spacing.lg}px ${spacing.xl}px 0` }}>
          <LoadFailure variant="inline" onRetry={load} />
        </div>
      )}
      <Table<GedSourceSyncRunView>
        rowKey="gedSourceSyncRunId"
        loading={loading}
        columns={columns}
        dataSource={rows}
        scroll={{ x: 'max-content' }}
        pagination={{ pageSize: 10, hideOnSinglePage: true }}
        locale={{
          emptyText: <EmptyState compact icon="refresh" title={t('Aucune synchronisation')} />,
        }}
      />
    </>
  );
}

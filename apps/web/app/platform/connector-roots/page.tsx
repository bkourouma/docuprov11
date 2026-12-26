'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Button, Input, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { deleteConnectorRoot, listConnectorRoots, type ConnectorRootItem } from '../../lib/platform-ops-api';
import { ConnectorRootsForm } from '../_components/ConnectorRootsForm';
import { OperatorsErrorPanel } from '../_components/OperatorsErrorPanel';
import { LongText } from '../_components/LongText';
import { rootFilterError, rootFilterTenant, rootKindLabel } from './connector-roots-logic';

/**
 * Racines de connecteurs (dossiers partagés et hôtes autorisés) par tenant : création, liste et
 * suppression, réservées à l'exploitant. La suppression demande confirmation.
 */
export default function ConnectorRootsPage() {
  const { t, format } = useT();
  const notify = useNotify();
  const { ask } = useConfirm();
  const [filterInput, setFilterInput] = useState('');
  const [tenantFilter, setTenantFilter] = useState<number | undefined>(undefined);
  const [items, setItems] = useState<ConnectorRootItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [filterError, setFilterError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const result = await listConnectorRoots(tenantFilter);
      if (mine !== seq.current) return;
      setItems(result);
      setFailed(false);
    } catch {
      if (mine !== seq.current) return;
      setFailed(true);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [tenantFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const remove = async (row: ConnectorRootItem) => {
    const confirmed = await ask({
      title: t('Supprimer la racine « {valeur} » ?', { valeur: row.value }),
      content: t('Le tenant ne pourra plus l’utiliser pour ses connecteurs. La suppression est tracée au journal.'),
      kind: 'delete',
    });
    if (!confirmed) return;
    setBusyId(row.connectorRootId);
    setActionError(null);
    try {
      await deleteConnectorRoot(row.connectorRootId);
      notify.success(t('Racine supprimée.'));
      await load();
    } catch (e) {
      setActionError(e);
      // La racine a pu disparaître entre-temps : la liste est relue.
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const columns: TableColumnsType<ConnectorRootItem> = [
    {
      title: t('Tenant'),
      dataIndex: 'tenantId',
      key: 'tenantId',
      render: (id: number) => <Link href={`/platform/tenants/${id}`}>{t('Tenant n° {id}', { id })}</Link>,
    },
    {
      title: t('Type'),
      dataIndex: 'kind',
      key: 'kind',
      render: (kind: string) => {
        const label = rootKindLabel(kind);
        return label === null ? kind : t(label);
      },
    },
    {
      title: t('Valeur'),
      dataIndex: 'value',
      key: 'value',
      render: (value: string) => (
        <LongText maxWidth={360}>
          <Typography.Text code style={{ unicodeBidi: 'plaintext', wordBreak: 'break-all' }}>
            {value}
          </Typography.Text>
        </LongText>
      ),
    },
    { title: t('Libellé'), dataIndex: 'label', key: 'label', render: (label: string | null) => <LongText maxWidth={240}>{label ?? '—'}</LongText> },
    {
      title: t('Créée le'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value: string) => format.date(value),
    },
    {
      title: t('Actions'),
      key: 'actions',
      render: (_: unknown, row) => (
        <Button
          danger
          size="small"
          loading={busyId === row.connectorRootId}
          disabled={busyId !== null}
          onClick={() => void remove(row)}
        >
          {t('Supprimer')}
        </Button>
      ),
    },
  ];

  const applyFilter = (value: string) => {
    const problem = rootFilterError(value);
    setFilterError(problem);
    // Saisie invalide : le filtre en place est conservé, jamais remplacé par « tous les tenants ».
    if (problem === null) setTenantFilter(rootFilterTenant(value));
  };
  const filtering = tenantFilter !== undefined;

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <PageHeader title={t('Racines de connecteurs')} />
      <ConnectorRootsForm
        onCreated={() => {
          notify.success(t('Racine ajoutée.'));
          void load();
        }}
      />
      <Input.Search
        allowClear
        value={filterInput}
        inputMode="numeric"
        onChange={(e) => {
          setFilterInput(e.target.value);
          setFilterError(null);
          if (e.target.value === '') applyFilter('');
        }}
        onSearch={applyFilter}
        placeholder={t('Filtrer par numéro de tenant')}
        aria-label={t('Filtrer par numéro de tenant')}
        maxLength={15}
        status={filterError ? 'error' : undefined}
        style={{ maxWidth: 320 }}
      />
      {filterError && (
        <Typography.Text type="danger" role="alert">
          {t(filterError)}
        </Typography.Text>
      )}
      {actionError !== null && <OperatorsErrorPanel error={actionError} fallback="Opération impossible. Réessayez." />}
      {failed && items === null ? (
        <LoadFailure onRetry={load} />
      ) : loading && items === null ? (
        <TableSkeleton />
      ) : items !== null && items.length === 0 ? (
        <EmptyState
          icon="archive"
          title={filtering ? t('Aucune racine pour ce tenant.') : t('Aucune racine de connecteur.')}
        />
      ) : (
        <>
          {failed && <LoadFailure variant="inline" onRetry={load} />}
          <Table<ConnectorRootItem>
            rowKey="connectorRootId"
            columns={columns}
            dataSource={items ?? []}
            loading={loading}
            pagination={(items?.length ?? 0) > 25 ? { pageSize: 25, showSizeChanger: false } : false}
            scroll={{ x: 'max-content' }}
          />
        </>
      )}
    </div>
  );
}

'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Input, Select, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { LinkButton } from '../../components/LinkButton';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { StateMark } from '../../components/StateMark';
import { TableSkeleton } from '../../components/skeletons';
import { useT } from '../../i18n/LocaleProvider';
import {
  TENANT_LIST_PAGE_SIZE,
  listTenants,
  type TenantListItem,
  type TenantListResult,
  type TenantStatus,
} from '../../lib/platform-api';
import { lastActivityText, tenantStatusMark } from '../_components/platform-logic';
import { LongText } from '../_components/LongText';

/** Liste des tenants : filtre d'état, recherche par nom, pagination serveur. */
export default function TenantsListPage() {
  const { t, format } = useT();
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState<TenantStatus | ''>('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<TenantListResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const seq = useRef(0);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const result = await listTenants({ search, status, page, pageSize: TENANT_LIST_PAGE_SIZE });
      if (mine !== seq.current) return;
      setData(result);
      setFailed(false);
    } catch {
      if (mine !== seq.current) return;
      setFailed(true);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [search, status, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const applySearch = (value: string) => {
    setPage(1);
    setSearch(value.trim());
  };

  const columns: TableColumnsType<TenantListItem> = [
    {
      title: t('Nom'),
      dataIndex: 'name',
      key: 'name',
      render: (_: string, row) => (
        <LongText>
          <Link href={`/platform/tenants/${row.tenantId}`}>{row.name}</Link>
        </LongText>
      ),
    },
    {
      title: t('Identifiant court'),
      dataIndex: 'slug',
      key: 'slug',
      render: (slug: string) => (
        <LongText maxWidth={240}>
          <Typography.Text code>{slug}</Typography.Text>
        </LongText>
      ),
    },
    {
      title: t('État'),
      dataIndex: 'status',
      key: 'status',
      render: (value: string) => {
        const mark = tenantStatusMark(value);
        return <StateMark tone={mark.tone}>{t(mark.label)}</StateMark>;
      },
    },
    {
      title: t('Collaborateurs actifs'),
      dataIndex: 'activeMembers',
      key: 'activeMembers',
      align: 'end',
      render: (n: number) => format.number(n),
    },
    {
      title: t('Attention'),
      key: 'attention',
      render: (_: unknown, row) =>
        row.neverUsed ? (
          <StateMark tone="warning" title={t('Jamais utilisé : aucun collaborateur n’a été rattaché.')}>
            {t('Jamais utilisé')}
          </StateMark>
        ) : null,
    },
    {
      title: t('Dernière activité'),
      dataIndex: 'lastActivityAt',
      key: 'lastActivityAt',
      render: (value: string | null) => lastActivityText(value, format.date, t('Aucune')),
    },
    {
      title: t('Créé le'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value: string) => format.date(value),
    },
  ];

  const filtering = search !== '' || status !== '';

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <PageHeader
        title={t('Tenants')}
        actions={
          <LinkButton type="primary" href="/platform/tenants/nouveau">
            {t('Ouvrir un tenant')}
          </LinkButton>
        }
      />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        <Input.Search
          allowClear
          value={searchInput}
          onChange={(e) => {
            setSearchInput(e.target.value);
            if (e.target.value === '') applySearch('');
          }}
          onSearch={applySearch}
          placeholder={t('Rechercher par nom')}
          aria-label={t('Rechercher par nom')}
          maxLength={200}
          style={{ maxWidth: 360 }}
        />
        <Select<TenantStatus | ''>
          value={status}
          onChange={(value) => {
            setPage(1);
            setStatus(value);
          }}
          aria-label={t('Filtrer par état')}
          style={{ minWidth: 180 }}
          options={[
            { value: '', label: t('Tous les états') },
            { value: 'active', label: t('Actifs') },
            { value: 'suspended', label: t('Suspendus') },
          ]}
        />
      </div>
      {failed && data === null ? (
        <LoadFailure onRetry={load} />
      ) : loading && data === null ? (
        <TableSkeleton />
      ) : data !== null && data.total === 0 ? (
        <EmptyState
          icon="archive"
          title={filtering ? t('Aucun tenant ne correspond à ces critères.') : t('Aucun tenant pour le moment.')}
          action={
            filtering ? undefined : (
              <LinkButton type="primary" href="/platform/tenants/nouveau">
                {t('Ouvrir un tenant')}
              </LinkButton>
            )
          }
        />
      ) : (
        <>
          {failed && <LoadFailure variant="inline" onRetry={load} />}
          <Table<TenantListItem>
            rowKey="tenantId"
            columns={columns}
            dataSource={data?.items ?? []}
            loading={loading}
            pagination={{
              current: data?.page ?? page,
              pageSize: data?.pageSize ?? TENANT_LIST_PAGE_SIZE,
              total: data?.total ?? 0,
              showSizeChanger: false,
              onChange: (next) => setPage(next),
            }}
            scroll={{ x: 'max-content' }}
          />
        </>
      )}
    </div>
  );
}

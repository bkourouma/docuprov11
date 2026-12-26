'use client';

import type { KeyboardEvent, MouseEvent } from 'react';
import Link from 'next/link';
import { Button, Grid, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { GovernanceKind, type GovernanceProposalPage, type GovernanceProposalView } from '@archivage/types';
import { useT } from '../../i18n/LocaleProvider';
import { icons, iconDefaults } from '../../theme/icons';
import { ReviewActions } from './ReviewActions';
import { KindTag, ProposalSummary, StatusTag, docName, formatDateTime, percent } from './labels';

const stop = (e: MouseEvent | KeyboardEvent) => e.stopPropagation();

/**
 * Table serveur-paginée. Une ligne s'ouvre au clic ou à Entrée (le détail se met alors au
 * premier plan) ; les liens et boutons internes n'ouvrent pas le détail. Les doublons d'un même
 * groupe portent un bouton « Voir le groupe » qui filtre la liste sur ce groupe.
 */
export function ProposalsTable({
  data,
  loading,
  busyId,
  busyAction,
  onPage,
  onOpen,
  onValidate,
  onReject,
  onAskLowering,
  onGroup,
}: {
  data: GovernanceProposalPage;
  loading: boolean;
  busyId: string | null;
  /** Action en cours sur la proposition `busyId`. */
  busyAction?: 'validate' | 'reject' | null;
  onPage: (page: number, pageSize: number) => void;
  onOpen: (view: GovernanceProposalView) => void;
  onValidate: (view: GovernanceProposalView) => void;
  onReject: (view: GovernanceProposalView) => void;
  onAskLowering: (view: GovernanceProposalView) => void;
  onGroup: (groupKey: string) => void;
}) {
  const { t, tn, locale, dir } = useT();
  const Group = icons.filter;
  // Sous 768 px, une colonne figée couvrirait tout le tableau : elle défile avec les autres.
  const narrow = Grid.useBreakpoint().md === false;

  const columns: TableColumnsType<GovernanceProposalView> = [
    {
      title: t('Nature'),
      dataIndex: 'kind',
      render: (k: GovernanceKind) => <KindTag kind={k} />,
    },
    {
      title: t('Document'),
      key: 'document',
      render: (_, r) => (
        <div style={{ minWidth: 160, overflowWrap: 'anywhere' }}>
          {r.documentId != null ? (
            <Link href={`/documents/${r.documentId}`} onClick={stop} onKeyDown={stop}>
              {docName(r.documentId, r.documentLabel, t)}
            </Link>
          ) : (
            <Typography.Text type="secondary">{t('Document inconnu')}</Typography.Text>
          )}
        </div>
      ),
    },
    {
      title: t('Détail'),
      key: 'summary',
      render: (_, r) => (
        <div>
          <ProposalSummary view={r} />
          {r.groupKey && (r.kind === GovernanceKind.DoublonExact || r.kind === GovernanceKind.QuasiDoublon) && (
            <Button
              type="link"
              size="large"
              style={{ paddingInline: 0 }}
              icon={<Group size={iconDefaults.size} />}
              onClick={(e) => {
                stop(e);
                onGroup(r.groupKey as string);
              }}
              onKeyDown={stop}
            >
              {t('Voir le groupe')}
            </Button>
          )}
        </div>
      ),
    },
    {
      title: t('Confiance'),
      dataIndex: 'confidence',
      align: dir === 'rtl' ? 'left' : 'right',
      render: (v: number | null) => percent(v, locale),
    },
    {
      title: t('Statut'),
      dataIndex: 'status',
      render: (_, r) => <StatusTag status={r.status} />,
    },
    {
      title: t('Date'),
      dataIndex: 'createdAt',
      render: (v: string) => formatDateTime(v, locale),
    },
    {
      title: t('Actions'),
      key: 'actions',
      // `right` = fin de ligne : AntD l'inverse lui-même en écriture de droite à gauche.
      fixed: narrow ? undefined : 'right',
      render: (_, r) => (
        <div onClick={stop} onKeyDown={stop}>
          <ReviewActions
            view={r}
            busy={busyId === r.id}
            busyAction={busyId === r.id ? busyAction : null}
            onValidate={onValidate}
            onReject={onReject}
            onAskLowering={onAskLowering}
          />
        </div>
      ),
    },
  ];

  return (
    <Table<GovernanceProposalView>
      rowKey="id"
      loading={loading}
      columns={columns}
      dataSource={data.items}
      scroll={{ x: 'max-content' }}
      pagination={{
        current: data.page,
        pageSize: data.pageSize,
        total: data.total,
        showSizeChanger: true,
        pageSizeOptions: [10, 25, 50],
        showTotal: (total) => tn(total, '{count} proposition', '{count} propositions'),
        onChange: onPage,
      }}
      onRow={(r) => ({
        className: 'gov-row',
        tabIndex: 0,
        onClick: () => onOpen(r),
        onKeyDown: (e) => {
          // Entrée sur la ligne elle-même (pas sur un bouton ou un lien qu'elle contient).
          if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(r);
        },
      })}
    />
  );
}

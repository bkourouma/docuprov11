'use client';

import { Card, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { StateMark } from '../../components/StateMark';
import { useT } from '../../i18n/LocaleProvider';
import type { TenantNote, TenantSuspensionEntry } from '../../lib/platform-api';
import { LongText } from './LongText';
import { noteCounters, suspensionActionKey } from './platform-logic';

/** Historique des suspensions : action, motif, date et auteur (numéro de compte). */
export function SuspensionsCard({ suspensions }: { suspensions: TenantSuspensionEntry[] }) {
  const { t, format } = useT();
  const columns: TableColumnsType<TenantSuspensionEntry> = [
    {
      title: t('Action'),
      dataIndex: 'action',
      key: 'action',
      render: (action: string) => (
        <StateMark tone={action === 'suspend' ? 'warning' : 'success'}>{t(suspensionActionKey(action))}</StateMark>
      ),
    },
    {
      title: t('Motif'),
      dataIndex: 'reason',
      key: 'reason',
      render: (reason: string) => <LongText maxWidth={420}>{reason}</LongText>,
    },
    {
      title: t('Date'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => format.dateTime(v),
    },
    {
      title: t('Auteur'),
      dataIndex: 'actorAccountId',
      key: 'actorAccountId',
      render: (id: number | null) => (id === null ? '—' : t('Compte n° {id}', { id })),
    },
  ];
  return (
    <Card title={t('Historique des suspensions')}>
      <Table<TenantSuspensionEntry>
        rowKey={(row) => `${row.action}-${row.createdAt}`}
        size="small"
        columns={columns}
        dataSource={suspensions}
        pagination={suspensions.length > 10 ? { pageSize: 10, showSizeChanger: false } : false}
        locale={{ emptyText: <Typography.Text type="secondary">{t('Aucune suspension.')}</Typography.Text> }}
        scroll={{ x: 'max-content' }}
      />
    </Card>
  );
}

/**
 * Notes `tenant.inbound_*` (messages entrants non traités pendant une suspension) : seuls des
 * compteurs sont montrés, jamais un contenu.
 */
export function InboundNotesCard({ notes }: { notes: TenantNote[] }) {
  const { t, format } = useT();
  if (notes.length === 0) return null;
  return (
    <Card title={t('Notes sur les messages entrants')}>
      <ul style={{ margin: 0, paddingInlineStart: 20, display: 'grid', gap: 8, overflowWrap: 'anywhere' }}>
        {notes.map((note) => {
          const counters = noteCounters(note.details);
          return (
            <li key={note.auditId}>
              <Typography.Text code>{note.action}</Typography.Text>{' '}
              <Typography.Text type="secondary">{format.dateTime(note.createdAt)}</Typography.Text>
              {note.reason && <div>{note.reason}</div>}
              {counters.length > 0 && (
                <div>
                  {counters.map((c) => (
                    <Typography.Text key={c.key} type="secondary" style={{ marginInlineEnd: 12 }}>
                      {c.key} : {format.number(c.value)}
                    </Typography.Text>
                  ))}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

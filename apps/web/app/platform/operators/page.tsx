'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Table, Tooltip, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { StateMark } from '../../components/StateMark';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import {
  deactivateOperator,
  listOperators,
  reactivateOperator,
  type OperatorItem,
} from '../../lib/platform-ops-api';
import { OperatorsAddModal } from '../_components/OperatorsAddModal';
import { LongText } from '../_components/LongText';
import { OperatorsErrorPanel } from '../_components/OperatorsErrorPanel';
import { useReturnFocus } from '../_components/return-focus';
import { hasLastLogin, operatorActionPlan, operatorState, operatorStateMark } from './operators-logic';

/**
 * Exploitants de la plateforme : liste, ajout, désactivation et réactivation. Le dernier exploitant
 * actif ne peut pas être désactivé (bouton bloqué avec explication ; le refus du serveur est aussi
 * traduit par code).
 */
export default function OperatorsPage() {
  const { t, format } = useT();
  const notify = useNotify();
  const { ask } = useConfirm();
  const [items, setItems] = useState<OperatorItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);
  const seq = useRef(0);
  const rememberTrigger = useReturnFocus(adding);

  const load = useCallback(async () => {
    const mine = ++seq.current;
    setLoading(true);
    try {
      const result = await listOperators();
      if (mine !== seq.current) return;
      setItems(result);
      setFailed(false);
    } catch {
      if (mine !== seq.current) return;
      setFailed(true);
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (row: OperatorItem, action: 'deactivate' | 'reactivate') => {
    const deactivate = action === 'deactivate';
    const confirmed = await ask({
      title: deactivate
        ? t('Désactiver l’exploitant « {nom} » ?', { nom: row.login })
        : t('Réactiver l’exploitant « {nom} » ?', { nom: row.login }),
      content: deactivate
        ? t('Ses sessions en cours seront fermées. Ses appartenances à des tenants ne changent pas.')
        : t('Ce compte retrouvera l’accès à la console exploitant.'),
      kind: deactivate ? 'deactivate' : 'confirm',
      okText: deactivate ? undefined : 'Réactiver',
    });
    if (!confirmed) return;
    setBusyId(row.accountId);
    setActionError(null);
    try {
      if (deactivate) await deactivateOperator(row.accountId);
      else await reactivateOperator(row.accountId);
      notify.success(deactivate ? t('Exploitant désactivé.') : t('Exploitant réactivé.'));
      await load();
    } catch (e) {
      setActionError(e);
      // La liste a pu changer entre-temps (autre exploitant, dernier actif) : on la relit.
      await load();
    } finally {
      setBusyId(null);
    }
  };

  const list = items ?? [];
  const columns: TableColumnsType<OperatorItem> = [
    {
      title: t('Identifiant'),
      dataIndex: 'login',
      key: 'login',
      render: (login: string) => (
        <LongText maxWidth={280}>
          <Typography.Text code>{login}</Typography.Text>
        </LongText>
      ),
    },
    { title: t('Nom'), dataIndex: 'name', key: 'name', render: (name: string) => <LongText>{name}</LongText> },
    {
      title: t('État'),
      key: 'state',
      render: (_: unknown, row) => {
        const mark = operatorStateMark(operatorState(row));
        return <StateMark tone={mark.tone}>{t(mark.label)}</StateMark>;
      },
    },
    {
      title: t('Créé le'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (value: string) => format.date(value),
    },
    ...(hasLastLogin(list)
      ? [
          {
            title: t('Dernière connexion'),
            dataIndex: 'lastLoginAt',
            key: 'lastLoginAt',
            render: (value: string | null | undefined) => (value ? format.dateTime(value) : '—'),
          },
        ]
      : []),
    {
      title: t('Actions'),
      key: 'actions',
      render: (_: unknown, row) => {
        const plan = operatorActionPlan(row, list);
        if (plan.action === null) return null;
        const reason = plan.blockedReason;
        const button =
          plan.action === 'deactivate' ? (
            <Button
              danger
              size="small"
              disabled={reason !== null || busyId !== null}
              loading={busyId === row.accountId}
              aria-describedby={reason !== null ? `op-last-${row.accountId}` : undefined}
              onClick={() => void run(row, 'deactivate')}
            >
              {t('Désactiver')}
            </Button>
          ) : (
            <Button
              size="small"
              disabled={busyId !== null}
              loading={busyId === row.accountId}
              onClick={() => void run(row, 'reactivate')}
            >
              {t('Réactiver')}
            </Button>
          );
        if (reason === null) return button;
        return (
          <div style={{ display: 'grid', gap: 4, justifyItems: 'start' }}>
            <Tooltip title={t(reason)}>
              <span>{button}</span>
            </Tooltip>
            <Typography.Text id={`op-last-${row.accountId}`} type="secondary" style={{ fontSize: 12 }}>
              {t(reason)}
            </Typography.Text>
          </div>
        );
      },
    },
  ];

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <PageHeader
        title={t('Exploitants')}
        actions={
          <Button
            type="primary"
            onClick={() => {
              rememberTrigger();
              setAdding(true);
            }}
          >
            {t('Ajouter un exploitant')}
          </Button>
        }
      />
      {actionError !== null && <OperatorsErrorPanel error={actionError} fallback="Opération impossible. Réessayez." />}
      {failed && items === null ? (
        <LoadFailure onRetry={load} />
      ) : loading && items === null ? (
        <TableSkeleton />
      ) : items !== null && items.length === 0 ? (
        <EmptyState icon="archive" title={t('Aucun exploitant.')} />
      ) : (
        <>
          {failed && <LoadFailure variant="inline" onRetry={load} />}
          <Table<OperatorItem>
            rowKey="accountId"
            columns={columns}
            dataSource={list}
            loading={loading}
            pagination={false}
            scroll={{ x: 'max-content' }}
          />
        </>
      )}
      {adding && (
        <OperatorsAddModal
          onCancel={() => setAdding(false)}
          onCreated={() => {
            setAdding(false);
            notify.success(t('Exploitant créé.'));
            void load();
          }}
        />
      )}
    </div>
  );
}

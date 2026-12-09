'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Checkbox, Grid, Pagination, Select, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import { WF_INSTANCE_STATUS_LABELS, type WfInstanceDto, type WfInstanceStatus } from '@archivage/types';
import { useT } from '../../../i18n/LocaleProvider';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import { LinkButton } from '../../../components/LinkButton';
import { LoadFailure } from '../../../components/LoadFailure';
import { CardsSkeleton, TableSkeleton } from '../../../components/skeletons';
import { icons, iconDefaults } from '../../../theme/icons';
import { WorkflowApiError, workflowErrorMessage, workflowsApi } from '../../../lib/workflows-api';
import { canTrackInstances } from '../../_lib/access';
import { formatDateTime } from '../../_lib/format';
import { definitionName } from '../../_lib/instances-logic';
import { instanceStatusLabel } from '../../_lib/labels';
import {
  instancesFiltersKey,
  isDefaultInstancesFilters,
  parseInstancesFilters,
  serializeInstancesFilters,
} from '../../_lib/instances-persist';
import { useWorkflowAccess } from '../../_lib/useWorkflowAccess';
import { AccessCheckFailed } from '../../_components/AccessCheckFailed';
import { DueTag, InstanceStatusTag } from '../../_components/StatusTags';
import { AccessDenied } from './AccessDenied';
import { InstanceActions } from './InstanceActions';
import '../../workflows.css';
import '../instances.css';

const PAGE_SIZE = 25;
const REFRESH_MS = 60_000;
const TERMINAL: readonly number[] = [2, 3, 4];

/** Valeurs de statut proposées ; les libellés se construisent avec `t` (voir `statusOptions`). */
const STATUS_VALUES = (Object.keys(WF_INSTANCE_STATUS_LABELS) as string[]).map((k) => Number(k) as WfInstanceStatus);

/**
 * Liste des instances, partagée par « Suivi des workflows » (`scope="mine"`) et « Administration »
 * (`scope="all"`, avec case « Mes instances seulement » et actions rapides).
 */
export function InstancesView({ scope }: { scope: 'mine' | 'all' }) {
  const { t, tn, locale, format } = useT();
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();
  const screens = Grid.useBreakpoint();
  const isDesktop = Boolean(screens.md);

  const [status, setStatus] = useState<number | undefined>();
  const [definitionId, setDefinitionId] = useState<number | undefined>();
  const [mineOnly, setMineOnly] = useState(false);
  const [page, setPage] = useState(1);
  // Filtres relus du stockage de session (effet client : pas d'écart d'hydratation) avant le premier chargement.
  const [restored, setRestored] = useState(false);

  const [items, setItems] = useState<WfInstanceDto[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const [names, setNames] = useState<Map<number, string>>(new Map());
  const seq = useRef(0);

  const allowed = access && !accessError ? (scope === 'all' ? access.canAdminister : canTrackInstances(access)) : null;

  // Retour d'un détail : on retrouve statut, workflow, case « mes instances » et page.
  useEffect(() => {
    try {
      const saved = parseInstancesFilters(window.sessionStorage.getItem(instancesFiltersKey(scope)), scope);
      if (saved) {
        setStatus(saved.status);
        setDefinitionId(saved.definitionId);
        setMineOnly(saved.mineOnly);
        setPage(saved.page);
      }
    } catch {
      // Stockage indisponible : l'écran démarre sans filtre.
    }
    setRestored(true);
  }, [scope]);

  useEffect(() => {
    if (!restored) return;
    try {
      const filters = { status, definitionId, mineOnly, page };
      if (isDefaultInstancesFilters(filters)) window.sessionStorage.removeItem(instancesFiltersKey(scope));
      else window.sessionStorage.setItem(instancesFiltersKey(scope), serializeInstancesFilters(scope, filters));
    } catch {
      // Stockage indisponible ou plein : les filtres ne sont simplement pas conservés.
    }
  }, [restored, scope, status, definitionId, mineOnly, page]);

  // Noms des workflows : l'instance ne porte que `definitionId`. Un échec (403 notamment) est toléré :
  // repli « Workflow n° X ».
  useEffect(() => {
    if (!access || !allowed) return;
    let alive = true;
    (async () => {
      const merged = new Map<number, string>();
      const sources = [workflowsApi.listLaunchable(), ...(access.canDesign ? [workflowsApi.listDefinitions()] : [])];
      const results = await Promise.allSettled(sources);
      for (const r of results) {
        if (r.status === 'fulfilled') for (const d of r.value) merged.set(d.wfDefinitionId, d.name);
      }
      if (alive) setNames(merged);
    })();
    return () => {
      alive = false;
    };
  }, [access, allowed]);

  const load = useCallback(
    async (silent = false) => {
      if (!allowed || !restored) return;
      const mine = scope === 'mine' || mineOnly;
      // Numéro de requête : seule la plus récente met à jour l'écran (filtres changés pendant un chargement).
      const mySeq = ++seq.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const res = await workflowsApi.listInstances({
          status,
          definitionId,
          mine: mine ? true : undefined,
          limit: PAGE_SIZE,
          offset: (page - 1) * PAGE_SIZE,
        });
        if (mySeq !== seq.current) return;
        // Page conservée au-delà de la fin (liste raccourcie entre-temps) : retour à la dernière page.
        if (res.items.length === 0 && res.total > 0 && page > 1) {
          setPage(Math.max(1, Math.ceil(res.total / PAGE_SIZE)));
          return;
        }
        setItems(res.items);
        setTotal(res.total);
        setError(null);
        setForbidden(false);
        setUpdatedAt(new Date());
      } catch (e) {
        if (mySeq !== seq.current) return;
        if (e instanceof WorkflowApiError && e.forbidden) setForbidden(true);
        else setError(workflowErrorMessage(e, t));
      } finally {
        if (mySeq === seq.current) setLoading(false);
      }
    },
    [allowed, restored, scope, mineOnly, status, definitionId, page],
  );

  useEffect(() => {
    void load();
  }, [load]);

  // Actualisation automatique toutes les 60 s, seulement si l'onglet est visible.
  useEffect(() => {
    if (!allowed) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') void load(true);
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [allowed, load]);

  const definitionOptions = useMemo(
    () => [...names.entries()].sort((a, b) => a[1].localeCompare(b[1], locale)).map(([value, label]) => ({ value, label })),
    [names, locale],
  );
  const statusOptions = useMemo(
    () => STATUS_VALUES.map((value) => ({ value, label: instanceStatusLabel(value, t) })),
    [t],
  );

  const title = scope === 'all' ? t('Administration des workflows') : t('Suivi des workflows');
  const RefreshGlyph = icons.refresh;

  if (access === null) {
    return (
      <div>
        <PageHeader title={title} />
        <TableSkeleton rows={5} columns={5} />
      </div>
    );
  }

  if (accessError) {
    return (
      <div>
        <PageHeader title={title} />
        <AccessCheckFailed onRetry={retryAccess} />
      </div>
    );
  }

  if (!allowed || forbidden) {
    return (
      <div>
        <PageHeader title={title} />
        <AccessDenied
          message={
            scope === 'all'
              ? t('Accès refusé. Votre rôle ne donne pas accès à l’administration des workflows. Demandez l’accès à un administrateur.')
              : t('Accès refusé. Votre rôle ne donne pas accès à Docu-Flow. Demandez l’accès à un administrateur.')
          }
        />
      </div>
    );
  }

  const actions = (
    <>
      {access.canLaunch && (
        <LinkButton type="primary" href="/workflows/lancer">
          {t('Lancer un workflow')}
        </LinkButton>
      )}
      <Button onClick={() => void load()} loading={loading} icon={<RefreshGlyph size={16} strokeWidth={iconDefaults.strokeWidth} />}>
        {t('Actualiser')}
      </Button>
    </>
  );

  const nameOf = (id: number) => definitionName(names, id, t);
  const refreshAfterAction = () => void load(true);
  const filtered = status !== undefined || definitionId !== undefined || mineOnly;
  const detailHref = (id: string) => `/workflows/instances/${encodeURIComponent(id)}`;

  const columns: ColumnsType<WfInstanceDto> = [
    {
      title: t('N°'),
      dataIndex: 'wfInstanceId',
      render: (id: string) => (
        <Link className="wfi-link" href={detailHref(id)}>
          {id}
        </Link>
      ),
    },
    { title: t('Workflow'), dataIndex: 'definitionId', render: (id: number) => nameOf(id) },
    { title: t('Statut'), dataIndex: 'status', render: (s: WfInstanceStatus) => <InstanceStatusTag status={s} /> },
    { title: t('Démarrée'), dataIndex: 'startedAt', render: (v: string) => formatDateTime(v, locale) },
    {
      title: t('Échéance'),
      dataIndex: 'dueAt',
      render: (v: string | null, row) => (TERMINAL.includes(row.status) ? '—' : <DueTag dueAt={v} />),
    },
    { title: t('Terminée'), dataIndex: 'finishedAt', render: (v: string | null) => formatDateTime(v, locale) },
    {
      title: t('Actions'),
      key: 'actions',
      render: (_: unknown, row) => (
        <div className="wfi-actions">
          <LinkButton href={detailHref(row.wfInstanceId)}>{t('Détail')}</LinkButton>
          {scope === 'all' && <InstanceActions instance={row} access={access} onChanged={refreshAfterAction} size="small" />}
        </div>
      ),
    },
  ];

  const resetFilters = () => {
    setStatus(undefined);
    setDefinitionId(undefined);
    setMineOnly(false);
    setPage(1);
  };
  const noRows = items.length === 0;

  return (
    <div>
      <PageHeader title={title} actions={actions} />

      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        <div className="wf-toolbar wfi-toolbar" role="search" aria-label={t('Filtres des instances')}>
          <div className="wf-field">
            <label htmlFor={`wfi-status-${scope}`}>{t('Statut')}</label>
            <Select
              id={`wfi-status-${scope}`}
              allowClear
              placeholder={t('Tous les statuts')}
              value={status}
              options={statusOptions}
              onChange={(v: number | undefined) => {
                setStatus(v);
                setPage(1);
              }}
            />
          </div>
          <div className="wf-field">
            <label htmlFor={`wfi-def-${scope}`}>{t('Workflow')}</label>
            <Select
              id={`wfi-def-${scope}`}
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t('Tous les workflows')}
              value={definitionId}
              options={definitionOptions}
              onChange={(v: number | undefined) => {
                setDefinitionId(v);
                setPage(1);
              }}
            />
          </div>
          {scope === 'all' && (
            <Checkbox
              checked={mineOnly}
              onChange={(e) => {
                setMineOnly(e.target.checked);
                setPage(1);
              }}
            >
              {t('Mes instances seulement')}
            </Checkbox>
          )}
          <div className="wfi-toolbar-end wf-muted" aria-live="polite">
            {updatedAt
              ? t('Actualisé à {time}', { time: format.time(updatedAt, { hour: '2-digit', minute: '2-digit' }) })
              : ''}
          </div>
        </div>

        {error && !noRows && <LoadFailure variant="inline" title={error} onRetry={() => load()} />}

        {(loading || !restored) && noRows && !error ? (
          isDesktop ? (
            <TableSkeleton rows={5} columns={6} />
          ) : (
            <CardsSkeleton count={3} />
          )
        ) : error && noRows ? (
          <LoadFailure title={error} onRetry={() => load()} />
        ) : noRows ? (
          <EmptyState
            icon="pending"
            title={filtered ? t('Aucune instance ne correspond à ces filtres.') : t('Aucune instance pour le moment.')}
            action={
              filtered ? (
                <Button onClick={resetFilters}>{t('Effacer les filtres')}</Button>
              ) : access.canLaunch ? (
                <LinkButton href="/workflows/lancer">{t('Lancer un workflow')}</LinkButton>
              ) : undefined
            }
          />
        ) : isDesktop ? (
          <Table<WfInstanceDto>
            className="wfi-table"
            rowKey="wfInstanceId"
            columns={columns}
            dataSource={items}
            pagination={false}
            size="middle"
          />
        ) : (
          <ul className="wfi-cards" style={{ listStyle: 'none', padding: 0 }}>
            {items.map((row) => (
              <li key={row.wfInstanceId}>
                <article className="wf-card wfi-card" aria-label={t('Instance n° {id}', { id: row.wfInstanceId })}>
                  <div className="wfi-card-head">
                    <Link className="wfi-card-title" href={detailHref(row.wfInstanceId)}>
                      {t('{name} — n° {id}', { name: nameOf(row.definitionId), id: row.wfInstanceId })}
                    </Link>
                    <InstanceStatusTag status={row.status} />
                  </div>
                  <div className="wfi-meta">
                    <span>{t('Démarrée : {date}', { date: formatDateTime(row.startedAt, locale) })}</span>
                    {TERMINAL.includes(row.status) ? (
                      <span>{t('Terminée : {date}', { date: formatDateTime(row.finishedAt, locale) })}</span>
                    ) : (
                      <span>
                        {t('Échéance :')} <DueTag dueAt={row.dueAt} />
                      </span>
                    )}
                  </div>
                  <div className="wfi-actions wf-touch">
                    <LinkButton href={detailHref(row.wfInstanceId)}>{t('Voir le détail')}</LinkButton>
                    {scope === 'all' && <InstanceActions instance={row} access={access} onChanged={refreshAfterAction} />}
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}

        {total > PAGE_SIZE && (
          <div className="wfi-pager">
            <Pagination
              current={page}
              pageSize={PAGE_SIZE}
              total={total}
              showSizeChanger={false}
              onChange={setPage}
              showTotal={(count) => tn(count, '{count} instance', '{count} instances')}
            />
          </div>
        )}
      </Card>
    </div>
  );
}

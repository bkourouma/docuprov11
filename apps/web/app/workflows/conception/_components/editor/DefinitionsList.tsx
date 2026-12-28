'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { App, Button, Card, Grid, Input, Select, Table } from 'antd';
import type { ColumnsType } from 'antd/es/table';
import Link from 'next/link';
import {
  WF_DEFINITION_STATUS_LABELS,
  WF_DEFINITION_STATUS_VALUES,
  WfDefinitionStatus,
  type WfDefinitionDto,
} from '@archivage/types';
import { useT } from '../../../../i18n/LocaleProvider';
import { PageHeader } from '../../../../components/PageHeader';
import { EmptyState } from '../../../../components/EmptyState';
import { InfoTooltip } from '../../../../components/InfoTooltip';
import { LinkButton } from '../../../../components/LinkButton';
import { LoadFailure } from '../../../../components/LoadFailure';
import { CardsSkeleton, TableSkeleton } from '../../../../components/skeletons';
import { icons, iconDefaults } from '../../../../theme/icons';
import { WorkflowApiError, workflowErrorMessage, workflowsApi } from '../../../../lib/workflows-api';
import { formatDateTime } from '../../../_lib/format';
import { useWorkflowAccess } from '../../../_lib/useWorkflowAccess';
import { AccessDenied } from '../../../instances/_components/AccessDenied';
import { AccessCheckFailed } from '../../../_components/AccessCheckFailed';
import { DescribeNeedButton } from '../authoring/DescribeNeedModal';
import { TemplateButton } from '../authoring/TemplatePickerModal';
import { CreateDefinitionModal } from './CreateDefinitionModal';
import { DefinitionStatusTag } from './DefinitionStatusTags';
import { loadDefinitionsFilters, saveDefinitionsFilters } from './definitions-persist';
import '../../../workflows.css';
import '../authoring/authoring.css';
import './editeur.css';

const PAGE_SIZE = 25;

/** Explication de la colonne « Faible risque » (même règle que le marquage dans la fiche du workflow). */
const LOW_RISK_HELP =
  'Un workflow à faible risque peut contenir des étapes agent autonomes ; seul un administrateur peut le décider.';

/** Liste des workflows de conception : filtre par statut, recherche, création, ouverture, archivage. */
export function DefinitionsList() {
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();
  const { modal, message } = App.useApp();
  const { t, locale } = useT();
  const statusOptions = useMemo(
    () => WF_DEFINITION_STATUS_VALUES.map((v) => ({ value: v, label: t(WF_DEFINITION_STATUS_LABELS[v]) })),
    [t],
  );
  const screens = Grid.useBreakpoint();
  const isDesktop = Boolean(screens.md);

  const [status, setStatus] = useState<number | undefined>();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  // Filtres relus de la session dans un effet (pas d’écart d’hydratation) : le premier chargement les attend.
  const [restored, setRestored] = useState(false);
  const [items, setItems] = useState<WfDefinitionDto[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [forbidden, setForbidden] = useState(false);
  const [creating, setCreating] = useState(false);
  const [archivingId, setArchivingId] = useState<number | null>(null);

  const allowed = access?.canDesign ?? null;

  // Seule la dernière demande met à jour l'écran (filtre de statut changé pendant un chargement).
  const loadSeq = useRef(0);
  const load = useCallback(async () => {
    const seq = ++loadSeq.current;
    setLoading(true);
    try {
      const list = await workflowsApi.listDefinitions(status);
      if (seq !== loadSeq.current) return;
      setItems(list);
      setError(null);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      if (e instanceof WorkflowApiError && e.forbidden) setForbidden(true);
      else setError(workflowErrorMessage(e, t));
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    const saved = loadDefinitionsFilters();
    setStatus(saved.status);
    setSearch(saved.search);
    setPage(saved.page);
    setRestored(true);
  }, []);

  useEffect(() => {
    if (restored) saveDefinitionsFilters({ status, search, page });
  }, [restored, status, search, page]);

  useEffect(() => {
    if (allowed && restored) void load();
  }, [allowed, restored, load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLocaleLowerCase(locale);
    if (!items) return [];
    if (!q) return items;
    return items.filter((d) => `${d.name} ${d.description ?? ''}`.toLocaleLowerCase(locale).includes(q));
  }, [items, search, locale]);

  const confirmArchive = (d: WfDefinitionDto) => {
    modal.confirm({
      title: t('Archiver « {name} » ?', { name: d.name }),
      content: t(
        'Le workflow n’est plus proposé au lancement et devient non modifiable. Les instances en cours ne sont pas touchées.',
      ),
      okText: t('Archiver'),
      cancelText: t('Annuler'),
      okButtonProps: { danger: true },
      onOk: async () => {
        setArchivingId(d.wfDefinitionId);
        try {
          const updated = await workflowsApi.archive(d.wfDefinitionId);
          setItems((prev) => prev?.map((x) => (x.wfDefinitionId === updated.wfDefinitionId ? updated : x)) ?? prev);
          message.success(t('Workflow « {name} » archivé.', { name: d.name }));
          // Avec un filtre de statut, la ligne n'a plus sa place : on recharge pour rester fidèle au serveur.
          if (status !== undefined) void load();
        } catch (e) {
          message.error(workflowErrorMessage(e, t));
          // Conflit (déjà archivé…) : l'affichage est périmé.
          if (e instanceof WorkflowApiError && e.conflict) void load();
        } finally {
          setArchivingId(null);
        }
      },
    });
  };

  const header = (
    <PageHeader
      title={t('Conception des workflows')}
      actions={
        allowed ? (
          <div className="wfe-row-actions wf-touch">
            <Button type="primary" icon={<icons.add {...iconDefaults} size={16} />} onClick={() => setCreating(true)}>
              {t('Nouveau workflow')}
            </Button>
            <DescribeNeedButton />
            <TemplateButton />
          </div>
        ) : undefined
      }
    />
  );

  // Une panne de lecture du profil n’est pas un refus : elle passe avant tout « Accès refusé ».
  if (accessError != null) {
    return (
      <div>
        {header}
        <AccessCheckFailed onRetry={retryAccess} />
      </div>
    );
  }
  if (access === null) {
    return (
      <div>
        {header}
        <CardsSkeleton count={3} />
      </div>
    );
  }
  if (!allowed || forbidden) {
    return (
      <div>
        {header}
        <AccessDenied
          message={t('Accès refusé. Votre rôle ne permet pas de concevoir des workflows. Demandez l’accès à un administrateur.')}
        />
      </div>
    );
  }

  const openLink = (d: WfDefinitionDto) => (
    <LinkButton href={`/workflows/conception/${d.wfDefinitionId}`} aria-label={t('Ouvrir le workflow {name}', { name: d.name })}>
      {t('Ouvrir')}
    </LinkButton>
  );
  const archiveButton = (d: WfDefinitionDto) => (
    <Button
      onClick={() => confirmArchive(d)}
      disabled={d.status === WfDefinitionStatus.Archived}
      loading={archivingId === d.wfDefinitionId}
      aria-label={t('Archiver le workflow {name}', { name: d.name })}
    >
      {t('Archiver')}
    </Button>
  );

  const columns: ColumnsType<WfDefinitionDto> = [
    {
      title: t('Nom'),
      dataIndex: 'name',
      render: (name: string, d) => (
        <Link href={`/workflows/conception/${d.wfDefinitionId}`} className="wfe-list-name">
          {name}
        </Link>
      ),
    },
    {
      title: t('Description'),
      dataIndex: 'description',
      ellipsis: true,
      render: (v: string | null) => v ?? <span className="wf-muted">{t('Aucune description')}</span>,
    },
    { title: t('Statut'), dataIndex: 'status', render: (s: WfDefinitionStatus) => <DefinitionStatusTag status={s} /> },
    {
      title: <InfoTooltip title={t(LOW_RISK_HELP)}>{t('Faible risque')}</InfoTooltip>,
      dataIndex: 'isLowRisk',
      render: (v: boolean) => (v ? t('Oui') : t('Non')),
    },
    { title: t('Mis à jour'), dataIndex: 'updatedAt', render: (v: string) => formatDateTime(v, locale) },
    {
      title: t('Actions'),
      key: 'actions',
      // Les deux actions tiennent sur une ligne (« Ouvrir » + « Archiver » ≈ 170 px) : la ligne garde sa hauteur normale.
      width: 200,
      render: (_: unknown, d) => (
        <div className="wfe-row-actions wfe-row-actions-inline">
          {openLink(d)}
          {archiveButton(d)}
        </div>
      ),
    },
  ];

  const filtersActive = status !== undefined || search.trim() !== '';
  const lastPage = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, lastPage);

  return (
    <div>
      {header}

      <div className="wf-toolbar">
        <div className="wf-field" style={{ minWidth: 240 }}>
          <label htmlFor="wfe-search">{t('Rechercher un workflow')}</label>
          <Input
            id="wfe-search"
            allowClear
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('Nom ou description')}
          />
        </div>
        <div className="wf-field">
          <label htmlFor="wfe-status">{t('Statut')}</label>
          <Select
            id="wfe-status"
            allowClear
            placeholder={t('Tous les statuts')}
            value={status}
            onChange={(v: number | undefined) => {
              setStatus(v);
              setPage(1);
            }}
            options={statusOptions}
          />
        </div>
      </div>

      <div aria-live="polite">
        {error && items !== null && <LoadFailure variant="inline" title={error} onRetry={load} />}
      </div>

      {error && items === null ? (
        <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
          <LoadFailure title={error} onRetry={load} />
        </Card>
      ) : loading && items === null ? (
        isDesktop ? (
          <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
            <div>
              <TableSkeleton />
            </div>
          </Card>
        ) : (
          <CardsSkeleton count={3} />
        )
      ) : filtered.length === 0 ? (
        <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
          <EmptyState
            icon="tune"
            title={filtersActive ? t('Aucun workflow ne correspond à ces critères.') : t('Aucun workflow pour le moment.')}
            action={
              filtersActive ? (
                <Button
                  onClick={() => {
                    setSearch('');
                    setStatus(undefined);
                    setPage(1);
                  }}
                >
                  {t('Effacer les filtres')}
                </Button>
              ) : (
                <Button onClick={() => setCreating(true)}>
                  {t('Créer un workflow')}
                </Button>
              )
            }
          />
        </Card>
      ) : isDesktop ? (
        <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
          <Table<WfDefinitionDto>
            size="middle"
            rowKey="wfDefinitionId"
            columns={columns}
            dataSource={filtered}
            loading={loading}
            pagination={
              filtered.length > PAGE_SIZE
                ? { pageSize: PAGE_SIZE, current: currentPage, onChange: setPage, showSizeChanger: false }
                : false
            }
          />
        </Card>
      ) : (
        <ul className="wfe-cards" aria-busy={loading}>
          {filtered.map((d) => (
            <li key={d.wfDefinitionId}>
              <article className="wf-card wfe-card" aria-label={d.name}>
                <div className="wfe-card-head">
                  <Link href={`/workflows/conception/${d.wfDefinitionId}`} className="wfe-list-name">
                    {d.name}
                  </Link>
                  <DefinitionStatusTag status={d.status} />
                </div>
                {d.description && <p className="wfe-card-desc">{d.description}</p>}
                <div className="wf-muted">
                  <InfoTooltip title={t(LOW_RISK_HELP)}>
                    {t('Faible risque : {value}', { value: d.isLowRisk ? t('oui') : t('non') })}
                  </InfoTooltip>{' '}
                  <span className="before:me-2 before:content-['·']">
                    {t('Mis à jour {date}', { date: formatDateTime(d.updatedAt, locale) })}
                  </span>
                </div>
                <div className="wfe-row-actions wf-touch">
                  {openLink(d)}
                  {archiveButton(d)}
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}

      <CreateDefinitionModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

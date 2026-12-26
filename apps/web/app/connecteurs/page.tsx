'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, Dropdown, Grid, Space, Table, Tooltip, Typography } from 'antd';
import type { MenuProps, TableColumnsType } from 'antd';
import { GED_WHATSAPP_CONNECTOR_TYPE } from './_components/whatsapp-config';
import { useT } from '../i18n/LocaleProvider';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { LoadFailure } from '../components/LoadFailure';
import { StateMark } from '../components/StateMark';
import { TableSkeleton } from '../components/skeletons';
import { icons, iconDefaults } from '../theme/icons';
import { space as spacing } from '../theme/tokens';
import {
  connecteursApi,
  formatDateTime,
  isForbiddenError,
  newestFirst,
  oauthStatus,
  truncate,
  type GedConnectorTypeInfo,
  type GedConnectorView,
} from '../lib/connecteurs';
import { ConnectorStatusTag, SyncInProgressMark } from './_components/ConnectorBadges';
import { ConnectorFormModal } from './_components/ConnectorFormModal';
import { ForbiddenState } from './_components/ForbiddenState';
import { OAuthStatusTag, useOAuthAuthorize } from './_components/OAuthAuthorization';
import { useConnectorActions } from './_components/useConnectorActions';
import { useSyncWatch } from './_components/useSyncWatch';
import { SYNC_WATCH_INTERRUPTED_TEXT } from './_components/sync-watch';
import { modeLabel } from './_components/connector-text';

const ERROR_PREVIEW = 60;
/** Hauteur d'une action de ligne (44 px au pointeur grossier, règle globale des boutons). */
const ROW_ACTION_HEIGHT = 40;
const dash = <Typography.Text type="secondary">—</Typography.Text>;

/**
 * Actions d'une ligne : l'action principale reste visible (« Synchroniser maintenant » si le
 * connecteur la permet, sinon « Tester »), les autres sont dans le menu « Plus ».
 */
function ConnectorRowActions({
  connector: r,
  typeInfo,
  busy,
  syncing,
  onTest,
  onSync,
  onToggle,
  onEdit,
  onOpen,
}: {
  connector: GedConnectorView;
  typeInfo: GedConnectorTypeInfo | undefined;
  busy: string | null;
  syncing: boolean;
  onTest: () => void;
  onSync: () => void;
  onToggle: () => void;
  onEdit: () => void;
  onOpen: () => void;
}) {
  const { t, dir } = useT();
  const Sync = icons.refresh;
  const More = icons.more;
  const Check = icons.check;
  const Edit = icons.edit;
  const View = icons.view;
  const Go = icons.arrowRight;
  const oauth = useOAuthAuthorize(r, typeInfo);
  const id = r.gedSourceConnectorId;
  const canSync = r.connectorType !== GED_WHATSAPP_CONNECTOR_TYPE && r.isActive;
  const itemStyle = { minHeight: ROW_ACTION_HEIGHT, display: 'flex', alignItems: 'center' } as const;

  const items: MenuProps['items'] = [];
  if (oauth.label) {
    items.push({
      key: 'oauth',
      label: oauth.label,
      icon: <Go size={iconDefaults.size} className="rtl:-scale-x-100" />,
      style: itemStyle,
      onClick: () => void oauth.run(),
    });
  }
  if (canSync) {
    items.push({
      key: 'test',
      label: t('Tester'),
      icon: <Check size={iconDefaults.size} />,
      style: itemStyle,
      onClick: onTest,
    });
  }
  items.push(
    { key: 'toggle', label: r.isActive ? t('Désactiver') : t('Activer'), style: itemStyle, onClick: onToggle },
    {
      key: 'edit',
      label: t('Modifier'),
      icon: <Edit size={iconDefaults.size} />,
      style: itemStyle,
      onClick: onEdit,
    },
    {
      key: 'detail',
      label: t('Détail'),
      icon: <View size={iconDefaults.size} />,
      style: itemStyle,
      onClick: onOpen,
    },
  );

  const menuBusy = busy === `toggle:${id}` || (canSync && busy === `test:${id}`) || oauth.loading;

  return (
    <Space size={spacing.sm}>
      {canSync ? (
        <Button
          icon={<Sync size={iconDefaults.size} />}
          loading={busy === `sync:${id}` || syncing}
          style={{ minHeight: ROW_ACTION_HEIGHT }}
          aria-label={t('Synchroniser maintenant — {label}', { label: r.label })}
          onClick={onSync}
        >
          {t('Synchroniser maintenant')}
        </Button>
      ) : (
        <Button
          icon={<Check size={iconDefaults.size} />}
          loading={busy === `test:${id}`}
          style={{ minHeight: ROW_ACTION_HEIGHT }}
          aria-label={t('Tester — {label}', { label: r.label })}
          onClick={onTest}
        >
          {t('Tester')}
        </Button>
      )}
      <Dropdown menu={{ items }} trigger={['click']} placement={dir === 'rtl' ? 'bottomLeft' : 'bottomRight'}>
        <Button
          // Avec une icône, l'attente la remplace sans animation : aucune roue ne reste accrochée.
          icon={<More size={iconDefaults.size} />}
          loading={menuBusy}
          style={{ minHeight: ROW_ACTION_HEIGHT }}
          aria-label={t('Plus d’actions pour {label}', { label: r.label })}
          aria-haspopup="menu"
        >
          {t('Plus')}
        </Button>
      </Dropdown>
    </Space>
  );
}

/**
 * Docu-GED lot 2a — connecteurs de sources (administration).
 *
 * L'accès réel est décidé par l'API (`@RequireAdmin`) : un refus 403 affiche l'état « Accès
 * réservé aux administrateurs ». Les identifiants ne sont jamais affichés ici.
 */
export default function ConnecteursPage() {
  const { t, locale } = useT();
  const router = useRouter();
  const [rows, setRows] = useState<GedConnectorView[]>([]);
  const [types, setTypes] = useState<GedConnectorTypeInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [editing, setEditing] = useState<GedConnectorView | undefined>();
  const [formOpen, setFormOpen] = useState(false);

  const [loadFailed, setLoadFailed] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, t] = await Promise.all([connecteursApi.list(), connecteursApi.types()]);
      setRows(newestFirst(list));
      setTypes(t);
      setForbidden(false);
      setLoadFailed(false);
    } catch (e) {
      if (isForbiddenError(e)) setForbidden(true);
      else setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Suivi des synchronisations (connecteurs actifs hors WhatsApp, qui n'a pas de passes).
  const watchedIds = useMemo(
    () =>
      rows
        .filter((c) => c.isActive && c.connectorType !== GED_WHATSAPP_CONNECTOR_TYPE)
        .map((c) => c.gedSourceConnectorId),
    [rows],
  );
  const labelOf = useCallback(
    (id: number) => rows.find((c) => c.gedSourceConnectorId === id)?.label ?? t('ce connecteur'),
    [rows, t],
  );
  const watch = useSyncWatch(watchedIds, { labelOf, onFinished: load });
  const { busy, test, sync, toggle } = useConnectorActions(load, watch);
  const typeLabel = useMemo(() => new Map(types.map((t) => [t.type, t.label])), [types]);
  const typeInfo = useMemo(() => new Map(types.map((t) => [t.type, t])), [types]);

  const openForm = (c?: GedConnectorView) => {
    setEditing(c);
    setFormOpen(true);
  };

  const Add = icons.add;
  // Sous 768 px, une colonne figée couvrirait tout le tableau : elle défile avec les autres.
  const narrow = Grid.useBreakpoint().md === false;

  const columns: TableColumnsType<GedConnectorView> = [
    {
      title: t('Connecteur'),
      dataIndex: 'label',
      render: (v: string, r) => <Link href={`/connecteurs/${r.gedSourceConnectorId}`}>{v}</Link>,
    },
    {
      title: t('Type'),
      dataIndex: 'connectorType',
      render: (t: string) => typeLabel.get(t) ?? t,
    },
    {
      title: t('Mode'),
      dataIndex: 'mode',
      render: (m: GedConnectorView['mode']) => modeLabel(m, t),
    },
    {
      title: t('Statut'),
      dataIndex: 'status',
      render: (s, r) => (
        <Space direction="vertical" size={spacing.xs}>
          <ConnectorStatusTag status={s} />
          {watch.isSyncing(r.gedSourceConnectorId) && <SyncInProgressMark />}
          {watch.isInterrupted(r.gedSourceConnectorId) && (
            <span role="status" data-testid="sync-watch-interrupted">
              <StateMark tone="warning">{t(SYNC_WATCH_INTERRUPTED_TEXT)}</StateMark>{' '}
              <Button
                type="link"
                style={{ padding: 0 }}
                onClick={() => watch.resume(r.gedSourceConnectorId)}
              >
                {t('Réessayer')}
              </Button>
            </span>
          )}
        </Space>
      ),
    },
    {
      title: t('Autorisation'),
      key: 'oauth',
      render: (_, r) => {
        const s = oauthStatus(r, typeInfo.get(r.connectorType));
        return s === 'not_applicable' ? dash : <OAuthStatusTag status={s} />;
      },
    },
    {
      title: t('Actif'),
      dataIndex: 'isActive',
      render: (a: boolean) =>
        a ? (
          <StateMark tone="success">{t('Oui')}</StateMark>
        ) : (
          <StateMark tone="neutral">{t('Non')}</StateMark>
        ),
    },
    {
      title: t('Dernière synchro réussie'),
      dataIndex: 'lastSuccessAt',
      render: (v: string | null) => (v ? formatDateTime(v, locale) : dash),
    },
    {
      title: t('Dernière erreur'),
      dataIndex: 'lastError',
      render: (v: string | null) =>
        v ? (
          <Tooltip title={v}>
            <Typography.Text type="danger">{truncate(v, ERROR_PREVIEW)}</Typography.Text>
          </Tooltip>
        ) : (
          dash
        ),
    },
    {
      title: t('Actions'),
      key: 'actions',
      // Toujours visible : les autres colonnes défilent dessous (filet, pas d'ombre : globals.css).
      // `right` = fin de ligne : AntD l'inverse lui-même en écriture de droite à gauche.
      fixed: narrow ? undefined : 'right',
      render: (_, r) => (
        <ConnectorRowActions
          connector={r}
          typeInfo={typeInfo.get(r.connectorType)}
          busy={busy}
          syncing={watch.isSyncing(r.gedSourceConnectorId)}
          onTest={() => void test(r)}
          onSync={() => void sync(r)}
          onToggle={() => toggle(r)}
          onEdit={() => openForm(r)}
          onOpen={() => router.push(`/connecteurs/${r.gedSourceConnectorId}`)}
        />
      ),
    },
  ];

  const newButton = (primary: boolean) => (
    <Button
      type={primary ? 'primary' : 'default'}
      icon={<Add size={iconDefaults.size} />}
      onClick={() => openForm()}
    >
      {t('Nouveau connecteur')}
    </Button>
  );

  return (
    <div>
      <PageHeader title={t('Connecteurs')} actions={forbidden ? undefined : newButton(true)} />

      {forbidden ? (
        <ForbiddenState />
      ) : (
        <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
          {loading && rows.length === 0 ? (
            <TableSkeleton rows={4} columns={9} />
          ) : loadFailed && rows.length === 0 ? (
            <LoadFailure title={t('Les connecteurs n’ont pas pu être chargés')} onRetry={load} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon="download"
              title={t('Aucun connecteur')}
              action={
                <Space direction="vertical" size={spacing.md} align="center">
                  <Typography.Text type="secondary">
                    {t(
                      'Branchez une source (dossier partagé, messagerie…) pour importer ou indexer ses documents dans DocuPro.',
                    )}
                  </Typography.Text>
                  {newButton(false)}
                </Space>
              }
            />
          ) : (
            <>
              {loadFailed && <LoadFailure variant="inline" onRetry={load} />}
              <Table<GedConnectorView>
                rowKey="gedSourceConnectorId"
                loading={loading}
                columns={columns}
                dataSource={rows}
                scroll={{ x: 'max-content' }}
                pagination={{ pageSize: 20, hideOnSinglePage: true }}
              />
            </>
          )}
        </Card>
      )}

      <ConnectorFormModal
        open={formOpen}
        types={types}
        connector={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          void load();
        }}
      />
    </div>
  );
}

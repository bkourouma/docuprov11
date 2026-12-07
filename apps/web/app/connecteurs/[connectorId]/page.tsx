'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Alert, Button, Card, Descriptions, Space, Tabs, Typography } from 'antd';
import { PageHeader } from '../../components/PageHeader';
import { LinkButton } from '../../components/LinkButton';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { StateMark } from '../../components/StateMark';
import { DetailSkeleton } from '../../components/skeletons';
import { ApiError } from '../../lib/api';
import { icons, iconDefaults } from '../../theme/icons';
import { space as spacing } from '../../theme/tokens';
import {
  GED_SOURCE_MODE_LABELS,
  connecteursApi,
  displayConfig,
  formatDateTime,
  isForbiddenError,
  type ConnectorTestResult,
  type GedConnectorTypeInfo,
  type GedConnectorView,
} from '../../lib/connecteurs';
import { ConnectorFormModal } from '../_components/ConnectorFormModal';
import { ConnectorStatusTag, SyncInProgressMark } from '../_components/ConnectorBadges';
import { ConnectorItemsTab } from '../_components/ConnectorItemsTab';
import { ConnectorRunsTab } from '../_components/ConnectorRunsTab';
import { ForbiddenState } from '../_components/ForbiddenState';
import { OAuthAuthorizeButton, OAuthSummary } from '../_components/OAuthAuthorization';
import { WhatsappPanel } from '../_components/WhatsappPanel';
import { isWhatsappType } from '../_components/whatsapp-config';
import { buildItemsSearch, parseItemsUrl } from '../_components/items-query';
import { useConnectorActions } from '../_components/useConnectorActions';
import { useDocuproGroups, type GroupOptions } from '../_components/useDocuproGroups';
import { useSyncWatch } from '../_components/useSyncWatch';
import { SYNC_WATCH_INTERRUPTED_TEXT } from '../_components/sync-watch';

const dash = <Typography.Text type="secondary">—</Typography.Text>;
/** Une date ou un mot d'état ne se coupe jamais en fin de ligne. */
const nowrap = (v: ReactNode) => <span style={{ whiteSpace: 'nowrap' }}>{v}</span>;
/** Valeur de `?onglet=` pour l'onglet des éléments (l'onglet par défaut n'est pas écrit). */
const ITEMS_TAB_URL = 'elements';

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Groupe DocuPro par son nom ; si la liste n'a pas pu se charger, « groupe n° N ». */
function groupText(groups: GroupOptions, id: unknown): string {
  const n = Number(id);
  const name = groups.options.find((o) => o.value === n)?.label;
  return name ?? `groupe n° ${String(id)}`;
}

/** Droits d'origine configurés (clé `rights` de la config) : correspondances et groupes de repli. */
function RightsSummary({
  config,
  groups,
}: {
  config: Record<string, unknown> | null;
  groups: GroupOptions;
}) {
  const rights = isRecord(config?.rights) ? config.rights : {};
  const map = isRecord(rights.principalMap) ? Object.entries(rights.principalMap) : [];
  const fallback = Array.isArray(rights.fallbackUserGroupIds) ? rights.fallbackUserGroupIds : [];
  return (
    <Space direction="vertical" size={spacing.xs}>
      <Typography.Text>
        Groupes de repli :{' '}
        {fallback.length > 0 ? fallback.map((id) => groupText(groups, id)).join(', ') : 'aucun'}
      </Typography.Text>
      {map.length === 0 ? (
        <Typography.Text type="secondary">
          Aucune correspondance d’adresse ou de compte de la source.
        </Typography.Text>
      ) : (
        <>
          <Typography.Text type="secondary">
            Adresse ou compte de la source → groupe DocuPro
          </Typography.Text>
          {map.map(([principal, group]) => (
            <Typography.Text key={principal}>
              {principal} → {groupText(groups, group)}
            </Typography.Text>
          ))}
        </>
      )}
    </Space>
  );
}

/**
 * Docu-GED lot 2a — détail d'un connecteur : fiche, historique des passes, éléments et provenance.
 * Réservé aux administrateurs (refus 403 de l'API -> état dédié).
 */
export default function ConnecteurDetailPage() {
  const router = useRouter();
  const params = useParams<{ connectorId: string }>();
  const id = Number(params.connectorId);
  const validId = Number.isSafeInteger(id) && id > 0;

  const [connector, setConnector] = useState<GedConnectorView | null>(null);
  const [types, setTypes] = useState<GedConnectorTypeInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [forbidden, setForbidden] = useState(false);
  const [notFound, setNotFound] = useState(!validId);
  // Échec de lecture (ni 403 ni 404) : jamais présenté comme « introuvable ».
  const [loadFailed, setLoadFailed] = useState(false);
  const [testResult, setTestResult] = useState<ConnectorTestResult | null>(null);
  const [editing, setEditing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  // Onglet initial relu dans l'URL après le montage (pas dans l'initialiseur : écart d'hydratation).
  // Le chargement de la fiche part dans son propre effet, sans attendre celui-ci.
  const [tab, setTab] = useState<string>('runs');
  useEffect(() => {
    if (parseItemsUrl(window.location.search).tab === ITEMS_TAB_URL) setTab('items');
  }, []);
  const groups = useDocuproGroups();

  const load = useCallback(async () => {
    if (!validId) return;
    setLoading(true);
    try {
      const [c, t] = await Promise.all([connecteursApi.get(id), connecteursApi.types()]);
      setConnector(c);
      setTypes(t);
      setForbidden(false);
      setNotFound(false);
      setLoadFailed(false);
    } catch (e) {
      if (isForbiddenError(e)) setForbidden(true);
      else if (e instanceof ApiError && e.status === 404) setNotFound(true);
      else setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [id, validId]);

  useEffect(() => {
    void load();
  }, [load]);

  const reload = useCallback(async () => {
    await load();
    setRefreshKey((k) => k + 1);
  }, [load]);

  // Suivi de la synchronisation (pas de passes pour WhatsApp : événements poussés par le webhook).
  const watchedIds = useMemo(
    () =>
      connector && !isWhatsappType(connector.connectorType) ? [connector.gedSourceConnectorId] : [],
    [connector],
  );
  const connectorLabel = connector?.label;
  const watch = useSyncWatch(watchedIds, {
    labelOf: () => connectorLabel ?? 'ce connecteur',
    onFinished: reload,
  });
  const { busy, test, sync, toggle } = useConnectorActions(reload, watch);

  const onTabChange = (key: string) => {
    setTab(key);
    const next = buildItemsSearch(window.location.search, {
      tab: key === 'items' ? ITEMS_TAB_URL : undefined,
    });
    router.replace(`${window.location.pathname}${next ? `?${next}` : ''}`, { scroll: false });
  };

  const Check = icons.check;
  const Sync = icons.refresh;
  const Edit = icons.edit;
  const Back = icons.arrowLeft;

  const crumbs = [
    { label: 'Connecteurs', href: '/connecteurs' },
    { label: connector?.label ?? 'Détail' },
  ];

  if (forbidden) {
    return (
      <div>
        <PageHeader title="Connecteur" breadcrumb={crumbs} />
        <ForbiddenState />
      </div>
    );
  }

  if (notFound) {
    return (
      <div>
        <PageHeader title="Connecteur" breadcrumb={crumbs} />
        <Card>
          <EmptyState
            icon="search"
            title="Ce connecteur est introuvable."
            action={
              <LinkButton icon={<Back size={iconDefaults.size} />} href="/connecteurs">
                Retour aux connecteurs
              </LinkButton>
            }
          />
        </Card>
      </div>
    );
  }

  if (!connector && loadFailed) {
    return (
      <div>
        <PageHeader title="Connecteur" breadcrumb={crumbs} />
        <Card>
          <LoadFailure title="Le connecteur n’a pas pu être chargé" onRetry={load} />
        </Card>
      </div>
    );
  }

  if (!connector) {
    return (
      <div aria-busy={loading}>
        <PageHeader title="Connecteur" breadcrumb={crumbs} />
        <DetailSkeleton />
      </div>
    );
  }

  const typeInfo = types.find((t) => t.type === connector.connectorType);
  const cid = connector.gedSourceConnectorId;
  // Connecteur WhatsApp : événements poussés par le webhook, pas de synchronisation ; la config
  // (numéros d'expéditeurs) n'est jamais listée brute, elle passe par le panneau dédié (numéros masqués).
  const isWa = isWhatsappType(connector.connectorType);
  const syncing = !isWa && watch.isSyncing(cid);
  const interrupted = !isWa && watch.isInterrupted(cid);
  // Clés de configuration brutes -> libellé du descripteur du type (celui du formulaire), sinon la clé.
  const config = (isWa ? [] : displayConfig(connector.config)).map((c) => ({
    ...c,
    label: typeInfo?.configFields?.find((f) => f.name === c.key)?.label ?? c.key,
  }));

  return (
    <div>
      <PageHeader title={connector.label} breadcrumb={crumbs} />

      {/* Les cinq actions passent sous le titre (et à la ligne si la place manque) : à côté, elles
          le coupaient sur deux lignes. */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: spacing.sm,
          marginBottom: spacing.lg,
        }}
      >
        {syncing && (
          <span role="status">
            <SyncInProgressMark />
          </span>
        )}
        {interrupted && (
          <span role="status" data-testid="sync-watch-interrupted">
            <StateMark tone="warning">{SYNC_WATCH_INTERRUPTED_TEXT}</StateMark>{' '}
            <Button type="link" onClick={() => watch.resume(cid)}>
              Réessayer
            </Button>
          </span>
        )}
        {typeInfo?.oauth && <OAuthAuthorizeButton connector={connector} typeInfo={typeInfo} />}
        <Button
          icon={<Check size={iconDefaults.size} />}
          loading={busy === `test:${cid}`}
          onClick={async () => {
            // Le résultat est affiché par le bandeau ci-dessous : pas de second message.
            const r = await test(connector, { toast: false });
            if (r) setTestResult(r);
          }}
        >
          Tester
        </Button>
        <Button loading={busy === `toggle:${cid}`} onClick={() => toggle(connector)}>
          {connector.isActive ? 'Désactiver' : 'Activer'}
        </Button>
        {/* Une seule action primaire : « Synchroniser » est le geste métier ; sans lui
            (WhatsApp), « Modifier » reste l'action principale de l'écran. */}
        <Button
          type={isWa ? 'primary' : 'default'}
          icon={<Edit size={iconDefaults.size} />}
          onClick={() => setEditing(true)}
        >
          Modifier
        </Button>
        {!isWa && (
          <Button
            type="primary"
            icon={<Sync size={iconDefaults.size} />}
            loading={busy === `sync:${cid}` || syncing}
            disabled={!connector.isActive}
            onClick={() => void sync(connector)}
          >
            Synchroniser maintenant
          </Button>
        )}
      </div>

      {loadFailed && <LoadFailure variant="inline" onRetry={load} />}

      {testResult && (
        <Alert
          style={{ marginBottom: spacing.lg }}
          type={testResult.ok ? 'success' : 'error'}
          showIcon
          closable
          onClose={() => setTestResult(null)}
          message={testResult.ok ? 'Test de connexion réussi' : 'Test de connexion échoué'}
          description={testResult.message}
        />
      )}

      <Card style={{ marginBottom: spacing.lg }}>
        <Descriptions
          column={{ xs: 1, sm: 1, md: 1, lg: 1, xl: 1, xxl: 2 }}
          size="small"
          bordered
          items={[
            {
              key: 'type',
              label: 'Type de source',
              children: typeInfo?.label ?? connector.connectorType,
            },
            { key: 'mode', label: 'Mode', children: GED_SOURCE_MODE_LABELS[connector.mode] },
            {
              key: 'status',
              label: 'Statut',
              children: <ConnectorStatusTag status={connector.status} />,
            },
            {
              key: 'active',
              label: 'Actif',
              children: connector.isActive ? (
                <StateMark tone="success">Oui</StateMark>
              ) : (
                <StateMark tone="neutral">Non</StateMark>
              ),
            },
            ...(isWa
              ? []
              : [
                  {
                    key: 'interval',
                    label: 'Synchronisation',
                    children: connector.syncIntervalMinutes
                      ? `Toutes les ${connector.syncIntervalMinutes} minutes`
                      : 'Manuelle',
                  },
                ]),
            {
              key: 'dossier',
              label: 'Dossier de destination',
              // Aucun libellé de dossier n'est fourni par l'API du connecteur : numéro précédé du mot.
              children: connector.targetDossierId ? `Dossier n° ${connector.targetDossierId}` : dash,
            },
            ...(isWa
              ? []
              : [
                  {
                    key: 'last',
                    label: 'Dernière passe',
                    children: nowrap(formatDateTime(connector.lastSyncAt) || dash),
                  },
                  {
                    key: 'ok',
                    label: 'Dernière réussite',
                    children: nowrap(formatDateTime(connector.lastSuccessAt) || dash),
                  },
                ]),
            ...(typeInfo?.oauth
              ? [
                  {
                    key: 'oauth',
                    label: 'Autorisation',
                    span: 'filled' as const,
                    children: <OAuthSummary connector={connector} typeInfo={typeInfo} />,
                  },
                ]
              : []),
            {
              key: 'creds',
              label: 'Identifiants',
              children: nowrap(connector.hasCredentials ? 'Enregistrés' : 'Aucun'),
            },
            {
              key: 'credsExp',
              label: 'Expiration des identifiants',
              children: nowrap(formatDateTime(connector.credentialsExpiresAt) || dash),
            },
            ...config.map((c) => ({
              key: `cfg-${c.key}`,
              label: c.label,
              children: c.value || dash,
            })),
            ...(isWa
              ? []
              : [
                  {
                    key: 'rights',
                    label: 'Droits d’origine',
                    span: 'filled' as const,
                    children: <RightsSummary config={connector.config} groups={groups} />,
                  },
                ]),
            {
              key: 'created',
              label: 'Créé le',
              children: nowrap(formatDateTime(connector.createdAt)),
            },
            {
              key: 'updated',
              label: 'Modifié le',
              children: nowrap(formatDateTime(connector.updatedAt)),
            },
          ]}
        />
        {!isWa && connector.lastError && (
          <Alert
            style={{ marginTop: spacing.lg }}
            type="error"
            showIcon
            message="Dernière erreur"
            description={connector.lastError}
          />
        )}
      </Card>

      {isWa && <WhatsappPanel connector={connector} />}

      {/* Carte bord à bord : les tableaux des onglets touchent les bords ; la barre d'onglets, les
          filtres et les états gardent 16 px × 24 px de gouttière (posée dans les onglets). */}
      <Card styles={{ body: { padding: 0 } }}>
        {isWa ? (
          <Tabs
            defaultActiveKey="items"
            tabBarStyle={{ paddingInline: spacing.xl, marginBottom: 0 }}
            items={[
              {
                key: 'items',
                label: 'Messages reçus',
                children: (
                  <ConnectorItemsTab connectorId={cid} refreshKey={refreshKey} variant="messages" />
                ),
              },
            ]}
          />
        ) : (
          <Tabs
            activeKey={tab}
            onChange={onTabChange}
            tabBarStyle={{ paddingInline: spacing.xl, marginBottom: 0 }}
            items={[
              {
                key: 'runs',
                label: 'Synchronisations',
                children: <ConnectorRunsTab connectorId={cid} refreshKey={refreshKey} />,
              },
              {
                key: 'items',
                label: 'Éléments et provenance',
                children: <ConnectorItemsTab connectorId={cid} refreshKey={refreshKey} />,
              },
            ]}
          />
        )}
      </Card>

      <ConnectorFormModal
        open={editing}
        types={types}
        connector={connector}
        onClose={() => setEditing(false)}
        onSaved={() => {
          setEditing(false);
          void reload();
        }}
      />
    </div>
  );
}

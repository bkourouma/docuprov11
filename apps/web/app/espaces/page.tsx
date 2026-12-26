'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button, Card, Grid, Input, Select, Space, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { AccessDenied } from '../components/AccessDenied';
import { LoadFailure } from '../components/LoadFailure';
import { isForbiddenError } from '../components/query-state-logic';
import { TableSkeleton } from '../components/skeletons';
import { AccessTag, PublicationTag, SpaceKindTag } from '../components/espaces/SpaceBadges';
import { DocumentCount } from '../components/espaces/SpaceCount';
import { SpaceFormModal } from '../components/espaces/SpaceFormModal';
import { spacesListView } from '../components/espaces/list-view';
import { icons, iconDefaults } from '../theme/icons';
import { space as spacing } from '../theme/tokens';
import { parseSpaceFilters } from '../lib/espaces-logic';
import { writeFiltersToUrl } from './_lib/filters-url';
import {
  EDITABLE_KINDS,
  GED_SPACE_KIND_LABELS,
  espacesApi,
  type GedSpaceKind,
  type GedSpaceSummary,
} from '../lib/espaces';
import { useT } from '../i18n/LocaleProvider';

/** Largeurs de champs, dérivées de l'échelle d'espacement plutôt que de littéraux. */
const SHORT_FIELD = spacing.xxxl * 4;
const MID_FIELD = spacing.xxxl * 5;
const LONG_FIELD = spacing.xxxl * 8;

const dash = <Typography.Text type="secondary">—</Typography.Text>;

/**
 * Docu-GED lot 4a — liste des espaces visibles par l'acteur.
 *
 * La visibilité est décidée par l'API (propriétaire, membre, ou publication) : la page affiche
 * ce qu'elle reçoit, sans filtrer de droits côté client. Recherche et filtre de type sont
 * locaux : la liste d'un acteur reste courte.
 */
export default function EspacesPage() {
  const { t, dir } = useT();
  const router = useRouter();
  const [rows, setRows] = useState<GedSpaceSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<GedSpaceKind | undefined>();
  const [creating, setCreating] = useState(false);

  const [loadError, setLoadError] = useState<unknown>(null);
  const loadFailed = loadError !== null;
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await espacesApi.list());
      setLoadError(null);
    } catch (e) {
      setLoadError(e ?? new Error('Chargement impossible'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  // Recherche et type conservés dans l'URL : retrouvés au retour d'une fiche. Lus dans un effet
  // (`window.location.search`) pour ne pas exiger de frontière Suspense. Écriture immédiate, sans
  // navigation du routeur : une écriture différée annulerait un clic sur un espace juste après la saisie.
  const [filtersReady, setFiltersReady] = useState(false);
  useEffect(() => {
    const f = parseSpaceFilters(window.location.search);
    setQ(f.q);
    setKind(f.kind as GedSpaceKind | undefined);
    setFiltersReady(true);
  }, []);
  useEffect(() => {
    if (filtersReady) writeFiltersToUrl(window, { q, kind });
  }, [filtersReady, q, kind]);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return rows.filter(
      (r) =>
        (kind === undefined || r.kind === kind) &&
        (!needle ||
          r.label.toLowerCase().includes(needle) ||
          (r.description ?? '').toLowerCase().includes(needle)),
    );
  }, [rows, q, kind]);

  const Add = icons.add;
  const view = spacesListView({ loading, rowCount: rows.length, failed: loadFailed });
  // `screens.sm` est indéfini avant la mesure : disposition large par défaut.
  const compact = Grid.useBreakpoint().sm === false;

  const columns: TableColumnsType<GedSpaceSummary> = [
    {
      title: t('Espace'),
      dataIndex: 'label',
      render: (v: string, r) => (
        <Space direction="vertical" size={0}>
          <Link href={`/espaces/${r.gedSpaceId}`}>{v}</Link>
          {r.description && (
            // Sous 576 px, la description se tronque plus court : sa largeur minimale ne doit pas
            // pousser le tableau hors de sa carte.
            <Typography.Text type="secondary" ellipsis style={{ maxWidth: compact ? '40vw' : LONG_FIELD }}>
              {r.description}
            </Typography.Text>
          )}
        </Space>
      ),
    },
    { title: t('Type'), dataIndex: 'kind', render: (k: GedSpaceKind) => <SpaceKindTag kind={k} /> },
    // Sous 576 px, seules « Espace » et « Type » restent (elles identifient et qualifient la ligne) : le
    // reste est dans la fiche, et rien ne dépasse à droite sans indice.
    { title: t('Propriétaire'), dataIndex: 'ownerName', responsive: ['sm'], render: (v: string | null) => v ?? dash },
    {
      title: t('Documents'),
      dataIndex: 'documentCount',
      responsive: ['sm'],
      align: dir === 'rtl' ? 'left' : 'right',
      render: (v: number | null) => <DocumentCount value={v} />,
    },
    { title: t('Membres'), dataIndex: 'memberCount', align: dir === 'rtl' ? 'left' : 'right', responsive: ['sm'] },
    {
      title: t('Publication'),
      dataIndex: 'publicationSlug',
      responsive: ['sm'],
      render: (s: string | null) => <PublicationTag slug={s} />,
    },
    { title: t('Mon droit'), dataIndex: 'myAccess', responsive: ['sm'], render: (a) => <AccessTag access={a} /> },
  ];

  return (
    <div>
      <PageHeader
        title={t('Espaces')}
        actions={
          // Pas d'invitation à créer quand la liste n'a pas pu être lue (refus, panne).
          view === 'error' ? undefined : (
            <Button type="primary" icon={<Add size={iconDefaults.size} />} onClick={() => setCreating(true)}>
              {t('Nouvel espace')}
            </Button>
          )
        }
      />

      <Card className="da-flush-card" styles={{ body: { padding: 0 } }}>
        {view === 'loading' ? (
          <TableSkeleton rows={5} columns={7} />
        ) : view === 'error' ? (
          isForbiddenError(loadError) ? (
            <AccessDenied title={t('Vous n’avez pas accès à la liste des espaces.')} />
          ) : (
            <LoadFailure title={t('Les espaces n’ont pas pu être chargés')} onRetry={load} />
          )
        ) : view === 'empty' ? (
          <EmptyState
            icon="dossier"
            title={t('Aucun espace')}
            action={
              <Space direction="vertical" size={spacing.sm}>
                <Typography.Text type="secondary">
                  {t('Un espace regroupe des documents pour les partager.')}
                </Typography.Text>
                <Button icon={<Add size={iconDefaults.size} />} onClick={() => setCreating(true)}>
                  {t('Nouvel espace')}
                </Button>
              </Space>
            }
          />
        ) : (
          <>
            {loadFailed && <LoadFailure variant="inline" onRetry={load} />}
            <div style={{ display: 'flex', gap: spacing.md, flexWrap: 'wrap' }}>
              <Input.Search
                allowClear
                placeholder={t('Rechercher un espace')}
                aria-label={t('Rechercher un espace')}
                style={{ flex: `1 1 ${MID_FIELD}px`, maxWidth: `min(${LONG_FIELD}px, 100%)` }}
                value={q}
                onChange={(e) => setQ(e.target.value)}
              />
              <Select<GedSpaceKind>
                allowClear
                placeholder={t('Tous les types')}
                aria-label={t('Filtrer par type')}
                style={{ flex: `0 1 ${MID_FIELD}px`, minWidth: SHORT_FIELD }}
                value={kind}
                onChange={(v) => setKind(v)}
                options={[...EDITABLE_KINDS, 3 as const].map((k) => ({
                  value: k,
                  label: t(GED_SPACE_KIND_LABELS[k]),
                }))}
              />
            </div>
            <Table<GedSpaceSummary>
              rowKey="gedSpaceId"
              loading={loading}
              columns={columns}
              dataSource={filtered}
              scroll={compact ? undefined : { x: 'max-content' }}
              pagination={{ pageSize: 20, hideOnSinglePage: true }}
              locale={{
                emptyText: (
                  <EmptyState compact icon="search" title={t('Aucun espace ne correspond à ce filtre.')} />
                ),
              }}
            />
          </>
        )}
      </Card>

      <SpaceFormModal
        open={creating}
        onClose={() => setCreating(false)}
        onSaved={(s) => {
          setCreating(false);
          router.push(`/espaces/${s.gedSpaceId}`);
        }}
      />
    </div>
  );
}

'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Card, Descriptions } from 'antd';
import { PageHeader } from '../../../components/PageHeader';
import { LinkButton } from '../../../components/LinkButton';
import { EmptyState } from '../../../components/EmptyState';
import { AccessDenied } from '../../../components/AccessDenied';
import { LoadFailure } from '../../../components/LoadFailure';
import { DetailSkeleton } from '../../../components/skeletons';
import { SpaceKindTag } from '../../../components/espaces/SpaceBadges';
import { SpaceDocumentsTable } from '../../../components/espaces/SpaceDocumentsTable';
import { ApiError } from '../../../lib/api';
import { isValidSlug } from '../../../lib/espaces-logic';
import { goBackOr } from '../../../lib/back-navigation';
import { isModifiedClick, type LinkClickEvent } from '../../_lib/modified-click';
import { useT } from '../../../i18n/LocaleProvider';
import { space as spacing } from '../../../theme/tokens';
import { espacesApi, type GedSpaceDocumentRow, type GedSpaceSummary } from '../../../lib/espaces';

/**
 * Docu-GED lot 4a — lecture seule d'un espace publié.
 *
 * Volontairement dépourvue de toute action : pas de `actions` dans le PageHeader, aucun bouton
 * d'écran, et le tableau est rendu sans `onDetach`. Les documents que la confidentialité exclut
 * du public sont filtrés par l'API, jamais côté client.
 */
export default function EspacePubliePage() {
  const { t, format } = useT();
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const [space, setSpace] = useState<GedSpaceSummary | null>(null);
  const [documents, setDocuments] = useState<GedSpaceDocumentRow[]>([]);
  /** Slug vide ou hors de la règle du serveur : pas d'appel API, message clair, pas de squelette. */
  const invalidSlug = !isValidSlug(slug ?? '');
  const [loading, setLoading] = useState(!invalidSlug);
  /** Échec de lecture de l'espace (404, 403 ou panne) : mémorisé, jamais confondu avec « vide ». */
  const [loadError, setLoadError] = useState<unknown>(null);
  /** Échec de lecture des seuls documents : l'espace reste affiché. */
  const [docsFailed, setDocsFailed] = useState(false);

  const loadDocuments = useCallback(async (spaceId: number) => {
    try {
      setDocuments(await espacesApi.listDocuments(spaceId));
      setDocsFailed(false);
    } catch {
      setDocsFailed(true);
    }
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const s = await espacesApi.getPublished(slug);
      setSpace(s);
      setLoadError(null);
      await loadDocuments(s.gedSpaceId);
    } catch (e) {
      setLoadError(e ?? new Error('Chargement impossible'));
    } finally {
      setLoading(false);
    }
  }, [slug, loadDocuments]);

  useEffect(() => {
    if (!invalidSlug) void load();
  }, [invalidSlug, load]);

  const crumb = [{ label: t('Espaces'), href: '/espaces' }];

  /** Retour : la page précédente de l'application quand elle existe, sinon la liste des espaces. */
  const back = (e: LinkClickEvent) => {
    if (isModifiedClick(e)) return; // Ctrl / Cmd / Maj + clic : le navigateur ouvre le lien à sa façon.
    e.preventDefault();
    goBackOr(router, '/espaces');
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t('Espace publié')} breadcrumb={crumb} />
        <DetailSkeleton />
      </div>
    );
  }
  if (!space) {
    const notFound = invalidSlug || (loadError instanceof ApiError && loadError.status === 404);
    const forbidden = loadError instanceof ApiError && loadError.status === 403;
    return (
      <div>
        <PageHeader title={t('Espace publié')} breadcrumb={crumb} />
        <Card>
          {notFound || forbidden ? (
            forbidden ? (
              <AccessDenied title={t('Vous n’avez pas accès à cet espace publié.')} />
            ) : (
              <EmptyState
                icon="alert"
                title={
                  invalidSlug
                    ? t('L’adresse de l’espace publié est invalide.')
                    : t('Cet espace n’existe pas ou n’est plus publié.')
                }
                action={
                  <LinkButton href="/espaces" onClick={back}>
                    {t('Retour aux espaces')}
                  </LinkButton>
                }
              />
            )
          ) : (
            <LoadFailure title={t('L’espace publié n’a pas pu être chargé')} onRetry={load} />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={space.label}
        breadcrumb={[...crumb, { label: space.label }]}
      />
      <Card style={{ marginBottom: spacing.lg }}>
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 2, lg: 3 }}
          items={[
            { key: 'kind', label: t('Type'), children: <SpaceKindTag kind={space.kind} /> },
            { key: 'owner', label: t('Propriétaire'), children: space.ownerName ?? '—' },
            {
              key: 'at',
              label: t('Publié le'),
              children: space.publishedAt ? format.date(space.publishedAt) : '—',
            },
            ...(space.description
              ? [
                  {
                    key: 'desc',
                    label: t('Description'),
                    span: 'filled' as const,
                    children: space.description,
                  },
                ]
              : []),
          ]}
        />
      </Card>
      <Card title={t('Documents')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
        {docsFailed ? (
          <LoadFailure
            title={t('Les documents n’ont pas pu être chargés')}
            onRetry={() => loadDocuments(space.gedSpaceId)}
          />
        ) : documents.length === 0 ? (
          <EmptyState compact icon="document" title={t('Aucun document visible')} />
        ) : (
          <SpaceDocumentsTable rows={documents} />
        )}
      </Card>
    </div>
  );
}

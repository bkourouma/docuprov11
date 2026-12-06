'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Button, Card, Descriptions } from 'antd';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import { AccessDenied } from '../../../components/AccessDenied';
import { LoadFailure } from '../../../components/LoadFailure';
import { DetailSkeleton } from '../../../components/skeletons';
import { SpaceKindTag } from '../../../components/espaces/SpaceBadges';
import { SpaceDocumentsTable } from '../../../components/espaces/SpaceDocumentsTable';
import { ApiError } from '../../../lib/api';
import { isValidSlug } from '../../../lib/espaces-logic';
import { goBackOr } from '../../../lib/back-navigation';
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

  const crumb = [{ label: 'Espaces', href: '/espaces' }];

  /** Retour : la page précédente de l'application quand elle existe, sinon la liste des espaces. */
  const back = (e: { preventDefault: () => void }) => {
    e.preventDefault();
    goBackOr(router, '/espaces');
  };

  if (loading) {
    return (
      <div>
        <PageHeader title="Espace publié" icon="dossier" breadcrumb={crumb} />
        <DetailSkeleton />
      </div>
    );
  }
  if (!space) {
    const notFound = invalidSlug || (loadError instanceof ApiError && loadError.status === 404);
    const forbidden = loadError instanceof ApiError && loadError.status === 403;
    return (
      <div>
        <PageHeader title="Espace publié" icon="dossier" breadcrumb={crumb} />
        <Card>
          {notFound || forbidden ? (
            forbidden ? (
              <AccessDenied title="Vous n’avez pas accès à cet espace publié." />
            ) : (
              <EmptyState
                icon="alert"
                title={
                  invalidSlug
                    ? 'L’adresse de l’espace publié est invalide.'
                    : 'Cet espace n’existe pas ou n’est plus publié.'
                }
                action={
                  <Button href="/espaces" onClick={back}>
                    Retour aux espaces
                  </Button>
                }
              />
            )
          ) : (
            <LoadFailure title="L’espace publié n’a pas pu être chargé" onRetry={load} />
          )}
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={space.label}
        icon="dossier"
        breadcrumb={[...crumb, { label: space.label }]}
      />
      <Card style={{ marginBottom: spacing.lg }}>
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 2, lg: 3 }}
          items={[
            { key: 'kind', label: 'Type', children: <SpaceKindTag kind={space.kind} /> },
            { key: 'owner', label: 'Propriétaire', children: space.ownerName ?? '—' },
            {
              key: 'at',
              label: 'Publié le',
              children: space.publishedAt
                ? new Date(space.publishedAt).toLocaleDateString('fr-FR')
                : '—',
            },
            ...(space.description
              ? [
                  {
                    key: 'desc',
                    label: 'Description',
                    span: 'filled' as const,
                    children: space.description,
                  },
                ]
              : []),
          ]}
        />
      </Card>
      <Card title="Documents" className="da-flush-card" styles={{ body: { padding: 0 } }}>
        {docsFailed ? (
          <LoadFailure
            title="Les documents n’ont pas pu être chargés"
            onRetry={() => loadDocuments(space.gedSpaceId)}
          />
        ) : documents.length === 0 ? (
          <EmptyState compact icon="document" title="Aucun document visible" />
        ) : (
          <SpaceDocumentsTable rows={documents} />
        )}
      </Card>
    </div>
  );
}

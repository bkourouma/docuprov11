'use client';

import { useCallback, useEffect, useState } from 'react';
import { Button, Popconfirm, Timeline, Typography } from 'antd';
import {
  GED_VERSION_CHANGE_KIND_LABELS,
  GedVersionChangeKind,
  type GedDocumentVersionRow,
} from '@archivage/types';
import { useT } from '../../i18n/LocaleProvider';
import type { TFunction } from '../../i18n/types';
import { ApiError, errorMessage } from '../../lib/api';
import { docVersionsApi } from '../../lib/doc-versions';
import { editeurApi } from '../../lib/editeur';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { StateTag, TabSkeleton } from '../documents/shared';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';

const { Text } = Typography;

/** Libellé (traduit) du type de modification d'une version ; le libellé du contrat sinon. */
function changeKindLabel(kind: GedDocumentVersionRow['changeKind'], t: TFunction): string {
  switch (kind) {
    case GedVersionChangeKind.Creation:
      return t('Création');
    case GedVersionChangeKind.Modification:
      return t('Modification');
    case GedVersionChangeKind.SynchroSource:
      return t('Synchro depuis la source');
    case GedVersionChangeKind.Restauration:
      return t('Restauration');
    case GedVersionChangeKind.ModificationIa:
      return t('Modification par l’IA');
    default:
      return GED_VERSION_CHANGE_KIND_LABELS[kind] ?? String(kind);
  }
}

/**
 * Historique des versions d'un document texte. « Restaurer » demande au serveur une NOUVELLE
 * version à partir de l'ancienne (l'historique n'est jamais réécrit) ; la salle collaborative est
 * alors réinitialisée (code 4410) et l'éditeur recharge seul son contenu.
 */
export function VersionHistoryPanel({
  documentId,
  canRestore,
  refreshKey,
  onRestored,
  onError,
}: {
  documentId: number;
  canRestore: boolean;
  /** Incrémenté par le parent (ex. après « Enregistrer une version ») pour recharger la liste. */
  refreshKey: number;
  onRestored: (restored: GedDocumentVersionRow) => void;
  onError: (message: string) => void;
}) {
  const { t, format } = useT();
  const [rows, setRows] = useState<GedDocumentVersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      setRows(await docVersionsApi.list(documentId));
    } catch (e) {
      setLoadError(
        e instanceof ApiError && e.status === 403
          ? t('Votre niveau d’accès ne permet pas de consulter l’historique de ce document.')
          : errorMessage(e, t('Le chargement de l’historique a échoué.'), t),
      );
    } finally {
      setLoading(false);
    }
  }, [documentId, t]);

  useEffect(() => {
    void load();
  }, [load, refreshKey]);

  const restore = async (r: GedDocumentVersionRow) => {
    setRestoringId(r.documentVersionId);
    try {
      const created = await editeurApi.restore(documentId, r.documentVersionId);
      onRestored(created);
      await load();
    } catch (e) {
      onError(errorMessage(e, t('Restauration impossible.'), t));
    } finally {
      setRestoringId(null);
    }
  };

  if (loading && rows.length === 0) return <TabSkeleton />;

  if (loadError) {
    return (
      <LoadFailure compact title={loadError} onRetry={load} />
    );
  }

  if (rows.length === 0) {
    return <EmptyState compact icon="document" title={t('Aucune version enregistrée')} />;
  }

  return (
    <Timeline
      items={rows.map((r) => ({
        key: r.documentVersionId,
        color: r.isCurrent ? 'var(--ant-color-primary)' : 'var(--ant-color-text-tertiary)',
        children: (
          <div style={{ display: 'flex', flexDirection: 'column', gap: space.xs }}>
            <div style={{ display: 'flex', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}>
              <Text strong style={{ fontSize: fontSize.base }}>
                {t('Version {numero}', { numero: r.versionNumber })}
              </Text>
              {r.isCurrent && <StateTag tone="brand">{t('Courante')}</StateTag>}
              <StateTag tone="neutral">
                {changeKindLabel(r.changeKind, t)}
              </StateTag>
            </div>
            <Text type="secondary" style={{ fontSize: fontSize.xs }}>
              {[
                format.dateTime(r.createdAt),
                r.createdByName,
                r.restoredFromVersionNumber != null
                  ? t('Restaurée depuis la v{numero}', { numero: r.restoredFromVersionNumber })
                  : null,
              ]
                .filter(Boolean)
                .join(' · ')}
            </Text>
            {r.changeSummary && <Text style={{ fontSize: fontSize.sm }}>{r.changeSummary}</Text>}
            {canRestore && !r.isCurrent && (
              <div>
                <Popconfirm
                  title={t('Restaurer la version {numero} ?', { numero: r.versionNumber })}
                  description={t(
                    'Le contenu actuel sera remplacé par celui de la version {numero} pour toutes les personnes connectées. Une nouvelle version est créée : l’historique est conservé.',
                    { numero: r.versionNumber },
                  )}
                  okText={t('Restaurer')}
                  cancelText={t('Annuler')}
                  onConfirm={() => restore(r)}
                >
                  <Button
                    icon={<icons.reset size={14} className="rtl:-scale-x-100" />}
                    loading={restoringId === r.documentVersionId}
                    aria-label={t('Restaurer la version {numero}', { numero: r.versionNumber })}
                  >
                    {t('Restaurer cette version')}
                  </Button>
                </Popconfirm>
              </div>
            )}
          </div>
        ),
      }))}
    />
  );
}

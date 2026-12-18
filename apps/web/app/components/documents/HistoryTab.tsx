'use client';

import { useCallback, useEffect, useState } from 'react';
import { Pagination, Timeline, Typography } from 'antd';
import { documentsApi, type DocumentHistoryRow } from '../../lib/archives';
import { useT } from '../../i18n/LocaleProvider';
import { EmptyState } from '../EmptyState';
import { LoadFailure } from '../LoadFailure';
import { TabSkeleton } from './shared';
import { icons } from '../../theme/icons';
import { fontSize, space } from '../../theme/tokens';

const { Text } = Typography;

/**
 * Onglet « Historique » : journal du document, modifications et consultations confondues.
 *
 * Les deux sources d'audit (`data_change_audit`, ancré sur `document:{id}`, et `navigation_audit`,
 * ancré sur l'URL) sont fusionnées côté serveur en une seule chronologie : l'utilisateur veut voir
 * ce qui s'est passé dans l'ordre, pas recouper deux listes.
 *
 * Pagination CÔTÉ CLIENT : le serveur renvoie la chronologie d'un coup, déjà bornée (200 entrées
 * par source). Découper la page ici évite un aller-retour par page pour un volume déjà en mémoire.
 */
export function HistoryTab({ documentId }: { documentId: number }) {
  const { t, tn, format } = useT();
  const [rows, setRows] = useState<DocumentHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  // Échec de lecture mémorisé : il ne doit jamais se lire « Aucun événement ».
  const [failed, setFailed] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const load = useCallback(async (isCancelled: () => boolean = () => false) => {
    setLoading(true);
    setFailed(false);
    try {
      const r = await documentsApi.history(documentId);
      if (isCancelled()) return;
      setRows(r);
      // Changer de document remet la chronologie à son début : rester page 4 sur un historique
      // qui n'en compte qu'une afficherait un onglet vide.
      setPage(1);
    } catch {
      if (!isCancelled()) setFailed(true);
    } finally {
      if (!isCancelled()) setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    let cancelled = false;
    void load(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, [load]);

  if (loading) {
    return <TabSkeleton rows={6} />;
  }

  if (failed) {
    return <LoadFailure compact title={t('L’historique n’a pas pu être chargé')} onRetry={() => load()} />;
  }

  if (rows.length === 0) {
    return <EmptyState compact icon="pending" title={t('Aucun événement')} />;
  }

  const visible = rows.slice((page - 1) * pageSize, page * pageSize);

  return (
    <>
      <Timeline
        items={visible.map((r) => ({
          key: r.key,
          // Pastille : une modification prend le primaire, une consultation s'efface sur une
          // teinte de texte tertiaire. Aucun texte n'y est posé, la variable de thème suffit.
          color:
            r.kind === 'change' ? 'var(--ant-color-primary)' : 'var(--ant-color-text-tertiary)',
          children: (
            <div>
              <div
                style={{ display: 'flex', gap: space.sm, alignItems: 'baseline', flexWrap: 'wrap' }}
              >
                <Text strong style={{ fontSize: fontSize.sm }}>
                  {r.action}
                </Text>
                {/* Nature de l'événement, pas un état : texte simple (ni étiquette ni pastille). */}
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  {r.kind === 'change' ? t('Modification') : t('Consultation')}
                </Text>
              </div>
              <div
                style={{ display: 'flex', gap: space.sm, alignItems: 'center', flexWrap: 'wrap' }}
              >
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  {format.dateTime(r.at)}
                </Text>
                {/* L'auteur porte son icône : c'est l'information que l'on cherche en premier
                    dans un journal, elle ne doit pas se lire comme la fin de la date. Les
                    lignes antérieures au 2026-09-08 n'en ont pas — on le dit plutôt que de
                    laisser un vide qui se confondrait avec « personne n'a rien fait ». */}
                <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                  <icons.users
                    size={13}
                    strokeWidth={1.75}
                    style={{ verticalAlign: '-2px', marginInlineEnd: 4 }}
                  />
                  {r.actor ?? t('Auteur non journalisé')}
                </Text>
              </div>
              {r.details && (
                <div>
                  <Text type="secondary" style={{ fontSize: fontSize.xs }}>
                    {r.details}
                  </Text>
                </div>
              )}
            </div>
          ),
        }))}
      />
      <Pagination
        align="end"
        size="small"
        current={page}
        pageSize={pageSize}
        total={rows.length}
        onChange={(p, s) => {
          setPage(p);
          setPageSize(s);
        }}
        showSizeChanger
        pageSizeOptions={[10, 20, 50]}
        // Un historique qui tient sur une page n'a pas besoin qu'on le dise : sur les documents
        // peu mouvementés (la majorité), la barre ne serait que du bruit sous la chronologie.
        hideOnSinglePage
        showTotal={(total) => tn(total, '{count} événement', '{count} événements')}
      />
    </>
  );
}

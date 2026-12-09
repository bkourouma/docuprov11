'use client';

import type { ReactNode } from 'react';
import { useT } from '../../i18n/LocaleProvider';
import { AccessDenied } from '../AccessDenied';
import { LoadFailure } from '../LoadFailure';
import { TableSkeleton } from '../skeletons';
import { resolveListBodyView } from './list-body-logic';

/**
 * Corps d’une liste paginée de Docu-Archives, dans une carte bord à bord (`da-flush-card` ou
 * `da-ref-card`) : squelette au premier chargement, échec de lecture dit comme tel avec
 * « Réessayer » (jamais un vide), refus d’accès (403) dit « accès refusé » (il remplace aussi une liste périmée), bandeau
 * d’actualisation manquée au-dessus d’une liste déjà affichée. `loaded` = au moins une lecture
 * a réussi.
 *
 * @example <ListBody loading={loading} loaded={loaded} failed={loadFailed} onRetry={load} columns={6}>…</ListBody>
 */
export function ListBody({
  loading,
  loaded,
  failed,
  accessDenied = false,
  onRetry,
  columns,
  failureTitle,
  children,
}: {
  loading: boolean;
  loaded: boolean;
  failed: boolean;
  /** La lecture a été refusée (403) : « accès refusé » à la place de l'échec, sans « Réessayer ». */
  accessDenied?: boolean;
  onRetry: () => void | Promise<void>;
  columns: number;
  /** Titre de l'échec ; absent : « La liste n’a pas pu être chargée ». Fourni, il est déjà traduit par l'appelant. */
  failureTitle?: string;
  children: ReactNode;
}) {
  const { t } = useT();
  const kind = resolveListBodyView({ loading, loaded, failed, accessDenied });
  if (kind === 'loading') return <TableSkeleton columns={columns} label={t('Chargement de la liste…')} />;
  if (kind === 'access-denied') return <AccessDenied compact />;
  if (kind === 'error') return <LoadFailure title={failureTitle ?? t('La liste n’a pas pu être chargée')} onRetry={onRetry} compact />;
  return (
    <>
      {kind === 'refresh-error' && (
        // Gouttière de 24 px : la carte est bord à bord, le bandeau ne doit pas toucher ses bords.
        <div style={{ padding: '0 24px' }}>
          <LoadFailure variant="inline" onRetry={onRetry} />
        </div>
      )}
      {children}
    </>
  );
}

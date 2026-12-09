'use client';

import type { ReactNode } from 'react';
import type { IconName } from '../theme/icons';
import { useT } from '../i18n/LocaleProvider';
import { AccessDenied } from './AccessDenied';
import { EmptyState } from './EmptyState';
import { LoadFailure } from './LoadFailure';
import { TableSkeleton } from './skeletons';
import { resolveQueryState } from './query-state-logic';

/**
 * Aiguille l'affichage d'une requête : squelette, accès refusé, échec, bandeau d'actualisation
 * manquée, état vide ou contenu. Un échec ne s'annonce jamais « vide ».
 *
 * @example <QueryState loading={isLoading} error={error} empty={!rows.length} onRetry={refetch}>…</QueryState>
 */
export function QueryState({
  loading,
  error,
  empty,
  stale,
  onRetry,
  skeleton,
  emptyTitle,
  emptyIcon,
  emptyAction,
  failureTitle,
  compact,
  children,
}: {
  loading?: boolean;
  error?: unknown;
  empty?: boolean;
  stale?: boolean;
  onRetry?: () => void | Promise<void>;
  skeleton?: ReactNode;
  emptyTitle?: string;
  emptyIcon?: IconName;
  emptyAction?: ReactNode;
  failureTitle?: string;
  compact?: boolean;
  children?: ReactNode;
}) {
  const { t } = useT();
  const kind = resolveQueryState({ loading, error, empty, stale });
  switch (kind) {
    case 'loading':
      return <>{skeleton ?? <TableSkeleton />}</>;
    case 'forbidden':
      return <AccessDenied compact={compact} />;
    case 'error':
      return <LoadFailure title={failureTitle} onRetry={onRetry} compact={compact} />;
    case 'refresh-error':
      return (
        <>
          <LoadFailure variant="inline" onRetry={onRetry} />
          {children}
        </>
      );
    case 'empty':
      return (
        <EmptyState icon={emptyIcon} title={emptyTitle ?? t('Aucun résultat')} action={emptyAction} compact={compact} />
      );
    default:
      return <>{children}</>;
  }
}

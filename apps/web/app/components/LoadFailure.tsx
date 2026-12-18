'use client';

import { useState } from 'react';
import { Alert, Button } from 'antd';
import { useT } from '../i18n/LocaleProvider';
import { EmptyState } from './EmptyState';

/**
 * État d'échec de lecture d'un écran : dit que la lecture a échoué (jamais « vide » ou « 0 »)
 * et propose de réessayer. `onRetry` peut rendre une promesse : le bouton tourne pendant
 * l'attente ; sans `onRetry`, pas de bouton. Variante `block` (défaut) : état plein écran ;
 * variante `inline` : bandeau d'alerte au-dessus de données déjà affichées mais peut-être
 * périmées. Un seul composant pour tous les écrans, hors listes de courriers et référentiels
 * (qui passent par `MailWorklist` et `RefLayout`).
 *
 * @example <LoadFailure variant="inline" onRetry={refetch} />
 */
export function LoadFailure({
  title,
  onRetry,
  compact = false,
  variant = 'block',
}: {
  title?: string;
  onRetry?: () => void | Promise<void>;
  compact?: boolean;
  variant?: 'block' | 'inline';
}) {
  const { t } = useT();
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    if (!onRetry) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };
  const inline = variant === 'inline';
  const label =
    title ??
    (inline
      ? t('L’actualisation a échoué. Les données affichées peuvent ne plus être à jour.')
      : t('Le chargement a échoué'));

  if (inline) {
    return (
      <Alert
        type="warning"
        showIcon
        role="alert"
        message={label}
        style={{ marginBottom: 16 }}
        action={
          onRetry ? (
            <Button loading={retrying} onClick={() => void retry()}>
              {t('Réessayer')}
            </Button>
          ) : undefined
        }
      />
    );
  }
  return (
    <EmptyState
      icon="alert"
      compact={compact}
      title={label}
      action={
        onRetry ? (
          <Button loading={retrying} onClick={() => void retry()}>
            {t('Réessayer')}
          </Button>
        ) : undefined
      }
    />
  );
}

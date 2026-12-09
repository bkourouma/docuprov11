'use client';

import { useState } from 'react';
import { Button } from 'antd';
import { fontSize } from '../theme/tokens';
import { useT } from '../i18n/LocaleProvider';

/**
 * Corps d'une tuile de chiffre dont la lecture a échoué : à la place du chiffre, « Non chargé »
 * (un « — » se lirait comme « aucune donnée »), puis un lien « Réessayer » si `onRetry` est
 * fourni. Partagé par `KpiCard`, `StatTile` et `StatusTile`.
 *
 * `onRetry` peut rendre une promesse : le lien tourne pendant l'attente. Le lien est un vrai
 * bouton : une tuile en échec n'est donc pas enveloppée dans un lien de navigation.
 *
 * @example <TileFailure label="Courriers en retard" onRetry={refetch} />
 */
export function TileFailure({
  label,
  onRetry,
  compact = false,
}: {
  /** Libellé de la tuile, repris dans le nom accessible du lien « Réessayer ». */
  label: string;
  onRetry?: () => void | Promise<void>;
  compact?: boolean;
}) {
  const { t } = useT();
  const [retrying, setRetrying] = useState(false);
  const retry = async () => {
    if (!onRetry || retrying) return;
    setRetrying(true);
    try {
      await onRetry();
    } finally {
      setRetrying(false);
    }
  };
  return (
    <div
      role="status"
      style={{
        display: 'flex',
        alignItems: 'baseline',
        flexWrap: 'wrap',
        gap: '2px 12px',
        minHeight: compact ? 24 : 31,
      }}
    >
      <span
        style={{
          color: 'var(--ant-color-text-secondary)',
          fontSize: fontSize.base,
          fontWeight: 600,
        }}
      >
        {t('Non chargé')}
      </span>
      {onRetry && (
        <Button
          type="link"
          loading={retrying}
          onClick={() => void retry()}
          aria-label={t('Réessayer : {label}', { label })}
          style={{ padding: 0, height: 'auto', fontSize: fontSize.sm }}
        >
          {t('Réessayer')}
        </Button>
      )}
    </div>
  );
}

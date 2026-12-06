'use client';

import { useState, type ReactNode } from 'react';
import { Button, Card, Skeleton, Typography } from 'antd';
import { EmptyState } from '../../components/EmptyState';
import { fontSize, space } from '../../theme/tokens';

/**
 * Conteneur standard d'un widget de dashboard : titre, action optionnelle,
 * hauteur réservée (anti layout-shift), squelette au chargement, état vide
 * explicite. Chaque widget charge indépendamment.
 */
export function ChartCard({
  title,
  subtitle,
  extra,
  loading,
  empty,
  emptyText = 'Aucune donnée pour cette période.',
  height = 300,
  failed = false,
  onRetry,
  failedText = 'Les données n’ont pas pu être chargées',
  ariaLabel,
  children,
}: {
  title: string;
  subtitle?: ReactNode;
  extra?: ReactNode;
  loading?: boolean;
  empty?: boolean;
  emptyText?: string;
  height?: number;
  /** La lecture a échoué : affiche l'échec (jamais « Aucune donnée ») après le squelette. */
  failed?: boolean;
  /** Relance la lecture ; la promesse rendue pilote l'attente du bouton « Réessayer ». */
  onRetry?: () => void | Promise<void>;
  /** Texte de l'état d'échec. */
  failedText?: string;
  /** Nom accessible du groupe (la carte) ; le titre par défaut. */
  ariaLabel?: string;
  children: ReactNode;
}) {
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

  return (
    <Card
      role="group"
      aria-label={ariaLabel ?? title}
      styles={{ body: { padding: space.lg } }}
      style={{ height: '100%' }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: space.md,
          marginBottom: space.md,
        }}
      >
        <div style={{ minWidth: 0 }}>
          {/* Titre de carte de l'échelle typographique (16 px) — le widget est bien une carte. */}
          <Typography.Text strong style={{ fontSize: fontSize.md }}>
            {title}
          </Typography.Text>
          {subtitle && (
            <div>
              <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                {subtitle}
              </Typography.Text>
            </div>
          )}
        </div>
        {extra && <div style={{ flex: 'none' }}>{extra}</div>}
      </div>
      <div style={{ minHeight: height }} aria-busy={loading || undefined}>
        {loading ? (
          <Skeleton active paragraph={{ rows: 5 }} />
        ) : failed ? (
          <EmptyState
            compact
            icon="alert"
            title={failedText}
            action={
              onRetry ? (
                <Button loading={retrying} onClick={() => void retry()}>
                  Réessayer
                </Button>
              ) : undefined
            }
          />
        ) : empty ? (
          <EmptyState compact icon="analytics" title={emptyText} />
        ) : (
          children
        )}
      </div>
    </Card>
  );
}

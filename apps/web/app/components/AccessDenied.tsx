'use client';

import { EmptyState } from './EmptyState';

/*
 * L'état « accès refusé » partagé vit ici : tout écran qui reçoit un 403 passe par ce composant
 * (directement ou via QueryState). L'appelant l'enveloppe (Card, etc.) comme il l'entend.
 */

/**
 * État « accès refusé » (403) : glyphe de cadenas et message, sans cadre autour.
 *
 * @example <AccessDenied title="Réservé aux administrateurs." />
 */
export function AccessDenied({
  title = 'Accès refusé. Votre niveau d’accès ne permet pas de consulter cet écran.',
  compact = false,
}: {
  title?: string;
  compact?: boolean;
}) {
  return <EmptyState icon="lock" title={title} compact={compact} />;
}

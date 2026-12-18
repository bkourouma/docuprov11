/**
 * Affichage des notifications selon leur type (`targetType`). Un type inconnu garde le message du
 * serveur tel quel et n'a pas d'icône : il ne casse jamais l'écran. Testé dans
 * `notification-display.test.ts`.
 */

import type { icons } from '../theme/icons';
import type { TFunction } from '../i18n/types';

interface Kind {
  /** Texte français (clé de traduction) affiché à la place du message serveur. */
  message?: string;
  icon: keyof typeof icons;
}

const KINDS: Record<string, Kind> = {
  workflow_suspension_catchup: {
    message:
      'Des traitements de workflow en retard ont été repris après la réactivation de votre organisation.',
    icon: 'refresh',
  },
};

function kindOf(targetType: string | null | undefined): Kind | null {
  return targetType && Object.hasOwn(KINDS, targetType) ? (KINDS[targetType] ?? null) : null;
}

/** Texte à afficher : libellé traduit d'un type connu, sinon le message du serveur. */
export function notificationText(
  n: { message: string; targetType: string | null },
  t: TFunction,
): string {
  const kind = kindOf(n.targetType);
  return kind?.message ? t(kind.message) : n.message;
}

/** Icône propre au type, ou `null` pour un type inconnu ou sans icône dédiée. */
export function notificationIcon(targetType: string | null | undefined): keyof typeof icons | null {
  return kindOf(targetType)?.icon ?? null;
}

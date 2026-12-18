import type { BulkCreateResult } from '../../lib/archives';
import type { TFunction, TnFunction } from '../../i18n/types';

/**
 * Équivalent traduit de `bulkMessage` (lib/archives) : issue d'une création en masse, prête à
 * afficher. `one` / `other` sont les formes plurielles FRANÇAISES avec `{count}`
 * (ex. '{count} valeur créée', '{count} valeurs créées') ; elles servent de clés au dictionnaire.
 */
export function bulkResultMessage(
  t: TFunction,
  tn: TnFunction,
  result: BulkCreateResult,
  one: string,
  other: string,
): string {
  const parts: string[] = [];
  if (result.created > 0) parts.push(tn(result.created, one, other));
  if (result.skipped.length > 0) {
    parts.push(t('{count} ignoré(s) (doublon)', { count: result.skipped.length }));
  }
  return parts.length ? parts.join(' — ') : t('Rien à créer');
}

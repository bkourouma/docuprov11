/**
 * Types d'imputation « système » : référencés par le domaine, ni renommés ni désactivés.
 * Le serveur le refuse (409) ; l'écran grise les actions et traduit le refus éventuel.
 */

import { ApiError } from '../../../lib/api';
import type { TFunction } from '../../../i18n/types';

export const SYSTEM_TYPE_REFUSAL = 'Un type d’imputation système ne peut être ni renommé ni désactivé.';

/** Un type est système quand le serveur lui donne un code système. */
export function isSystemType(row: { systemCode?: number | null }): boolean {
  return row.systemCode != null;
}

/** Phrase traduite du refus serveur sur un type système (409), sinon `null`. */
export function systemTypeErrorMessage(e: unknown, t: TFunction): string | null {
  if (e instanceof ApiError && e.status === 409 && /syst[èe]me/i.test(e.serverMessages.join(' '))) {
    return t(SYSTEM_TYPE_REFUSAL);
  }
  return null;
}

/**
 * Clés d'agent de numérisation : plafond, états d'affichage et modèle de l'affichage UNIQUE de la
 * clé en clair. Logique pure : testée dans `../organisation.test.ts`.
 *
 * Règle : la clé en clair n'est tenue que dans l'état « affichée ». Fermer la fenêtre rend un état
 * qui ne contient plus la clé ; rien n'est écrit dans un stockage, une URL ou un journal.
 */

import type { TFunction } from '../../../i18n/types';
import { createTranslator } from '../../../i18n/translate';
import {
  MAX_ACTIVE_SCAN_AGENT_KEYS,
  type IssuedScanAgentKey,
  type ScanAgentKeyItem,
} from '../../../lib/tenant-admin-api';

const frT: TFunction = createTranslator('fr').t;

export const KEY_NAME_MAX = 200;

export type KeyStatus = 'active' | 'revoked';

export const keyStatus = (item: Pick<ScanAgentKeyItem, 'revokedAt'>): KeyStatus =>
  item.revokedAt ? 'revoked' : 'active';

export function activeKeyCount(items: readonly Pick<ScanAgentKeyItem, 'revokedAt'>[]): number {
  return items.filter((i) => !i.revokedAt).length;
}

/** Plafond atteint : l'émission est désactivée (le serveur la refuserait de toute façon). */
export function isKeyLimitReached(items: readonly Pick<ScanAgentKeyItem, 'revokedAt'>[]): boolean {
  return activeKeyCount(items) >= MAX_ACTIVE_SCAN_AGENT_KEYS;
}

/** Actions d'une ligne : une clé révoquée n'a plus d'action (le renouvellement serait refusé). */
export function keyRowActions(item: Pick<ScanAgentKeyItem, 'revokedAt'>): { renew: boolean; revoke: boolean } {
  const active = keyStatus(item) === 'active';
  return { renew: active, revoke: active };
}

/** Erreur de saisie du libellé d'une clé, ou `undefined`. */
export function validateKeyName(name: string, t: TFunction = frT): string | undefined {
  const n = name.trim();
  if (n === '') return t('Saisissez un libellé pour cette clé.');
  if (n.length > KEY_NAME_MAX) return t('Ce champ est trop long.');
  return undefined;
}

/**
 * Une seule émission à la fois (clic ou touche Entrée) : `run` rend
 * `false` sans rien faire tant que l'appel précédent n'est pas terminé.
 */
export function createInFlightGuard(): (fn: () => Promise<void>) => Promise<boolean> {
  let busy = false;
  return async (fn) => {
    if (busy) return false;
    busy = true;
    try {
      await fn();
    } finally {
      busy = false;
    }
    return true;
  };
}

/**
 * État de l'écran après une lecture en échec : une liste déjà affichée le reste (avec un bandeau),
 * pour ne pas masquer la clé qui vient d'être émise. Un refus d'accès l'emporte toujours.
 */
export function loadAfterFailure<L extends string>(current: L, forbidden: boolean): L | 'failed' | 'forbidden' {
  if (forbidden) return 'forbidden';
  return current === 'ready' ? current : 'failed';
}

// ---------------------------------------------------------------------------
// Affichage unique de la clé en clair
// ---------------------------------------------------------------------------

export type KeyOrigin = 'issued' | 'renewed';

export type RevealState =
  | { phase: 'closed' }
  | {
      phase: 'shown';
      origin: KeyOrigin;
      /** Seul endroit où la clé en clair est tenue. */
      key: string;
      name: string;
      keyPrefix: string;
      replacesLegacyKey: boolean;
      /** La personne a déclaré avoir copié la clé. */
      acknowledged: boolean;
    };

export const CLOSED_REVEAL: RevealState = { phase: 'closed' };

/** Ouvre l'affichage unique à partir de la réponse d'émission ou de renouvellement. */
export function revealIssued(issued: IssuedScanAgentKey, origin: KeyOrigin): RevealState {
  return {
    phase: 'shown',
    origin,
    key: issued.key,
    name: issued.name,
    keyPrefix: issued.keyPrefix,
    replacesLegacyKey: issued.replacesLegacyKey === true,
    acknowledged: false,
  };
}

export function acknowledgeReveal(state: RevealState, acknowledged: boolean): RevealState {
  return state.phase === 'shown' ? { ...state, acknowledged } : state;
}

/** La fenêtre ne se ferme (bouton, Échap, clic hors fenêtre) qu'une fois la copie confirmée. */
export function canCloseReveal(state: RevealState): boolean {
  return state.phase === 'closed' || state.acknowledged;
}

/** Fermeture : l'état rendu ne contient plus la clé. Refusée (état inchangé) tant que la copie n'est pas confirmée. */
export function closeReveal(state: RevealState): RevealState {
  return canCloseReveal(state) ? CLOSED_REVEAL : state;
}

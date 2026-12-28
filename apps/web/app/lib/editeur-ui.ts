// Logique pure de l'écran de l'éditeur : état d'enregistrement.
// Sans dépendance (testable seule) ; l'affichage reste dans EditorShell.
import { getTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

export type ConnStatus = 'connecting' | 'connected' | 'disconnected';
/** Enregistrement des modifications : `null` quand l'état n'a pas de sens (lecture seule, hors ligne sans rien en attente). */
export type SaveKind = 'saved' | 'saving' | 'pending' | null;

/**
 * État d'enregistrement affiché dans la barre d'état. Les modifications sont enregistrées au fil
 * de l'eau par le serveur collaboratif : « Enregistré » = connecté, synchronisé, rien en attente.
 */
export function saveKind(input: {
  readOnly: boolean;
  conn: ConnStatus;
  synced: boolean;
  unsynced: number;
}): SaveKind {
  if (input.readOnly) return null;
  if (input.conn === 'connected') return input.synced && input.unsynced === 0 ? 'saved' : 'saving';
  return input.unsynced > 0 ? 'pending' : null;
}

/**
 * Faut-il poser l'heure d'enregistrement ? Seulement à la transition vers « saved » après un état
 * « saving » / « pending » ET si des modifications locales ont existé depuis le dernier enregistrement
 * (`dirty`). L'ouverture et les reconnexions sans modification n'affichent donc pas d'heure.
 */
export function shouldStampSaved(prev: SaveKind, next: SaveKind, dirty: boolean): boolean {
  return dirty && next === 'saved' && (prev === 'saving' || prev === 'pending');
}

/** « Enregistré à 14:32 » (heure locale) ; « Enregistré » tant qu'aucun enregistrement n'a eu lieu depuis l'ouverture. */
export function savedLabel(at: Date | null, t: TFunction = getTranslator('fr').t): string {
  if (!at || Number.isNaN(at.getTime())) return t('Enregistré');
  const hh = String(at.getHours()).padStart(2, '0');
  const mm = String(at.getMinutes()).padStart(2, '0');
  return t('Enregistré à {heure}', { heure: `${hh}:${mm}` });
}

/** Délai au-delà duquel des modifications non acquittées font relire les droits. */
export const RIGHTS_RECHECK_MS = 5_000;

/**
 * Connecté et synchronisable, mais des modifications restent sans accusé de réception : le serveur
 * les refuse peut-être (droit d’écriture retiré pendant la session). La session est alors relue.
 */
export function awaitsAcknowledgement(input: { readOnly: boolean; conn: ConnStatus; unsynced: number }): boolean {
  return !input.readOnly && input.conn === 'connected' && input.unsynced > 0;
}

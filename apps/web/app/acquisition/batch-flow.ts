/**
 * Logique pure du suivi d’un lot d’acquisition : attente du traitement (sans avaler les pannes)
 * et phase affichée par le suivi de progression.
 */
import type { PipelinePhase } from '../components/BatchPipeline';

/** Un tour toutes les 2 s, 900 tours : environ 30 minutes pour les très gros lots. */
export const POLL_DELAY_MS = 2000;
export const POLL_MAX_TURNS = 900;
/** Échecs réseau consécutifs au-delà desquels on prévient au lieu de réessayer en silence. */
export const POLL_MAX_CONSECUTIVE_ERRORS = 3;
/** Après une relance, l’ancien état « échec » peut rester lisible quelques tours avant que le worker ne le remette « en cours ». */
export const RELAUNCH_GRACE_TURNS = 3;

/** 0 = en cours, 1 = prêt, 2 = échec. */
export interface PolledStatus {
  status: number;
}

export type PollOutcome<S extends PolledStatus> =
  | { kind: 'settled'; status: S }
  | { kind: 'timeout' }
  | { kind: 'network'; error: unknown }
  | { kind: 'cancelled' };

export interface PollOptions<S extends PolledStatus> {
  fetchStatus: () => Promise<S>;
  onStatus?: (s: S) => void;
  sleep: (ms: number) => Promise<void>;
  isCancelled?: () => boolean;
  maxTurns?: number;
  delayMs?: number;
  maxConsecutiveErrors?: number;
  /** Nombre de premiers tours pendant lesquels un statut « échec » est tenu pour l’ancien (lot relancé). */
  failedGraceTurns?: number;
}

/**
 * Attend que le lot sorte de l’état « en cours ».
 *
 * - une erreur isolée est réessayée ; `maxConsecutiveErrors` erreurs de suite rendent la main
 *   (`network`) pour que l’écran le dise ;
 * - `maxTurns` tours sans résultat rendent `timeout` (jamais un `null` muet) ;
 * - `failedGraceTurns` ignore un statut « échec » lu juste après une relance.
 */
export async function pollBatch<S extends PolledStatus>(opts: PollOptions<S>): Promise<PollOutcome<S>> {
  const maxTurns = opts.maxTurns ?? POLL_MAX_TURNS;
  const delay = opts.delayMs ?? POLL_DELAY_MS;
  const maxErrors = opts.maxConsecutiveErrors ?? POLL_MAX_CONSECUTIVE_ERRORS;
  const grace = opts.failedGraceTurns ?? 0;
  let errors = 0;
  let lastError: unknown;
  for (let turn = 0; turn < maxTurns; turn++) {
    if (opts.isCancelled?.()) return { kind: 'cancelled' };
    try {
      const s = await opts.fetchStatus();
      errors = 0;
      const staleFailure = s.status === 2 && turn < grace;
      // Un « échec » encore lisible juste après une relance est l'ancien : on ne l'expose pas.
      if (!staleFailure) opts.onStatus?.(s);
      if (s.status !== 0 && !staleFailure) return { kind: 'settled', status: s };
    } catch (e) {
      errors += 1;
      lastError = e;
      if (errors >= maxErrors) return { kind: 'network', error: lastError };
    }
    await opts.sleep(delay);
  }
  return { kind: 'timeout' };
}

/** Phase montrée par le suivi de progression. Un envoi en échec prime sur tout. */
export function pipelinePhase(s: {
  sendFailed: boolean;
  failed: boolean;
  ready: boolean;
  uploading: boolean;
  processing: boolean;
}): PipelinePhase {
  if (s.sendFailed || s.failed) return 'failed';
  if (s.ready) return 'ready';
  if (s.uploading) return 'uploading';
  if (s.processing) return 'processing';
  return 'uploading';
}

/**
 * Logique pure du suivi d’un lot d’acquisition : attente du traitement (sans avaler les pannes)
 * et phase affichée par le suivi de progression.
 */
import type { PipelinePhase } from '../components/BatchPipeline';
import { createTranslator } from '../i18n/translate';
import type { TFunction } from '../i18n/types';

/** Un tour toutes les 2 s, 900 tours : environ 30 minutes pour les très gros lots. */
export const POLL_DELAY_MS = 2000;
export const POLL_MAX_TURNS = 900;
/** Échecs réseau consécutifs au-delà desquels on prévient au lieu de réessayer en silence. */
export const POLL_MAX_CONSECUTIVE_ERRORS = 3;
/**
 * Après une relance, l’ancien état « échec » peut rester lisible quelques tours avant que le
 * worker ne le remette « en cours » : 10 tours de 2 s, soit environ 20 s de grâce.
 */
export const RELAUNCH_GRACE_TURNS = 10;

/**
 * Textes de repli d'un échec d'envoi ou de création, quand le serveur n'a pas donné de cause.
 * Ils servent aussi de CLÉS STABLES (comparées par valeur dans `failureCause`) : ils restent en
 * français, et l'affichage les traduit via `failureText`.
 */
export const SEND_FAILED = 'L’envoi des fichiers a échoué.';
export const CREATE_FAILED = 'La création du lot a échoué.';

/**
 * Cause à écrire dans la description d'une alerte d'échec, suivie d'une espace, ou chaîne vide.
 * Le texte de repli (celui du titre) n'est pas une cause : il ne se répète pas sous le titre.
 */
export function failureCause(error: string | null): string {
  if (!error || error === SEND_FAILED || error === CREATE_FAILED) return '';
  return `${error} `;
}

/**
 * Texte d'erreur à afficher : les textes de repli (constantes ci-dessus) sont traduits, la cause
 * donnée par le serveur est montrée telle quelle.
 */
export function failureText(error: string, t: TFunction = createTranslator('fr').t): string {
  return error === SEND_FAILED || error === CREATE_FAILED ? t(error) : error;
}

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
      // Le suivi a été abandonné pendant la lecture (nouveau lot, écran quitté) : rien n'est publié.
      if (opts.isCancelled?.()) return { kind: 'cancelled' };
      errors = 0;
      const staleFailure = s.status === 2 && turn < grace;
      // Un « échec » encore lisible juste après une relance est l'ancien : on ne l'expose pas.
      if (!staleFailure) opts.onStatus?.(s);
      if (s.status !== 0 && !staleFailure) return { kind: 'settled', status: s };
    } catch (e) {
      if (opts.isCancelled?.()) return { kind: 'cancelled' };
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

/**
 * Jeton de suivi : chaque suivi d’un lot en prend un, et « Nouveau lot » (ou la sortie de l’écran)
 * les invalide tous. Un suivi dont le jeton n’est plus le courant ne met plus l’écran à jour.
 */
export function createBatchToken() {
  let current = 0;
  return {
    /** Ouvre un nouveau suivi : l’éventuel précédent cesse d’être courant. */
    start: (): number => ++current,
    /** Invalide le suivi en cours sans en ouvrir un autre. */
    stop: (): void => {
      current += 1;
    },
    isCurrent: (token: number): boolean => token === current,
  };
}
export type BatchToken = ReturnType<typeof createBatchToken>;

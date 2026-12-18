// Logique pure du suivi d'une synchronisation de connecteur (aucun import React ni réseau) :
// décider si une relecture est nécessaire, détecter la fin d'une passe, dire le résultat.
import { GedSyncRunStatus } from '../../lib/connecteurs';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';

/** Traducteur par défaut : le français (les tests existants restent verts). */
const FR: TFunction = createTranslator('fr').t;

/** Relecture périodique tant qu'une passe est en cours (10 à 15 s : on prend le milieu). */
export const SYNC_POLL_INTERVAL_MS = 12_000;

/**
 * Après « Synchroniser », la passe est mise en file : son enregistrement n'apparaît qu'au démarrage
 * du travail. On l'attend au plus ce délai ; au-delà on cesse d'afficher « en cours » sans rien annoncer.
 */
export const SYNC_START_WAIT_MS = 120_000;

/** Nombre de relectures ratées d'affilée au bout duquel le suivi s'arrête (et le dit). */
export const SYNC_READ_FAILURE_LIMIT = 5;

/** Dernière passe connue d'un connecteur (la plus récente). */
export interface LastRun {
  id: number;
  status: GedSyncRunStatus;
}

export interface WatchState {
  lastRun: LastRun | null;
  /** Demande envoyée, nouvelle passe pas encore visible : `baselineRunId` = dernière passe avant la demande. */
  awaiting: { baselineRunId: number | null; since: number } | null;
  /** Vrai tant qu'on doit afficher « Synchronisation en cours » et relire. */
  running: boolean;
  /** Relectures ratées d'affilée (remis à zéro à la première lecture réussie). */
  failures: number;
  /** Suivi arrêté après `SYNC_READ_FAILURE_LIMIT` échecs : l'état réel de la passe n'est plus connu. */
  interrupted: boolean;
}

export const EMPTY_WATCH: WatchState = {
  lastRun: null,
  awaiting: null,
  running: false,
  failures: 0,
  interrupted: false,
};

export const isRunInProgress = (run: LastRun | null | undefined): boolean =>
  run != null && run.status === GedSyncRunStatus.EnCours;

/** Une relecture est nécessaire seulement si une passe est en cours ET que l'onglet est visible. */
export function shouldPoll(opts: { running: boolean; visible: boolean }): boolean {
  return opts.running && opts.visible;
}

/**
 * Passe de référence d'une demande de synchronisation, d'après ce qui était connu (`known`) et la
 * relecture faite juste avant (`fresh`, `undefined` si elle a échoué).
 *
 * - une passe connue sert de référence ;
 * - sinon la relecture : une passe (son id) ou « aucune passe » (`null`) ;
 * - relecture ratée : on garde « aucune passe » seulement si on l'avait déjà lu ; un connecteur
 *   jamais lu a une référence INCONNUE (`undefined`) et le suivi ne démarre pas : rien ne doit
 *   alors être annoncé comme nouvelle passe (une ancienne passe passerait pour la nouvelle).
 */
export function resolveBaseline(
  known: WatchState | undefined,
  fresh: LastRun | null | undefined,
): number | null | undefined {
  if (known?.lastRun) return known.lastRun.id;
  if (fresh !== undefined) return fresh?.id ?? null;
  return known !== undefined ? null : undefined;
}

/** Enregistre une demande de synchronisation : la prochaine passe visible sera « la nouvelle ». */
export function markRequested(
  prev: WatchState | undefined,
  baselineRunId: number | null,
  now: number,
): WatchState {
  const base = prev ?? EMPTY_WATCH;
  return {
    ...base,
    awaiting: { baselineRunId, since: now },
    running: true,
    failures: 0,
    interrupted: false,
  };
}

/**
 * État suivant d'après la dernière passe lue. `finished` n'est renseigné qu'une fois, quand on
 * passait de « en cours » à une passe terminée (réussie, partielle ou échouée).
 */
export function nextWatchState(
  prev: WatchState | undefined,
  latest: LastRun | null,
  now: number,
): { state: WatchState; finished: LastRun | null } {
  const before = prev ?? EMPTY_WATCH;
  let awaiting = before.awaiting;
  let timedOut = false;
  if (awaiting) {
    if (latest && latest.id !== awaiting.baselineRunId) awaiting = null;
    else if (now - awaiting.since > SYNC_START_WAIT_MS) {
      awaiting = null;
      timedOut = true;
    }
  }
  const running = awaiting !== null || isRunInProgress(latest);
  const finished =
    before.running && !running && !timedOut && latest !== null && !isRunInProgress(latest)
      ? latest
      : null;
  return {
    state: { lastRun: latest, awaiting, running, failures: 0, interrupted: false },
    finished,
  };
}

/**
 * Une relecture a échoué. Tant que le suivi n'est pas en cours, on garde l'état tel quel. Sinon le
 * compteur monte ; à `SYNC_READ_FAILURE_LIMIT` échecs d'affilée le suivi s'arrête (`interrupted`,
 * `running` retombe : plus de « en cours » affiché ni de relecture sans fin).
 */
export function recordReadFailure(prev: WatchState | undefined): WatchState {
  const before = prev ?? EMPTY_WATCH;
  if (!before.running) return before;
  const failures = before.failures + 1;
  if (failures >= SYNC_READ_FAILURE_LIMIT) {
    return { ...before, failures, running: false, interrupted: true };
  }
  return { ...before, failures };
}

/** « Réessayer » : relance le suivi d'un connecteur dont le suivi était interrompu. */
export function resumeWatch(prev: WatchState | undefined): WatchState {
  const before = prev ?? EMPTY_WATCH;
  if (!before.interrupted) return before;
  return { ...before, failures: 0, interrupted: false, running: true };
}

/** Texte d'écran quand le suivi est interrompu (clé française : à passer par `t()` à l'affichage). */
export const SYNC_WATCH_INTERRUPTED_TEXT = 'Le suivi de la synchronisation est interrompu.';

export type OutcomeKind = 'success' | 'warning' | 'error';

/** Phrase d'écran annonçant la fin d'une passe. */
export function syncOutcome(
  status: GedSyncRunStatus,
  label: string,
  t: TFunction = FR,
): { kind: OutcomeKind; text: string } {
  if (status === GedSyncRunStatus.Reussie) {
    return { kind: 'success', text: t('Synchronisation de « {label} » terminée.', { label }) };
  }
  if (status === GedSyncRunStatus.Partielle) {
    return {
      kind: 'warning',
      text: t('Synchronisation de « {label} » terminée avec des erreurs.', { label }),
    };
  }
  return { kind: 'error', text: t('Synchronisation de « {label} » échouée.', { label }) };
}

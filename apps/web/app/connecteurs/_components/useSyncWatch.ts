'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { connecteursApi } from '../../lib/connecteurs';
import {
  SYNC_POLL_INTERVAL_MS,
  markRequested,
  nextWatchState,
  recordReadFailure,
  resolveBaseline,
  resumeWatch,
  shouldPoll,
  syncOutcome,
  type LastRun,
  type WatchState,
} from './sync-watch';

export interface SyncWatch {
  /** Une synchronisation de ce connecteur est en cours (ou vient d'être demandée). */
  isSyncing: (id: number) => boolean;
  /**
   * Dernière passe connue AVANT une demande (la lit au besoin) : à passer à `requested`.
   * `undefined` : ni connue ni relisible, la référence est inconnue.
   */
  baseline: (id: number) => Promise<number | null | undefined>;
  /**
   * À appeler quand l'API a accepté la demande de synchronisation. Référence inconnue
   * (`undefined`) : le suivi ne démarre pas, aucune passe n'est annoncée.
   */
  requested: (id: number, baselineRunId: number | null | undefined) => void;
  /** Le suivi s'est arrêté après 5 relectures ratées d'affilée : l'état de la passe n'est plus connu. */
  isInterrupted: (id: number) => boolean;
  /** « Réessayer » : relance le suivi (relecture immédiate). */
  resume: (id: number) => void;
}

/**
 * Suit les passes de synchronisation de connecteurs avec le point d'API EXISTANT des passes
 * (`GET /ged/connectors/:id/runs?limit=1`). Tant qu'une passe est « En cours », relit toutes les
 * `SYNC_POLL_INTERVAL_MS` ; s'arrête au démontage et quand l'onglet est caché, reprend (avec une
 * relecture immédiate) au retour. À la fin d'une passe : annonce le résultat puis appelle
 * `onFinished` (rafraîchir la fiche ou la liste). Une lecture manquée garde l'état précédent ; après 5 échecs d'affilée le suivi s'arrête (`isInterrupted`) jusqu'à `resume`.
 */
export function useSyncWatch(
  ids: number[],
  opts: {
    labelOf: (id: number) => string;
    onFinished: (ids: number[]) => void | Promise<void>;
  },
): SyncWatch {
  const { t } = useT();
  const notify = useNotify();
  const [states, setStates] = useState<Record<number, WatchState>>({});
  const statesRef = useRef(states);
  const alive = useRef(true);
  const labelRef = useRef(opts.labelOf);
  const finishedRef = useRef(opts.onFinished);
  useEffect(() => {
    labelRef.current = opts.labelOf;
    finishedRef.current = opts.onFinished;
  });
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const commit = useCallback((next: Record<number, WatchState>) => {
    statesRef.current = next;
    setStates(next);
  }, []);

  /** `undefined` : lecture impossible (on garde l'état) ; `null` : aucune passe encore. */
  const read = useCallback(async (id: number): Promise<LastRun | null | undefined> => {
    try {
      const rows = await connecteursApi.runs(id, 1);
      const r = rows[0];
      return r ? { id: r.gedSourceSyncRunId, status: r.status } : null;
    } catch {
      return undefined;
    }
  }, []);

  const check = useCallback(
    async (targets: number[]) => {
      if (targets.length === 0) return;
      const results = await Promise.all(targets.map(async (id) => [id, await read(id)] as const));
      if (!alive.current) return;
      const now = Date.now();
      const next = { ...statesRef.current };
      const finished: { id: number; run: LastRun }[] = [];
      for (const [id, latest] of results) {
        if (latest === undefined) {
          // Première lecture ratée : on ne mémorise rien, le connecteur reste « pas encore lu »
          // (il sera relu avant une synchronisation, voir `baseline`).
          if (next[id] !== undefined) next[id] = recordReadFailure(next[id]);
          continue;
        }
        const r = nextWatchState(next[id], latest, now);
        next[id] = r.state;
        if (r.finished) finished.push({ id, run: r.finished });
      }
      commit(next);
      for (const f of finished) {
        const o = syncOutcome(f.run.status, labelRef.current(f.id), t);
        if (o.kind === 'success') notify.success(o.text);
        else if (o.kind === 'warning') notify.warning(o.text);
        else notify.error(null, o.text);
      }
      if (finished.length > 0) await finishedRef.current(finished.map((f) => f.id));
    },
    [read, commit, notify, t],
  );

  const runningIds = useCallback(
    () =>
      Object.entries(statesRef.current)
        .filter(([, s]) => s.running)
        .map(([id]) => Number(id)),
    [],
  );

  // Première lecture des connecteurs pas encore connus.
  const idsKey = ids.join(',');
  useEffect(() => {
    const fresh = idsKey
      ? idsKey
          .split(',')
          .map(Number)
          .filter((id) => statesRef.current[id] === undefined)
      : [];
    void check(fresh);
  }, [idsKey, check]);

  // Relecture périodique tant qu'une passe est en cours et que l'onglet est visible.
  const anyRunning = Object.values(states).some((s) => s.running);
  useEffect(() => {
    if (!anyRunning) return;
    let stopped = false;
    let timer: number | undefined;
    const visible = () => document.visibilityState === 'visible';
    const stop = () => {
      if (timer !== undefined) window.clearTimeout(timer);
      timer = undefined;
    };
    const schedule = () => {
      stop();
      if (stopped || !shouldPoll({ running: true, visible: visible() })) return;
      timer = window.setTimeout(() => {
        timer = undefined;
        void check(runningIds()).then(() => {
          if (!stopped) schedule();
        });
      }, SYNC_POLL_INTERVAL_MS);
    };
    const onVisibility = () => {
      if (visible()) {
        stop();
        void check(runningIds()).then(() => {
          if (!stopped) schedule();
        });
      } else stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    schedule();
    return () => {
      stopped = true;
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [anyRunning, check, runningIds]);

  const isSyncing = useCallback((id: number) => states[id]?.running === true, [states]);

  const baseline = useCallback(
    async (id: number) => {
      const known = statesRef.current[id];
      // Une passe connue sert de référence ; sans passe connue (jamais lue ou aucune passe),
      // on relit : sinon une ancienne passe serait annoncée comme nouvelle. Si la relecture
      // échoue aussi, la décision (`resolveBaseline`) dit que la référence est inconnue.
      const fresh = known?.lastRun ? undefined : await read(id);
      return resolveBaseline(known, fresh);
    },
    [read],
  );

  const requested = useCallback(
    (id: number, baselineRunId: number | null | undefined) => {
      // Référence inconnue : ne pas suivre, une ancienne passe passerait pour la nouvelle.
      if (baselineRunId === undefined) return;
      commit({
        ...statesRef.current,
        [id]: markRequested(statesRef.current[id], baselineRunId, Date.now()),
      });
    },
    [commit],
  );

  const isInterrupted = useCallback((id: number) => states[id]?.interrupted === true, [states]);

  const resume = useCallback(
    (id: number) => {
      commit({ ...statesRef.current, [id]: resumeWatch(statesRef.current[id]) });
      void check([id]);
    },
    [commit, check],
  );

  return { isSyncing, baseline, requested, isInterrupted, resume };
}

// Tests purs du suivi de synchronisation : `pnpm --filter @archivage/web test -- app/connecteurs/_components/sync-watch.test.ts`.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GedSyncRunStatus } from '../../lib/connecteurs';
import {
  SYNC_POLL_INTERVAL_MS,
  SYNC_READ_FAILURE_LIMIT,
  SYNC_START_WAIT_MS,
  markRequested,
  nextWatchState,
  recordReadFailure,
  resolveBaseline,
  resumeWatch,
  shouldPoll,
  syncOutcome,
} from './sync-watch';

const run = (id: number, status: GedSyncRunStatus) => ({ id, status });

test('intervalle de relecture entre 10 et 15 s', () => {
  assert.ok(SYNC_POLL_INTERVAL_MS >= 10_000 && SYNC_POLL_INTERVAL_MS <= 15_000);
});

test('shouldPoll : seulement si en cours ET onglet visible', () => {
  assert.equal(shouldPoll({ running: true, visible: true }), true);
  assert.equal(shouldPoll({ running: true, visible: false }), false);
  assert.equal(shouldPoll({ running: false, visible: true }), false);
});

test('première lecture : une passe en cours est « en cours », sans annonce', () => {
  const { state, finished } = nextWatchState(undefined, run(5, GedSyncRunStatus.EnCours), 0);
  assert.equal(state.running, true);
  assert.equal(finished, null);
});

test('première lecture : passe terminée ou aucune passe -> rien à suivre ni à annoncer', () => {
  const a = nextWatchState(undefined, run(5, GedSyncRunStatus.Reussie), 0);
  assert.equal(a.state.running, false);
  assert.equal(a.finished, null);
  const b = nextWatchState(undefined, null, 0);
  assert.equal(b.state.running, false);
  assert.equal(b.finished, null);
});

test('fin d’une passe en cours : annoncée une seule fois', () => {
  const first = nextWatchState(undefined, run(5, GedSyncRunStatus.EnCours), 0);
  const second = nextWatchState(first.state, run(5, GedSyncRunStatus.Reussie), 12_000);
  assert.equal(second.state.running, false);
  assert.deepEqual(second.finished, run(5, GedSyncRunStatus.Reussie));
  const third = nextWatchState(second.state, run(5, GedSyncRunStatus.Reussie), 24_000);
  assert.equal(third.finished, null);
});

test('demande de synchronisation : « en cours » dès la demande, même sans nouvelle passe visible', () => {
  const prev = nextWatchState(undefined, run(5, GedSyncRunStatus.Reussie), 0).state;
  const asked = markRequested(prev, 5, 1_000);
  assert.equal(asked.running, true);
  // L'ancienne passe est toujours la dernière : on attend encore, rien n'est annoncé.
  const still = nextWatchState(asked, run(5, GedSyncRunStatus.Reussie), 13_000);
  assert.equal(still.state.running, true);
  assert.equal(still.finished, null);
});

test('demande de synchronisation : la nouvelle passe prend le relais puis se termine', () => {
  const asked = markRequested(undefined, 5, 0);
  const started = nextWatchState(asked, run(6, GedSyncRunStatus.EnCours), 12_000);
  assert.equal(started.state.running, true);
  assert.equal(started.state.awaiting, null);
  const done = nextWatchState(started.state, run(6, GedSyncRunStatus.Echouee), 24_000);
  assert.equal(done.state.running, false);
  assert.deepEqual(done.finished, run(6, GedSyncRunStatus.Echouee));
});

test('demande : passe très courte déjà terminée à la première relecture -> annoncée', () => {
  const asked = markRequested(undefined, null, 0);
  const done = nextWatchState(asked, run(1, GedSyncRunStatus.Partielle), 12_000);
  assert.equal(done.state.running, false);
  assert.deepEqual(done.finished, run(1, GedSyncRunStatus.Partielle));
});

test('demande restée sans passe au-delà du délai : on arrête sans rien annoncer', () => {
  const asked = markRequested(undefined, 5, 0);
  const late = nextWatchState(asked, run(5, GedSyncRunStatus.Reussie), SYNC_START_WAIT_MS + 1);
  assert.equal(late.state.running, false);
  assert.equal(late.finished, null);
});

test('syncOutcome : réussite, passe partielle, échec', () => {
  assert.equal(syncOutcome(GedSyncRunStatus.Reussie, 'Compta').kind, 'success');
  assert.equal(syncOutcome(GedSyncRunStatus.Partielle, 'Compta').kind, 'warning');
  const failed = syncOutcome(GedSyncRunStatus.Echouee, 'Compta');
  assert.equal(failed.kind, 'error');
  assert.match(failed.text, /Compta/);
});

test('recordReadFailure : arrêt au 5e échec d’affilée, seulement si le suivi est en cours', () => {
  let s = markRequested(undefined, null, 0);
  for (let i = 1; i < SYNC_READ_FAILURE_LIMIT; i++) {
    s = recordReadFailure(s);
    assert.equal(s.running, true);
    assert.equal(s.interrupted, false);
    assert.equal(s.failures, i);
  }
  s = recordReadFailure(s);
  assert.equal(s.running, false);
  assert.equal(s.interrupted, true);
  assert.equal(s.failures, SYNC_READ_FAILURE_LIMIT);
  // Pas de suivi en cours : l'état est gardé tel quel.
  assert.equal(recordReadFailure(undefined).failures, 0);
});

test('un succès remet le compteur à zéro', () => {
  let s = markRequested(undefined, null, 0);
  for (let i = 0; i < SYNC_READ_FAILURE_LIMIT - 1; i++) s = recordReadFailure(s);
  s = nextWatchState(s, run(1, GedSyncRunStatus.EnCours), 1).state;
  assert.equal(s.failures, 0);
  for (let i = 0; i < SYNC_READ_FAILURE_LIMIT - 1; i++) s = recordReadFailure(s);
  assert.equal(s.interrupted, false);
});

test('resumeWatch : relance un suivi interrompu', () => {
  let s = markRequested(undefined, null, 0);
  for (let i = 0; i < SYNC_READ_FAILURE_LIMIT; i++) s = recordReadFailure(s);
  const r = resumeWatch(s);
  assert.equal(r.interrupted, false);
  assert.equal(r.running, true);
  assert.equal(r.failures, 0);
  assert.equal(resumeWatch(r), r);
});

test('resolveBaseline : une passe connue sert de référence, sans relecture nécessaire', () => {
  const known = { ...markRequested(undefined, null, 0), lastRun: run(7, GedSyncRunStatus.Reussie) };
  assert.equal(resolveBaseline(known, undefined), 7);
  assert.equal(resolveBaseline(known, run(9, GedSyncRunStatus.Reussie)), 7);
});

test('resolveBaseline : sans passe connue, la relecture donne la référence', () => {
  assert.equal(resolveBaseline(undefined, run(4, GedSyncRunStatus.Reussie)), 4);
  assert.equal(resolveBaseline(undefined, null), null);
});

test('resolveBaseline : relecture ratée sur un connecteur jamais lu : référence inconnue', () => {
  assert.equal(resolveBaseline(undefined, undefined), undefined);
});

test('resolveBaseline : relecture ratée mais « aucune passe » déjà lu : null', () => {
  assert.equal(resolveBaseline({ ...markRequested(undefined, null, 0), lastRun: null }, undefined), null);
});

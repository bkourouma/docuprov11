import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pipelinePhase, pollBatch } from './batch-flow';

const noSleep = () => Promise.resolve();

/** Fournit les réponses l’une après l’autre ; une `Error` est levée. */
function script(steps: Array<number | Error>) {
  let i = 0;
  return async () => {
    const step = steps[Math.min(i++, steps.length - 1)]!;
    if (step instanceof Error) throw step;
    return { status: step };
  };
}

test('pollBatch : rend le statut dès qu’il n’est plus « en cours »', async () => {
  const seen: number[] = [];
  const out = await pollBatch({
    fetchStatus: script([0, 0, 1]),
    onStatus: (s) => seen.push(s.status),
    sleep: noSleep,
  });
  assert.equal(out.kind, 'settled');
  assert.deepEqual(seen, [0, 0, 1]);
});

test('pollBatch : une erreur isolée est réessayée', async () => {
  const out = await pollBatch({
    fetchStatus: script([new Error('x'), 0, new Error('y'), 1]),
    sleep: noSleep,
  });
  assert.equal(out.kind, 'settled');
});

test('pollBatch : trois erreurs de suite sont signalées, pas avalées', async () => {
  const boom = new Error('réseau');
  const out = await pollBatch({ fetchStatus: script([boom]), sleep: noSleep });
  assert.equal(out.kind, 'network');
  assert.equal(out.kind === 'network' && out.error, boom);
});

test('pollBatch : sans fin de traitement, rend « timeout » et non null', async () => {
  const out = await pollBatch({ fetchStatus: script([0]), sleep: noSleep, maxTurns: 5 });
  assert.deepEqual(out, { kind: 'timeout' });
});

test('pollBatch : après une relance, l’ancien échec est ignoré pendant la période de grâce', async () => {
  // Le worker n’a pas encore remis le lot « en cours » : deux lectures d’échec, puis la reprise.
  const seen: number[] = [];
  const out = await pollBatch({
    fetchStatus: script([2, 2, 0, 1]),
    onStatus: (s) => seen.push(s.status),
    sleep: noSleep,
    failedGraceTurns: 3,
  });
  // L'ancien échec n'est jamais exposé à l'écran.
  assert.deepEqual(seen, [0, 1]);
  assert.equal(out.kind, 'settled');
  assert.equal(out.kind === 'settled' && out.status.status, 1);
});

test('pollBatch : un échec persistant après la période de grâce est rendu', async () => {
  const out = await pollBatch({ fetchStatus: script([2]), sleep: noSleep, failedGraceTurns: 2 });
  assert.equal(out.kind, 'settled');
  assert.equal(out.kind === 'settled' && out.status.status, 2);
});

test('pollBatch : sans grâce, un échec est rendu tout de suite', async () => {
  const out = await pollBatch({ fetchStatus: script([2]), sleep: noSleep });
  assert.equal(out.kind === 'settled' && out.status.status, 2);
});

test('pollBatch : l’annulation arrête l’attente', async () => {
  let cancelled = false;
  const out = await pollBatch({
    fetchStatus: script([0]),
    sleep: async () => {
      cancelled = true;
    },
    isCancelled: () => cancelled,
  });
  assert.deepEqual(out, { kind: 'cancelled' });
});

test('pipelinePhase : un envoi en échec met le suivi en « failed »', () => {
  const base = { sendFailed: false, failed: false, ready: false, uploading: false, processing: true };
  assert.equal(pipelinePhase({ ...base, sendFailed: true }), 'failed');
  assert.equal(pipelinePhase({ ...base, sendFailed: true, uploading: true }), 'failed');
  assert.equal(pipelinePhase({ ...base, failed: true }), 'failed');
  assert.equal(pipelinePhase({ ...base, ready: true, processing: false }), 'ready');
  assert.equal(pipelinePhase({ ...base, uploading: true }), 'uploading');
  assert.equal(pipelinePhase(base), 'processing');
  assert.equal(pipelinePhase({ ...base, processing: false }), 'uploading');
});

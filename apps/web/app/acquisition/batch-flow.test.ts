import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CREATE_FAILED,
  SEND_FAILED,
  failureCause,
  failureText,
  POLL_DELAY_MS,
  RELAUNCH_GRACE_TURNS,
  createBatchToken,
  pipelinePhase,
  pollBatch,
} from './batch-flow';

import { createTranslator } from '../i18n/translate';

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

test('pollBatch : un suivi abandonné pendant la lecture ne met plus l’écran à jour', async () => {
  // « Nouveau lot » survient pendant que la réponse de l'ancien lot est en vol.
  const token = createBatchToken();
  const mine = token.start();
  const seen: number[] = [];
  const out = await pollBatch({
    fetchStatus: async () => {
      token.stop();
      return { status: 1 };
    },
    onStatus: (s) => seen.push(s.status),
    sleep: noSleep,
    isCancelled: () => !token.isCurrent(mine),
  });
  assert.deepEqual(seen, []);
  assert.deepEqual(out, { kind: 'cancelled' });
});

test('pollBatch : une erreur arrivée après l’abandon du suivi n’est pas signalée', async () => {
  let cancelled = false;
  const out = await pollBatch({
    fetchStatus: async () => {
      cancelled = true;
      throw new Error('réseau');
    },
    sleep: noSleep,
    isCancelled: () => cancelled,
    maxConsecutiveErrors: 1,
  });
  assert.deepEqual(out, { kind: 'cancelled' });
});

test('createBatchToken : un nouveau suivi ou un arrêt invalide les précédents', () => {
  const t = createBatchToken();
  const a = t.start();
  assert.equal(t.isCurrent(a), true);
  const b = t.start();
  assert.equal(t.isCurrent(a), false);
  assert.equal(t.isCurrent(b), true);
  t.stop();
  assert.equal(t.isCurrent(b), false);
});

test('la grâce de relance couvre environ 20 secondes', () => {
  const seconds = (RELAUNCH_GRACE_TURNS * POLL_DELAY_MS) / 1000;
  assert.ok(seconds >= 18 && seconds <= 22, `${seconds} s`);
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

test('failureCause : le texte de repli n’est pas une cause, une vraie cause oui', () => {
  assert.equal(failureCause(null), '');
  assert.equal(failureCause(SEND_FAILED), '');
  assert.equal(failureCause(CREATE_FAILED), '');
  assert.equal(failureCause('Le serveur est injoignable.'), 'Le serveur est injoignable. ');
});

test('failureText : le texte de repli est traduit, une cause du serveur est gardée telle quelle', () => {
  // Sans traducteur : français inchangé.
  assert.equal(failureText(SEND_FAILED), SEND_FAILED);
  assert.equal(failureText('Le serveur est injoignable.'), 'Le serveur est injoignable.');
  const en = createTranslator('en').t;
  const ar = createTranslator('ar').t;
  assert.equal(failureText(SEND_FAILED, en), 'Sending the files failed.');
  assert.equal(failureText(CREATE_FAILED, en), 'Creating the batch failed.');
  assert.equal(failureText(SEND_FAILED, ar), 'فشل إرسال الملفات.');
  assert.equal(failureText(CREATE_FAILED, ar), 'فشل إنشاء الدفعة.');
  // La cause renvoyée par le serveur n'est jamais retraduite ni altérée.
  assert.equal(failureText('Disk full', en), 'Disk full');
  // Les constantes françaises restent les clés stables de failureCause, quelle que soit la langue.
  assert.equal(failureCause(SEND_FAILED), '');
});

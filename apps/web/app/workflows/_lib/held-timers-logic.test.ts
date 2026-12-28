// Tests de la logique pure des minuteries retenues, du verrou d'appel unique et des libellés de journal.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createTranslator } from '../../i18n/translate';
import { WorkflowApiError } from '../../lib/workflows-api';
import { computeWorkflowAccess } from './access';
import {
  canReleaseHeldTimers,
  heldTimerEffect,
  heldTimerKindLabel,
  heldTimerStepName,
  releaseErrorMessage,
  releaseOutcome,
} from './held-timers-logic';
import { describeEvent } from './instances-logic';
import { createRerunFlight, createSingleFlight } from './single-flight';

test('avis réservé au menu d’administration des workflows', () => {
  const me = (menuKeys: string[]) => computeWorkflowAccess({ menuKeys, userGroupId: 1 });
  assert.equal(canReleaseHeldTimers(me(['/workflows/administration'])), true);
  assert.equal(canReleaseHeldTimers(me(['/workflows/lancer', '/workflows/conception'])), false);
  assert.equal(canReleaseHeldTimers(null), false);
});

test('effet et libellé propres à chaque nature, y compris inconnue', () => {
  // Le moteur ne crée que des échéances et des relances ; toute autre nature a le libellé générique.
  const kinds = ['deadline', 'reminder', 'autre'];
  assert.equal(new Set(kinds.map((k) => heldTimerEffect(k))).size, kinds.length);
  assert.equal(new Set(kinds.map((k) => heldTimerKindLabel(k))).size, kinds.length);
  assert.match(heldTimerEffect('deadline'), /expire.*suspendue.*escalade.*réaffectée/);
  assert.equal(heldTimerKindLabel('wait'), heldTimerKindLabel('autre'));
  assert.equal(heldTimerEffect('resume'), heldTimerEffect('autre'));
});

test('nom d’étape : nom, sinon clé', () => {
  assert.equal(heldTimerStepName({ stepName: 'Visa', stepKey: 'visa' }), 'Visa');
  assert.equal(heldTimerStepName({ stepName: null, stepKey: 'visa' }), 'visa');
  assert.equal(heldTimerStepName({ stepName: ' ', stepKey: 'visa' }), 'visa');
});

test('succès : effet annoncé à venir, jamais « exécuté » ; sans effet : « déjà traitée »', () => {
  const ok = releaseOutcome(true);
  assert.equal(ok.type, 'success');
  assert.match(ok.text, /sera appliqué/);
  assert.doesNotMatch(ok.text, /exécuté/);
  const none = releaseOutcome(false);
  assert.equal(none.type, 'info');
  assert.match(none.text, /déjà traitée/);
  assert.notEqual(releaseOutcome(true, createTranslator('en').t).text, ok.text);
});

test('erreurs : 403 et 409 expliqués, panne sans détail du serveur', () => {
  assert.match(releaseErrorMessage(new WorkflowApiError(403, 'x')), /réservée à l’administration/);
  assert.match(releaseErrorMessage(new WorkflowApiError(409, 'x')), /a changé/);
  assert.doesNotMatch(releaseErrorMessage(new WorkflowApiError(500, 'trace interne')), /trace interne/);
});

test('journal : timer.held, timer.released et timer.overdue_executed lisibles', () => {
  for (const eventType of ['timer.held', 'timer.released', 'timer.overdue_executed']) {
    const d = describeEvent({ eventType, actorKind: 0, actorUserGroupId: null });
    assert.equal(d.family, 'timers');
    assert.doesNotMatch(d.what, /timer|événement/);
  }
});

test('verrou d’appel unique : un second appel pendant le premier ne relance rien (Ctrl+S, double clic)', async () => {
  const flight = createSingleFlight<number>();
  let calls = 0;
  let finish: (value: number) => void = () => {};
  const task = () => {
    calls += 1;
    return new Promise<number>((resolve) => {
      finish = resolve;
    });
  };
  const first = flight(task);
  const second = flight(task);
  assert.equal(calls, 1);
  assert.equal(second, first);
  finish(7);
  assert.equal(await second, 7);
  const third = flight(task);
  assert.equal(calls, 2, 'libéré après la fin');
  finish(8);
  assert.equal(await third, 8);
});

test('verrou d’appel unique : libéré aussi après un échec', async () => {
  const flight = createSingleFlight<number>();
  await assert.rejects(flight(async () => Promise.reject(new Error('panne'))));
  assert.equal(await flight(async () => 1), 1);
});

test('instance suspendue : l’effet et la validation annoncent l’attente de la reprise', () => {
  assert.match(heldTimerEffect('reminder', undefined, true), /La relance prévue est envoyée\. L’instance est suspendue : cet effet attend sa reprise\./);
  assert.doesNotMatch(heldTimerEffect('reminder'), /suspendue/);
  assert.match(releaseOutcome(true, undefined, true).text, /à la reprise de l’instance/);
  assert.equal(releaseOutcome(false, undefined, true).type, 'info');
});

test('enregistrement redemandé pendant l’appel : rejoué à la fin seulement si la saisie a changé', async () => {
  for (const [changed, expected] of [[true, 2], [false, 1]] as const) {
    const flight = createRerunFlight();
    const releases: Array<(ok: boolean) => void> = [];
    let calls = 0;
    const task = () =>
      new Promise<boolean>((resolve) => {
        calls += 1;
        releases.push(resolve);
      });
    const first = flight(task, () => changed);
    const second = flight(task, () => changed);
    releases[0]!(true);
    await new Promise((resolve) => setTimeout(resolve, 0));
    releases[1]?.(true);
    assert.equal(await first, true);
    assert.equal(await second, true);
    assert.equal(calls, expected);
  }
});

test('enregistrement en échec : pas de rejeu automatique', async () => {
  const flight = createRerunFlight();
  let calls = 0;
  const task = async () => {
    calls += 1;
    return false;
  };
  const first = flight(task, () => true);
  void flight(task, () => true);
  assert.equal(await first, false);
  assert.equal(calls, 1);
});

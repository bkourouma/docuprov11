/**
 * Serveur d'e-mails simulé de la pile : un conteneur Mailpit par pile, publié sur 127.0.0.1
 * seulement, sans volume (`--rm` : l'arrêter efface ses messages). Il reçoit tout ce que l'API et le
 * worker envoient et n'expédie rien. Lecture par les tests : support/mails.ts.
 */
import { MAIL_CONTAINER, MAIL_HTTP_PORT, MAIL_IMAGE, MAIL_SMTP_PORT, MAIL_URL } from '../env';
import { capture, sleep } from './proc';

async function ready(): Promise<boolean> {
  try {
    const res = await fetch(`${MAIL_URL}/readyz`, { signal: AbortSignal.timeout(2000) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Vrai si LE conteneur de cette pile tourne et répond. */
export async function mailRunning(): Promise<boolean> {
  const res = capture('docker', ['inspect', '-f', '{{.State.Running}}', MAIL_CONTAINER]);
  return res.status === 0 && res.stdout.trim() === 'true' && (await ready());
}

/** Démarre le conteneur s'il ne tourne pas, puis vide la boîte. */
export async function ensureMail(): Promise<void> {
  if (!(await mailRunning())) {
    // Conteneur du même nom resté arrêté (Docker redémarré avant le `--rm`) : il est à cette pile.
    capture('docker', ['rm', '-f', MAIL_CONTAINER]);
    const res = capture('docker', [
      'run',
      '-d',
      '--rm',
      '--name',
      MAIL_CONTAINER,
      '--label',
      'docupro-e2e=1',
      '-p',
      `127.0.0.1:${MAIL_SMTP_PORT}:1025`,
      '-p',
      `127.0.0.1:${MAIL_HTTP_PORT}:8025`,
      MAIL_IMAGE,
      '--max',
      '20000',
      '--smtp-disable-rdns',
      '--disable-version-check',
      // Pannes simulées à la demande d'un test (`mails.simulerPanne`), aucune par défaut.
      '--enable-chaos',
    ]);
    if (res.status !== 0) {
      throw new Error(
        `[e2e] docker run ${MAIL_CONTAINER} a échoué : ${res.stderr.trim()}\n` +
          `L'image ${MAIL_IMAGE} est-elle présente (docker images) ? Les ports ${MAIL_SMTP_PORT} et ${MAIL_HTTP_PORT} sont-ils libres ?`,
      );
    }
  }
  for (let i = 0; i < 60; i++) {
    if (await ready()) {
      await fetch(`${MAIL_URL}/api/v1/messages`, { method: 'DELETE' });
      return;
    }
    await sleep(250);
  }
  throw new Error(
    `[e2e] ${MAIL_CONTAINER} ne répond pas sur ${MAIL_URL} (docker logs ${MAIL_CONTAINER})`,
  );
}

/** Arrête (et supprime, `--rm`) le conteneur de la pile. */
export function stopMail(): void {
  if (capture('docker', ['inspect', MAIL_CONTAINER]).status === 0)
    capture('docker', ['stop', '-t', '2', MAIL_CONTAINER]);
}

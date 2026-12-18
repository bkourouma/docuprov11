import { mkdtemp, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { evaluateBackupAttestation } from './attestation';

const NOW = new Date('2026-12-18T12:00:00Z');
const HOUR = 3_600_000;

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'reprise-att-'));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

async function backupFile(name: string, content: string, ageMs: number): Promise<string> {
  const file = join(dir, name);
  await writeFile(file, content);
  const when = new Date(NOW.getTime() - ageMs);
  await utimes(file, when, when);
  return file;
}

describe('attestation de sauvegarde', () => {
  it('refuse l\'absence d\'attestation', async () => {
    expect((await evaluateBackupAttestation({}, NOW)).status).toBe('non-fournie');
  });

  it('accepte un fichier existant, non vide, de moins de 24 h', async () => {
    const file = await backupFile('ok.dump', 'donnees', 3 * HOUR);
    const result = await evaluateBackupAttestation({ backupFile: file }, NOW);
    expect(result).toMatchObject({ status: 'ok', kind: 'fichier', ageHours: 3 });
  });

  it('refuse un fichier introuvable, vide, ou un dossier', async () => {
    expect((await evaluateBackupAttestation({ backupFile: join(dir, 'absent.dump') }, NOW)).status).toBe('absente');
    const empty = await backupFile('vide.dump', '', HOUR);
    expect((await evaluateBackupAttestation({ backupFile: empty }, NOW)).status).toBe('vide');
    expect((await evaluateBackupAttestation({ backupFile: dir }, NOW)).status).toBe('invalide');
  });

  it('refuse un fichier périmé (plus de 24 h) mais accepte 23 h 59', async () => {
    const old = await backupFile('vieux.dump', 'x', 24 * HOUR + 60_000);
    expect((await evaluateBackupAttestation({ backupFile: old }, NOW)).status).toBe('perimee');
    const edge = await backupFile('limite.dump', 'x', 24 * HOUR - 60_000);
    expect((await evaluateBackupAttestation({ backupFile: edge }, NOW)).status).toBe('ok');
  });

  it('refuse un fichier daté du futur', async () => {
    const future = await backupFile('futur.dump', 'x', -2 * HOUR);
    expect((await evaluateBackupAttestation({ backupFile: future }, NOW)).status).toBe('future');
  });

  it('horodatage déclaré : valide, périmé, futur, illisible', async () => {
    expect((await evaluateBackupAttestation({ backupAt: '2026-12-18T09:00:00Z' }, NOW)).status).toBe('ok');
    expect((await evaluateBackupAttestation({ backupAt: '2026-12-17T11:00:00Z' }, NOW)).status).toBe('perimee');
    expect((await evaluateBackupAttestation({ backupAt: '2026-12-18T15:00:00Z' }, NOW)).status).toBe('future');
    expect((await evaluateBackupAttestation({ backupAt: 'hier soir' }, NOW)).status).toBe('invalide');
    expect((await evaluateBackupAttestation({ backupAt: '2026-12-18' }, NOW)).status).toBe('invalide');
    expect((await evaluateBackupAttestation({ backupAt: '2026-12-18T10:00:00+01:00' }, NOW)).status).toBe('ok');
  });

  it('refuse les deux formes à la fois', async () => {
    expect((await evaluateBackupAttestation({ backupFile: 'a', backupAt: '2026-12-18T09:00:00Z' }, NOW)).status).toBe('invalide');
  });
});

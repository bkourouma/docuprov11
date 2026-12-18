// Attestation de sauvegarde (FR-050) : la reprise refuse de s'exécuter sans sauvegarde complète de
// moins de 24 heures. L'outil ne produit JAMAIS de sauvegarde lui-même : il vérifie seulement une
// attestation fournie par l'opérateur, soit un fichier de sauvegarde (existant, non vide, modifié
// depuis moins de 24 h), soit un horodatage déclaré (ISO 8601, ni futur ni plus ancien que 24 h).
import { stat } from 'node:fs/promises';

export const BACKUP_MAX_AGE_MS = 24 * 60 * 60 * 1000;

/** Tolérance sur l'horloge : un horodatage « futur » de quelques secondes n'est pas refusé. */
export const BACKUP_FUTURE_TOLERANCE_MS = 60 * 1000;

export type BackupStatus = 'ok' | 'non-fournie' | 'absente' | 'vide' | 'perimee' | 'future' | 'invalide';

export interface BackupAttestation {
  status: BackupStatus;
  kind?: 'fichier' | 'horodatage-declare';
  /** Date de la sauvegarde (ISO 8601 UTC), si connue. */
  at?: string;
  ageHours?: number;
  /** Fichier attesté (chemin tel que fourni) et taille, pour le rapport. */
  file?: string;
  bytes?: number;
  detail: string;
}

export interface BackupInput {
  backupFile?: string;
  backupAt?: string;
}

const ISO_8601 = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/;

function hours(ms: number): number {
  return Math.round((ms / 3_600_000) * 100) / 100;
}

function evaluateDate(at: Date, now: Date): Pick<BackupAttestation, 'status' | 'ageHours' | 'at' | 'detail'> {
  const age = now.getTime() - at.getTime();
  const base = { at: at.toISOString(), ageHours: hours(age) };
  if (age < -BACKUP_FUTURE_TOLERANCE_MS) {
    return { ...base, status: 'future', detail: 'La date de la sauvegarde est dans le futur.' };
  }
  if (age > BACKUP_MAX_AGE_MS) {
    return { ...base, status: 'perimee', detail: `La sauvegarde date de ${hours(age)} h (maximum 24 h).` };
  }
  return { ...base, status: 'ok', detail: `Sauvegarde attestée il y a ${hours(Math.max(age, 0))} h.` };
}

/** Évalue l'attestation (sans rien exécuter). `now` est injectable pour les tests. */
export async function evaluateBackupAttestation(input: BackupInput, now: Date = new Date()): Promise<BackupAttestation> {
  if (input.backupFile !== undefined && input.backupAt !== undefined) {
    return { status: 'invalide', detail: 'Fournir --backup-file OU --backup-at, pas les deux.' };
  }
  if (input.backupFile !== undefined) {
    let info;
    try {
      info = await stat(input.backupFile);
    } catch {
      return { status: 'absente', kind: 'fichier', file: input.backupFile, detail: 'Le fichier de sauvegarde indiqué est introuvable.' };
    }
    if (!info.isFile()) {
      return { status: 'invalide', kind: 'fichier', file: input.backupFile, detail: 'Le chemin de sauvegarde indiqué n\'est pas un fichier.' };
    }
    if (info.size === 0) {
      return { status: 'vide', kind: 'fichier', file: input.backupFile, bytes: 0, detail: 'Le fichier de sauvegarde est vide.' };
    }
    return { ...evaluateDate(info.mtime, now), kind: 'fichier', file: input.backupFile, bytes: info.size };
  }
  if (input.backupAt !== undefined) {
    const value = input.backupAt.trim();
    const parsed = new Date(value);
    if (!ISO_8601.test(value) || Number.isNaN(parsed.getTime())) {
      return { status: 'invalide', kind: 'horodatage-declare', detail: 'Horodatage illisible : format ISO 8601 attendu (ex. 2026-12-18T22:30:00Z).' };
    }
    return { ...evaluateDate(parsed, now), kind: 'horodatage-declare' };
  }
  return { status: 'non-fournie', detail: 'Aucune attestation de sauvegarde fournie (--backup-file ou --backup-at).' };
}

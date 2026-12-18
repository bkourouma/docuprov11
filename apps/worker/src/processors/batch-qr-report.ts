import type { OpeningCategory } from './segment';
import type { RejectedQr } from './page-source';

/**
 * Rapport des QR rejetés d'un lot, persisté sur `acquisition_batch.qr_report` (JSON versionné).
 * Aucun identifiant de cible n'y figure : seulement le numéro de page (1-based, par fichier du
 * lot), le type de cible et une raison générique.
 */
export type BatchQrReport = {
  version: 1;
  rejectedQr: BatchQrIncident[];
};

export type BatchQrIncident = {
  /** Rang du fichier dans le lot (1-based, ordre alphabétique du dépôt). */
  file: number;
  /** Numéro de page dans le fichier (1-based). */
  page: number;
  reason: 'target_not_found';
  targetKind: OpeningCategory;
  /** Date de traitement (ISO 8601, UTC). */
  recordedAt: string;
};

/** Sans incident : `null` (la colonne reste vide). Sinon un rapport complet, remplaçant le précédent. */
export function buildQrReport(
  rejected: RejectedQr[],
  now: Date = new Date(),
): BatchQrReport | null {
  if (rejected.length === 0) return null;
  const recordedAt = now.toISOString();
  return {
    version: 1,
    rejectedQr: rejected.map((r) => ({
      file: r.fileIndex + 1,
      page: r.pageIndex + 1,
      reason: r.reason,
      targetKind: r.category,
      recordedAt,
    })),
  };
}

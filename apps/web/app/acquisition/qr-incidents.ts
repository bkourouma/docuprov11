/** Champs de `GET /batches/:id` sur les intercalaires QR ignorés. */
export interface BatchQrFields {
  qrIncidentCount?: number;
  qrReport?: { rejectedQr?: ReadonlyArray<{ file: number; page: number }> };
}

export interface QrIncidents {
  count: number;
  /** Fichier (rang dans le lot) et page : les seuls détails montrés à l'écran. */
  pages: { file: number; page: number }[];
}

/** Intercalaires QR ignorés d'un lot, ou `null` s'il n'y en a aucun. */
export function qrIncidents(status: BatchQrFields | null | undefined): QrIncidents | null {
  const count = status?.qrIncidentCount ?? 0;
  if (!(count > 0)) return null;
  const pages = (status?.qrReport?.rejectedQr ?? []).map(({ file, page }) => ({ file, page }));
  return { count, pages };
}

// Réécriture des chemins des documents scannés : `mail_scanned_document.file_path` désigne un chemin
// disque absolu sous ARCHIVES/_courriers-scans ; il doit désigner ARCHIVES/<tenantId>/_courriers-scans.
import { isAbsolute, join, relative, resolve } from 'node:path';

import type { ScannedRow } from './catalog-sql';

export const SCANS_DIRNAME = '_courriers-scans';

export interface ScanRewritePlan {
  updates: Array<{ id: number; from: string; to: string }>;
  alreadyNew: number;
  withoutPath: number;
  outsideLegacyDir: number;
}

function inside(base: string, target: string): string | null {
  const rel = relative(base, target);
  if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null;
  return rel;
}

/** Calcule les nouveaux chemins (fonction pure). Une ligne hors de l'ancien dossier n'est jamais modifiée. */
export function planScanRewrite(rows: readonly ScannedRow[], archivesRoot: string, tenantId: number): ScanRewritePlan {
  const root = resolve(archivesRoot);
  const legacyDir = join(root, SCANS_DIRNAME);
  const newDir = join(root, String(tenantId), SCANS_DIRNAME);
  const plan: ScanRewritePlan = { updates: [], alreadyNew: 0, withoutPath: 0, outsideLegacyDir: 0 };
  for (const row of rows) {
    if (row.filePath === null || row.filePath.trim() === '') {
      plan.withoutPath += 1;
      continue;
    }
    const target = resolve(row.filePath);
    const rel = inside(legacyDir, target);
    if (rel !== null) {
      plan.updates.push({ id: row.id, from: row.filePath, to: join(newDir, rel) });
    } else if (inside(newDir, target) !== null) {
      plan.alreadyNew += 1;
    } else {
      plan.outsideLegacyDir += 1;
    }
  }
  return plan;
}

// Déplacement des fichiers du coffre vers ARCHIVES/<tenantId>/… : liste issue de la base
// (document_file), dossiers spéciaux (collab, _branding, _courriers-scans), dépôts d'acquisition
// (_incoming). Chaque déplacement est inscrit au journal ; en cas d'erreur l'appelant annule.
import { existsSync } from 'node:fs';
import { open, readdir, stat } from 'node:fs/promises';
import { join, resolve } from 'node:path';

import {
  listTree,
  relocateLegacyDir,
  relocateLegacyFiles,
  relocateLegacyIncoming,
  sha256File,
  tenantRootDir,
  INCOMING_DIRNAME,
  type RelocateDirReport,
  type RelocateFileRef,
  type RelocateReport,
} from '@archivage/storage';

import type { FileRefRow } from './catalog-sql';
import type { RepriseJournal } from './journal';
import type { Anomaly, FileGroupReport } from './report';

/** Dossiers de l'ancien rangement, déplacés tels quels sous le dossier du tenant. */
export const LEGACY_DIRECTORIES = ['collab', '_branding', '_courriers-scans'] as const;

const EXTENSION_RE = /^\.?[A-Za-z0-9]{0,16}$/;

export class InterruptedError extends Error {
  readonly code = 'REPRISE_INTERRUPTED';
  constructor() {
    super('Reprise interrompue par l\'opérateur.');
    this.name = 'InterruptedError';
  }
}

export interface FileStepOptions {
  archivesRoot: string;
  tenantId: number;
  refs: readonly FileRefRow[];
  dryRun: boolean;
  journal: RepriseJournal;
  /** Fichiers dont le contrôle SHA-256 est toujours fait (scellés). */
  alwaysVerify: ReadonlySet<number>;
  verifySample?: number;
  /** Retourne vrai pour demander l'arrêt (signal) : lève `InterruptedError` après l'opération en cours. */
  shouldStop?: () => boolean;
}

export interface FileStepResult {
  flat: RelocateReport;
  directories: Array<{ name: string; report: RelocateDirReport }>;
  incoming: { plannedOrMoved: number[]; files: number; bytes: number };
  groups: FileGroupReport[];
  invalidRefs: number[];
  /** Empreintes par fichier (identifiant) : avant et après déplacement. */
  hashes: { before: Map<number, string>; after: Map<number, string> };
  hashChecked: number;
  hashDifferentFromDatabase: number;
  orphanFlat: { files: number; bytes: number };
  legacyLeftovers: number;
  anomalies: Anomaly[];
}

function groupFromFlat(report: RelocateReport): FileGroupReport {
  return {
    name: 'fichiers du coffre (document_file)',
    moved: report.moved,
    alreadyInPlace: report.alreadyInPlace,
    missing: report.missing,
    deduplicated: report.deduplicated,
    conflicts: report.conflicts,
    bytes: report.bytes,
  };
}

function groupFromDir(name: string, report: RelocateDirReport): FileGroupReport {
  return {
    name,
    moved: report.moved,
    alreadyInPlace: report.alreadyInPlace,
    missing: 0,
    deduplicated: report.deduplicated,
    conflicts: report.conflicts,
    bytes: report.bytes,
  };
}

function flatName(ref: RelocateFileRef): string {
  const ext = ref.extension.startsWith('.') || ref.extension === '' ? ref.extension : `.${ref.extension}`;
  return `${ref.fileId}${ext}`;
}

/** Fichiers à plat qui ne sont pas référencés en base (laissés en place, signalés). */
async function scanOrphans(root: string, referenced: ReadonlySet<string>): Promise<{ files: number; bytes: number }> {
  const out = { files: 0, bytes: 0 };
  let names: string[];
  try {
    names = await readdir(root);
  } catch {
    return out;
  }
  for (const name of names) {
    if (!/^\d+(\.[A-Za-z0-9]{0,16})?$/.test(name) || referenced.has(name)) continue;
    const info = await stat(join(root, name));
    if (!info.isFile()) continue;
    out.files += 1;
    out.bytes += info.size;
  }
  return out;
}

/** Plan ou exécution du déplacement (selon `dryRun`). Ne touche jamais à la base. */
export async function relocateAll(options: FileStepOptions): Promise<FileStepResult> {
  const root = resolve(options.archivesRoot);
  const anomalies: Anomaly[] = [];
  const invalidRefs: number[] = [];
  const refs: RelocateFileRef[] = [];
  const dbHashes = new Map<number, string | null>();
  for (const ref of options.refs) {
    if (!Number.isSafeInteger(ref.fileId) || ref.fileId <= 0 || !EXTENSION_RE.test(ref.extension)) {
      invalidRefs.push(ref.fileId);
      continue;
    }
    refs.push({ fileId: ref.fileId, extension: ref.extension });
    dbHashes.set(ref.fileId, ref.hash);
  }
  if (invalidRefs.length > 0) {
    anomalies.push({
      severity: 'warning',
      code: 'file-reference-invalid',
      message: `${invalidRefs.length} référence(s) de fichier invalide(s) (identifiant ou extension) ignorée(s) : ${invalidRefs.slice(0, 20).join(', ')}.`,
    });
  }

  const step = options.verifySample ? Math.max(1, Math.ceil(refs.length / options.verifySample)) : 1;
  const guard = (): void => {
    if (options.shouldStop?.()) throw new InterruptedError();
  };
  const onApplied = (entry: Parameters<RepriseJournal['append']>[0]): void => {
    options.journal.append(entry);
    guard();
  };

  // 1) Fichiers référencés par la base.
  const flat = await relocateLegacyFiles({
    archivesRoot: root,
    tenantId: options.tenantId,
    files: refs,
    dryRun: options.dryRun,
    shouldVerify: (index, name) => {
      const id = Number.parseInt(name, 10);
      return options.alwaysVerify.has(id) || index % step === 0;
    },
    onApplied: options.dryRun ? undefined : onApplied,
  });

  // 2) Dossiers spéciaux.
  const directories: FileStepResult['directories'] = [];
  const tenantRoot = tenantRootDir(root, options.tenantId);
  for (const name of LEGACY_DIRECTORIES) {
    const report = await relocateLegacyDir({
      from: join(root, name),
      to: join(tenantRoot, name),
      dryRun: options.dryRun,
      onApplied: options.dryRun ? undefined : onApplied,
    });
    directories.push({ name, report });
  }

  // 3) Dépôts d'acquisition à plat (dossier par lot).
  const incomingTree = await listTree(join(root, INCOMING_DIRNAME));
  const incomingIds = await relocateLegacyIncoming({
    archivesRoot: root,
    tenantId: options.tenantId,
    dryRun: options.dryRun,
    onApplied: options.dryRun ? undefined : onApplied,
  });
  const movedPrefixes = new Set(incomingIds.map(String));
  const incomingMovedFiles = incomingTree.filter((entry) => movedPrefixes.has(entry.relativePath.split('/')[0] as string));

  // Empreintes.
  const hashes = { before: new Map<number, string>(), after: new Map<number, string>() };
  let hashChecked = 0;
  let hashDifferentFromDatabase = 0;
  for (const detail of flat.details) {
    if (detail.sha256Before !== undefined) {
      hashes.before.set(detail.fileId, detail.sha256Before);
      hashChecked += 1;
      const expected = dbHashes.get(detail.fileId);
      if (expected && expected.toLowerCase() !== detail.sha256Before) hashDifferentFromDatabase += 1;
    }
    if (detail.sha256After !== undefined) hashes.after.set(detail.fileId, detail.sha256After);
  }

  // Anomalies (agrégées : une ligne par nature, avec un échantillon des fichiers concernés).
  const SAMPLE = 20;
  const missing = flat.details.filter((d) => d.outcome === 'missing');
  if (missing.length > 0) {
    anomalies.push({
      severity: 'warning',
      code: 'file-missing',
      message: `${missing.length} fichier(s) référencé(s) en base mais introuvables (ni à plat ni dans le dossier du tenant), par exemple : ${missing.slice(0, SAMPLE).map(flatName).join(', ')}.`,
    });
  }
  const conflicting = flat.details.filter((d) => d.outcome === 'conflict');
  if (conflicting.length > 0) {
    anomalies.push({
      severity: 'error',
      code: 'file-conflict',
      message: `${conflicting.length} fichier(s) présent(s) aux deux emplacements avec un contenu différent (rien n'a été touché), par exemple : ${conflicting.slice(0, SAMPLE).map(flatName).join(', ')}.`,
    });
  }
  for (const { name, report } of directories) {
    for (const detail of report.details) {
      if (detail.outcome === 'conflict') {
        anomalies.push({ severity: 'error', code: 'file-conflict', message: `${name}/${detail.relativePath} présent aux deux emplacements avec un contenu différent : rien n'a été touché.` });
      }
    }
  }
  if (hashDifferentFromDatabase > 0) {
    anomalies.push({
      severity: 'warning',
      code: 'hash-differs-from-database',
      message: `${hashDifferentFromDatabase} fichier(s) dont l'empreinte SHA-256 diffère de celle enregistrée en base (écart antérieur à la reprise, contenu inchangé par le déplacement).`,
    });
  }

  const orphanFlat = await scanOrphans(root, new Set(refs.map(flatName)));
  if (orphanFlat.files > 0) {
    anomalies.push({ severity: 'info', code: 'orphan-flat-files', message: `${orphanFlat.files} fichier(s) à plat non référencé(s) en base : laissés en place.` });
  }

  // Restes à l'ancien emplacement des dépôts (un lot déjà présent côté tenant n'est pas écrasé).
  let legacyLeftovers = 0;
  if (!options.dryRun && existsSync(join(root, INCOMING_DIRNAME))) {
    legacyLeftovers = (await readdir(join(root, INCOMING_DIRNAME))).length;
    if (legacyLeftovers > 0) {
      anomalies.push({ severity: 'error', code: 'incoming-leftover', message: `${legacyLeftovers} élément(s) restent dans ${INCOMING_DIRNAME} à l'ancien emplacement (lot déjà présent côté tenant) : à examiner.` });
    }
  }

  const groups: FileGroupReport[] = [groupFromFlat(flat), ...directories.map((d) => groupFromDir(d.name, d.report))];
  groups.push({
    name: INCOMING_DIRNAME,
    moved: incomingMovedFiles.length,
    alreadyInPlace: 0,
    missing: 0,
    deduplicated: 0,
    conflicts: 0,
    bytes: incomingMovedFiles.reduce((sum, entry) => sum + entry.bytes, 0),
  });

  return {
    flat,
    directories,
    incoming: {
      plannedOrMoved: incomingIds,
      files: incomingMovedFiles.length,
      bytes: incomingMovedFiles.reduce((sum, entry) => sum + entry.bytes, 0),
    },
    groups,
    invalidRefs,
    hashes,
    hashChecked,
    hashDifferentFromDatabase,
    orphanFlat,
    legacyLeftovers,
    anomalies,
  };
}

/** Contrôle d'ouverture : ouvre chaque fichier et lit son premier octet. Renvoie les chemins en échec. */
export async function checkOpenable(paths: readonly string[]): Promise<{ checked: number; failed: string[] }> {
  const failed: string[] = [];
  const buffer = Buffer.alloc(1);
  for (const path of paths) {
    try {
      const handle = await open(path, 'r');
      try {
        await handle.read(buffer, 0, 1, 0);
      } finally {
        await handle.close();
      }
    } catch {
      failed.push(path);
    }
  }
  return { checked: paths.length, failed };
}

/** Chemin final d'un fichier du coffre : ARCHIVES/<tenantId>/<fileId><ext>. */
export function finalPathOf(archivesRoot: string, tenantId: number, ref: RelocateFileRef): string {
  return join(tenantRootDir(archivesRoot, tenantId), flatName(ref));
}

export { sha256File };

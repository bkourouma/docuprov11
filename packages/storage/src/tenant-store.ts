// Tests : ce paquet n'a pas de script `test` ; son comportement est couvert par
// apps/api/src/cli/reprise/storage-relocate.spec.ts et apps/api/src/modules/archives/tenant-file-store.spec.ts
// (à lancer avec `pnpm --filter @archivage/api test`).
//
// Coffre de fichiers par tenant : ARCHIVES/<tenantId>/{fileId}{extension} (FR-015).
//
// Le contenu existant (installation d'origine = premier tenant) vit à plat sous la racine, sous la
// forme {fileId}{extension}. `TenantFileStore` l'écrit désormais dans le dossier du tenant et reste
// capable de relire l'ancien emplacement, mais UNIQUEMENT pour le premier tenant : aucun autre
// tenant ne peut ainsi atteindre un fichier resté à plat. `relocateLegacyFiles` déplace
// physiquement ce contenu sans perte (appelé par la migration des données).

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, type ReadStream } from 'node:fs';
import { access, copyFile, cp, mkdir, readdir, readFile, rename, rm, rmdir, stat, unlink, writeFile } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';

import type { FileStore } from './index';

/** Tenant de l'installation d'origine : seul à pouvoir relire l'ancien rangement à plat. */
export const LEGACY_TENANT_ID = 1;

/** Dossier de dépôt (acquisition) sous la racine du tenant. */
export const INCOMING_DIRNAME = '_incoming';

const EXTENSION_RE = /^\.?[A-Za-z0-9]{0,16}$/;

function assertTenantId(tenantId: number): void {
  if (!Number.isSafeInteger(tenantId) || tenantId <= 0) {
    throw new RangeError('Identifiant de tenant invalide pour le coffre de fichiers.');
  }
}

function assertFileId(fileId: number): void {
  if (!Number.isSafeInteger(fileId) || fileId <= 0) {
    throw new RangeError('Identifiant de fichier invalide.');
  }
}

function fileName(fileId: number, extension: string): string {
  assertFileId(fileId);
  if (!EXTENSION_RE.test(extension)) throw new RangeError('Extension de fichier invalide.');
  const ext = extension.startsWith('.') || extension === '' ? extension : `.${extension}`;
  return `${fileId}${ext}`;
}

/** Racine du coffre d'un tenant : ARCHIVES/<tenantId>. */
export function tenantRootDir(archivesRoot: string, tenantId: number): string {
  assertTenantId(tenantId);
  return join(resolve(archivesRoot), String(tenantId));
}

/** Dossier de dépôt d'un lot d'acquisition : ARCHIVES/<tenantId>/_incoming/<batchId>. */
export function tenantIncomingDir(archivesRoot: string, tenantId: number, batchId: number): string {
  if (!Number.isSafeInteger(batchId) || batchId <= 0) throw new RangeError('Identifiant de lot invalide.');
  return join(tenantRootDir(archivesRoot, tenantId), INCOMING_DIRNAME, String(batchId));
}

/** Ancien emplacement (à plat) d'un dépôt : ARCHIVES/_incoming/<batchId>. */
export function legacyIncomingDir(archivesRoot: string, batchId: number): string {
  if (!Number.isSafeInteger(batchId) || batchId <= 0) throw new RangeError('Identifiant de lot invalide.');
  return join(resolve(archivesRoot), INCOMING_DIRNAME, String(batchId));
}

export class TenantFileStore implements FileStore {
  private readonly root: string;
  private readonly tenantRoot: string;
  private readonly legacyEligible: boolean;

  constructor(archivesRoot: string, tenantId: number) {
    assertTenantId(tenantId);
    this.root = resolve(archivesRoot);
    this.tenantRoot = join(this.root, String(tenantId));
    this.legacyEligible = tenantId === LEGACY_TENANT_ID;
  }

  private tenantPath(fileId: number, extension: string): string {
    const target = join(this.tenantRoot, fileName(fileId, extension));
    if (!target.startsWith(this.tenantRoot + sep)) throw new RangeError('Chemin de fichier invalide.');
    return target;
  }

  private legacyPath(fileId: number, extension: string): string {
    return join(this.root, fileName(fileId, extension));
  }

  /** Chemin de lecture : dossier du tenant, sinon (premier tenant seulement) ancien emplacement. */
  path(fileId: number, extension: string): string {
    const own = this.tenantPath(fileId, extension);
    if (this.legacyEligible && !existsSync(own)) {
      const legacy = this.legacyPath(fileId, extension);
      if (existsSync(legacy)) return legacy;
    }
    return own;
  }

  async write(fileId: number, extension: string, data: Buffer): Promise<string> {
    const target = this.tenantPath(fileId, extension);
    await mkdir(this.tenantRoot, { recursive: true });
    await writeFile(target, data);
    return target;
  }

  read(fileId: number, extension: string): Promise<Buffer> {
    return readFile(this.path(fileId, extension));
  }

  createReadStream(fileId: number, extension: string): ReadStream {
    return createReadStream(this.path(fileId, extension));
  }

  async exists(fileId: number, extension: string): Promise<boolean> {
    try {
      await access(this.path(fileId, extension));
      return true;
    } catch {
      return false;
    }
  }

  async remove(fileId: number, extension: string): Promise<void> {
    const targets = [this.tenantPath(fileId, extension)];
    if (this.legacyEligible) targets.push(this.legacyPath(fileId, extension));
    for (const target of targets) {
      try {
        await unlink(target);
      } catch {
        /* already gone */
      }
    }
  }
}

export interface RelocateFileRef {
  fileId: number;
  extension: string;
}

export type RelocateOutcome = 'moved' | 'already-in-place' | 'missing' | 'deduplicated' | 'conflict';

export interface RelocateDetail {
  fileId: number;
  extension: string;
  outcome: RelocateOutcome;
  /** Taille du fichier en octets (absente pour un fichier manquant). */
  bytes?: number;
  /** Empreinte SHA-256 du contenu AVANT déplacement (seulement si le contrôle a été demandé). */
  sha256Before?: string;
  /** Empreinte SHA-256 du contenu APRÈS déplacement (seulement si le contrôle a été demandé). */
  sha256After?: string;
}

export interface RelocateReport {
  moved: number;
  alreadyInPlace: number;
  missing: number;
  deduplicated: number;
  conflicts: number;
  /** Volume (octets) des fichiers présents (déplacés, déjà en place, dédoublonnés, en conflit). */
  bytes: number;
  details: RelocateDetail[];
}

/** Opération réellement appliquée sur le disque, à inscrire dans un journal pour pouvoir l'annuler. */
export interface RelocateJournalEntry {
  kind: 'file' | 'dir';
  /** `moved` : déplacé de `from` vers `to` ; `deduplicated` : `from` retiré, `to` identique conservé. */
  outcome: 'moved' | 'deduplicated';
  from: string;
  to: string;
  sha256?: string;
}

/** Erreur levée quand l'empreinte d'un fichier déplacé ne correspond plus à celle d'origine. */
export class RelocateIntegrityError extends Error {
  readonly code = 'RELOCATE_INTEGRITY';
  constructor(readonly path: string) {
    super(`Empreinte SHA-256 différente après déplacement : ${path}`);
    this.name = 'RelocateIntegrityError';
  }
}

export interface RelocateHooks {
  /** Appelé APRÈS chaque opération appliquée (jamais en essai à blanc) : sert à tenir le journal. */
  onApplied?: (entry: RelocateJournalEntry) => void | Promise<void>;
  /** Contrôle SHA-256 avant/après déplacement pour ce fichier (défaut : toujours). */
  shouldVerify?: (index: number, relativeName: string) => boolean;
}

/** SHA-256 en flux : un fichier volumineux n'est jamais chargé entièrement en mémoire. */
function sha256OfFile(path: string): Promise<string> {
  return new Promise((resolvePromise, reject) => {
    const hash = createHash('sha256');
    const stream = createReadStream(path);
    stream.on('error', reject);
    stream.on('data', (chunk) => hash.update(chunk));
    stream.on('end', () => resolvePromise(hash.digest('hex')));
  });
}

/**
 * Déplace un fichier. `expectedSha256` : empreinte attendue ; en cas de copie entre volumes, la copie
 * est contrôlée AVANT de retirer l'original (en cas d'écart, la copie est supprimée et l'original
 * reste en place).
 */
async function moveFile(from: string, to: string, expectedSha256?: string): Promise<void> {
  try {
    await rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    await copyFile(from, to);
    if (expectedSha256 !== undefined && (await sha256OfFile(to)) !== expectedSha256) {
      await unlink(to).catch(() => undefined);
      throw new RelocateIntegrityError(to);
    }
    await unlink(from);
  }
}

async function moveDir(from: string, to: string): Promise<void> {
  try {
    await rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    const before = await listTree(from);
    await cp(from, to, { recursive: true });
    const after = await listTree(to);
    const same =
      before.length === after.length && before.every((f, i) => f.relativePath === after[i]?.relativePath && f.bytes === after[i]?.bytes);
    if (!same) {
      // Copie incomplète : la source reste en place, la copie partielle est retirée.
      await rm(to, { recursive: true, force: true });
      throw new RelocateIntegrityError(to);
    }
    await rm(from, { recursive: true, force: true });
  }
}

/**
 * Déplace des fichiers de l'ancien rangement à plat (ARCHIVES/{fileId}{ext}) vers le dossier d'un
 * tenant (ARCHIVES/<tenantId>/...). Sans perte et rejouable :
 * - un fichier déjà présent côté tenant et absent de l'ancien emplacement est « déjà en place » ;
 * - si les deux existent avec le même contenu, l'ancien est retiré (« dédoublonné ») ;
 * - si les deux existent avec un contenu différent, rien n'est touché (« conflit », à traiter à la main) ;
 * - un fichier introuvable aux deux endroits est signalé (« manquant »), jamais une erreur.
 * `dryRun` ne modifie rien et indique ce qui serait fait. Le contrôle SHA-256 avant/après
 * déplacement est fait pour chaque fichier (voir `RelocateHooks.shouldVerify`) ; un écart lève
 * `RelocateIntegrityError`, l'opération déjà appliquée ayant été signalée à `onApplied`.
 */
export async function relocateLegacyFiles(
  options: {
    archivesRoot: string;
    tenantId: number;
    files: Iterable<RelocateFileRef>;
    dryRun?: boolean;
  } & RelocateHooks,
): Promise<RelocateReport> {
  assertTenantId(options.tenantId);
  const root = resolve(options.archivesRoot);
  const tenantRoot = tenantRootDir(root, options.tenantId);
  const report: RelocateReport = {
    moved: 0,
    alreadyInPlace: 0,
    missing: 0,
    deduplicated: 0,
    conflicts: 0,
    bytes: 0,
    details: [],
  };
  if (!options.dryRun) await mkdir(tenantRoot, { recursive: true });

  let index = 0;
  for (const ref of options.files) {
    const name = fileName(ref.fileId, ref.extension);
    const from = join(root, name);
    const to = join(tenantRoot, name);
    const verify = options.shouldVerify ? options.shouldVerify(index, name) : true;
    index += 1;
    const sourceExists = existsSync(from);
    const targetExists = existsSync(to);
    const detail: RelocateDetail = { fileId: ref.fileId, extension: ref.extension, outcome: 'missing' };
    if (!sourceExists) {
      detail.outcome = targetExists ? 'already-in-place' : 'missing';
      if (targetExists) detail.bytes = (await stat(to)).size;
    } else if (!targetExists) {
      detail.outcome = 'moved';
      detail.bytes = (await stat(from)).size;
      if (verify) detail.sha256Before = await sha256OfFile(from);
      if (!options.dryRun) {
        await moveFile(from, to, detail.sha256Before);
        await options.onApplied?.({ kind: 'file', outcome: 'moved', from, to, sha256: detail.sha256Before });
        if (verify) {
          detail.sha256After = await sha256OfFile(to);
          if (detail.sha256After !== detail.sha256Before) throw new RelocateIntegrityError(to);
        }
      }
    } else {
      detail.bytes = (await stat(from)).size;
      const sourceHash = await sha256OfFile(from);
      const targetHash = await sha256OfFile(to);
      detail.sha256Before = sourceHash;
      detail.sha256After = targetHash;
      if (sourceHash === targetHash) {
        detail.outcome = 'deduplicated';
        if (!options.dryRun) {
          await unlink(from);
          await options.onApplied?.({ kind: 'file', outcome: 'deduplicated', from, to, sha256: sourceHash });
        }
      } else {
        detail.outcome = 'conflict';
      }
    }
    if (detail.outcome === 'moved') report.moved += 1;
    else if (detail.outcome === 'already-in-place') report.alreadyInPlace += 1;
    else if (detail.outcome === 'missing') report.missing += 1;
    else if (detail.outcome === 'deduplicated') report.deduplicated += 1;
    else report.conflicts += 1;
    report.bytes += detail.bytes ?? 0;
    report.details.push(detail);
  }
  return report;
}

/**
 * Déplace les dépôts d'acquisition restés à plat (ARCHIVES/_incoming/<lot>) vers
 * ARCHIVES/<tenantId>/_incoming/<lot>. Les lots dont le dossier existe déjà côté tenant sont laissés
 * tels quels. Renvoie les numéros de lot déplacés. `onApplied` (journal) est appelé après chaque
 * dossier déplacé.
 */
export async function relocateLegacyIncoming(options: {
  archivesRoot: string;
  tenantId: number;
  dryRun?: boolean;
  onApplied?: RelocateHooks['onApplied'];
}): Promise<number[]> {
  assertTenantId(options.tenantId);
  const root = resolve(options.archivesRoot);
  const legacyRoot = join(root, INCOMING_DIRNAME);
  let entries: string[];
  try {
    entries = await readdir(legacyRoot);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
  const moved: number[] = [];
  for (const entry of entries) {
    if (!/^\d+$/.test(entry)) continue;
    const batchId = Number(entry);
    if (!Number.isSafeInteger(batchId) || batchId <= 0) continue;
    const from = join(legacyRoot, entry);
    if (!(await stat(from)).isDirectory()) continue;
    const to = tenantIncomingDir(root, options.tenantId, batchId);
    if (existsSync(to)) continue;
    if (!options.dryRun) {
      await mkdir(join(tenantRootDir(root, options.tenantId), INCOMING_DIRNAME), { recursive: true });
      await moveDir(from, to);
      await options.onApplied?.({ kind: 'dir', outcome: 'moved', from, to });
    }
    moved.push(batchId);
  }
  if (!options.dryRun && moved.length > 0) {
    // Le dossier à plat est retiré seulement s'il est vide.
    await rmdir(legacyRoot).catch(() => undefined);
  }
  return moved;
}

/** Fichier d'une arborescence : chemin relatif (séparateur `/`) et taille. */
export interface TreeEntry {
  relativePath: string;
  bytes: number;
}

/** Liste récursive (triée) des fichiers d'un dossier ; liste vide si le dossier n'existe pas. */
export async function listTree(dir: string): Promise<TreeEntry[]> {
  const base = resolve(dir);
  const out: TreeEntry[] = [];
  async function walk(current: string): Promise<void> {
    let names: string[];
    try {
      names = await readdir(current);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT' || (error as NodeJS.ErrnoException).code === 'ENOTDIR') return;
      throw error;
    }
    for (const name of names.sort()) {
      const full = join(current, name);
      const info = await stat(full);
      if (info.isDirectory()) await walk(full);
      else out.push({ relativePath: relative(base, full).split(sep).join('/'), bytes: info.size });
    }
  }
  await walk(base);
  return out;
}

export interface RelocateDirDetail {
  relativePath: string;
  outcome: Exclude<RelocateOutcome, 'missing'>;
  bytes: number;
  sha256Before?: string;
  sha256After?: string;
}

export interface RelocateDirReport {
  /** Le dossier d'origine existait-il au début ? */
  sourceExisted: boolean;
  moved: number;
  deduplicated: number;
  conflicts: number;
  /** Fichiers déjà présents côté destination et absents de l'origine. */
  alreadyInPlace: number;
  bytes: number;
  details: RelocateDirDetail[];
}

/**
 * Déplace TOUT le contenu d'un dossier vers un autre (ex. ARCHIVES/collab -> ARCHIVES/<tenantId>/collab),
 * fichier par fichier, sans perte et de façon rejouable, avec les mêmes issues que `relocateLegacyFiles` :
 * déplacé, déjà en place, dédoublonné (contenu identique : l'original est retiré), conflit (contenu
 * différent : rien n'est touché). L'empreinte SHA-256 est calculée avant et après chaque déplacement.
 * Les sous-dossiers d'origine devenus vides sont retirés. Un dossier d'origine absent n'est pas une
 * erreur (`sourceExisted: false`). `dryRun` ne modifie rien.
 */
export async function relocateLegacyDir(
  options: { from: string; to: string; dryRun?: boolean } & RelocateHooks,
): Promise<RelocateDirReport> {
  const from = resolve(options.from);
  const to = resolve(options.to);
  if (from === to || to.startsWith(from + sep)) {
    throw new RangeError('La destination ne peut pas être dans le dossier d\'origine.');
  }
  const sourceEntries = await listTree(from);
  const report: RelocateDirReport = {
    sourceExisted: existsSync(from),
    moved: 0,
    deduplicated: 0,
    conflicts: 0,
    alreadyInPlace: 0,
    bytes: 0,
    details: [],
  };
  const sourceNames = new Set(sourceEntries.map((entry) => entry.relativePath));
  let index = 0;
  for (const entry of sourceEntries) {
    const source = join(from, ...entry.relativePath.split('/'));
    const target = join(to, ...entry.relativePath.split('/'));
    const verify = options.shouldVerify ? options.shouldVerify(index, entry.relativePath) : true;
    index += 1;
    const detail: RelocateDirDetail = { relativePath: entry.relativePath, outcome: 'moved', bytes: entry.bytes };
    if (!existsSync(target)) {
      if (verify) detail.sha256Before = await sha256OfFile(source);
      if (!options.dryRun) {
        await mkdir(dirname(target), { recursive: true });
        await moveFile(source, target, detail.sha256Before);
        await options.onApplied?.({ kind: 'file', outcome: 'moved', from: source, to: target, sha256: detail.sha256Before });
        if (verify) {
          detail.sha256After = await sha256OfFile(target);
          if (detail.sha256After !== detail.sha256Before) throw new RelocateIntegrityError(target);
        }
      }
      report.moved += 1;
    } else {
      detail.sha256Before = await sha256OfFile(source);
      detail.sha256After = await sha256OfFile(target);
      if (detail.sha256Before === detail.sha256After) {
        detail.outcome = 'deduplicated';
        if (!options.dryRun) {
          await unlink(source);
          await options.onApplied?.({ kind: 'file', outcome: 'deduplicated', from: source, to: target, sha256: detail.sha256Before });
        }
        report.deduplicated += 1;
      } else {
        detail.outcome = 'conflict';
        report.conflicts += 1;
      }
    }
    report.bytes += detail.bytes;
    report.details.push(detail);
  }
  for (const entry of await listTree(to)) {
    if (!sourceNames.has(entry.relativePath)) {
      report.alreadyInPlace += 1;
      report.bytes += entry.bytes;
    }
  }
  if (!options.dryRun) await removeEmptyDirs(from);
  return report;
}

/** Retire `dir` et ses sous-dossiers s'ils sont vides (jamais un dossier qui contient encore un fichier). */
async function removeEmptyDirs(dir: string): Promise<void> {
  let names: string[];
  try {
    names = await readdir(dir);
  } catch {
    return;
  }
  for (const name of names) {
    const full = join(dir, name);
    if ((await stat(full)).isDirectory()) await removeEmptyDirs(full);
  }
  await rmdir(dir).catch(() => undefined);
}

export interface UndoReport {
  restored: number;
  /** Entrées qui n'ont pas pu être annulées (état inattendu) : à traiter à la main. */
  failed: Array<{ entry: RelocateJournalEntry; reason: string }>;
}

/**
 * Annule des opérations de déplacement dans l'ordre inverse de leur journal. `moved` : le fichier
 * (ou dossier) est remis à son emplacement d'origine, sauf si celui-ci est occupé ; `deduplicated` :
 * l'original retiré est recréé à partir de la copie identique conservée. Rejouable : une entrée
 * déjà annulée n'est pas une erreur.
 */
export async function undoRelocations(entries: readonly RelocateJournalEntry[]): Promise<UndoReport> {
  const report: UndoReport = { restored: 0, failed: [] };
  for (const entry of [...entries].reverse()) {
    try {
      if (entry.outcome === 'deduplicated') {
        if (existsSync(entry.from)) continue;
        if (!existsSync(entry.to)) throw new Error('copie conservée introuvable');
        await mkdir(dirname(entry.from), { recursive: true });
        await copyFile(entry.to, entry.from);
        report.restored += 1;
        continue;
      }
      if (!existsSync(entry.to)) {
        if (existsSync(entry.from)) continue; // déjà remis en place
        throw new Error('ni l\'origine ni la destination n\'existent');
      }
      if (existsSync(entry.from)) throw new Error('l\'emplacement d\'origine est occupé');
      await mkdir(dirname(entry.from), { recursive: true });
      if (entry.kind === 'dir') await moveDir(entry.to, entry.from);
      else await moveFile(entry.to, entry.from, entry.sha256);
      report.restored += 1;
    } catch (error) {
      report.failed.push({ entry, reason: error instanceof Error ? error.message : String(error) });
    }
  }
  return report;
}

/** Empreinte SHA-256 (hexadécimal) du contenu d'un fichier. */
export function sha256File(path: string): Promise<string> {
  return sha256OfFile(path);
}

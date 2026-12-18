// Coffre de fichiers par tenant : ARCHIVES/<tenantId>/{fileId}{extension} (FR-015).
//
// Le contenu existant (installation d'origine = premier tenant) vit à plat sous la racine, sous la
// forme {fileId}{extension}. `TenantFileStore` l'écrit désormais dans le dossier du tenant et reste
// capable de relire l'ancien emplacement, mais UNIQUEMENT pour le premier tenant : aucun autre
// tenant ne peut ainsi atteindre un fichier resté à plat. `relocateLegacyFiles` déplace
// physiquement ce contenu sans perte (appelé par la migration des données).

import { createHash } from 'node:crypto';
import { createReadStream, existsSync, type ReadStream } from 'node:fs';
import { access, copyFile, cp, mkdir, readdir, readFile, rename, rm, stat, unlink, writeFile } from 'node:fs/promises';
import { join, resolve, sep } from 'node:path';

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

export interface RelocateReport {
  moved: number;
  alreadyInPlace: number;
  missing: number;
  deduplicated: number;
  conflicts: number;
  details: Array<{ fileId: number; extension: string; outcome: RelocateOutcome }>;
}

async function sha256OfFile(path: string): Promise<string> {
  return createHash('sha256').update(await readFile(path)).digest('hex');
}

async function moveFile(from: string, to: string): Promise<void> {
  try {
    await rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    await copyFile(from, to);
    await unlink(from);
  }
}

async function moveDir(from: string, to: string): Promise<void> {
  try {
    await rename(from, to);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EXDEV') throw error;
    await cp(from, to, { recursive: true });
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
 * `dryRun` ne modifie rien et indique ce qui serait fait.
 */
export async function relocateLegacyFiles(options: {
  archivesRoot: string;
  tenantId: number;
  files: Iterable<RelocateFileRef>;
  dryRun?: boolean;
}): Promise<RelocateReport> {
  assertTenantId(options.tenantId);
  const root = resolve(options.archivesRoot);
  const tenantRoot = tenantRootDir(root, options.tenantId);
  const report: RelocateReport = {
    moved: 0,
    alreadyInPlace: 0,
    missing: 0,
    deduplicated: 0,
    conflicts: 0,
    details: [],
  };
  if (!options.dryRun) await mkdir(tenantRoot, { recursive: true });

  for (const ref of options.files) {
    const name = fileName(ref.fileId, ref.extension);
    const from = join(root, name);
    const to = join(tenantRoot, name);
    const sourceExists = existsSync(from);
    const targetExists = existsSync(to);
    let outcome: RelocateOutcome;
    if (!sourceExists) {
      outcome = targetExists ? 'already-in-place' : 'missing';
    } else if (!targetExists) {
      outcome = 'moved';
      if (!options.dryRun) await moveFile(from, to);
    } else if ((await sha256OfFile(from)) === (await sha256OfFile(to))) {
      outcome = 'deduplicated';
      if (!options.dryRun) await unlink(from);
    } else {
      outcome = 'conflict';
    }
    if (outcome === 'moved') report.moved += 1;
    else if (outcome === 'already-in-place') report.alreadyInPlace += 1;
    else if (outcome === 'missing') report.missing += 1;
    else if (outcome === 'deduplicated') report.deduplicated += 1;
    else report.conflicts += 1;
    report.details.push({ fileId: ref.fileId, extension: ref.extension, outcome });
  }
  return report;
}

/**
 * Déplace les dépôts d'acquisition restés à plat (ARCHIVES/_incoming/<lot>) vers
 * ARCHIVES/<tenantId>/_incoming/<lot>. Les lots dont le dossier existe déjà côté tenant sont laissés
 * tels quels. Renvoie les numéros de lot déplacés.
 */
export async function relocateLegacyIncoming(options: {
  archivesRoot: string;
  tenantId: number;
  dryRun?: boolean;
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
    }
    moved.push(batchId);
  }
  return moved;
}

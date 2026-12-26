import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { runAsTenant, sqlTenantFilter } from '@archivage/db';
import { DocumentState } from '@archivage/types';
import { Prisma } from '@prisma/client';
import {
  LEGACY_TENANT_ID,
  TenantFileStore,
  legacyIncomingDir,
  tenantIncomingDir,
  type FileStore,
} from '@archivage/storage';
import { prisma } from '../db';
import { logger } from '../logger';
import { buildPageStream, type IncomingFile, type RejectedQr } from './page-source';
import type { OpeningCategory } from './segment';
import { segmentPages } from './segment';
import { buildQrReport } from './batch-qr-report';
import { hasReadablePage, persistDocument, persistMergedDocument } from './ingestion';

export interface AcquisitionEnv {
  archivesPath: string;
  tesseractLang: string;
  tesseractDataPath?: string;
}

/** Donnée d'un job d'acquisition : le tenant vient de la donnée du job, jamais d'ailleurs. */
export interface AcquisitionJobPayload {
  batchId: number;
  tenantId: number;
  reprocess?: boolean;
}

/** Rapport d'un lot traité : incidents à noter au rapport du lot. */
export interface BatchReport {
  rejectedQr: RejectedQr[];
  /** Dossier par défaut du lot introuvable dans le tenant : ignoré (traité comme absent). */
  defaultDossierIgnored: boolean;
}

function assertTenantId(tenantId: unknown): asserts tenantId is number {
  if (typeof tenantId !== 'number' || !Number.isSafeInteger(tenantId) || tenantId <= 0) {
    throw new Error('Acquisition : tenant non établi pour ce lot, traitement refusé.');
  }
}

/** Dossier de dépôt d'un lot : ARCHIVES/<tenantId>/_incoming/<lot>. */
export function incomingDir(archivesPath: string, batchId: number, tenantId: number): string {
  return tenantIncomingDir(archivesPath, tenantId, batchId);
}

async function isDirectory(path: string): Promise<boolean> {
  try {
    return (await stat(path)).isDirectory();
  } catch {
    return false;
  }
}

/**
 * Dossier de dépôt effectif : celui du tenant ; pour le premier tenant seulement, à défaut,
 * l'ancien dépôt à plat (ARCHIVES/_incoming/<lot>).
 */
async function resolveIncomingDir(
  archivesPath: string,
  batchId: number,
  tenantId: number,
): Promise<string> {
  const own = tenantIncomingDir(archivesPath, tenantId, batchId);
  if (tenantId === LEGACY_TENANT_ID && !(await isDirectory(own))) {
    const legacy = legacyIncomingDir(archivesPath, batchId);
    if (await isDirectory(legacy)) return legacy;
  }
  return own;
}

/** Existence d'une cible de QR d'ouverture DANS le tenant courant (client étendu). */
async function targetExistsInTenant(category: OpeningCategory, id: number): Promise<boolean> {
  if (!Number.isSafeInteger(id) || id <= 0 || id > 2_147_483_647) return false;
  switch (category) {
    case 'DOSSIER':
      return (
        (await prisma.dossier.findUnique({
          where: { dossierId: id },
          select: { dossierId: true },
        })) != null
      );
    case 'LOCALISATION':
      return (
        (await prisma.location.findUnique({
          where: { locationId: id },
          select: { locationId: true },
        })) != null
      );
    case 'PLAN':
      return (
        (await prisma.classificationPlan.findUnique({
          where: { planId: id },
          select: { planId: true },
        })) != null
      );
    case 'TYPE_DOCUMENT':
      return (
        (await prisma.documentType.findUnique({
          where: { documentTypeId: id },
          select: { documentTypeId: true },
        })) != null
      );
    default:
      return false;
  }
}

/**
 * Résout le CLASSEMENT d'un document du lot : le type lu sur son intercalaire QR l'emporte
 * toujours, le type du lot ne servant que de repli. Pour le plan ET la confidentialité, même
 * priorité décroissante : intercalaire « Plan » du document (plan seulement — aucun intercalaire
 * de confidentialité n'existe) > choix manuel à l'ouverture du lot (`acquisition_batch.plan_id` /
 * `confidentialite_id`) > paramétrage du type retenu (`document_type_setting`).
 *
 * C'est ici, et plus dans l'écran, que la règle s'applique : depuis que l'indexation n'accepte
 * plus que les métadonnées, le classement doit être posé à la CRÉATION du document.
 */
async function classifierDuLot(
  batchTypeId: number | null,
  batchPlanId: number | null,
  batchConfidentialiteId: number | null,
) {
  // Un seul aller-retour : le paramétrage du type du lot suffit pour tous ses documents non typés.
  const settings = await prisma.documentTypeSetting.findMany({
    select: { documentTypeId: true, planId: true, confidentialiteId: true },
  });
  const planByType = new Map(settings.map((s) => [s.documentTypeId, s.planId]));
  const confByType = new Map(settings.map((s) => [s.documentTypeId, s.confidentialiteId]));

  return (qrTypeId: number | null, qrPlanId: number | null) => {
    const documentTypeId = qrTypeId ?? batchTypeId;
    const planId =
      qrPlanId ??
      batchPlanId ??
      (documentTypeId != null ? (planByType.get(documentTypeId) ?? null) : null);
    const confidentialiteId =
      batchConfidentialiteId ??
      (documentTypeId != null ? (confByType.get(documentTypeId) ?? null) : null);
    return { documentTypeId, planId, confidentialiteId };
  };
}

/** Un document du lot ne peut pas être remplacé : le lot échoue sans rien détruire. */
export class LockedBatchError extends Error {
  constructor(batchId: number) {
    super(
      `Acquisition batch ${batchId}: retraitement refusé, un document du lot est gelé, épuré ou en prêt. Aucun document supprimé.`,
    );
    this.name = 'LockedBatchError';
  }
}

/**
 * Delete documents previously produced for this batch (cascade) + their binaries (idempotence, FR-020).
 *
 * L'état des documents est relu DANS la transaction de suppression, leurs lignes verrouillées : un
 * gel ou un prêt posé depuis la mise en file est pris en compte, et aucun ne peut s'intercaler.
 */
async function clearBatchOutputs(batchId: number, fileStore: FileStore): Promise<void> {
  const files = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw(Prisma.sql`
      SELECT d.document_id FROM document d
      WHERE d.batch_id = ${batchId} AND ${sqlTenantFilter('d')}
      FOR UPDATE
    `);
    const locked = await tx.document.count({
      where: {
        batchId,
        OR: [
          { isFrozen: true },
          { documentState: DocumentState.Epure },
          { lendingDetails: { some: { returnedDate: null } } },
        ],
      },
    });
    if (locked > 0) throw new LockedBatchError(batchId);
    const own = await tx.documentFile.findMany({
      where: { version: { document: { batchId } } },
      select: { fileId: true, fileExtension: true },
    });
    await tx.document.deleteMany({ where: { batchId } });
    return own;
  });
  for (const f of files) {
    await fileStore.remove(f.fileId, f.fileExtension);
  }
}

/**
 * Traite un lot d'acquisition selon son mode :
 *  - `useIntercalaires = false` (normal) : TOUS les PDF du lot sont fusionnés en UN SEUL
 *    document, sans OCR ni découpage. Indexation manuelle ensuite.
 *  - `useIntercalaires = true` (ancien système) : découpage par intercalaire QR + OCR en
 *    PLUSIEURS documents.
 *
 * Le compteur `processedFiles` est mis à jour au fil de l'eau pour la barre de progression.
 */
export async function processBatch(
  batchId: number,
  env: AcquisitionEnv,
  tenantId: number,
): Promise<BatchReport> {
  assertTenantId(tenantId);
  return runAsTenant(tenantId, () => processBatchInTenant(batchId, env, tenantId));
}

async function processBatchInTenant(
  batchId: number,
  env: AcquisitionEnv,
  tenantId: number,
): Promise<BatchReport> {
  const report: BatchReport = { rejectedQr: [], defaultDossierIgnored: false };
  const batch = await prisma.acquisitionBatch.findUnique({ where: { batchId } });
  if (!batch) throw new Error(`Acquisition batch ${batchId} not found`);

  // Les dépôts d'origine sont lus AVANT toute suppression. `clearBatchOutputs` détruit les
  // documents du lot et leurs binaires sur disque, et rien de tout cela n'est transactionnel :
  // si le dossier `_incoming` manque (lot restauré sans ses dépôts, `_incoming` purgé), l'ordre
  // inverse effaçait le lot puis échouait sur ENOENT, sans aucun moyen de revenir en arrière.
  const dir = await resolveIncomingDir(env.archivesPath, batchId, tenantId);
  let names: string[];
  try {
    names = (await readdir(dir)).filter((n) => n.toLowerCase().endsWith('.pdf')).sort();
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      throw new Error(
        `Acquisition batch ${batchId}: dépôt introuvable (${dir}). Aucun document supprimé.`,
      );
    }
    throw error;
  }
  // Un lot n'est mis en file qu'après le dépôt d'au moins un fichier : un dossier vide signale
  // un dépôt perdu, pas un lot légitimement vide. Retraiter détruirait tout pour ne rien produire.
  if (names.length === 0) {
    throw new Error(
      `Acquisition batch ${batchId}: aucun PDF dans ${dir}. Aucun document supprimé.`,
    );
  }

  const fileStore = new TenantFileStore(env.archivesPath, tenantId);
  const setProcessed = async (n: number): Promise<void> => {
    await prisma.acquisitionBatch.update({ where: { batchId }, data: { processedFiles: n } });
  };

  // Le dossier par défaut est relu dans le tenant : introuvable, il est traité comme absent.
  let defaultDossierId: number | null = batch.dossierId;
  if (defaultDossierId != null && !(await targetExistsInTenant('DOSSIER', defaultDossierId))) {
    logger.warn({ batchId }, 'dossier par défaut du lot introuvable : ignoré');
    defaultDossierId = null;
    report.defaultDossierIgnored = true;
  }

  const classer = await classifierDuLot(
    batch.documentTypeId,
    batch.planId,
    batch.confidentialiteId,
  );

  // Rapport de QR : null sans incident ; réécrit en entier à chaque traitement (rejeu idempotent).
  let qrReport: ReturnType<typeof buildQrReport> = null;

  // Total connu dès le départ ; progression remise à zéro.
  await prisma.acquisitionBatch.update({
    where: { batchId },
    data: {
      fileCount: names.length,
      processedFiles: 0,
      status: 0,
      // Le motif d'un échec précédent ne vaut pas pour cette tentative.
      ...(hasFailure(batch.qrReport) ? { qrReport: withoutFailure(batch.qrReport) } : {}),
    },
  });
  /** Suppression des sorties précédentes, une fois le lot reconnu exploitable. */
  const replaceOutputs = async (): Promise<void> => {
    await clearBatchOutputs(batchId, fileStore);
    await prisma.acquisitionBatch.update({
      where: { batchId },
      data: { documentCount: 0, qrReport: Prisma.DbNull },
    });
  };

  if (batch.useIntercalaires) {
    // --- Ancien système : QR + OCR → plusieurs documents ---
    const files: IncomingFile[] = await Promise.all(
      names.map(async (n) => ({ bytes: new Uint8Array(await readFile(join(dir, n))) })),
    );
    const { classifications, pageText, sources, rejectedQr } = await buildPageStream(
      files,
      env.tesseractLang,
      (done) => setProcessed(done),
      env.tesseractDataPath,
      { targetExists: targetExistsInTenant },
    );
    report.rejectedQr = rejectedQr;
    qrReport = buildQrReport(rejectedQr);
    const plans = segmentPages(classifications, defaultDossierId);
    // Aucune page de contenu : le lot échoue et les documents existants sont conservés.
    if (plans.length === 0) {
      throw new Error(
        `Acquisition batch ${batchId}: aucune page de document dans les fichiers du lot. Aucun document supprimé.`,
      );
    }
    await replaceOutputs();
    let seq = 0;
    for (const plan of plans) {
      seq += 1;
      const { documentTypeId, planId, confidentialiteId } = classer(
        plan.documentTypeId,
        plan.planId,
      );
      await persistDocument({
        plan,
        seq,
        batchId,
        createdBy: batch.scannedBy,
        sources,
        pageText,
        fileStore,
        archivesPath: env.archivesPath,
        documentTypeId,
        planId,
        confidentialiteId,
      });
      await prisma.acquisitionBatch.update({ where: { batchId }, data: { documentCount: seq } });
    }
    await prisma.acquisitionBatch.update({
      where: { batchId },
      data: {
        processedFiles: names.length,
        status: 1,
        qrReport: qrReport ?? Prisma.DbNull,
      },
    });
    logger.info(
      { batchId, files: files.length, documents: plans.length, rejectedQr: rejectedQr.length },
      'batch processed (QR + OCR)',
    );
  } else {
    // --- Mode normal : tous les fichiers fusionnés en UN document, sans OCR ---
    const files: { bytes: Uint8Array; originalName: string }[] = [];
    for (const n of names) {
      files.push({
        bytes: new Uint8Array(await readFile(join(dir, n))),
        originalName: n.replace(/^\d+_/, ''),
      });
    }
    // ANO-ARC-T1-02 : lisibilité contrôlée avant toute suppression.
    if (!(await hasReadablePage(files))) {
      throw new Error(
        `Acquisition batch ${batchId}: aucune page lisible dans les fichiers du lot. Aucun document supprimé.`,
      );
    }
    await replaceOutputs();
    // Mode normal : aucun intercalaire, le classement vient donc entièrement du type du lot.
    const { documentTypeId, planId, confidentialiteId } = classer(null, null);
    await persistMergedDocument({
      files,
      batchId,
      createdBy: batch.scannedBy,
      dossierId: defaultDossierId,
      documentTypeId,
      planId,
      confidentialiteId,
      fileStore,
      archivesPath: env.archivesPath,
      onFileMerged: (done) => setProcessed(done),
    });
    await prisma.acquisitionBatch.update({
      where: { batchId },
      data: {
        documentCount: 1,
        processedFiles: names.length,
        status: 1,
        qrReport: Prisma.DbNull,
      },
    });
    logger.info(
      { batchId, files: names.length },
      'batch processed (1 document fusionné, sans OCR)',
    );
  }
  return report;
}

/** Motif d'échec lisible par l'écran, porté par `qr_report` à côté du rapport existant. */
function hasFailure(report: unknown): boolean {
  return !!report && typeof report === 'object' && 'failure' in (report as object);
}

function withoutFailure(report: unknown): Prisma.InputJsonValue {
  const { failure: _failure, ...rest } = report as Record<string, unknown>;
  return rest as Prisma.InputJsonValue;
}

async function markBatchFailed(batchId: number, locked: boolean): Promise<void> {
  const data: { status: number; qrReport?: Prisma.InputJsonValue } = { status: 2 };
  if (locked) {
    const batch = await prisma.acquisitionBatch.findUnique({
      where: { batchId },
      select: { qrReport: true },
    });
    const previous = (batch?.qrReport ?? { version: 1, rejectedQr: [] }) as Record<string, unknown>;
    data.qrReport = { ...previous, failure: 'locked-documents' } as Prisma.InputJsonValue;
  }
  await prisma.acquisitionBatch.update({ where: { batchId }, data });
}

/**
 * Point d'entrée du job d'acquisition : traite le lot dans le contexte du tenant porté par la
 * donnée du job ; en cas d'erreur, le lot passe en échec (status 2) dans le MÊME contexte, puis
 * l'erreur est relancée. Sans tenant valide dans la donnée : erreur, aucun traitement.
 */
export async function processAcquisitionJob(
  data: AcquisitionJobPayload,
  env: AcquisitionEnv,
): Promise<BatchReport> {
  const tenantId: unknown = data?.tenantId;
  assertTenantId(tenantId);
  try {
    return await processBatch(data.batchId, env, tenantId);
  } catch (err) {
    await runAsTenant(tenantId, () =>
      markBatchFailed(data.batchId, err instanceof LockedBatchError).catch(() => undefined),
    );
    throw err;
  }
}

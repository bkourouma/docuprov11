import { currentTenantId, type Prisma } from '@archivage/db';
import { BadRequestException, Injectable, Logger, NotFoundException, Optional } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, isAbsolute, join, relative, resolve } from 'node:path';
import { tenantFileStore } from '../archives/tenant-file-store';
import { t } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from '../auth/auth.types';
import { WorkflowEventBus, documentDepositedEvent } from '../workflow-triggers/bus';

/** Fichier déposé (multipart) — forme fournie par multer via @UploadedFile. */
export interface UploadedScan {
  originalname: string;
  buffer: Buffer;
  size: number;
}

/**
 * Extensions acceptées au dépôt → extension de `file_type` correspondante (§07 : le source accepte
 * pdf/jpg/jpeg/png/tiff/tif/bmp). `.jpeg`/`.tif` sont normalisées ; `.bmp` est refusée faute de
 * `file_type` seedé en V6 (l'ajouter serait une modification de référentiel, hors périmètre).
 */
const ACCEPTED_EXTENSIONS: Record<string, string> = {
  '.pdf': '.pdf',
  '.jpg': '.jpg',
  '.jpeg': '.jpg',
  '.png': '.png',
  '.tiff': '.tiff',
  '.tif': '.tiff',
};

/** Content-Type d'aperçu inline (§07 `GetContentType` du source). */
const CONTENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.tiff': 'image/tiff',
  '.tif': 'image/tiff',
  '.bmp': 'image/bmp',
};

/**
 * Sous-dossier des dépôts bruts, rangé par tenant : `<ARCHIVES_PATH>/<tenantId>/_courriers-scans`
 * (miroir du `_incoming` de l'acquisition).
 */
const SCANS_DIR = '_courriers-scans';

export interface ScannedDocumentRow {
  mailScannedDocumentId: number;
  fileName: string | null;
  filePath: string | null;
  dateScanned: Date;
  machineName: string | null;
  isTraite: boolean;
  mailId: number | null;
  documentId: number | null;
}

/** Fichier écrit dans le coffre par une promotion, à retirer si la transaction n'aboutit pas. */
export interface PromotedFile {
  fileId: number;
  extension: string;
}

/** Une transaction qui promeut un scan écrit un fichier : délais adaptés à un gros binaire. */
export const SCAN_TRANSACTION_OPTIONS = { maxWait: 10_000, timeout: 120_000 };

export interface ScannedListResult {
  total: number;
  page: number;
  pageSize: number;
  rows: ScannedDocumentRow[];
}

const SELECT = {
  mailScannedDocumentId: true,
  fileName: true,
  filePath: true,
  dateScanned: true,
  machineName: true,
  isTraite: true,
  mailId: true,
  documentId: true,
};

/**
 * File des « Documents scannés » (§07) : dépôts du poste de numérisation en attente
 * d'enregistrement en courrier. `is_traite` passe à true lors de l'enregistrement (§05), qui
 * rattache le scan au Mail/Document créés (MarkAsProcessed source).
 *
 * Deux portes d'entrée : l'écran §07 (dépôt manuel) et `@archivage/scan-agent`, l'agent installé
 * sur le poste de scan qui surveille un dossier et poste ici (équivalent V6 du service Windows du
 * source, §01.5.1 — voir `docs/agent-scan-poste.md`). Le binaire brut vit sous
 * `ARCHIVES/<tenantId>/_courriers-scans` (chemin en base, comme `DocumentScanne.FilePath` du source) et n'entre
 * dans la GED qu'à l'enregistrement, via `promoteToDocument` (le source crée aussi le `Document`
 * depuis l'écran cible, cf. §07 « les écrans cibles créent Mail et Document »).
 */
@Injectable()
export class MailScannedDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    // Docu-Flow W3 : bus d'événements métier (facultatif).
    @Optional() private readonly wfEvents?: WorkflowEventBus,
  ) {}

  private readonly wfLogger = new Logger('MailScannedDocumentsService');

  /** Docu-Flow W3 : événement « document déposé » (origine scan), après commit, jamais bloquant. */
  emitDocumentDeposited(documentId: number, createdBy: number | null): void {
    try {
      this.wfEvents?.emit(documentDepositedEvent({ documentId, createdBy }, { source: 'scan', pageCount: null }));
    } catch (err) {
      this.wfLogger.warn(`émission « document déposé » ignorée : ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  private get archivesPath(): string {
    return this.config.getOrThrow<string>('ARCHIVES_PATH');
  }

  /** Dossier des scans du tenant courant (lève si aucun contexte tenant n'est ouvert). */
  private tenantScansDir(): string {
    return join(this.archivesPath, String(currentTenantId()), SCANS_DIR);
  }

  /**
   * Chemin disque d'un scan, accepté seulement s'il se trouve sous le dossier des scans du tenant
   * courant. Un chemin hors de ce dossier (ou non normalisé) est traité comme un fichier absent.
   */
  private scanPathInTenantDir(filePath: string | null): string | null {
    if (!filePath) return null;
    const base = resolve(this.tenantScansDir());
    const target = resolve(filePath);
    const rel = relative(base, target);
    if (rel === '' || rel.startsWith('..') || isAbsolute(rel)) return null;
    return target;
  }

  /** File d'attente : scans non encore enregistrés (les plus récents d'abord). */
  async listPending(opts?: { page?: number; pageSize?: number }): Promise<ScannedListResult> {
    const page = Math.max(1, opts?.page ?? 1);
    const pageSize = Math.min(200, Math.max(1, opts?.pageSize ?? 25));
    const where = { isTraite: false };
    const [total, rows] = await Promise.all([
      this.prisma.mailScannedDocument.count({ where }),
      this.prisma.mailScannedDocument.findMany({
        where,
        orderBy: { dateScanned: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: SELECT,
      }),
    ]);
    return { total, page, pageSize, rows };
  }

  async getById(
    mailScannedDocumentId: number,
    db: Prisma.TransactionClient = this.prisma,
  ): Promise<ScannedDocumentRow> {
    const row = await db.mailScannedDocument.findUnique({
      where: { mailScannedDocumentId },
      select: SELECT,
    });
    if (!row) throw new NotFoundException('Document scanné introuvable');
    return row;
  }

  /**
   * Dépôt d'un fichier dans la file §07. Le binaire est écrit sous un nom opaque (le nom d'origine
   * est une donnée utilisateur, jamais un chemin) ; la ligne n'est créée qu'une fois l'écriture
   * réussie, et le fichier est nettoyé si l'insertion échoue — pas de ligne sans binaire.
   */
  async upload(
    file: UploadedScan | undefined,
    machineName: string | null,
    user: AuthUser,
  ): Promise<ScannedDocumentRow> {
    if (!file?.buffer?.length) throw new BadRequestException('Aucun fichier reçu');
    const ext = extname(file.originalname ?? '').toLowerCase();
    if (!ACCEPTED_EXTENSIONS[ext]) {
      throw new BadRequestException(
        t('Extension non acceptée ({ext}) — attendu : {attendu}', {
          ext: ext || t('inconnue'),
          attendu: Object.keys(ACCEPTED_EXTENSIONS).join(', '),
        }),
      );
    }

    const dir = this.tenantScansDir();
    await mkdir(dir, { recursive: true });
    const filePath = join(dir, `${randomUUID()}${ext}`);
    await writeFile(filePath, file.buffer);

    try {
      return await this.prisma.mailScannedDocument.create({
        data: {
          fileName: file.originalname,
          filePath,
          machineName,
          isTraite: false,
          createdBy: user.userGroupId,
        },
        select: SELECT,
      });
    } catch (e) {
      await unlink(filePath).catch(() => undefined);
      throw e;
    }
  }

  /**
   * Aperçu inline (§07 `ViewDocument`) : renvoie le chemin disque + le Content-Type déduit de
   * l'extension. 404 si le chemin est vide ou si le binaire a disparu (règle §07).
   */
  async getContentTarget(
    mailScannedDocumentId: number,
  ): Promise<{ filePath: string; fileName: string; contentType: string }> {
    const row = await this.getById(mailScannedDocumentId);
    const filePath = this.scanPathInTenantDir(row.filePath);
    if (!filePath) throw new NotFoundException('Aucun fichier associé à ce document scanné');
    const ext = extname(filePath).toLowerCase();
    return {
      filePath,
      fileName: row.fileName ?? `scan-${mailScannedDocumentId}${ext}`,
      contentType: CONTENT_TYPES[ext] ?? 'application/octet-stream',
    };
  }

  /**
   * Transforme un scan en document GED (Document + version 1 + fichier) et copie son binaire dans
   * le coffre. Appelé à l'enregistrement (§05) pour que le courrier porte un vrai document
   * consultable. Renvoie le `documentId` créé.
   *
   * Avec `tx`, tout s'écrit dans la transaction de l'appelant : à lui d'émettre l'événement après
   * commit et, en cas d'échec, de passer les fichiers notés dans `written` à `discardPromoted`.
   * Sans `tx`, la promotion ouvre sa propre transaction et fait les deux elle-même.
   */
  async promoteToDocument(
    mailScannedDocumentId: number,
    label: string,
    user: AuthUser,
    tx?: Prisma.TransactionClient,
    written: PromotedFile[] = [],
  ): Promise<number> {
    const db: Prisma.TransactionClient = tx ?? this.prisma;
    const scan = await this.getById(mailScannedDocumentId, db);
    const scanPath = this.scanPathInTenantDir(scan.filePath);
    if (!scanPath) throw new BadRequestException('Ce document scanné n’a aucun fichier');

    const rawExt = extname(scanPath).toLowerCase();
    const ext = ACCEPTED_EXTENSIONS[rawExt] ?? rawExt;
    const fileType = await db.fileType.findUnique({ where: { tenantId_extension: { tenantId: currentTenantId(), extension: ext } } });
    if (!fileType) throw new BadRequestException(t('Type de fichier inconnu pour l’extension {ext}', { ext }));

    const buffer = await readFile(scanPath);
    const store = tenantFileStore(this.config);

    // Le fichier GED est nommé d'après son fileId : la ligne doit exister avant l'écriture disque.
    const create = async (client: Prisma.TransactionClient): Promise<number> => {
      const doc = await client.document.create({
        data: { label: label.slice(0, 500), createdBy: user.userGroupId },
      });
      const version = await client.documentVersion.create({
        data: {
          documentId: doc.documentId,
          versionNumber: 1,
          isCurrent: true,
          createdBy: user.userGroupId,
        },
      });
      const file = await client.documentFile.create({
        data: {
          documentVersionId: version.documentVersionId,
          fileTypeId: fileType.fileTypeId,
          originalName: scan.fileName,
          fileExtension: ext,
          byteLength: BigInt(buffer.byteLength),
          // Empreinte de référence posée dès la création (2026-09-15), comme à l'ingestion des
          // archives : un courrier classé au coffre doit être protégé sans attendre qu'un agent
          // pense à lancer un contrôle. Calculée sur le buffer écrit juste après sur le coffre.
          hash: createHash('sha256').update(buffer).digest('hex'),
          hashComputedAt: new Date(),
        },
      });
      // Noté avant l'écriture : un fichier partiellement écrit est retiré lui aussi.
      written.push({ fileId: file.fileId, extension: ext });
      await store.write(file.fileId, ext, buffer);
      return doc.documentId;
    };

    if (tx) return create(tx);
    let documentId: number;
    try {
      documentId = await this.prisma.$transaction(create, SCAN_TRANSACTION_OPTIONS);
    } catch (e) {
      await this.discardPromoted(written);
      throw e;
    }
    this.emitDocumentDeposited(documentId, user.userGroupId);
    return documentId;
  }

  /**
   * Retire du coffre les fichiers d'une promotion dont la transaction a échoué. Un fichier dont la
   * ligne existe (commit abouti malgré l'erreur), ou dont on ne peut pas le vérifier, est conservé.
   * Ne lève jamais : l'erreur d'origine prime.
   */
  async discardPromoted(files: readonly PromotedFile[]): Promise<void> {
    for (const { fileId, extension } of files) {
      try {
        if ((await this.prisma.documentFile.count({ where: { fileId } })) === 0) {
          await tenantFileStore(this.config).remove(fileId, extension);
        }
      } catch (err) {
        this.wfLogger.warn(
          `fichier ${fileId}${extension} conservé après échec : ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
  }
}

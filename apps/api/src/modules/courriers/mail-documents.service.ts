import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MailType } from '@archivage/types';
import { PrismaService } from '../prisma/prisma.service';
import { DocumentsService } from '../documents/documents.service';
import type { AuthUser } from '../auth/auth.types';

/**
 * Liaison courrier ↔ document GED existant (§02.6). Réutilise le Document/DocumentVersion/
 * DocumentFile de la GED — aucune table document recréée. La « déliaison » (§03.6, code 1014)
 * retire le lien sans supprimer le document.
 */
@Injectable()
export class MailDocumentsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly documents: DocumentsService,
  ) {}

  /**
   * Rattache un document à un courrier (idempotent sur (mailId, documentId)). Un lien de décharge ne
   * se pose que sur un courrier départ, comme à l'intégration de la décharge (§13).
   */
  async link(mailId: number, documentId: number, decharge: boolean, user: AuthUser) {
    // Courrier et document relus dans le tenant courant : un identifiant hors tenant répond comme
    // un identifiant inexistant.
    const [mail, document] = await Promise.all([
      this.prisma.mail.findFirst({
        where: { mailId, isDeleted: false },
        select: { mailId: true, mailType: true },
      }),
      this.prisma.document.findFirst({ where: { documentId }, select: { documentId: true } }),
    ]);
    if (!mail) throw new NotFoundException('Courrier introuvable');
    // Même règle et même réponse que la consultation d'un document dans la GED.
    if (!document || !(await this.documents.canAccess(documentId, user))) {
      throw new NotFoundException('Document introuvable');
    }
    if (decharge && mail.mailType !== MailType.Depart) {
      throw new BadRequestException('La décharge ne s’intègre que sur un courrier départ');
    }
    return this.prisma.mailDocument.upsert({
      where: { ux_mail_document: { mailId, documentId } },
      update: { decharge },
      create: { mailId, documentId, decharge, createdBy: user.userGroupId },
    });
  }

  /** Retire le lien courrier ↔ document (déliaison). Courrier (ou supprimé) ou lien absent : 404. */
  async unlink(mailId: number, documentId: number): Promise<{ unlinked: number }> {
    const mail = await this.prisma.mail.findFirst({
      where: { mailId, isDeleted: false },
      select: { mailId: true },
    });
    if (!mail) throw new NotFoundException('Courrier introuvable');
    const res = await this.prisma.mailDocument.deleteMany({ where: { mailId, documentId } });
    if (res.count === 0) throw new NotFoundException('Document introuvable');
    return { unlinked: res.count };
  }

  /** Documents rattachés à un courrier (avec le libellé GED). */
  listForMail(mailId: number) {
    return this.prisma.mailDocument.findMany({
      where: { mailId },
      orderBy: { mailDocumentId: 'asc' },
      include: { document: { select: { documentId: true, label: true, documentDate: true } } },
    });
  }
}

import { ForbiddenException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { MailInputationTypeId } from '@archivage/types';
import { PrismaService } from '../prisma/prisma.service';
import {
  NotificationsService,
  type NotifyDetailRow,
  type NotifyText,
} from '../notifications/notifications.service';
import type { AuthUser } from '../auth/auth.types';
import { MailsService } from './mails.service';
import { MailInputationSystemTypes } from './system-inputation-types';
import type { MailSeverity } from '../notifications/email.service';
import {
  computeAutomaticValidation,
  computeManualTreatment,
  type InputationView,
  type TreatmentResult,
} from './domain';

/** Échéance par défaut d'une imputation de validation (§08 : Deadline = +48 h). */
const VALIDATION_DEADLINE_HOURS = 48;

/**
 * Ramène une échéance à la seconde, par TRONCATURE. La colonne est `TIMESTAMPTZ(0)` : PostgreSQL y
 * arrondit les fractions de seconde, et la fin de journée (`23:59:59.999`) passait au lendemain.
 */
export function deadlineToSecond(deadline: Date | null | undefined): Date | null {
  if (deadline == null) return null;
  return new Date(Math.floor(deadline.getTime() / 1000) * 1000);
}

export interface CreateInputationInput {
  mailId: number;
  userGroupId: number;
  mailInputationTypeId: number;
  instructions?: string | null;
  deadline?: Date | null;
}

@Injectable()
export class MailInputationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mails: MailsService,
    @Optional() systemTypes?: MailInputationSystemTypes,
  ) {
    this.systemTypes = systemTypes ?? new MailInputationSystemTypes(prisma);
  }

  /** Résolution par code des types d'imputation système dans le tenant courant. */
  private readonly systemTypes: MailInputationSystemTypes;

  private actorId(user: AuthUser): number | null {
    return user.userGroupId;
  }

  /**
   * Crée une imputation (§08 AddImputation) + notifie l'agent imputé (`ImputationAssigneeAsync`).
   * Le contrôle bureau d'ordre (§06) s'ensuit automatiquement quand c'est le destinataire principal
   * qui impute : il n'y a plus de bouton « Valider » côté interface.
   */
  async create(rawInput: CreateInputationInput, user: AuthUser) {
    const input = { ...rawInput, deadline: deadlineToSecond(rawInput.deadline) };
    // Le courrier, l'imputé et le type viennent du client : ils sont relus dans le tenant courant
    // avant toute écriture (un identifiant absent du tenant répond comme un identifiant inconnu).
    const { titre, typeLabel } = await this.assertTargets(
      input.mailId,
      input.userGroupId,
      input.mailInputationTypeId,
    );
    const row = await this.createRow(input, user);
    await this.mails.autoValiderOnImputation(input.mailId, user);

    // L'e-mail porte ce que l'imputé doit savoir pour agir : qui l'impute, à quel titre, pour
    // quand et avec quelles consignes. Sans ça il devrait ouvrir l'application pour le découvrir.
    const auteur = user.userGroupId != null ? await this.actorName(user.userGroupId) : null;
    const extraDetails: NotifyDetailRow[] = [
      ...(typeLabel ? [{ label: "Type d'imputation", value: typeLabel }] : []),
      ...(auteur ? [{ label: 'Imputé par', value: auteur }] : []),
      // L'échéance est mise en évidence : c'est l'information qui engage le destinataire.
      ...(input.deadline
        ? [{ label: 'Échéance', value: { date: input.deadline, time: true }, strong: true }]
        : []),
      ...(input.instructions?.trim()
        ? [{ label: 'Instructions', value: input.instructions.trim() }]
        : []),
    ];

    await this.notify(input.userGroupId, { key: 'Courrier imputé : {titre}', vars: { titre } }, input.mailId, {
      subject: 'Courrier imputé',
      extraDetails,
    });
    return row;
  }

  /**
   * Relit dans le tenant courant le courrier, l'agent imputé et le type d'imputation ; lève
   * « introuvable » si l'un d'eux n'y existe pas. Renvoie l'objet du courrier et le libellé du type
   * (utiles à la notification) pour ne pas les relire.
   */
  private async assertTargets(
    mailId: number,
    userGroupId: number,
    mailInputationTypeId: number,
  ): Promise<{ titre: string; typeLabel: string | null }> {
    const [mail, recipient, type] = await Promise.all([
      this.prisma.mail.findFirst({ where: { mailId, isDeleted: false }, select: { title: true } }),
      this.prisma.appUserGroup.findFirst({ where: { userGroupId }, select: { userGroupId: true } }),
      this.prisma.mailInputationType.findFirst({
        where: { mailInputationTypeId },
        select: { label: true },
      }),
    ]);
    if (!mail) throw new NotFoundException('Courrier introuvable');
    if (!recipient) throw new NotFoundException('Destinataire introuvable');
    if (!type) throw new NotFoundException("Type d'imputation introuvable");
    return { titre: mail.title, typeLabel: type.label };
  }

  /** Relit le courrier dans le tenant courant ; renvoie son objet. */
  private async assertMail(mailId: number, opts?: { activeOnly: boolean }): Promise<string> {
    const mail = await this.prisma.mail.findFirst({
      where: { mailId, ...(opts?.activeOnly ? { isDeleted: false } : {}) },
      select: { title: true },
    });
    if (!mail) throw new NotFoundException('Courrier introuvable');
    return mail.title;
  }

  /**
   * Imputation de validation (§08) : type 5 (DG) ou 14 (Direction), échéance +48 h. Notifie le
   * valideur (`SoumissionValidationAsync`) — notification distincte de l'imputation ordinaire.
   */
  async createValidation(
    mailId: number,
    userGroupId: number,
    isDG: boolean,
    user: AuthUser,
    now: Date,
  ) {
    // MailInputationTypeId = code système ; l'identifiant réel est résolu dans le tenant courant.
    // Type absent (tenant non amorcé) : -1, qui échoue dans assertTargets (« introuvable »).
    const code = isDG
      ? MailInputationTypeId.ValidationDG
      : MailInputationTypeId.ValidationDirection;
    const mailInputationTypeId = (await this.systemTypes.idOf(code)) ?? -1;
    const { titre } = await this.assertTargets(mailId, userGroupId, mailInputationTypeId);
    const row = await this.createRow(
      { mailId, userGroupId, mailInputationTypeId, deadline: this.deadlineFrom(now) },
      user,
    );
    await this.notify(
      userGroupId,
      isDG
        ? { key: 'Soumission à validation DG : {titre}', vars: { titre } }
        : { key: 'Soumission à validation Direction : {titre}', vars: { titre } },
      mailId,
      { subject: isDG ? 'Soumission pour validation DG' : 'Soumission pour validation Direction' },
    );
    return row;
  }

  /**
   * Validation automatique à la lecture (§03.1) : traite les imputations de type `suivi==true` et,
   * si toutes sont alors traitées, bascule le courrier en Traité. Appliqué en transaction.
   */
  async treatOnRead(mailId: number, now: Date): Promise<TreatmentResult> {
    await this.assertMail(mailId);
    const views = await this.loadViews(mailId);
    const result = computeAutomaticValidation(views, now);
    await this.applyTreatment(mailId, result, now);
    return result;
  }

  /** « Marquer comme traité » manuel (§08) : traite toutes les imputations puis Traité. */
  async markTreated(mailId: number, now: Date): Promise<TreatmentResult> {
    // Le traitement forcé bascule toujours le statut : un courrier supprimé est « introuvable ».
    await this.assertMail(mailId, { activeOnly: true });
    const views = await this.loadViews(mailId);
    const result = computeManualTreatment(views, now);
    await this.applyTreatment(mailId, result, now);
    return result;
  }

  /**
   * Marque traitées les imputations d'un destinataire donné (validation en masse §10) sans forcer
   * le statut ; renvoie le nombre d'imputations concernées.
   */
  async markRecipientTreated(
    mailId: number,
    userGroupId: number,
    now: Date,
  ): Promise<{ treated: number }> {
    await this.assertMail(mailId);
    // Les AUTEURS des imputations sont lus AVANT la mise à jour : après, le filtre
    // `dateTreated: null` ne rendrait plus rien et personne ne serait prévenu.
    const concernees = await this.prisma.mailInputation.findMany({
      where: { mailId, userId: userGroupId, dateTreated: null },
      select: { createdBy: true, type: { select: { label: true } } },
    });
    const res = await this.prisma.mailInputation.updateMany({
      where: { mailId, userId: userGroupId, dateTreated: null },
      data: { dateTreated: now },
    });
    if (res.count > 0) await this.notifyImputationTreated(mailId, userGroupId, concernees, now);
    return { treated: res.count };
  }

  /**
   * Prévient le ou les AUTEURS des imputations qu'elles ont été traitées (§08
   * `ImputationTraiteeAsync`) : celui qui délègue doit savoir que le travail est fait, sans avoir
   * à surveiller le courrier. Une notification par auteur distinct — s'il s'est imputé lui-même,
   * il ne reçoit rien (il vient d'agir).
   */
  private async notifyImputationTreated(
    mailId: number,
    traiteurUserGroupId: number,
    imputations: readonly { createdBy: number | null; type: { label: string } | null }[],
    now: Date,
  ): Promise<void> {
    const auteurs = [
      ...new Set(
        imputations
          .map((i) => i.createdBy)
          .filter((id): id is number => id != null && id !== traiteurUserGroupId),
      ),
    ];
    if (auteurs.length === 0) return;

    const [titre, traiteur] = await Promise.all([
      this.mailTitle(mailId),
      this.actorName(traiteurUserGroupId),
    ]);
    const types = [...new Set(imputations.map((i) => i.type?.label).filter(Boolean))].join(', ');

    await this.notifications.createMany(
      auteurs,
      { key: 'Imputation traitée par {traiteur} : {titre}', vars: { traiteur, titre } },
      { type: 'mail', id: mailId },
      {
        subject: 'Imputation traitée',
        severity: 'success',
        extraDetails: [
          ...(types ? [{ label: "Type d'imputation", value: types }] : []),
          { label: 'Traitée par', value: traiteur, strong: true },
          { label: 'Date de traitement', value: { date: now, time: true } },
        ],
      },
    );
  }

  /** Nom lisible d'un acteur, pour les libellés de notification. */
  private async actorName(userGroupId: number): Promise<NotifyText> {
    const row = await this.prisma.appUserGroup
      .findUnique({
        where: { userGroupId },
        select: { user: { select: { fullName: true, username: true } } },
      })
      .catch(() => null);
    // Nom d'utilisateur = donnée brute ; le repli est un descripteur traduit par destinataire.
    return (
      row?.user.fullName?.trim() ||
      row?.user.username || { key: 'Acteur {id}', vars: { id: userGroupId } }
    );
  }

  /**
   * Supprime une imputation — réservé à son auteur (`createdBy`) : celui qui a imputé un courrier
   * est seul à pouvoir revenir dessus, pas le destinataire ni un tiers.
   */
  async remove(mailInputationId: number, user: AuthUser): Promise<{ deleted: true }> {
    const row = await this.prisma.mailInputation.findUnique({
      where: { mailInputationId },
      select: { createdBy: true },
    });
    if (!row) throw new NotFoundException('Imputation introuvable');
    if (row.createdBy == null || row.createdBy !== user.userGroupId) {
      throw new ForbiddenException("Seul l'auteur de l'imputation peut la supprimer");
    }
    await this.prisma.mailInputation.delete({ where: { mailInputationId } });
    return { deleted: true };
  }

  private createRow(input: CreateInputationInput, user: AuthUser) {
    return this.prisma.mailInputation.create({
      data: {
        mailId: input.mailId,
        userId: input.userGroupId,
        mailInputationTypeId: input.mailInputationTypeId,
        instructions: input.instructions ?? null,
        deadline: deadlineToSecond(input.deadline),
        createdBy: this.actorId(user),
      },
    });
  }

  /** Objet du courrier, pour le libellé de notification. */
  private async mailTitle(mailId: number): Promise<string> {
    const mail = await this.prisma.mail.findFirst({ where: { mailId }, select: { title: true } });
    return mail?.title ?? `#${mailId}`;
  }

  private async notify(
    recipientUserGroupId: number,
    message: NotifyText,
    mailId: number,
    mailOpts?: { subject?: NotifyText; severity?: MailSeverity; extraDetails?: NotifyDetailRow[] },
  ): Promise<void> {
    await this.notifications.create({
      recipientUserGroupId,
      message,
      targetType: 'mail',
      targetId: mailId,
      ...mailOpts,
    });
  }

  private deadlineFrom(now: Date): Date {
    return new Date(now.getTime() + VALIDATION_DEADLINE_HOURS * 3600 * 1000);
  }

  private async loadViews(mailId: number): Promise<InputationView[]> {
    const rows = await this.prisma.mailInputation.findMany({
      where: { mailId },
      select: { mailInputationId: true, dateTreated: true, type: { select: { suivi: true } } },
    });
    return rows.map((r) => ({
      mailInputationId: r.mailInputationId,
      dateTreated: r.dateTreated,
      suivi: r.type.suivi,
    }));
  }

  private async applyTreatment(mailId: number, result: TreatmentResult, now: Date): Promise<void> {
    if (result.inputationsToTreat.length === 0 && !result.mailPatch) return;
    await this.prisma.$transaction(async (tx) => {
      if (result.inputationsToTreat.length > 0) {
        await tx.mailInputation.updateMany({
          where: { mailInputationId: { in: result.inputationsToTreat } },
          data: { dateTreated: now },
        });
      }
      if (result.mailPatch) {
        await tx.mail.update({ where: { mailId }, data: result.mailPatch });
      }
    });
  }
}

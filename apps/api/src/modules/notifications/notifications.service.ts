import { Injectable, Logger } from '@nestjs/common';
import { currentTenantId, TenantContextMissingError } from '@archivage/db';
import { MAIL_INTL_TAGS, createMailTranslator } from '@archivage/mailer';
import { localeOfUserRecord, tFor, type Locale } from '../../i18n';
import { PrismaService } from '../prisma/prisma.service';
import { EmailService, type MailDetailRow, type MailSeverity } from './email.service';

/**
 * Texte d'une notification, résolu DANS LA LANGUE DE CHAQUE DESTINATAIRE :
 * - une chaîne : texte français (clé du dictionnaire) — traduite si elle est connue, sinon inchangée ;
 * - `{ key, vars }` : clé du dictionnaire + variables `{x}` interpolées dans la langue du destinataire.
 *   Une variable peut être un nombre, une chaîne BRUTE (donnée : nom d'utilisateur, titre… jamais
 *   traduite) ou elle-même un descripteur `{ key }` / `{ date }`, résolu dans la langue du
 *   destinataire (ex. nom d'acteur de repli « le service courrier ») ;
 * - `{ date, time? }` : date (ou date et heure) formatée selon la langue du destinataire.
 * Les appelants qui passent une chaîne simple continuent de fonctionner à l'identique.
 */
export type NotifyText =
  | string
  | { key: string; vars?: Record<string, string | number | NotifyDescriptor> }
  | { date: Date; time?: boolean };

/** Descripteur (non chaîne) de `NotifyText` : seul ce qui peut être traduit ou formaté. */
export type NotifyDescriptor = Exclude<NotifyText, string>;

/** Ligne du tableau de détails de l'e-mail ; libellé et valeur peuvent être des `NotifyText`. */
export interface NotifyDetailRow {
  label: NotifyText;
  value: NotifyText;
  /** Met la valeur en évidence (référence, échéance dépassée…). */
  strong?: boolean;
}

/**
 * Résout un `NotifyText` pour une langue (fonction pure).
 * `translateString` : une chaîne simple est cherchée dans le dictionnaire (message, objet, corps,
 * libellé). Mettre `false` pour une VALEUR de détail : c'est une donnée saisie par un utilisateur,
 * elle n'est jamais traduite.
 */
export function resolveNotifyText(
  locale: Locale,
  text: NotifyText,
  opts: { translateString?: boolean } = {},
): string {
  if (typeof text === 'string') {
    return opts.translateString === false ? text : tFor(locale, text);
  }
  if ('date' in text) {
    const tag = MAIL_INTL_TAGS[locale];
    return text.time ? text.date.toLocaleString(tag) : text.date.toLocaleDateString(tag);
  }
  // Variables : une chaîne brute reste telle quelle (donnée), un descripteur est résolu récursivement.
  const vars = text.vars
    ? Object.fromEntries(
        Object.entries(text.vars).map(([name, v]) => [
          name,
          typeof v === 'object' ? resolveNotifyText(locale, v) : v,
        ]),
      )
    : undefined;
  return tFor(locale, text.key, vars);
}

/** Entrée de création d'une notification in-app (§03.5). */
export interface CreateNotificationInput {
  recipientUserGroupId: number;
  message: NotifyText;
  targetType?: string | null;
  targetId?: number | null;
  /** Objet de l'e-mail et titre de sa bannière ; à défaut le message lui-même. */
  subject?: NotifyText;
  severity?: MailSeverity;
  /**
   * Corps de l'e-mail, quand il doit différer du message in-app. Les deux canaux n'ont pas les
   * mêmes contraintes : la cloche impose une ligne courte et autoportante, l'e-mail affiche déjà
   * le titre et le tableau de détails — y répéter l'objet le rend redondant.
   */
  emailBody?: NotifyText;
  /**
   * Lignes ajoutées au tableau de détails de l'e-mail, APRÈS celles du courrier — pour ce que
   * seul l'appelant connaît (type d'imputation, échéance, instructions…).
   */
  extraDetails?: NotifyDetailRow[];
}

/** Écran à ouvrir depuis l'e-mail, par type de cible. */
const TARGET_LINK: Record<string, (id: number) => string> = {
  mail: (id) => `/courriers/suivi/${id}`,
  document: (id) => `/editeur/${id}`,
};

/** Champs du courrier lus pour le tableau de détails de l'e-mail. */
interface MailForDetails {
  title: string | null;
  nReference: string | null;
  reference: string | null;
  date: Date | null;
  dateButoire: Date | null;
  description: string | null;
  externalEntity: { label: string | null } | null;
  destinataireRole: { name: string | null } | null;
  destinataire: { user: { fullName: string | null; username: string } } | null;
}

export interface NotificationRow {
  notificationId: number;
  message: string;
  targetType: string | null;
  targetId: number | null;
  isRead: boolean;
  createdAt: Date;
  readAt: Date | null;
}

export interface NotificationList {
  total: number;
  unread: number;
  page: number;
  pageSize: number;
  rows: NotificationRow[];
}

/**
 * Notifications (brique transverse, aucun équivalent V6 avant Docu-Courriers). DOUBLE CANAL
 * (§03.5) : inbox in-app (+ badges par polling) ET e-mail. Tous les points de notification du
 * module courrier passent par `create`/`createMany` — c'est donc ici, et nulle part ailleurs, que
 * le canal e-mail se greffe.
 *
 * L'e-mail part APRÈS l'écriture in-app et sans être attendu : c'est la notification in-app qui
 * fait foi, l'e-mail est un doublon de confort. Une messagerie lente ou en panne ne doit ni
 * ralentir ni faire échouer l'action métier (enregistrement, imputation, validation…).
 */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger(NotificationsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailService,
  ) {}

  /**
   * Crée une notification pour un acteur (app_user_group) DU TENANT COURANT. Le destinataire est
   * relu dans le tenant avant toute écriture : absent ou hors tenant, la notification est ignorée
   * (avertissement de journal, retour `null`) sans jamais faire échouer l'action métier appelante.
   */
  async create(input: CreateNotificationInput) {
    // Le message in-app est écrit dans la langue du destinataire.
    const known = await this.recipientsInTenant([input.recipientUserGroupId]);
    if (!known.has(input.recipientUserGroupId)) return null;
    const row = await this.prisma.notification.create({
      data: {
        recipientUserGroupId: input.recipientUserGroupId,
        message: resolveNotifyText(known.get(input.recipientUserGroupId) ?? 'fr', input.message),
        targetType: input.targetType ?? null,
        targetId: input.targetId ?? null,
      },
    });
    this.dispatchEmails([input.recipientUserGroupId], input);
    return row;
  }

  /**
   * Crée la même notification pour plusieurs destinataires (dédoublonnés, non nuls). Seuls les
   * destinataires relus dans le tenant courant reçoivent une ligne ; les autres sont ignorés.
   */
  async createMany(
    recipientUserGroupIds: readonly (number | null | undefined)[],
    message: NotifyText,
    target?: { type: string; id: number },
    opts?: {
      subject?: NotifyText;
      severity?: MailSeverity;
      extraDetails?: NotifyDetailRow[];
      emailBody?: NotifyText;
    },
  ) {
    const requested = [...new Set(recipientUserGroupIds.filter((id): id is number => id != null))];
    if (requested.length === 0) return { count: 0 };
    // Une ligne par destinataire du tenant, chacune dans sa langue (repli français).
    const known = await this.recipientsInTenant(requested);
    const ids = requested.filter((id) => known.has(id));
    if (ids.length === 0) return { count: 0 };
    const res = await this.prisma.notification.createMany({
      data: ids.map((recipientUserGroupId) => ({
        recipientUserGroupId,
        message: resolveNotifyText(known.get(recipientUserGroupId) ?? 'fr', message),
        targetType: target?.type ?? null,
        targetId: target?.id ?? null,
      })),
    });
    this.dispatchEmails(ids, {
      message,
      targetType: target?.type ?? null,
      targetId: target?.id ?? null,
      ...opts,
    });
    return res;
  }

  /**
   * Destinataires relus dans le TENANT COURANT (`app_user_group`), avec leur langue
   * (`app_user.locale`). Un identifiant absent de la map est introuvable dans le tenant : il est
   * signalé par un avertissement (sans nommer d'autre tenant) et ne doit recevoir aucune
   * notification. Ne rejette jamais : si la relecture échoue (hors absence de contexte tenant), tous
   * les destinataires demandés sont retenus en français — une notification ne doit pas faire
   * échouer l'action métier.
   */
  private async recipientsInTenant(
    recipientUserGroupIds: readonly number[],
  ): Promise<Map<number, Locale>> {
    const out = new Map<number, Locale>();
    try {
      const rows = await this.prisma.appUserGroup.findMany({
        where: { tenantId: currentTenantId(), userGroupId: { in: [...recipientUserGroupIds] } },
        select: { userGroupId: true, user: { select: { locale: true } } },
      });
      for (const r of rows ?? []) {
        if (r.userGroupId != null && !out.has(r.userGroupId)) {
          out.set(r.userGroupId, localeOfUserRecord(r.user));
        }
      }
    } catch (e) {
      if (e instanceof TenantContextMissingError) {
        // Hors contexte tenant, toute écriture serait refusée : rien à écrire.
        this.logger.warn('Notification ignorée : aucun contexte tenant.');
        return out;
      }
      // Relecture impossible (panne ponctuelle) : on retombe sur le français et on écrit comme
      // avant ; l'extension Prisma impose de toute façon le tenant courant à l'écriture.
      this.logger.warn(
        `Destinataires de notification illisibles, repli sur le français : ${e instanceof Error ? e.message : String(e)}`,
      );
      for (const id of recipientUserGroupIds) out.set(id, 'fr');
      return out;
    }
    const missing = recipientUserGroupIds.filter((id) => !out.has(id));
    if (missing.length > 0) {
      this.logger.warn(
        `Notification ignorée : ${missing.length} destinataire(s) introuvable(s) dans le tenant courant.`,
      );
    }
    return out;
  }

  /**
   * Envoi e-mail en tâche de fond (volontairement pas `await`é par les appelants métier).
   * Toute erreur est capturée ici : `void` sur une promesse rejetée ferait tomber le process en
   * `unhandledRejection`, ce qu'une notification ne doit jamais provoquer.
   */
  private dispatchEmails(
    recipientUserGroupIds: readonly number[],
    input: Omit<CreateNotificationInput, 'recipientUserGroupId'>,
  ): void {
    if (!this.email.enabled || recipientUserGroupIds.length === 0) return;
    void this.sendEmails(recipientUserGroupIds, input).catch((e) => {
      this.logger.warn(
        `Notification e-mail abandonnée : ${e instanceof Error ? e.message : String(e)}`,
      );
    });
  }

  private async sendEmails(
    recipientUserGroupIds: readonly number[],
    input: Omit<CreateNotificationInput, 'recipientUserGroupId'>,
  ): Promise<void> {
    // Une personne portant plusieurs `app_user_group` ne doit pas recevoir le même e-mail en
    // plusieurs exemplaires : on dédoublonne par ADRESSE, pas par acteur. Le NOM est conservé pour
    // la civilité de l'e-mail (« À l'attention de … ») et la LANGUE de l'utilisateur décide de celle
    // de son message.
    const rows = await this.prisma.appUserGroup.findMany({
      where: {
        tenantId: currentTenantId(),
        userGroupId: { in: [...recipientUserGroupIds] },
        user: { isDisabled: false },
      },
      select: { user: { select: { email: true, fullName: true, username: true, locale: true } } },
    });
    const byAddress = new Map<string, { name: string; locale: Locale }>();
    for (const r of rows) {
      const email = r.user.email?.trim();
      if (email && !byAddress.has(email)) {
        byAddress.set(email, {
          name: r.user.fullName?.trim() || r.user.username,
          locale: localeOfUserRecord(r.user),
        });
      }
    }
    if (byAddress.size === 0) return;

    const link =
      input.targetType && input.targetId != null
        ? (TARGET_LINK[input.targetType]?.(input.targetId) ?? null)
        : null;

    // Données du courrier : UNE requête, partagée par tous les destinataires du même message ; la
    // mise en forme (libellés, dates) se fait ensuite dans la langue de chacun.
    const mail =
      input.targetType === 'mail' && input.targetId != null
        ? await this.mailForDetails(input.targetId)
        : null;

    await Promise.all(
      [...byAddress].map(([to, { name: recipientName, locale }]) => {
        // Les lignes propres à l'appelant (imputation…) viennent APRÈS celles du courrier.
        const details: MailDetailRow[] = [
          ...(mail ? this.mailDetailRows(mail, locale) : []),
          ...(input.extraDetails ?? []).map((d) => ({
            label: resolveNotifyText(locale, d.label),
            // Valeur : donnée saisie ou déjà formatée, jamais traduite si c'est une chaîne.
            value: resolveNotifyText(locale, d.value, { translateString: false }),
            strong: d.strong,
          })),
        ];
        const title = resolveNotifyText(locale, input.subject ?? 'Notification');
        return this.email.send({
          to,
          subject: `${title}${details.length ? ` — ${details[0]?.value ?? ''}` : ''}`.trim(),
          title,
          recipientName,
          body: resolveNotifyText(locale, input.emailBody ?? input.message),
          severity: input.severity,
          details,
          link,
          locale,
        });
      }),
    );
  }

  /**
   * Données du courrier pour le tableau « Détails du courrier » de l'e-mail. Leur échec ne doit pas
   * priver le destinataire de l'e-mail lui-même, qui porte déjà l'essentiel dans son message.
   */
  private async mailForDetails(mailId: number): Promise<MailForDetails | null> {
    try {
      return await this.loadMailForDetails(mailId);
    } catch {
      return null;
    }
  }

  private async loadMailForDetails(mailId: number): Promise<MailForDetails | null> {
    const mail = await this.prisma.mail
      .findFirst({
        where: { mailId, tenantId: currentTenantId() },
        select: {
          title: true,
          nReference: true,
          reference: true,
          date: true,
          dateButoire: true,
          description: true,
          externalEntity: { select: { label: true } },
          destinataireRole: { select: { name: true } },
          destinataire: { select: { user: { select: { fullName: true, username: true } } } },
        },
      })
      .catch(() => null);
    return mail ?? null;
  }

  /**
   * Détails du courrier affichés dans l'e-mail (objet, référence, dates, correspondant…), dans la
   * langue du destinataire. Reproduit le tableau « DÉTAILS DU COURRIER » du source. Les lignes
   * vides sont omises plutôt qu'affichées avec un tiret : un tableau clairsemé se lit moins bien
   * qu'un tableau court. Les valeurs (titre, correspondant…) sont des données : jamais traduites.
   */
  private mailDetailRows(mail: MailForDetails, locale: Locale): MailDetailRow[] {
    const tr = createMailTranslator(locale);
    const tag = MAIL_INTL_TAGS[locale];
    const fmt = (d: Date | null) => (d ? d.toLocaleDateString(tag) : null);
    const destinataire =
      mail.destinataireRole?.name ??
      mail.destinataire?.user.fullName?.trim() ??
      mail.destinataire?.user.username ??
      null;

    const rows: Array<[string, string | null, boolean?]> = [
      [tr('Objet'), mail.title],
      [tr('Référence'), mail.nReference, true],
      [tr('Date du courrier'), fmt(mail.date)],
      [tr('Correspondant'), mail.externalEntity?.label ?? null],
      [tr('Destinataire'), destinataire],
      [tr('N° d’origine'), mail.reference],
      [tr('Échéance'), fmt(mail.dateButoire)],
      [tr('Résumé'), mail.description],
    ];
    return rows
      .filter((r): r is [string, string, boolean?] => !!r[1]?.trim())
      .map(([label, value, strong]) => ({ label, value, strong }));
  }

  /** Nombre de notifications non lues d'un acteur — badge. */
  async unreadCount(userGroupId: number): Promise<number> {
    return this.prisma.notification.count({
      where: { tenantId: currentTenantId(), recipientUserGroupId: userGroupId, isRead: false },
    });
  }

  /** Inbox paginée d'un acteur, avec compteur non lus. */
  async list(
    userGroupId: number,
    opts: { unreadOnly?: boolean; page?: number; pageSize?: number } = {},
  ): Promise<NotificationList> {
    const page = Math.max(1, opts.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
    const where = {
      tenantId: currentTenantId(),
      recipientUserGroupId: userGroupId,
      ...(opts.unreadOnly ? { isRead: false } : {}),
    };
    const [total, unread, rows] = await Promise.all([
      this.prisma.notification.count({ where }),
      this.unreadCount(userGroupId),
      this.prisma.notification.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        select: {
          notificationId: true,
          message: true,
          targetType: true,
          targetId: true,
          isRead: true,
          createdAt: true,
          readAt: true,
        },
      }),
    ]);
    return { total, unread, page, pageSize, rows };
  }

  /** Marque une notification lue — restreint au propriétaire (aucune fuite inter-acteurs). */
  async markRead(
    notificationId: number,
    userGroupId: number,
    now: Date,
  ): Promise<{ updated: number }> {
    const res = await this.prisma.notification.updateMany({
      where: {
        tenantId: currentTenantId(),
        notificationId,
        recipientUserGroupId: userGroupId,
        isRead: false,
      },
      data: { isRead: true, readAt: now },
    });
    return { updated: res.count };
  }

  /** Marque toutes les notifications de l'acteur comme lues. */
  async markAllRead(userGroupId: number, now: Date): Promise<{ updated: number }> {
    const res = await this.prisma.notification.updateMany({
      where: { tenantId: currentTenantId(), recipientUserGroupId: userGroupId, isRead: false },
      data: { isRead: true, readAt: now },
    });
    return { updated: res.count };
  }
}

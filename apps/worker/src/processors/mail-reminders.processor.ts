// Jobs de rappel Docu-Courriers (§03.5) — remplacent les RecurringJob Hangfire du source.
// Livraison DOUBLE CANAL, comme les notifications d'action côté API : in-app + e-mail.
import { join } from 'node:path';
import type { Prisma, PrismaClient } from '@prisma/client';
import { runAsTenant } from '@archivage/db';
import {
  brandFromRow,
  loadInlineLogo,
  type BrandConfig,
  type InlineLogo,
  type Mailer,
  type MailDetailRow,
  type MailSeverity,
} from '@archivage/mailer';
import {
  dateButoireAlert,
  dateButoireMessage,
  daysUntil,
  inputationReminderMessage,
  shouldRemindInputation,
} from '../domain/mail-reminders';
import { logger } from '../logger';
import { isTenantActive, listActiveTenantIds, lockActiveTenant } from './workflow-suspension';
import { formatShortDate, normalizeMailLocale, workerTranslator, type MailLocale } from '../i18n';

export interface ReminderEnv {
  /** Fenêtre d'alerte avant échéance d'imputation, en heures (`DelaisAlerte`, défaut 48). */
  delaisAlerteHours: number;
  /** Intervalle minimal entre deux relances, en heures (`DelaisAlerteInterval`, défaut 6). */
  delaisAlerteIntervalHours: number;
}

export interface ReminderResult {
  scanned: number;
  notified: number;
}

/** Options communes des balayages (dossier de stockage des fichiers, défaut `ARCHIVES_PATH`). */
export interface ReminderOptions {
  archivesPath?: string;
}

/** Identité e-mail d'un tenant : texte + logo embarqué. */
interface TenantBrand {
  brand: BrandConfig;
  inlineLogo: InlineLogo | null;
}

/**
 * Identité e-mail du tenant COURANT (à appeler dans `runAsTenant`) : `email_template_setting` du
 * tenant et logo sous `<ARCHIVES_PATH>/<tenantId>/_branding`. Un échec de lecture ne bloque jamais
 * l'envoi : repli sur l'identité d'environnement.
 */
async function loadTenantBrand(
  prisma: PrismaClient,
  tenantId: number,
  options?: ReminderOptions,
): Promise<TenantBrand> {
  const fallback: BrandConfig = {
    orgName: process.env.MAIL_ORG_NAME ?? null,
    logoUrl: process.env.MAIL_LOGO_URL ?? null,
    productName: 'DocuPro',
  };
  try {
    const row = await prisma.emailTemplateSetting.findFirst({ where: { tenantId } });
    const brand = brandFromRow(row, fallback);
    const archivesPath = options?.archivesPath ?? process.env.ARCHIVES_PATH;
    const inlineLogo =
      row && archivesPath
        ? await loadInlineLogo(join(archivesPath, String(tenantId), '_branding'), row.logoFileName)
        : null;
    return { brand, inlineLogo };
  } catch {
    return { brand: fallback, inlineLogo: null };
  }
}

/**
 * Expéditeur propre au tenant : nom d'affichage = nom de l'organisation, Reply-To = e-mail de
 * contact (l'adresse d'envoi SMTP ne change pas). Rien quand l'identité n'est pas renseignée.
 */
function senderIdentity(brand: BrandConfig): { fromName?: string; replyTo?: string } {
  const fromName = brand.orgName?.trim();
  const replyTo = brand.contactEmail?.trim();
  return {
    ...(fromName ? { fromName } : {}),
    ...(replyTo ? { replyTo } : {}),
  };
}

/**
 * Exécute `task` pour chaque tenant actif dans son propre contexte. L'échec d'un tenant est
 * journalisé (identifiant seul, aucun contenu) et n'interrompt pas les autres ; le résultat est la
 * somme des tenants réussis.
 *
 * Un passage dure le temps des envois : l'état de chaque tenant est relu quand vient son tour. La
 * décision de notifier est prise ensuite sous verrou, avec l'écriture (`writeIfTenantActive`).
 */
async function sweepTenants(
  prisma: PrismaClient,
  jobName: string,
  task: (tenantId: number) => Promise<ReminderResult>,
): Promise<ReminderResult> {
  const total: ReminderResult = { scanned: 0, notified: 0 };
  for (const tenantId of await listActiveTenantIds(prisma)) {
    try {
      if (!(await isTenantActive(prisma, tenantId))) continue;
      const res = await runAsTenant(tenantId, () => task(tenantId));
      total.scanned += res.scanned;
      total.notified += res.notified;
    } catch (err) {
      logger.error(
        { job: jobName, tenantId, err: err instanceof Error ? err.name : 'erreur' },
        'rappels en échec pour un tenant',
      );
    }
  }
  return total;
}

/**
 * Écrit les rappels du tenant courant dans une transaction qui verrouille d'abord son état : une
 * suspension est soit déjà visible (rien n'est écrit, renvoie `false`), soit en attente de la fin de
 * l'écriture. Les e-mails ne partent qu'après une écriture validée.
 */
async function writeIfTenantActive(
  prisma: PrismaClient,
  write: (tx: Prisma.TransactionClient) => Promise<void>,
): Promise<boolean> {
  return prisma.$transaction(async (tx) => {
    if (!(await lockActiveTenant(tx))) return false;
    await write(tx);
    return true;
  });
}

/** Notification écrite en base, telle qu'on la duplique ensuite par e-mail. */
interface NotificationRow {
  recipientUserGroupId: number;
  message: string;
  targetType: string;
  targetId: number;
}

/**
 * Langue de chaque destinataire (`app_user.locale`), lue en UNE requête. Repli français pour un
 * destinataire absent, une valeur inconnue ou une lecture impossible : un rappel ne doit jamais
 * échouer à cause de la langue.
 */
async function loadRecipientLocales(
  prisma: PrismaClient,
  userGroupIds: readonly number[],
): Promise<Map<number, MailLocale>> {
  const out = new Map<number, MailLocale>();
  const ids = [...new Set(userGroupIds)];
  if (ids.length === 0) return out;
  try {
    const rows = await prisma.appUserGroup.findMany({
      where: { userGroupId: { in: ids } },
      select: { userGroupId: true, user: { select: { locale: true } } },
    });
    for (const r of rows ?? []) out.set(r.userGroupId, normalizeMailLocale(r.user?.locale));
  } catch {
    // Repli français pour tous.
  }
  return out;
}

/**
 * Détails « courrier » du gabarit e-mail, par mailId puis par langue. Miroir de
 * `NotificationsService.mailDetails` côté API — le worker n'a pas accès à ses services Nest, mais
 * l'e-mail doit être identique.
 */
async function loadMailDetails(
  prisma: PrismaClient,
  mailIds: readonly number[],
  locales: ReadonlySet<MailLocale>,
): Promise<Map<number, Partial<Record<MailLocale, MailDetailRow[]>>>> {
  const out = new Map<number, Partial<Record<MailLocale, MailDetailRow[]>>>();
  if (mailIds.length === 0) return out;

  const mails = await prisma.mail.findMany({
    where: { mailId: { in: [...mailIds] } },
    select: {
      mailId: true,
      title: true,
      nReference: true,
      reference: true,
      date: true,
      dateButoire: true,
      externalEntity: { select: { label: true } },
      destinataireRole: { select: { name: true } },
      destinataire: { select: { user: { select: { fullName: true, username: true } } } },
    },
  });

  for (const m of mails) {
    const perLocale: Partial<Record<MailLocale, MailDetailRow[]>> = {};
    for (const locale of locales) {
      const t = workerTranslator(locale);
      const fmt = (d: Date | null) => (d ? formatShortDate(d, locale) : null);
      const destinataire =
        m.destinataireRole?.name ??
        m.destinataire?.user.fullName?.trim() ??
        m.destinataire?.user.username ??
        null;
      const candidates: Array<[string, string | null, boolean?]> = [
        ['Objet', m.title],
        ['Référence', m.nReference, true],
        ['Date du courrier', fmt(m.date)],
        ['Correspondant', m.externalEntity?.label ?? null],
        ['Destinataire', destinataire],
        ['N° d’origine', m.reference],
        ['Échéance', fmt(m.dateButoire), true],
      ];
      perLocale[locale] = candidates
        .filter((r): r is [string, string, boolean?] => !!r[1]?.trim())
        .map(([label, value, strong]) => ({ label: t(label), value, strong }));
    }
    out.set(m.mailId, perLocale);
  }
  return out;
}

/**
 * Duplique par e-mail les notifications qui viennent d'être écrites (§03.5).
 *
 * JAMAIS bloquant : un rappel est déjà délivré in-app quand on arrive ici. Si la messagerie est
 * en panne, le job doit se terminer normalement — le faire échouer provoquerait un retry BullMQ
 * qui réécrirait les notifications in-app en double.
 *
 * Groupé par ADRESSE : une personne portant plusieurs `app_user_group` ne reçoit qu'un e-mail.
 */
async function dispatchReminderEmails<T extends NotificationRow>(
  prisma: PrismaClient,
  mailer: Mailer | undefined,
  rows: readonly T[],
  subject: string,
  localeOf: (userGroupId: number) => MailLocale,
  severityOf: (row: T) => MailSeverity,
  tenantBrand: TenantBrand,
): Promise<void> {
  if (!mailer?.enabled || rows.length === 0) return;
  try {
    const actors = await prisma.appUserGroup.findMany({
      where: {
        userGroupId: { in: [...new Set(rows.map((r) => r.recipientUserGroupId))] },
        user: { isDisabled: false },
      },
      select: {
        userGroupId: true,
        user: { select: { email: true, fullName: true, username: true } },
      },
    });
    const emailByActor = new Map(
      actors
        .filter((a) => a.user.email?.trim())
        .map(
          (a) =>
            [
              a.userGroupId,
              {
                email: a.user.email!.trim(),
                name: a.user.fullName?.trim() || a.user.username,
              },
            ] as const,
        ),
    );

    // Détails du courrier, mutualisés : un même courrier peut viser plusieurs destinataires.
    const locales = new Set(rows.map((r) => localeOf(r.recipientUserGroupId)));
    const detailsByMail = await loadMailDetails(
      prisma,
      [...new Set(rows.map((r) => r.targetId))],
      locales,
    );

    // Une même adresse peut être visée par plusieurs lignes (multi-groupes) : on ne garde que la
    // première, sinon la personne recevrait le même rappel en plusieurs exemplaires.
    const seen = new Set<string>();
    const sends: Promise<boolean>[] = [];
    for (const row of rows) {
      const actor = emailByActor.get(row.recipientUserGroupId);
      if (!actor || seen.has(actor.email)) continue;
      seen.add(actor.email);
      const locale = localeOf(row.recipientUserGroupId);
      const localized = workerTranslator(locale)(subject);
      sends.push(
        mailer.send({
          to: actor.email,
          subject: localized,
          title: localized,
          locale,
          recipientName: actor.name,
          body: row.message,
          severity: severityOf(row),
          details: detailsByMail.get(row.targetId)?.[locale] ?? [],
          link: `/courriers/suivi/${row.targetId}`,
          brand: tenantBrand.brand,
          ...senderIdentity(tenantBrand.brand),
          ...(tenantBrand.inlineLogo ? { inlineLogo: tenantBrand.inlineLogo } : {}),
        }),
      );
    }
    await Promise.all(sends);
  } catch {
    // Silencieux : la notification in-app est déjà passée, elle fait foi.
  }
}

/**
 * Rappels d'échéance courrier (`mail-reminder-datebutoire`, 13h10/jour).
 * Cible : `dateButoire != null && dateTraited == null && valider == true` ; notifie le
 * destinataire selon le palier du jour (§03.5). Un courrier hors palier n'est pas notifié.
 *
 * Le destinataire d'un Arrivée est un rôle (§05) : le rappel part alors à chacun de ses porteurs.
 * `notified` compte les notifications écrites (et non les courriers), comme runInputationReminders.
 *
 * CONTRAT : cette fonction balaie ELLE-MÊME tous les tenants actifs non suspendus (liste en
 * contexte plateforme, puis `runAsTenant` par tenant, échec isolé par tenant). L'appelant l'invoque
 * UNE SEULE FOIS par déclenchement, sans l'envelopper dans un balayage par tenant : sinon chaque
 * tenant serait traité plusieurs fois et les rappels partiraient en double.
 */
export async function runDateButoireReminders(
  prisma: PrismaClient,
  now: Date,
  mailer?: Mailer,
  options?: ReminderOptions,
): Promise<ReminderResult> {
  return sweepTenants(prisma, 'mail-reminder-datebutoire', (tenantId) =>
    dateButoireForTenant(prisma, now, mailer, tenantId, options),
  );
}

/** Traitement d'un tenant (appelé dans `runAsTenant`). */
async function dateButoireForTenant(
  prisma: PrismaClient,
  now: Date,
  mailer: Mailer | undefined,
  tenantId: number,
  options?: ReminderOptions,
): Promise<ReminderResult> {
  const mails = await prisma.mail.findMany({
    where: {
      isDeleted: false,
      valider: true,
      dateTraited: null,
      dateButoire: { not: null },
    },
    select: {
      mailId: true,
      title: true,
      dateButoire: true,
      destinataireExpediteur: true,
      destinataireRoleId: true,
    },
  });

  const due = mails
    .map((m) => ({ mail: m, alert: dateButoireAlert(daysUntil(m.dateButoire as Date, now)) }))
    .filter((x): x is { mail: (typeof mails)[number]; alert: NonNullable<typeof x.alert> } =>
      Boolean(x.alert),
    );

  const byRole = await resolveRoleRecipients(
    prisma,
    due.map(({ mail }) => mail.destinataireRoleId),
  );

  // `alert` est conservé par ligne : c'est lui qui décide de la teinte de l'e-mail (retard/urgence
  // en rouge), une information que le message seul ne permettrait pas de retrouver.
  const recipientsOf = due.map(({ mail }) => destinataires(mail, byRole));
  const locales = await loadRecipientLocales(prisma, recipientsOf.flat());
  const localeOf = (id: number): MailLocale => locales.get(id) ?? 'fr';

  const rows = due.flatMap(({ mail, alert }, i) =>
    (recipientsOf[i] ?? []).map((recipientUserGroupId) => ({
      recipientUserGroupId,
      message: dateButoireMessage(alert, mail.title, localeOf(recipientUserGroupId)),
      targetType: 'mail',
      targetId: mail.mailId,
      alert,
    })),
  );

  if (rows.length > 0) {
    // L'`alert` ne fait pas partie du modèle Notification : on ne l'écrit pas en base.
    const written = await writeIfTenantActive(prisma, async (tx) => {
      await tx.notification.createMany({
        data: rows.map(({ alert: _alert, ...row }) => ({ ...row, tenantId })),
      });
    });
    if (!written) return { scanned: mails.length, notified: 0 };
    await dispatchReminderEmails(
      prisma,
      mailer,
      rows,
      'Échéance de courrier',
      localeOf,
      (row) =>
        // Retard et échéance du jour appellent une action immédiate : bannière rouge.
        row.alert === 'RETARD' || row.alert === 'URGENCE' ? 'warn' : 'info',
      mailer?.enabled
        ? await loadTenantBrand(prisma, tenantId, options)
        : { brand: {}, inlineLogo: null },
    );
  }

  return { scanned: mails.length, notified: rows.length };
}

/** Acteurs destinataires d'un courrier : porteurs du rôle (§05) ou acteur nommé (Départ §12). */
function destinataires(
  mail: { destinataireExpediteur: number | null; destinataireRoleId: number | null },
  byRole: Map<number, number[]>,
): number[] {
  if (mail.destinataireRoleId != null) return byRole.get(mail.destinataireRoleId) ?? [];
  return mail.destinataireExpediteur != null ? [mail.destinataireExpediteur] : [];
}

/**
 * Résout en UNE requête les porteurs de tous les rôles cités — une requête par courrier ferait un
 * N+1 sur un job qui balaie tout le stock. Miroir de `MailsService.roleRecipients` : une seule
 * identité (`app_user_group`) par personne, la personne pouvant appartenir à plusieurs groupes.
 */
async function resolveRoleRecipients(
  prisma: PrismaClient,
  roleIds: readonly (number | null)[],
): Promise<Map<number, number[]>> {
  const ids = [...new Set(roleIds.filter((id): id is number => id != null))];
  const byRole = new Map<number, number[]>();
  if (ids.length === 0) return byRole;

  const rows = await prisma.appUserGroup.findMany({
    where: { user: { roleId: { in: ids }, isDisabled: false } },
    orderBy: [{ isDefault: 'desc' }, { userGroupId: 'asc' }],
    select: { userGroupId: true, userId: true, user: { select: { roleId: true } } },
  });

  const seen = new Set<number>();
  for (const r of rows) {
    if (seen.has(r.userId) || r.user.roleId == null) continue;
    seen.add(r.userId);
    byRole.set(r.user.roleId, [...(byRole.get(r.user.roleId) ?? []), r.userGroupId]);
  }
  return byRole;
}

/**
 * Rappels d'échéance d'imputation (`mail-inputation-reminder-deadline`, chaque minute).
 * Notifie l'agent imputé **et** le créateur de l'imputation, puis horodate `lastReminderSent`
 * pour respecter l'intervalle anti-spam (§03.5).
 *
 * CONTRAT : cette fonction balaie ELLE-MÊME tous les tenants actifs non suspendus (liste en
 * contexte plateforme, puis `runAsTenant` par tenant, échec isolé par tenant). L'appelant l'invoque
 * UNE SEULE FOIS par déclenchement, sans l'envelopper dans un balayage par tenant : sinon chaque
 * tenant serait traité plusieurs fois et les rappels partiraient en double.
 */
export async function runInputationReminders(
  prisma: PrismaClient,
  now: Date,
  env: ReminderEnv,
  mailer?: Mailer,
  options?: ReminderOptions,
): Promise<ReminderResult> {
  return sweepTenants(prisma, 'mail-inputation-reminder-deadline', (tenantId) =>
    inputationForTenant(prisma, now, env, mailer, tenantId, options),
  );
}

/** Traitement d'un tenant (appelé dans `runAsTenant`). */
async function inputationForTenant(
  prisma: PrismaClient,
  now: Date,
  env: ReminderEnv,
  mailer: Mailer | undefined,
  tenantId: number,
  options?: ReminderOptions,
): Promise<ReminderResult> {
  // Pré-filtre en base sur la fenêtre ; le détail des règles reste dans le domaine (testé).
  const candidates = await prisma.mailInputation.findMany({
    where: {
      dateTreated: null,
      deadline: {
        not: null,
        gte: now,
        lte: new Date(now.getTime() + env.delaisAlerteHours * 3_600_000),
      },
    },
    select: {
      mailInputationId: true,
      deadline: true,
      lastReminderSent: true,
      userId: true,
      createdBy: true,
      mail: { select: { mailId: true, title: true } },
    },
  });

  const due = candidates.filter((c) =>
    shouldRemindInputation(c, now, env.delaisAlerteHours, env.delaisAlerteIntervalHours),
  );
  if (due.length === 0) return { scanned: candidates.length, notified: 0 };

  const locales = await loadRecipientLocales(
    prisma,
    due.flatMap((c) => [c.userId, c.createdBy].filter((id): id is number => id != null)),
  );
  const localeOf = (id: number): MailLocale => locales.get(id) ?? 'fr';

  const rows = due.flatMap((c) => {
    // Agent imputé + créateur, dédoublonnés : quand on s'impute soi-même, une seule notification.
    const recipients = [
      ...new Set([c.userId, c.createdBy].filter((id): id is number => id != null)),
    ];
    return recipients.map((recipientUserGroupId) => ({
      recipientUserGroupId,
      message: inputationReminderMessage(
        c.mail.title,
        c.deadline as Date,
        localeOf(recipientUserGroupId),
      ),
      targetType: 'mail',
      targetId: c.mail.mailId,
    }));
  });

  // La transaction est construite ET exécutée dans le contexte du tenant (appelant : runAsTenant).
  const written = await writeIfTenantActive(prisma, async (tx) => {
    await tx.notification.createMany({ data: rows.map((row) => ({ ...row, tenantId })) });
    await tx.mailInputation.updateMany({
      where: { mailInputationId: { in: due.map((c) => c.mailInputationId) } },
      data: { lastReminderSent: now },
    });
  });
  if (!written) return { scanned: candidates.length, notified: 0 };

  // APRÈS la transaction : l'horodatage anti-spam doit être acquis avant tout envoi. Sinon un
  // échec e-mail laisserait `lastReminderSent` vide et le job relancerait à la minute suivante.
  await dispatchReminderEmails(
    prisma,
    mailer,
    rows,
    "Échéance d'imputation",
    localeOf,
    () => 'info',
    mailer?.enabled
      ? await loadTenantBrand(prisma, tenantId, options)
      : { brand: {}, inlineLogo: null },
  );

  return { scanned: candidates.length, notified: rows.length };
}

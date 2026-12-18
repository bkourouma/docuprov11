import { Injectable, Logger } from '@nestjs/common';
import { runAsTenant } from '@archivage/db';
import { tFor, type Locale } from '../../../i18n';
import { EmailService } from '../../notifications/email.service';

/** Jeton d'injection de l'envoi des messages d'invitation d'un administrateur de tenant. */
export const TENANT_INVITATION_MAILER = Symbol('TENANT_INVITATION_MAILER');

/**
 * Chemin du lien d'invitation, relatif à l'adresse publique de l'application (`APP_BASE_URL`).
 * Le jeton est ajouté en dernier segment. À ajuster quand l'écran d'acceptation sera posé.
 */
export const INVITATION_LINK_PATH = '/invitation';

export type TenantInvitationKind = 'member' | 'support_admin';

export interface SendInvitationInput {
  tenantId: number;
  tenantName: string;
  locale: Locale;
  to: string;
  /** Jeton en clair : sert au seul lien du message, jamais journalisé. */
  token: string;
  expiresAt: Date;
  kind: TenantInvitationKind;
}

export interface NotifyContactInput {
  tenantId: number;
  tenantName: string;
  locale: Locale;
  to: string;
  invitedEmail: string;
  kind: TenantInvitationKind;
}

export interface TenantInvitationMailer {
  /** Envoie le lien d'invitation. Ne rejette jamais : `false` en cas d'échec ou de canal désactivé. */
  sendInvitation(input: SendInvitationInput): Promise<boolean>;
  /** Prévient l'adresse de contact du tenant qu'un administrateur de dépannage a été invité. */
  notifyContact(input: NotifyContactInput): Promise<boolean>;
}

/** Date lisible, en UTC (le message n'a pas de fuseau d'utilisateur). */
function formatExpiry(date: Date, locale: Locale): string {
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short', timeZone: 'UTC' }).format(date) + ' UTC';
  } catch {
    return date.toISOString();
  }
}

/**
 * Envoi par le canal e-mail de l'application. Il s'exécute dans le contexte du tenant : l'identité
 * affichée (nom, logo) est celle de CE tenant, jamais celle d'un autre.
 */
@Injectable()
export class EmailTenantInvitationMailer implements TenantInvitationMailer {
  private readonly logger = new Logger(EmailTenantInvitationMailer.name);

  constructor(private readonly email: EmailService) {}

  async sendInvitation(input: SendInvitationInput): Promise<boolean> {
    const { locale, tenantName } = input;
    const support = input.kind === 'support_admin';
    try {
      return await runAsTenant(input.tenantId, () =>
        this.email.send({
          to: input.to,
          locale,
          title: tFor(locale, 'Invitation à administrer {tenant}', { tenant: tenantName }),
          subject: tFor(locale, 'Invitation à administrer {tenant}', { tenant: tenantName }),
          body: support
            ? tFor(locale, "Vous êtes invité à administrer l'espace « {tenant} » pour une opération de dépannage.", { tenant: tenantName })
            : tFor(locale, "Vous êtes invité à administrer l'espace « {tenant} ».", { tenant: tenantName }),
          details: [{ label: tFor(locale, 'Valable jusqu\'au'), value: formatExpiry(input.expiresAt, locale) }],
          link: `${INVITATION_LINK_PATH}/${input.token}`,
          actionLabel: tFor(locale, "Accepter l'invitation"),
          footerNote: tFor(locale, "Ce lien est personnel. Si vous n'attendiez pas ce message, ignorez-le."),
        }),
      );
    } catch (e) {
      // Aucun détail du message n'est journalisé (il contient le lien).
      this.logger.warn(`Envoi d'invitation impossible (tenant ${input.tenantId}) : ${e instanceof Error ? e.name : 'erreur'}`);
      return false;
    }
  }

  async notifyContact(input: NotifyContactInput): Promise<boolean> {
    const { locale, tenantName } = input;
    try {
      return await runAsTenant(input.tenantId, () =>
        this.email.send({
          to: input.to,
          locale,
          title: tFor(locale, "Administrateur de dépannage invité"),
          subject: tFor(locale, "Administrateur de dépannage invité pour {tenant}", { tenant: tenantName }),
          body: tFor(
            locale,
            "L'exploitant de la plateforme a invité {email} à administrer l'espace « {tenant} », avec votre accord écrit.",
            { email: input.invitedEmail, tenant: tenantName },
          ),
          severity: 'warn',
          footerNote: tFor(locale, "Si vous ne reconnaissez pas cette demande, contactez l'exploitant sans attendre."),
        }),
      );
    } catch (e) {
      this.logger.warn(`Information du contact impossible (tenant ${input.tenantId}) : ${e instanceof Error ? e.name : 'erreur'}`);
      return false;
    }
  }
}

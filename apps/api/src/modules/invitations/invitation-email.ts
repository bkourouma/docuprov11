import { MAIL_INTL_TAGS, type SendMailInput } from '@archivage/mailer';
import { type Locale, tFor } from '../../i18n';

/** Chemin (relatif, préfixé par `APP_BASE_URL` par le mailer) de l'écran d'acceptation côté web. */
export const ACCEPT_INVITATION_PATH = '/accept-invitation';

/** Lien relatif de l'e-mail : le jeton n'apparaît que là (jamais en base, dans les journaux ni dans l'API). */
export function invitationLink(token: string): string {
  return `${ACCEPT_INVITATION_PATH}?token=${encodeURIComponent(token)}`;
}

/** Échéance au fuseau du tenant, dans la langue du message ; fuseau ou langue inconnus : UTC. */
export function formatExpiry(expiresAt: Date, locale: Locale, timeZone: string): string {
  const tag = MAIL_INTL_TAGS[locale];
  const options = { dateStyle: 'long', timeStyle: 'short' } as const;
  try {
    return new Intl.DateTimeFormat(tag, { ...options, timeZone }).format(expiresAt);
  } catch {
    return new Intl.DateTimeFormat(tag, { ...options, timeZone: 'UTC' }).format(expiresAt);
  }
}

export interface InvitationEmailInput {
  to: string;
  token: string;
  expiresAt: Date;
  tenantName: string;
  /** Langue par défaut du tenant (FR-029). */
  locale: Locale;
  timeZone: string;
}

/**
 * E-mail d'invitation, au nom du tenant et dans sa langue par défaut. Le texte est le MÊME quelle
 * que soit l'adresse : il ne dépend jamais de l'existence d'un compte (FR-032).
 */
export function buildInvitationEmail(input: InvitationEmailInput): SendMailInput {
  const { locale, tenantName } = input;
  const title = tFor(locale, 'Invitation à rejoindre {organisation}', { organisation: tenantName });
  return {
    to: input.to,
    subject: title,
    title,
    body: tFor(
      locale,
      "Vous êtes invité(e) à rejoindre l'organisation {organisation} sur DocuPro. Ce lien est valable jusqu'au {echeance} et ne peut servir qu'une seule fois.",
      { organisation: tenantName, echeance: formatExpiry(input.expiresAt, locale, input.timeZone) },
    ),
    actionLabel: tFor(locale, "Accepter l'invitation"),
    footerNote: tFor(locale, "Si vous n'attendiez pas cette invitation, ignorez simplement ce message."),
    link: invitationLink(input.token),
    locale,
    severity: 'info',
  };
}

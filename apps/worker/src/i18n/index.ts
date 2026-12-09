import {
  createMailTranslator,
  MAIL_INTL_TAGS,
  normalizeMailLocale,
  type MailLocale,
  type MailVars,
} from '@archivage/mailer';
import { WORKER_MESSAGES } from './messages';

export { MAIL_INTL_TAGS, normalizeMailLocale, type MailLocale, type MailVars };
export { WORKER_MESSAGES };

/** Traducteur du worker : dictionnaire du paquet mailer + textes propres au worker. Repli : le français. */
export function workerTranslator(locale?: string | null): (key: string, vars?: MailVars) => string {
  return createMailTranslator(normalizeMailLocale(locale), WORKER_MESSAGES);
}

/** Date courte dans la langue (en `fr` : strictement `toLocaleDateString('fr-FR')`). */
export function formatShortDate(d: Date, locale?: string | null): string {
  return d.toLocaleDateString(MAIL_INTL_TAGS[normalizeMailLocale(locale)]);
}

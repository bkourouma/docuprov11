/**
 * Textes fixes de l'e-mail (gabarit HTML, version texte brut, libellés du tableau de détails d'un
 * courrier) en quatre langues. Ce paquet n'a pas accès à l'i18n de l'API : le dictionnaire est donc
 * LOCAL, au même format que les zones de l'API (clé = texte français exact ; valeurs en/es/ar).
 * La zone `mailer` de l'API le réexporte pour bénéficier du test de complétude.
 *
 * Ne sont PAS traduits : le nom d'organisation, le nom du produit, les valeurs affichées et les
 * textes saisis dans le paramétrage — ils passent tels quels.
 */

export type MailLocale = 'fr' | 'en' | 'es' | 'ar';

export type MailEntry = { en: string; es: string; ar: string };
export type MailVars = Record<string, string | number>;

const MAIL_LOCALES: readonly MailLocale[] = ['fr', 'en', 'es', 'ar'];

/** Langue valide, ou `fr` (repli) pour toute autre valeur. */
export function normalizeMailLocale(v?: string | null): MailLocale {
  return (MAIL_LOCALES as readonly string[]).includes(v ?? '') ? (v as MailLocale) : 'fr';
}

/** Étiquettes BCP 47 passées à `Intl` (alignées sur apps/web/app/i18n/config.ts). */
export const MAIL_INTL_TAGS: Record<MailLocale, string> = {
  fr: 'fr-FR',
  en: 'en-GB',
  es: 'es-ES',
  ar: 'ar-EG-u-nu-latn',
};

export const MAILER_MESSAGES: Record<string, MailEntry> = {
  // --- Gabarit HTML et texte brut --------------------------------------------------------------
  'Détails du courrier': {
    en: 'Mail details',
    es: 'Detalles de la correspondencia',
    ar: 'تفاصيل المراسلة',
  },
  "À l'attention de {name}": {
    en: 'For the attention of {name}',
    es: 'A la atención de {name}',
    ar: 'إلى عناية {name}',
  },
  'Consulter le courrier': {
    en: 'View the mail',
    es: 'Consultar la correspondencia',
    ar: 'عرض المراسلة',
  },
  'Notification automatique — merci de ne pas répondre à ce message.': {
    en: 'Automatic notification — please do not reply to this message.',
    es: 'Notificación automática: por favor, no responda a este mensaje.',
    ar: 'إشعار تلقائي — يُرجى عدم الرد على هذه الرسالة.',
  },
  'Notification automatique {product} — merci de ne pas répondre à ce message.': {
    en: '{product} automatic notification — please do not reply to this message.',
    es: 'Notificación automática de {product}: por favor, no responda a este mensaje.',
    ar: 'إشعار تلقائي من {product} — يُرجى عدم الرد على هذه الرسالة.',
  },

  // --- Libellés du tableau de détails d'un courrier (API et worker) ----------------------------
  'Objet': { en: 'Subject', es: 'Asunto', ar: 'الموضوع' },
  'Référence': { en: 'Reference', es: 'Referencia', ar: 'المرجع' },
  'Date du courrier': {
    en: 'Mail date',
    es: 'Fecha de la correspondencia',
    ar: 'تاريخ المراسلة',
  },
  'Correspondant': { en: 'Correspondent', es: 'Corresponsal', ar: 'المراسِل' },
  'Destinataire': { en: 'Recipient', es: 'Destinatario', ar: 'المستلم' },
  'N° d’origine': { en: 'Origin no.', es: 'N.º de origen', ar: 'رقم المصدر' },
  'Échéance': { en: 'Due date', es: 'Vencimiento', ar: 'تاريخ الاستحقاق' },
  'Résumé': { en: 'Summary', es: 'Resumen', ar: 'الملخص' },
};

function interpolate(text: string, vars?: MailVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}

/**
 * Traducteur d'e-mail pour une langue. `extra` complète le dictionnaire du paquet (textes propres à
 * l'appelant). Repli : la clé (français). Le français rend toujours la clé interpolée.
 */
export function createMailTranslator(
  locale: MailLocale,
  extra?: Record<string, MailEntry>,
): (key: string, vars?: MailVars) => string {
  return (key, vars) => {
    if (locale === 'fr') return interpolate(key, vars);
    const has = (d: Record<string, MailEntry> | undefined) =>
      d !== undefined && Object.prototype.hasOwnProperty.call(d, key);
    const entry = has(extra) ? extra![key] : has(MAILER_MESSAGES) ? MAILER_MESSAGES[key] : undefined;
    const text = entry?.[locale];
    return interpolate(text?.trim() ? text : key, vars);
  };
}

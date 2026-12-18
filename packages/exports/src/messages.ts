/**
 * Textes fixes des exports et de la Fiche d'imputation en quatre langues. Ce paquet n'a pas accès à
 * l'i18n de l'API : le dictionnaire est donc LOCAL, au même format que les zones de l'API (clé =
 * texte français exact ; valeurs en/es/ar), comme @archivage/mailer. La zone `exports` de l'API le
 * réexporte pour bénéficier du test de complétude.
 *
 * Ne sont PAS traduits : l'en-tête institutionnel du gabarit DOCX, les valeurs affichées (noms,
 * références, textes saisis) et les formats de date numériques.
 */

export type ExportLocale = 'fr' | 'en' | 'es' | 'ar';

export type ExportEntry = { en: string; es: string; ar: string };
export type ExportVars = Record<string, string | number>;

const EXPORT_LOCALES: readonly ExportLocale[] = ['fr', 'en', 'es', 'ar'];

/** Langue valide, ou `fr` (repli) pour toute autre valeur. */
export function normalizeExportLocale(v?: string | null): ExportLocale {
  return (EXPORT_LOCALES as readonly string[]).includes(v ?? '') ? (v as ExportLocale) : 'fr';
}

export const EXPORT_MESSAGES: Record<string, ExportEntry> = {
  // --- Exports tabulaires (titre, nom de feuille, noms de fichiers par défaut) -------------------
  'Documents': { en: 'Documents', es: 'Documentos', ar: 'الوثائق' },
  'documents': { en: 'documents', es: 'documentos', ar: 'الوثائق' },

  // --- Fiche d'imputation : titres ---------------------------------------------------------------
  'FICHE DE TRAITEMENT DU COURRIER': {
    en: 'MAIL PROCESSING SHEET',
    es: 'FICHA DE TRAMITACIÓN DE LA CORRESPONDENCIA',
    ar: 'بطاقة معالجة المراسلة',
  },
  'I. INFORMATIONS GÉNÉRALES': {
    en: 'I. GENERAL INFORMATION',
    es: 'I. INFORMACIÓN GENERAL',
    ar: 'أولاً. معلومات عامة',
  },
  'II. IMPUTATION DU COURRIER': {
    en: 'II. MAIL ASSIGNMENT',
    es: 'II. ASIGNACIÓN DE LA CORRESPONDENCIA',
    ar: 'ثانياً. إسناد المراسلة',
  },
  'III. TRAITEMENT DU COURRIER': {
    en: 'III. MAIL PROCESSING',
    es: 'III. TRAMITACIÓN DE LA CORRESPONDENCIA',
    ar: 'ثالثاً. معالجة المراسلة',
  },
  'IV. HISTORIQUE DE TRAITEMENT DU COURRIER': {
    en: 'IV. MAIL PROCESSING HISTORY',
    es: 'IV. HISTORIAL DE TRAMITACIÓN DE LA CORRESPONDENCIA',
    ar: 'رابعاً. سجل معالجة المراسلة',
  },

  // --- Fiche d'imputation : libellés de champs ---------------------------------------------------
  'Date d’arrivée du courrier': {
    en: 'Mail arrival date',
    es: 'Fecha de llegada de la correspondencia',
    ar: 'تاريخ وصول المراسلة',
  },
  'Date du courrier': {
    en: 'Mail date',
    es: 'Fecha de la correspondencia',
    ar: 'تاريخ المراسلة',
  },
  'Numéro d’enregistrement': {
    en: 'Registration number',
    es: 'Número de registro',
    ar: 'رقم التسجيل',
  },
  'N° d’origine': { en: 'Origin no.', es: 'N.º de origen', ar: 'رقم المصدر' },
  'Provenance': { en: 'Received from', es: 'Procedencia', ar: 'جهة الورود' },
  'Destinataire': { en: 'Recipient', es: 'Destinatario', ar: 'المستلم' },
  'Objet du courrier': {
    en: 'Mail subject',
    es: 'Asunto de la correspondencia',
    ar: 'موضوع المراسلة',
  },
  'Pièces jointes': { en: 'Attachments', es: 'Archivos adjuntos', ar: 'المرفقات' },
  'Imputations principales': {
    en: 'Main assignments',
    es: 'Asignaciones principales',
    ar: 'الإسنادات الرئيسية',
  },
  'Instruction': { en: 'Instruction', es: 'Instrucción', ar: 'التعليمة' },
  'Date butoire': { en: 'Deadline', es: 'Fecha límite', ar: 'الموعد النهائي' },
  'Copie à': { en: 'Copy to', es: 'Copia a', ar: 'نسخة إلى' },
  'Agent du Service courrier': {
    en: 'Mail Service officer',
    es: 'Agente del Servicio de correspondencia',
    ar: 'موظف مصلحة المراسلات',
  },
  'Date': { en: 'Date', es: 'Fecha', ar: 'التاريخ' },
  'DESTINATAIRES': { en: 'RECIPIENTS', es: 'DESTINATARIOS', ar: 'المستلمون' },
  'INSTRUCTIONS': { en: 'INSTRUCTIONS', es: 'INSTRUCCIONES', ar: 'التعليمات' },

  // --- Fiche d'imputation : historique -----------------------------------------------------------
  'Aucun historique disponible': {
    en: 'No history available',
    es: 'No hay historial disponible',
    ar: 'لا يتوفر أي سجل',
  },
  'Date/Heure': { en: 'Date/Time', es: 'Fecha/Hora', ar: 'التاريخ والوقت' },
  'Utilisateur': { en: 'User', es: 'Usuario', ar: 'المستخدم' },
  'Action': { en: 'Action', es: 'Acción', ar: 'الإجراء' },
  'Détails': { en: 'Details', es: 'Detalles', ar: 'التفاصيل' },
};

function interpolate(text: string, vars?: ExportVars): string {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
    Object.prototype.hasOwnProperty.call(vars, name) ? String(vars[name]) : whole,
  );
}

/**
 * Traducteur d'une langue : `t('Texte français {x}', { x })`. Le français (et toute clé inconnue)
 * rend la clé elle-même, interpolée.
 */
export function createExportTranslator(
  locale: ExportLocale,
): (key: string, vars?: ExportVars) => string {
  return (key, vars) => {
    const entry = Object.prototype.hasOwnProperty.call(EXPORT_MESSAGES, key)
      ? EXPORT_MESSAGES[key]
      : undefined;
    const text = locale === 'fr' ? undefined : entry?.[locale];
    return interpolate(text?.trim() ? text : key, vars);
  };
}

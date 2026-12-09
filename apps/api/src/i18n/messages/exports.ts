import { EXPORT_MESSAGES } from '@archivage/exports';
import type { Messages } from '../types';

/**
 * Zone « exports » : textes des exports et de la Fiche d'imputation. Le dictionnaire du paquet
 * @archivage/exports (libellés de la fiche, titre et noms de fichiers par défaut) est réexporté ici
 * pour bénéficier du test de complétude ; s'y ajoutent les textes propres à l'API (historique de la
 * fiche, nom du fichier généré, erreurs). Voir ../README.md (clé = texte français exact).
 */
export default {
  ...EXPORT_MESSAGES,

  // --- Fiche d'imputation : nom du fichier généré (`FICHE_IMPUTATION_{id}_{horodatage}.ext`) -----
  'FICHE_IMPUTATION_': {
    en: 'ASSIGNMENT_SHEET_',
    es: 'FICHA_IMPUTACION_',
    ar: 'بطاقة_الإسناد_',
  },

  // --- Fiche d'imputation : libellés d'actions de l'historique (MAIL_ACTION_LABELS) ----------------
  'Déliaison': { en: 'Unlinking', es: 'Desvinculación', ar: 'فك الارتباط' },
  'Décharge': { en: 'Receipt', es: 'Acuse de recibo', ar: 'وصل الاستلام' },
  'Validation DG': { en: 'DG approval', es: 'Validación DG', ar: 'اعتماد المدير العام' },
  'Soumission validation': {
    en: 'Submission for approval',
    es: 'Envío a validación',
    ar: 'تقديم للاعتماد',
  },
  'Contrôle': { en: 'Review', es: 'Control', ar: 'المراجعة' },
  'Enregistrement réponse': {
    en: 'Reply registration',
    es: 'Registro de la respuesta',
    ar: 'تسجيل الرد',
  },
  'Action {code}': { en: 'Action {code}', es: 'Acción {code}', ar: 'الإجراء {code}' },

  // --- Exports tabulaires : en-têtes de colonnes, titres et noms de fichiers ----------------------
  // (traductions alignées sur apps/web/app/i18n/messages ; clé = texte français exact)
  'Libellé': { en: 'Label', es: 'Etiqueta', ar: 'التسمية' },
  'Code': { en: 'Code', es: 'Código', ar: 'الرمز' },
  'Parent': { en: 'Parent', es: 'Superior', ar: 'الأصل' },
  "Nom de l'élément": { en: 'Item name', es: 'Nombre del elemento', ar: 'اسم العنصر' },
  'Élément parent': { en: 'Parent item', es: 'Elemento principal', ar: 'العنصر الأصل' },
  'Type de document': { en: 'Document type', es: 'Tipo de documento', ar: 'نوع الوثيقة' },
  'N° pièce': { en: 'Piece no.', es: 'N.º de pieza', ar: 'رقم القطعة' },
  'Date document': { en: 'Document date', es: 'Fecha del documento', ar: 'تاريخ الوثيقة' },
  'Dossier': { en: 'Folder', es: 'Carpeta', ar: 'مجلد' },
  'Plan de classement': { en: 'Classification plan', es: 'Cuadro de clasificación', ar: 'خطة التصنيف' },
  'Localisation': { en: 'Location', es: 'Ubicación', ar: 'الموقع' },
  'Types de document': { en: 'Document types', es: 'Tipos de documento', ar: 'أنواع الوثائق' },
  'Géolocalisation': { en: 'Geolocation', es: 'Geolocalización', ar: 'تحديد الموقع الجغرافي' },
  'Dossiers': { en: 'Folders', es: 'Carpetas', ar: 'المجلدات' },
  'types-document': { en: 'document-types', es: 'tipos-de-documento', ar: 'أنواع-الوثائق' },
  'plan-classement': {
    en: 'classification-plan',
    es: 'cuadro-de-clasificacion',
    ar: 'خطة-التصنيف',
  },
  'geolocalisation': { en: 'geolocation', es: 'geolocalizacion', ar: 'تحديد-الموقع-الجغرافي' },
  'dossiers': { en: 'folders', es: 'carpetas', ar: 'المجلدات' },

  // --- Export de la synthèse du tableau de bord ---------------------------------------------------
  'Tableau de bord — synthèse': {
    en: 'Dashboard summary',
    es: 'Resumen del panel',
    ar: 'ملخص لوحة المتابعة',
  },
  'Section': { en: 'Section', es: 'Sección', ar: 'القسم' },
  'Valeur': { en: 'Value', es: 'Valor', ar: 'القيمة' },
  'Synthèse': { en: 'Summary', es: 'Resumen', ar: 'ملخص' },
  'Total archivé (documents)': {
    en: 'Total archived (documents)',
    es: 'Total archivado (documentos)',
    ar: 'إجمالي الوثائق المؤرشفة',
  },
  'Pages numérisées': { en: 'Scanned pages', es: 'Páginas digitalizadas', ar: 'الصفحات الممسوحة ضوئياً' },
  'Volume (octets)': { en: 'Volume (bytes)', es: 'Volumen (bytes)', ar: 'الحجم (بايت)' },
  'Documents sur la période': {
    en: 'Documents in the period',
    es: 'Documentos del período',
    ar: 'وثائق الفترة',
  },
  "Taux d'indexation": { en: 'Indexing rate', es: 'Tasa de indexación', ar: 'معدل الفهرسة' },
  "Taux d'échec des lots": {
    en: 'Batch failure rate',
    es: 'Tasa de fallo de los lotes',
    ar: 'معدل فشل الدفعات',
  },
  'Par type': { en: 'By type', es: 'Por tipo', ar: 'حسب النوع' },
  'Par dossier': { en: 'By folder', es: 'Por carpeta', ar: 'حسب المجلد' },

  // --- Erreurs ----------------------------------------------------------------------------------
  'Modèle de document non trouvé : {fileName}': {
    en: 'Document template not found: {fileName}',
    es: 'Plantilla de documento no encontrada: {fileName}',
    ar: 'قالب الوثيقة غير موجود: {fileName}',
  },
  'Courrier introuvable': {
    en: 'Mail item not found',
    es: 'Correspondencia no encontrada',
    ar: 'المراسلة غير موجودة',
  },
} satisfies Messages;

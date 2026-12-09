import type { Messages } from '../types';

/** Traductions de la zone « documents » (lot 5, à fusionner dans documents.ts). */
export default {
  // En-tête, fil d'Ariane, retour
  'Document #{id}': { en: 'Document #{id}', es: 'Documento n.º {id}', ar: 'الوثيقة رقم {id}' },
  'Document introuvable': { en: 'Document not found', es: 'Documento no encontrado', ar: 'الوثيقة غير موجودة' },
  'Introuvable': { en: 'Not found', es: 'No encontrado', ar: 'غير موجودة' },
  'Recherche': { en: 'Search', es: 'Búsqueda', ar: 'بحث' },
  'Retour à la recherche': { en: 'Back to search', es: 'Volver a la búsqueda', ar: 'العودة إلى البحث' },
  'Retour': { en: 'Back', es: 'Volver', ar: 'رجوع' },
  'Chargement du document': { en: 'Loading document', es: 'Cargando documento', ar: 'جارٍ تحميل الوثيقة' },
  'Accès refusé. Votre niveau d’accès ne permet pas de consulter ce document.': {
    en: 'Access denied. Your access level does not allow you to view this document.',
    es: 'Acceso denegado. Su nivel de acceso no permite consultar este documento.',
    ar: 'تم رفض الوصول. مستوى صلاحيتك لا يسمح بالاطلاع على هذه الوثيقة.',
  },
  'Le document n’a pas pu être chargé': {
    en: 'The document could not be loaded',
    es: 'No se pudo cargar el documento',
    ar: 'تعذّر تحميل الوثيقة',
  },

  // État et droits
  'Gelé': { en: 'Frozen', es: 'Congelado', ar: 'مجمّد' },
  'Vos droits sur ce document': {
    en: 'Your permissions on this document',
    es: 'Sus permisos sobre este documento',
    ar: 'صلاحياتك على هذه الوثيقة',
  },
  'Vos droits : {level}': { en: 'Your permissions: {level}', es: 'Sus permisos: {level}', ar: 'صلاحياتك: {level}' },
  'Consultation': { en: 'View', es: 'Consulta', ar: 'الاطلاع' },
  'Modification': { en: 'Edit', es: 'Modificación', ar: 'التعديل' },
  'Archivistique': { en: 'Archival', es: 'Archivístico', ar: 'الأرشفة' },
  'Ouvrir le document': { en: 'Open the document', es: 'Abrir el documento', ar: 'فتح الوثيقة' },
  'Visualiser le document': { en: 'View the document', es: 'Visualizar el documento', ar: 'عرض الوثيقة' },

  // Onglet Information
  'Information': { en: 'Information', es: 'Información', ar: 'معلومة' },
  'Document': { en: 'Document', es: 'Documento', ar: 'وثيقة' },
  'Enregistré le': { en: 'Recorded on', es: 'Registrado el', ar: 'تاريخ التسجيل' },
  'Niveau de confidentialité': { en: 'Confidentiality level', es: 'Nivel de confidencialidad', ar: 'مستوى السرية' },
  '{filled}/{total} renseignées': {
    en: '{filled}/{total} filled in',
    es: '{filled}/{total} completados',
    ar: '{filled}/{total} مُدخلة',
  },
  'Ce document n’a pas de type : aucune métadonnée n’est attendue.': {
    en: 'This document has no type: no metadata is expected.',
    es: 'Este documento no tiene tipo: no se espera ningún metadato.',
    ar: 'ليس لهذه الوثيقة نوع: لا يُنتظر أي بيانات وصفية.',
  },
  'Les métadonnées n’ont pas pu être chargées': {
    en: 'The metadata could not be loaded',
    es: 'No se pudieron cargar los metadatos',
    ar: 'تعذّر تحميل البيانات الوصفية',
  },
  'Ce type de document n’attend aucun champ supplémentaire.': { en: 'This document type expects no additional fields.', es: 'Este tipo de documento no requiere ningún campo adicional.', ar: 'لا يتطلب نوع الوثيقة هذا أي حقول إضافية.' },

  // Onglets
  'Indexation': { en: 'Indexing', es: 'Indexación', ar: 'الفهرسة' },
  'Cycle de vie': { en: 'Life cycle', es: 'Ciclo de vida', ar: 'دورة الحياة' },
  'Accès par utilisateur': { en: 'Access by user', es: 'Acceso por usuario', ar: 'الوصول حسب المستخدم' },
  'Accès par profil': { en: 'Access by profile', es: 'Acceso por perfil', ar: 'الوصول حسب الملف الشخصي' },
  'Sécurité et conformité': { en: 'Security and compliance', es: 'Seguridad y conformidad', ar: 'الأمان والامتثال' },
  'Versions': { en: 'Versions', es: 'Versiones', ar: 'الإصدارات' },
  'Historique': { en: 'History', es: 'Historial', ar: 'السجل' },

  // Aperçu
  'Aperçu du document': { en: 'Document preview', es: 'Vista previa del documento', ar: 'معاينة الوثيقة' },
  'Nouvel onglet': { en: 'New tab', es: 'Nueva pestaña', ar: 'علامة تبويب جديدة' },
  'L’aperçu n’a pas pu être chargé': {
    en: 'The preview could not be loaded',
    es: 'No se pudo cargar la vista previa',
    ar: 'تعذّر تحميل المعاينة',
  },
  'Aucun aperçu': { en: 'No preview', es: 'Sin vista previa', ar: 'لا توجد معاينة' },
} satisfies Messages;

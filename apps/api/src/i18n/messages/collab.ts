import type { Messages } from '../types';

/**
 * Zone « collab » : textes produits par l'API de l'éditeur collaboratif. Voir ../README.md (clé = texte
 * français exact). Les clés « Espace introuvable » et « Droit de contribution requis sur cet espace »
 * sont dans la zone « spaces ».
 */
export default {
  "Aucun profil actif n'est associé à ce compte": {
    en: 'No active profile is associated with this account',
    es: 'Ningún perfil activo está asociado a esta cuenta',
    ar: 'لا يوجد ملف نشط مرتبط بهذا الحساب',
  },
  'Version introuvable': {
    en: 'Version not found',
    es: 'Versión no encontrada',
    ar: 'الإصدار غير موجود',
  },
  "Cette version n'est pas une version texte": {
    en: 'This version is not a text version',
    es: 'Esta versión no es una versión de texto',
    ar: 'هذا الإصدار ليس إصدارًا نصيًا',
  },
  "Restauration impossible : la salle d'édition est indisponible": {
    en: 'Restore impossible: the editing room is unavailable',
    es: 'Restauración imposible: la sala de edición no está disponible',
    ar: 'تعذّرت الاستعادة: غرفة التحرير غير متاحة',
  },
  'Import impossible : contenu trop volumineux ou salle indisponible': {
    en: 'Import impossible: content too large or room unavailable',
    es: 'Importación imposible: contenido demasiado grande o sala no disponible',
    ar: 'تعذّر الاستيراد: المحتوى كبير جدًا أو الغرفة غير متاحة',
  },
  'Le document importé est trop volumineux': {
    en: 'The imported document is too large',
    es: 'El documento importado es demasiado grande',
    ar: 'الوثيقة المستوردة كبيرة جدًا',
  },
  "Ce compte ne peut pas créer de document": {
    en: 'This account cannot create documents',
    es: 'Esta cuenta no puede crear documentos',
    ar: 'لا يمكن لهذا الحساب إنشاء وثائق',
  },
  'Fichier trop volumineux (10 Mo maximum)': {
    en: 'File too large (10 MB maximum)',
    es: 'Archivo demasiado grande (10 MB como máximo)',
    ar: 'الملف كبير جدًا (الحد الأقصى 10 ميغابايت)',
  },
  'Seuls les fichiers Word (.docx) sont acceptés': {
    en: 'Only Word (.docx) files are accepted',
    es: 'Solo se aceptan archivos Word (.docx)',
    ar: 'تُقبل ملفات Word (.docx) فقط',
  },
  "Le fichier n'est pas un document Word (.docx) valide": {
    en: 'The file is not a valid Word (.docx) document',
    es: 'El archivo no es un documento Word (.docx) válido',
    ar: 'الملف ليس وثيقة Word (.docx) صالحة',
  },
  'Le fichier Word est illisible ou non conforme': {
    en: 'The Word file is unreadable or non-compliant',
    es: 'El archivo Word es ilegible o no es conforme',
    ar: 'ملف Word غير قابل للقراءة أو غير مطابق',
  },
  "Ce document n'est pas un document texte": {
    en: 'This document is not a text document',
    es: 'Este documento no es un documento de texto',
    ar: 'هذه الوثيقة ليست وثيقة نصية',
  },
  "Une autre version vient d'être créée : réessayez": {
    en: 'Another version has just been created: please try again',
    es: 'Se acaba de crear otra versión: inténtelo de nuevo',
    ar: 'تم إنشاء إصدار آخر للتو: أعد المحاولة',
  },
  'Contenu du document invalide': {
    en: 'Invalid document content',
    es: 'Contenido del documento no válido',
    ar: 'محتوى الوثيقة غير صالح',
  },
  'Le contenu du document est invalide et ne peut pas être chargé': {
    en: 'The document content is invalid and cannot be loaded',
    es: 'El contenido del documento no es válido y no se puede cargar',
    ar: 'محتوى الوثيقة غير صالح ولا يمكن تحميله',
  },
  'Libellé trop long (500 caractères maximum)': {
    en: 'Label too long (500 characters maximum)',
    es: 'Etiqueta demasiado larga (500 caracteres como máximo)',
    ar: 'التسمية طويلة جدًا (500 حرف كحد أقصى)',
  },
} satisfies Messages;

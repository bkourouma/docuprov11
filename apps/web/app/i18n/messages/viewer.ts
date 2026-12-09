import type { Messages } from '../types';

/**
 * Traductions de la visionneuse PDF (`components/viewer/**`) : barre d'outils, zoom, pagination,
 * recherche, messages d'état et d'erreur.
 */
export default {
  'Visionneuse de document': {
    en: 'Document viewer',
    es: 'Visor de documentos',
    ar: 'عارض الوثائق',
  },
  'Vignettes': { en: 'Thumbnails', es: 'Miniaturas', ar: 'الصور المصغّرة' },
  'Page précédente': { en: 'Previous page', es: 'Página anterior', ar: 'الصفحة السابقة' },
  'Page suivante': { en: 'Next page', es: 'Página siguiente', ar: 'الصفحة التالية' },
  'Numéro de page': { en: 'Page number', es: 'Número de página', ar: 'رقم الصفحة' },
  // Compteur de pages « 3 / 12 » : en arabe, « 3 من 12 » se lit correctement en RTL.
  '/ {total}': { en: '/ {total}', es: '/ {total}', ar: 'من {total}' },
  'Zoom arrière (Ctrl -)': { en: 'Zoom out (Ctrl -)', es: 'Alejar (Ctrl -)', ar: 'تصغير (Ctrl -)' },
  'Zoom arrière': { en: 'Zoom out', es: 'Alejar', ar: 'تصغير' },
  'Zoom avant (Ctrl +)': { en: 'Zoom in (Ctrl +)', es: 'Acercar (Ctrl +)', ar: 'تكبير (Ctrl +)' },
  'Zoom avant': { en: 'Zoom in', es: 'Acercar', ar: 'تكبير' },
  'Niveau de zoom': { en: 'Zoom level', es: 'Nivel de zoom', ar: 'مستوى التكبير' },
  'Pleine largeur': { en: 'Full width', es: 'Ancho completo', ar: 'العرض الكامل' },
  'Page entière': { en: 'Whole page', es: 'Página completa', ar: 'الصفحة كاملة' },
  'Pivoter à gauche': { en: 'Rotate left', es: 'Girar a la izquierda', ar: 'تدوير إلى اليسار' },
  'Pivoter à droite': { en: 'Rotate right', es: 'Girar a la derecha', ar: 'تدوير إلى اليمين' },
  'Rechercher…': { en: 'Search…', es: 'Buscar…', ar: 'بحث…' },
  'Rechercher dans le document': {
    en: 'Search in the document',
    es: 'Buscar en el documento',
    ar: 'البحث في الوثيقة',
  },
  'Occurrence précédente': {
    en: 'Previous match',
    es: 'Coincidencia anterior',
    ar: 'النتيجة السابقة',
  },
  'Occurrence suivante': { en: 'Next match', es: 'Coincidencia siguiente', ar: 'النتيجة التالية' },
  'Imprimer': { en: 'Print', es: 'Imprimir', ar: 'طباعة' },
  'Télécharger': { en: 'Download', es: 'Descargar', ar: 'تنزيل' },
  'Quitter le plein écran': {
    en: 'Exit full screen',
    es: 'Salir de pantalla completa',
    ar: 'الخروج من ملء الشاشة',
  },
  'Plein écran': { en: 'Full screen', es: 'Pantalla completa', ar: 'ملء الشاشة' },
  'Le document n’a pas pu être ouvert': {
    en: 'The document could not be opened',
    es: 'No se pudo abrir el documento',
    ar: 'تعذّر فتح الوثيقة',
  },
  "Ce fichier n'a pas pu être ouvert comme document PDF.": {
    en: 'This file could not be opened as a PDF document.',
    es: 'No se pudo abrir este archivo como documento PDF.',
    ar: 'تعذّر فتح هذا الملف كوثيقة PDF.',
  },
  'Télécharger le fichier': { en: 'Download the file', es: 'Descargar el archivo', ar: 'تنزيل الملف' },
  'Page {page} sur {total}': {
    en: 'Page {page} of {total}',
    es: 'Página {page} de {total}',
    ar: 'الصفحة {page} من {total}',
  },
  'Aucun aperçu': { en: 'No preview', es: 'Sin vista previa', ar: 'لا توجد معاينة' },
  'Recherche en cours…': {
    en: 'Search in progress…',
    es: 'Búsqueda en curso…',
    ar: 'البحث جارٍ…',
  },
  'Ce PDF n’a pas de texte à rechercher (document numérisé)': {
    en: 'This PDF has no searchable text (scanned document)',
    es: 'Este PDF no tiene texto en el que buscar (documento digitalizado)',
    ar: 'لا يحتوي ملف PDF هذا على نص للبحث فيه (وثيقة ممسوحة ضوئيًا)',
  },
  'aucun résultat': { en: 'no results', es: 'sin resultados', ar: 'لا توجد نتائج' },
  // Compteur d'occurrences « 2 / 4 » : « 2 من 4 » en arabe (ordre de lecture RTL sans ambiguïté).
  '{position} / {total}': {
    en: '{position} / {total}',
    es: '{position} / {total}',
    ar: '{position} من {total}',
  },
} satisfies Messages;

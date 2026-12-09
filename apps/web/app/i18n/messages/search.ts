import type { Messages } from '../types';

/** Traductions de la zone « search » (lot 5, à fusionner dans search.ts). */
export default {
  // Pastilles de filtres actifs
  'Texte : « {text} »': { en: 'Text: “{text}”', es: 'Texto: «{text}»', ar: 'النص: «{text}»' },
  'Type : {value}': { en: 'Type: {value}', es: 'Tipo: {value}', ar: 'النوع: {value}' },
  'Dossier : {value}': { en: 'Folder: {value}', es: 'Carpeta: {value}', ar: 'المجلد: {value}' },
  'Plan : {value}': { en: 'Plan: {value}', es: 'Cuadro: {value}', ar: 'الخطة: {value}' },
  'Type de fichier : {value}': { en: 'File type: {value}', es: 'Tipo de archivo: {value}', ar: 'نوع الملف: {value}' },
  'Date : {from} → {to}': {
    en: 'Date: {from} → {to}',
    es: 'Fecha: {from} → {to}',
    ar: 'التاريخ: من {from} إلى {to}',
  },

  // Export
  'Export {format} prêt : {name}': {
    en: '{format} export ready: {name}',
    es: 'Exportación {format} lista: {name}',
    ar: 'تصدير {format} جاهز: {name}',
  },
  'Export impossible.': { en: 'Unable to export.', es: 'No se puede exportar.', ar: 'تعذّر التصدير.' },
  'Exporter': { en: 'Export', es: 'Exportar', ar: 'تصدير' },

  // Colonnes
  'Enregistré le': { en: 'Recorded on', es: 'Registrado el', ar: 'تاريخ التسجيل' },

  // Barre de recherche et filtres
  'Recherche': { en: 'Search', es: 'Búsqueda', ar: 'بحث' },
  'Recherche…': { en: 'Searching…', es: 'Buscando…', ar: 'جارٍ البحث…' },
  'Rechercher dans les documents': {
    en: 'Search in documents',
    es: 'Buscar en los documentos',
    ar: 'البحث في الوثائق',
  },
  'Rechercher dans le libellé, la référence et le texte OCR…': {
    en: 'Search in the label, reference and OCR text…',
    es: 'Buscar en la etiqueta, la referencia y el texto OCR…',
    ar: 'البحث في التسمية والمرجع ونص التعرّف الضوئي (OCR)…',
  },
  'Réinitialiser': { en: 'Reset', es: 'Restablecer', ar: 'إعادة التعيين' },
  'Certaines listes de choix n’ont pas pu être chargées': {
    en: 'Some choice lists could not be loaded',
    es: 'No se pudieron cargar algunas listas de opciones',
    ar: 'تعذّر تحميل بعض قوائم الاختيار',
  },
  'Filtres avancés': { en: 'Advanced filters', es: 'Filtros avanzados', ar: 'عوامل التصفية المتقدمة' },
  'Tous les types': { en: 'All types', es: 'Todos los tipos', ar: 'جميع الأنواع' },
  'Tous les dossiers': { en: 'All folders', es: 'Todas las carpetas', ar: 'جميع المجلدات' },
  'Tous les plans': { en: 'All plans', es: 'Todos los cuadros', ar: 'جميع الخطط' },
  'Type de fichier': { en: 'File type', es: 'Tipo de archivo', ar: 'نوع الملف' },
  'Tous les types de fichier': { en: 'All file types', es: 'Todos los tipos de archivo', ar: 'جميع أنواع الملفات' },
  'Date du document': { en: 'Document date', es: 'Fecha del documento', ar: 'تاريخ الوثيقة' },
  'Du': { en: 'From', es: 'Desde', ar: 'من' },
  'Au': { en: 'To', es: 'Hasta', ar: 'إلى' },
  'Filtres actifs :': { en: 'Active filters:', es: 'Filtros activos:', ar: 'عوامل التصفية النشطة:' },
  'Tout effacer': { en: 'Clear all', es: 'Borrar todo', ar: 'مسح الكل' },

  // Résultats
  'résultats': {
    en: { one: 'result', other: 'results' },
    es: { one: 'resultado', other: 'resultados' },
    ar: { zero: 'نتيجة', one: 'نتيجة', two: 'نتيجتان', few: 'نتائج', many: 'نتيجة', other: 'نتيجة' },
  },
  '{count} documents': { en: { one: '{count} document', other: '{count} documents' }, es: { one: '{count} documento', other: '{count} documentos' }, ar: { one: 'وثيقة واحدة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' } },
  'La recherche n’a pas pu aboutir': {
    en: 'The search could not be completed',
    es: 'No se pudo completar la búsqueda',
    ar: 'تعذّر إتمام البحث',
  },
  'Aucun document ne correspond à ces critères': {
    en: 'No document matches these criteria',
    es: 'Ningún documento coincide con estos criterios',
    ar: 'لا توجد وثيقة تطابق هذه المعايير',
  },
} satisfies Messages;

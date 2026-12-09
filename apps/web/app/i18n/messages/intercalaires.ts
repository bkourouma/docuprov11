import type { Messages } from '../types';

/** Traductions de la zone « intercalaires » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  'INTERCALAIRE': {
    en: 'DIVIDER',
    es: 'SEPARADOR',
    ar: 'ورقة فاصلة',
  },
  'Séparateur vierge': {
    en: 'Blank divider',
    es: 'Separador en blanco',
    ar: 'فاصل فارغ',
  },
  'Libellé de l’élément': {
    en: 'Item label',
    es: 'Etiqueta del elemento',
    ar: 'تسمية العنصر',
  },
  'Intercalaires générés : {name}': {
    en: 'Dividers generated: {name}',
    es: 'Separadores generados: {name}',
    ar: 'تم إنشاء الفواصل: {name}',
  },
  'Génération impossible.': {
    en: 'Unable to generate.',
    es: 'No se pudo generar.',
    ar: 'تعذّر الإنشاء.',
  },
  'Génération d’intercalaires': {
    en: 'Divider generation',
    es: 'Generación de separadores',
    ar: 'إنشاء الفواصل',
  },
  'Catégorie': {
    en: 'Category',
    es: 'Categoría',
    ar: 'الفئة',
  },
  'Les catégories n’ont pas pu être chargées': {
    en: 'The categories could not be loaded',
    es: 'No se pudieron cargar las categorías',
    ar: 'تعذّر تحميل الفئات',
  },
  'Éléments': {
    en: 'Items',
    es: 'Elementos',
    ar: 'العناصر',
  },
  'Une feuille unique à QR code sera générée. Aucune sélection nécessaire.': {
    en: 'A single QR code sheet will be generated. No selection needed.',
    es: 'Se generará una única hoja con código QR. No se necesita ninguna selección.',
    ar: 'سيتم إنشاء ورقة واحدة برمز QR. لا حاجة إلى أي تحديد.',
  },
  'Les éléments n’ont pas pu être chargés': {
    en: 'The items could not be loaded',
    es: 'No se pudieron cargar los elementos',
    ar: 'تعذّر تحميل العناصر',
  },
  'Aucun élément': {
    en: 'No items',
    es: 'Ningún elemento',
    ar: 'لا توجد عناصر',
  },
  'Filtrer les éléments…': {
    en: 'Filter items…',
    es: 'Filtrar elementos…',
    ar: 'تصفية العناصر…',
  },
  'Aucun résultat': {
    en: 'No results',
    es: 'Sin resultados',
    ar: 'لا توجد نتائج',
  },
  'Séparateur vierge — 1 feuille': {
    en: 'Blank divider — 1 sheet',
    es: 'Separador en blanco: 1 hoja',
    ar: 'فاصل فارغ — ورقة واحدة',
  },
  'Générer le PDF': {
    en: 'Generate the PDF',
    es: 'Generar el PDF',
    ar: 'إنشاء ملف PDF',
  },
  'Aperçu de la feuille': {
    en: 'Sheet preview',
    es: 'Vista previa de la hoja',
    ar: 'معاينة الورقة',
  },
  'Une feuille unique sera générée.': {
    en: 'A single sheet will be generated.',
    es: 'Se generará una única hoja.',
    ar: 'سيتم إنشاء ورقة واحدة.',
  },
  'Sélectionnez des éléments pour générer leurs feuilles.': {
    en: 'Select items to generate their sheets.',
    es: 'Seleccione elementos para generar sus hojas.',
    ar: 'حدّد عناصر لإنشاء أوراقها.',
  },
  '{count} éléments sélectionnés': {
    en: {
        one: '{count} item selected',
        other: '{count} items selected',
      },
    es: {
        one: '{count} elemento seleccionado',
        other: '{count} elementos seleccionados',
      },
    ar: {
        zero: '{count} عنصرًا محددًا',
        one: 'عنصر واحد محدد',
        two: 'عنصران محددان',
        few: '{count} عناصر محددة',
        many: '{count} عنصرًا محددًا',
        other: '{count} عنصرًا محددًا',
      },
  },
  '{count} feuilles seront générées.': {
    en: {
        one: '{count} sheet will be generated.',
        other: '{count} sheets will be generated.',
      },
    es: {
        one: 'Se generará {count} hoja.',
        other: 'Se generarán {count} hojas.',
      },
    ar: {
        zero: 'سيتم إنشاء {count} ورقة.',
        one: 'سيتم إنشاء ورقة واحدة.',
        two: 'سيتم إنشاء ورقتين.',
        few: 'سيتم إنشاء {count} أوراق.',
        many: 'سيتم إنشاء {count} ورقة.',
        other: 'سيتم إنشاء {count} ورقة.',
      },
  },
  'Désélectionner les résultats': {
    en: 'Deselect the results',
    es: 'Deseleccionar los resultados',
    ar: 'إلغاء تحديد النتائج',
  },
  'Sélectionner les résultats': {
    en: 'Select the results',
    es: 'Seleccionar los resultados',
    ar: 'تحديد النتائج',
  },
  'Tout sélectionner': {
    en: 'Select all',
    es: 'Seleccionar todo',
    ar: 'تحديد الكل',
  },
} satisfies Messages;

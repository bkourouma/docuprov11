import type { Messages } from '../types';

/** Traductions de la zone « editeur » (lot 5, à fusionner dans editeur.ts). */
export default {
  'Nouveau document': { en: 'New document', es: 'Nuevo documento', ar: 'وثيقة جديدة' },
  'Espaces': { en: 'Spaces', es: 'Espacios', ar: 'المساحات' },
  'Espace': { en: 'Space', es: 'Espacio', ar: 'المساحة' },
  'Éditeur': { en: 'Editor', es: 'Editor', ar: 'المحرّر' },
  'Recherche': { en: 'Search', es: 'Búsqueda', ar: 'بحث' },
  'Retour à la recherche': { en: 'Back to search', es: 'Volver a la búsqueda', ar: 'العودة إلى البحث' },
  'Document inaccessible': { en: 'Document unavailable', es: 'Documento inaccesible', ar: 'الوثيقة غير متاحة' },

  // Quitter sans enregistrer
  'Le document n’a pas encore été créé : ce que vous avez saisi sera perdu.': {
    en: 'The document has not been created yet: what you entered will be lost.',
    es: 'El documento aún no se ha creado: lo que ha introducido se perderá.',
    ar: 'لم يتم إنشاء الوثيقة بعد: ستفقد ما أدخلته.',
  },

  // Chargement des espaces
  'Le chargement des espaces a échoué': {
    en: 'Spaces could not be loaded',
    es: 'No se pudieron cargar los espacios',
    ar: 'تعذّر تحميل المساحات',
  },
  'Chargement des espaces': { en: 'Loading spaces', es: 'Cargando espacios', ar: 'جارٍ تحميل المساحات' },
  '{label} (lecture seule)': {
    en: '{label} (read-only)',
    es: '{label} (solo lectura)',
    ar: '{label} (للقراءة فقط)',
  },
  'Choisissez un espace.': { en: 'Choose a space.', es: 'Elija un espacio.', ar: 'اختر مساحة.' },
  'Choisir un espace': { en: 'Choose a space', es: 'Elegir un espacio', ar: 'اختيار مساحة' },
  'Aucun espace disponible': { en: 'No space available', es: 'Ningún espacio disponible', ar: 'لا توجد مساحة متاحة' },

  // Formulaire
  'Titre': { en: 'Title', es: 'Título', ar: 'العنوان' },
  'Facultatif : le nom du fichier est repris.': {
    en: 'Optional: the file name is used.',
    es: 'Opcional: se usa el nombre del archivo.',
    ar: 'اختياري: يُستخدم اسم الملف.',
  },
  'Ex. : Compte rendu du comité': {
    en: 'E.g.: Committee meeting minutes',
    es: 'Ej.: Acta de la reunión del comité',
    ar: 'مثال: محضر اجتماع اللجنة',
  },
  'Modèle': { en: 'Template', es: 'Plantilla', ar: 'القالب' },
  'Indisponible avec l’import DOCX : le contenu vient du fichier.': {
    en: 'Not available with DOCX import: the content comes from the file.',
    es: 'No disponible con la importación DOCX: el contenido procede del archivo.',
    ar: 'غير متاح مع استيراد DOCX: يأتي المحتوى من الملف.',
  },
  'Un modèle ouvre l’éditeur avec l’assistant de rédaction.': {
    en: 'A template opens the editor with the writing assistant.',
    es: 'Una plantilla abre el editor con el asistente de redacción.',
    ar: 'يفتح القالب المحرّر مع مساعد الكتابة.',
  },
  'Les modèles ne sont pas disponibles pour le moment : le document sera créé vide.': {
    en: 'Templates are not available at the moment: the document will be created empty.',
    es: 'Las plantillas no están disponibles por el momento: el documento se creará vacío.',
    ar: 'القوالب غير متاحة حاليًا: ستُنشأ الوثيقة فارغة.',
  },
  'Importer un DOCX': { en: 'Import a DOCX', es: 'Importar un DOCX', ar: 'استيراد ملف DOCX' },
  'Fichier DOCX': { en: 'DOCX file', es: 'Archivo DOCX', ar: 'ملف DOCX' },
  'Choisir un fichier': { en: 'Choose a file', es: 'Elegir un archivo', ar: 'اختيار ملف' },
  'Créer le document': { en: 'Create the document', es: 'Crear el documento', ar: 'إنشاء الوثيقة' },
  'Le document est créé dans l’espace choisi, puis ouvert dans l’éditeur.': {
    en: 'The document is created in the chosen space, then opened in the editor.',
    es: 'El documento se crea en el espacio elegido y luego se abre en el editor.',
    ar: 'تُنشأ الوثيقة في المساحة المختارة ثم تُفتح في المحرّر.',
  },
  'Document « {label} » créé': {
    en: 'Document “{label}” created',
    es: 'Documento «{label}» creado',
    ar: 'تم إنشاء الوثيقة «{label}»',
  },

  // Validation (validation.ts)
  'Saisissez un titre.': { en: 'Enter a title.', es: 'Introduzca un título.', ar: 'أدخل عنوانًا.' },
  'Choisissez le fichier DOCX à importer, ou décochez l’option.': {
    en: 'Choose the DOCX file to import, or untick the option.',
    es: 'Elija el archivo DOCX que desea importar, o desmarque la opción.',
    ar: 'اختر ملف DOCX المراد استيراده، أو ألغِ تحديد الخيار.',
  },
} satisfies Messages;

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
  'Modèle de document': { en: 'Template', es: 'Plantilla', ar: 'القالب' },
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
  'Historique': { en: 'History', es: 'Historial', ar: 'السجل' }, // lot 5
  'Modification': { en: 'Edit', es: 'Modificación', ar: 'التعديل' }, // lot 5
  'Tous': { en: 'All', es: 'Todos', ar: 'الكل' }, // lot 4

  // --- Page et coque de l'éditeur ---------------------------------------------------------------
  'Chargement de l’éditeur': { en: 'Loading the editor', es: 'Cargando el editor', ar: 'جارٍ تحميل المحرّر' },
  'Éditeur indisponible': { en: 'Editor unavailable', es: 'Editor no disponible', ar: 'المحرّر غير متاح' },
  'Éditeur indisponible.': { en: 'Editor unavailable.', es: 'Editor no disponible.', ar: 'المحرّر غير متاح.' },
  'L’éditeur n’a pas pu démarrer.': {
    en: 'The editor could not start.',
    es: 'No se pudo iniciar el editor.',
    ar: 'تعذّر تشغيل المحرّر.',
  },
  'Le document n’a pas pu être chargé.': {
    en: 'The document could not be loaded.',
    es: 'No se pudo cargar el documento.',
    ar: 'تعذّر تحميل الوثيقة.',
  },
  'Retour à la fiche': { en: 'Back to the record', es: 'Volver a la ficha', ar: 'العودة إلى البطاقة' },
  'Contenu du document': { en: 'Document content', es: 'Contenido del documento', ar: 'محتوى الوثيقة' },
  'Contenu du document (lecture seule)': {
    en: 'Document content (read-only)',
    es: 'Contenido del documento (solo lectura)',
    ar: 'محتوى الوثيقة (للقراءة فقط)',
  },
  'Commentaires ({nombre})': { en: 'Comments ({nombre})', es: 'Comentarios ({nombre})', ar: 'التعليقات ({nombre})' },
  'Historique des versions': {
    en: 'Version history',
    es: 'Historial de versiones',
    ar: 'سجل الإصدارات',
  },
  'Rédiger avec l’IA': { en: 'Write with AI', es: 'Redactar con IA', ar: 'الصياغة بالذكاء الاصطناعي' },
  '(ouvert)': { en: '(open)', es: '(abierto)', ar: '(مفتوح)' },
  'Plus d’actions, {count} commentaires ouverts': {
    en: {
      one: 'More actions, {count} open comment',
      other: 'More actions, {count} open comments',
    },
    es: {
      one: 'Más acciones, {count} comentario abierto',
      other: 'Más acciones, {count} comentarios abiertos',
    },
    ar: {
      zero: 'المزيد من الإجراءات، لا توجد تعليقات مفتوحة',
      one: 'المزيد من الإجراءات، تعليق مفتوح واحد',
      two: 'المزيد من الإجراءات، تعليقان مفتوحان',
      few: 'المزيد من الإجراءات، {count} تعليقات مفتوحة',
      many: 'المزيد من الإجراءات، {count} تعليقًا مفتوحًا',
      other: 'المزيد من الإجراءات، {count} تعليق مفتوح',
    },
  },
  'Importer un DOCX…': { en: 'Import a DOCX…', es: 'Importar un DOCX…', ar: 'استيراد ملف DOCX…' },
  'Exporter en DOCX': { en: 'Export as DOCX', es: 'Exportar como DOCX', ar: 'تصدير بصيغة DOCX' },
  'Fichier DOCX à importer': { en: 'DOCX file to import', es: 'Archivo DOCX que importar', ar: 'ملف DOCX المراد استيراده' },
  'Choisissez un fichier au format DOCX.': {
    en: 'Choose a file in DOCX format.',
    es: 'Elija un archivo en formato DOCX.',
    ar: 'اختر ملفًا بصيغة DOCX.',
  },
  'Remplacer le contenu du document ?': {
    en: 'Replace the document content?',
    es: '¿Reemplazar el contenido del documento?',
    ar: 'هل تريد استبدال محتوى الوثيقة؟',
  },
  'Le contenu actuel sera remplacé, pour toutes les personnes connectées, par celui de « {fichier} ». Une version « Avant import DOCX » est créée automatiquement : vous pourrez la restaurer.': {
    en: 'The current content will be replaced, for everyone connected, by that of “{fichier}”. A version named “Avant import DOCX” is created automatically: you will be able to restore it.',
    es: 'El contenido actual será reemplazado, para todas las personas conectadas, por el de «{fichier}». Se crea automáticamente una versión «Avant import DOCX»: podrá restaurarla.',
    ar: 'سيتم استبدال المحتوى الحالي، لجميع المتصلين، بمحتوى «{fichier}». يتم إنشاء إصدار «Avant import DOCX» تلقائيًا: يمكنك استعادته.',
  },
  'Remplacer le contenu': { en: 'Replace the content', es: 'Reemplazar el contenido', ar: 'استبدال المحتوى' },
  'Le fichier DOCX a été importé.': {
    en: 'The DOCX file has been imported.',
    es: 'Se ha importado el archivo DOCX.',
    ar: 'تم استيراد ملف DOCX.',
  },
  'Import du DOCX impossible.': {
    en: 'Unable to import the DOCX.',
    es: 'No se pudo importar el DOCX.',
    ar: 'تعذّر استيراد ملف DOCX.',
  },
  'Export du DOCX impossible.': {
    en: 'Unable to export the DOCX.',
    es: 'No se pudo exportar el DOCX.',
    ar: 'تعذّر تصدير ملف DOCX.',
  },
  'Enregistrer une version': { en: 'Save a version', es: 'Guardar una versión', ar: 'حفظ إصدار' },
  'Résumé des modifications (facultatif)': {
    en: 'Summary of changes (optional)',
    es: 'Resumen de los cambios (opcional)',
    ar: 'ملخص التعديلات (اختياري)',
  },
  'Si le contenu est identique à la version courante, aucune version n’est créée.': {
    en: 'If the content is identical to the current version, no version is created.',
    es: 'Si el contenido es idéntico al de la versión actual, no se crea ninguna versión.',
    ar: 'إذا كان المحتوى مطابقًا للإصدار الحالي، فلن يتم إنشاء أي إصدار.',
  },
  'Ex. : relecture du chapitre 2': {
    en: 'E.g.: proofreading of chapter 2',
    es: 'Ej.: revisión del capítulo 2',
    ar: 'مثال: مراجعة الفصل 2',
  },
  'Le contenu est identique à la version courante : aucune nouvelle version n’a été créée.': {
    en: 'The content is identical to the current version: no new version was created.',
    es: 'El contenido es idéntico al de la versión actual: no se ha creado ninguna versión nueva.',
    ar: 'المحتوى مطابق للإصدار الحالي: لم يتم إنشاء إصدار جديد.',
  },
  'Version {numero} enregistrée.': {
    en: 'Version {numero} saved.',
    es: 'Versión {numero} guardada.',
    ar: 'تم حفظ الإصدار {numero}.',
  },
  'Version enregistrée.': { en: 'Version saved.', es: 'Versión guardada.', ar: 'تم حفظ الإصدار.' },
  'Enregistrement de la version impossible.': {
    en: 'Unable to save the version.',
    es: 'No se pudo guardar la versión.',
    ar: 'تعذّر حفظ الإصدار.',
  },
  'Version {numero} créée à partir de la restauration.': {
    en: 'Version {numero} created from the restoration.',
    es: 'Versión {numero} creada a partir de la restauración.',
    ar: 'تم إنشاء الإصدار {numero} من الاستعادة.',
  },
  'Sélectionnez d’abord le passage à commenter.': {
    en: 'First select the passage to comment on.',
    es: 'Seleccione primero el pasaje que desea comentar.',
    ar: 'حدّد أولًا المقطع المراد التعليق عليه.',
  },

  // --- Barre d'état et bandeaux de connexion ----------------------------------------------------
  'Connecté': { en: 'Connected', es: 'Conectado', ar: 'متصل' },
  'Connexion…': { en: 'Connecting…', es: 'Conectando…', ar: 'جارٍ الاتصال…' },
  'Reconnexion…': { en: 'Reconnecting…', es: 'Reconectando…', ar: 'جارٍ إعادة الاتصال…' },
  'Hors ligne': { en: 'Offline', es: 'Sin conexión', ar: 'غير متصل' },
  'Enregistrement…': { en: 'Saving…', es: 'Guardando…', ar: 'جارٍ الحفظ…' },
  'Modifications en attente de connexion': {
    en: 'Changes waiting for a connection',
    es: 'Cambios en espera de conexión',
    ar: 'تعديلات بانتظار الاتصال',
  },
  'Vos droits ont changé : le document est désormais en lecture seule.': {
    en: 'Your permissions have changed: the document is now read-only.',
    es: 'Sus permisos han cambiado: el documento es ahora de solo lectura.',
    ar: 'تغيّرت صلاحياتك: أصبحت الوثيقة للقراءة فقط.',
  },
  'Lecture seule': { en: 'Read-only', es: 'Solo lectura', ar: 'للقراءة فقط' },
  'Version {numero}': { en: 'Version {numero}', es: 'Versión {numero}', ar: 'الإصدار {numero}' },
  'Personnes connectées : {personnes}': {
    en: 'People connected: {personnes}',
    es: 'Personas conectadas: {personnes}',
    ar: 'الأشخاص المتصلون: {personnes}',
  },
  'aucune': { en: 'none', es: 'ninguna', ar: 'لا أحد' },
  '{nom} (vous)': { en: '{nom} (you)', es: '{nom} (usted)', ar: '{nom} (أنت)' },
  'Fermer le panneau': { en: 'Close the panel', es: 'Cerrar el panel', ar: 'إغلاق اللوحة' },
  'Modification incompatible.': {
    en: 'Incompatible change.',
    es: 'Cambio incompatible.',
    ar: 'تعديل غير متوافق.',
  },
  'Votre dernière modification est incompatible avec celle d’un collaborateur et n’a pas été enregistrée. Les modifications locales non synchronisées seront perdues. Rechargez le document.': {
    en: 'Your latest change is incompatible with a collaborator’s and was not saved. Unsynchronized local changes will be lost. Reload the document.',
    es: 'Su último cambio es incompatible con el de un colaborador y no se ha guardado. Los cambios locales no sincronizados se perderán. Recargue el documento.',
    ar: 'تعديلك الأخير غير متوافق مع تعديل أحد المتعاونين ولم يتم حفظه. ستُفقد التعديلات المحلية غير المتزامنة. أعد تحميل الوثيقة.',
  },
  'Recharger': { en: 'Reload', es: 'Recargar', ar: 'إعادة التحميل' },
  'Limite de débit ou de taille atteinte.': {
    en: 'Rate or size limit reached.',
    es: 'Se alcanzó el límite de frecuencia o de tamaño.',
    ar: 'تم بلوغ حد المعدل أو الحجم.',
  },
  'Reconnexion automatique en cours, tentative {tentative} sur {maximum}.': {
    en: 'Automatic reconnection in progress, attempt {tentative} of {maximum}.',
    es: 'Reconexión automática en curso, intento {tentative} de {maximum}.',
    ar: 'إعادة الاتصال التلقائي جارية، المحاولة {tentative} من {maximum}.',
  },
  'Reconnexion dans {secondes} s (tentative {tentative}/{maximum}).': {
    en: 'Reconnecting in {secondes} s (attempt {tentative}/{maximum}).',
    es: 'Reconexión en {secondes} s (intento {tentative}/{maximum}).',
    ar: 'إعادة الاتصال بعد {secondes} ث (المحاولة {tentative}/{maximum}).',
  },
  'Vos dernières modifications n’ont peut-être pas été enregistrées.': {
    en: 'Your latest changes may not have been saved.',
    es: 'Es posible que sus últimos cambios no se hayan guardado.',
    ar: 'ربما لم يتم حفظ آخر تعديلاتك.',
  },
  'Connexion interrompue.': { en: 'Connection lost.', es: 'Conexión interrumpida.', ar: 'انقطع الاتصال.' },
  'La limite de débit ou de taille reste dépassée. Vos dernières modifications n’ont peut-être pas été enregistrées.': {
    en: 'The rate or size limit is still exceeded. Your latest changes may not have been saved.',
    es: 'El límite de frecuencia o de tamaño sigue superado. Es posible que sus últimos cambios no se hayan guardado.',
    ar: 'لا يزال حد المعدل أو الحجم متجاوزًا. ربما لم يتم حفظ آخر تعديلاتك.',
  },
  'Reconnecter': { en: 'Reconnect', es: 'Reconectar', ar: 'إعادة الاتصال' },

  // --- Barre d'outils ----------------------------------------------------------------------------
  'Mise en forme du document': {
    en: 'Document formatting',
    es: 'Formato del documento',
    ar: 'تنسيق الوثيقة',
  },
  'Annuler la dernière action': { en: 'Undo', es: 'Deshacer', ar: 'تراجع' },
  'Rétablir': { en: 'Redo', es: 'Rehacer', ar: 'إعادة التنفيذ' },
  'Titres': { en: 'Headings', es: 'Títulos', ar: 'العناوين' },
  'Titre 1': { en: 'Heading 1', es: 'Título 1', ar: 'عنوان 1' },
  'Titre 2': { en: 'Heading 2', es: 'Título 2', ar: 'عنوان 2' },
  'Titre 3': { en: 'Heading 3', es: 'Título 3', ar: 'عنوان 3' },
  'Style du texte': { en: 'Text style', es: 'Estilo del texto', ar: 'نمط النص' },
  'Gras (Ctrl+B)': { en: 'Bold (Ctrl+B)', es: 'Negrita (Ctrl+B)', ar: 'غامق (Ctrl+B)' },
  'Italique (Ctrl+I)': { en: 'Italic (Ctrl+I)', es: 'Cursiva (Ctrl+I)', ar: 'مائل (Ctrl+I)' },
  'Souligné (Ctrl+U)': { en: 'Underline (Ctrl+U)', es: 'Subrayado (Ctrl+U)', ar: 'تسطير (Ctrl+U)' },
  'Barré': { en: 'Strikethrough', es: 'Tachado', ar: 'يتوسطه خط' },
  'Blocs': { en: 'Blocks', es: 'Bloques', ar: 'الكتل' },
  'Liste à puces': { en: 'Bulleted list', es: 'Lista con viñetas', ar: 'قائمة نقطية' },
  'Liste numérotée': { en: 'Numbered list', es: 'Lista numerada', ar: 'قائمة مرقمة' },
  'Citation': { en: 'Quote', es: 'Cita', ar: 'اقتباس' },
  'Bloc de code': { en: 'Code block', es: 'Bloque de código', ar: 'كتلة برمجية' },
  'Insertions': { en: 'Insert', es: 'Insertar', ar: 'إدراج' },
  'Modifier le lien': { en: 'Edit link', es: 'Editar enlace', ar: 'تعديل الرابط' },
  'Insérer un lien': { en: 'Insert link', es: 'Insertar enlace', ar: 'إدراج رابط' },
  'Retirer le lien': { en: 'Remove link', es: 'Quitar enlace', ar: 'إزالة الرابط' },
  'Tableau': { en: 'Table', es: 'Tabla', ar: 'جدول' },
  'Insérer un tableau 3 × 3': { en: 'Insert a 3 × 3 table', es: 'Insertar una tabla de 3 × 3', ar: 'إدراج جدول 3 × 3' },
  'Ajouter une colonne': { en: 'Add a column', es: 'Agregar una columna', ar: 'إضافة عمود' },
  'Supprimer la ligne': { en: 'Delete row', es: 'Eliminar la fila', ar: 'حذف الصف' },
  'Supprimer la colonne': { en: 'Delete column', es: 'Eliminar la columna', ar: 'حذف العمود' },
  'Supprimer le tableau': { en: 'Delete table', es: 'Eliminar la tabla', ar: 'حذف الجدول' },
  'Mentionner une personne (@)': {
    en: 'Mention a person (@)',
    es: 'Mencionar a una persona (@)',
    ar: 'الإشارة إلى شخص (@)',
  },
  'Commentaires': { en: 'Comments', es: 'Comentarios', ar: 'التعليقات' },
  'Commenter la sélection': { en: 'Comment on the selection', es: 'Comentar la selección', ar: 'التعليق على التحديد' },
  'Lien': { en: 'Link', es: 'Enlace', ar: 'رابط' },
  'Adresse (URL)': { en: 'Address (URL)', es: 'Dirección (URL)', ar: 'العنوان (URL)' },
  'Laissez vide pour retirer le lien.': {
    en: 'Leave empty to remove the link.',
    es: 'Déjelo vacío para quitar el enlace.',
    ar: 'اتركه فارغًا لإزالة الرابط.',
  },
  'L’adresse doit commencer par https://, http:// ou mailto:': {
    en: 'The address must start with https://, http:// or mailto:',
    es: 'La dirección debe empezar por https://, http:// o mailto:',
    ar: 'يجب أن يبدأ العنوان بـ https:// أو http:// أو mailto:',
  },

  // --- Mentions ----------------------------------------------------------------------------------
  'Aucune personne trouvée': {
    en: 'No one found',
    es: 'No se encontró a nadie',
    ar: 'لم يتم العثور على أي شخص',
  },
  'Personnes à mentionner': {
    en: 'People to mention',
    es: 'Personas a mencionar',
    ar: 'الأشخاص المراد الإشارة إليهم',
  },
  'Mentionner une personne ne lui donne pas accès au document.': {
    en: 'Mentioning a person does not give them access to the document.',
    es: 'Mencionar a una persona no le da acceso al documento.',
    ar: 'الإشارة إلى شخص لا تمنحه حق الوصول إلى الوثيقة.',
  },

  // --- Commentaires ------------------------------------------------------------------------------
  'Nouveau commentaire': { en: 'New comment', es: 'Nuevo comentario', ar: 'تعليق جديد' },
  'Votre commentaire…': { en: 'Your comment…', es: 'Su comentario…', ar: 'تعليقك…' },
  'Texte du commentaire': { en: 'Comment text', es: 'Texto del comentario', ar: 'نص التعليق' },
  'Commenter': { en: 'Comment', es: 'Comentar', ar: 'تعليق' },
  'Filtrer les commentaires': { en: 'Filter comments', es: 'Filtrar los comentarios', ar: 'تصفية التعليقات' },
  'Ouverts ({nombre})': { en: 'Open ({nombre})', es: 'Abiertos ({nombre})', ar: 'المفتوحة ({nombre})' },
  'Résolus ({nombre})': { en: 'Resolved ({nombre})', es: 'Resueltos ({nombre})', ar: 'تم حلّها ({nombre})' },
  'Les commentaires n’ont pas pu être lus.': {
    en: 'The comments could not be read.',
    es: 'No se pudieron leer los comentarios.',
    ar: 'تعذّرت قراءة التعليقات.',
  },
  'Aucun commentaire': { en: 'No comments', es: 'Sin comentarios', ar: 'لا توجد تعليقات' },
  'Aucun commentaire résolu': {
    en: 'No resolved comments',
    es: 'Ningún comentario resuelto',
    ar: 'لا توجد تعليقات تم حلّها',
  },
  'Aller au passage commenté : {extrait}': {
    en: 'Go to the commented passage: {extrait}',
    es: 'Ir al pasaje comentado: {extrait}',
    ar: 'الانتقال إلى المقطع المعلَّق عليه: {extrait}',
  },
  'Résolu': { en: 'Resolved', es: 'Resuelto', ar: 'تم الحل' },
  'Résolu par {nom}': { en: 'Resolved by {nom}', es: 'Resuelto por {nom}', ar: 'تم الحل بواسطة {nom}' },
  'Résolu le {date}': { en: 'Resolved on {date}', es: 'Resuelto el {date}', ar: 'تم الحل في {date}' },
  'Résolu par {nom} le {date}': {
    en: 'Resolved by {nom} on {date}',
    es: 'Resuelto por {nom} el {date}',
    ar: 'تم الحل بواسطة {nom} في {date}',
  },
  'Réponses': { en: 'Replies', es: 'Respuestas', ar: 'الردود' },
  'Répondre': { en: 'Reply', es: 'Responder', ar: 'رد' },
  'Rouvrir': { en: 'Reopen', es: 'Reabrir', ar: 'إعادة الفتح' },
  'Résoudre': { en: 'Resolve', es: 'Resolver', ar: 'تحديد كمحلول' },
  'Votre réponse…': { en: 'Your reply…', es: 'Su respuesta…', ar: 'ردّك…' },
  'Texte de la réponse': { en: 'Reply text', es: 'Texto de la respuesta', ar: 'نص الرد' },
  '@ pour mentionner. Ctrl+Entrée pour publier.': {
    en: '@ to mention. Ctrl+Enter to post.',
    es: '@ para mencionar. Ctrl+Intro para publicar.',
    ar: '@ للإشارة إلى شخص. Ctrl+Enter للنشر.',
  },
  'Publication impossible.': { en: 'Unable to publish.', es: 'No se puede publicar.', ar: 'تعذّر النشر.' }, // lot 5
  'Action impossible.': { en: 'Action failed.', es: 'No se pudo realizar la acción.', ar: 'تعذّر تنفيذ الإجراء.' },
  'Le texte sélectionné a été modifié. Resélectionnez-le puis recommencez.': {
    en: 'The selected text has changed. Select it again, then retry.',
    es: 'El texto seleccionado ha cambiado. Vuelva a seleccionarlo e inténtelo de nuevo.',
    ar: 'تم تعديل النص المحدد. حدّده من جديد ثم أعد المحاولة.',
  },
  // Messages d'erreur (français) levés par la bibliothèque @archivage/editor, traduits par clé (cf. errMsg).
  'Le commentaire ne peut pas être vide.': {
    en: 'The comment cannot be empty.',
    es: 'El comentario no puede estar vacío.',
    ar: 'لا يمكن أن يكون التعليق فارغًا.',
  },
  'Commentaire introuvable.': { en: 'Comment not found.', es: 'Comentario no encontrado.', ar: 'التعليق غير موجود.' },
  'Ce commentaire existe déjà.': {
    en: 'This comment already exists.',
    es: 'Este comentario ya existe.',
    ar: 'هذا التعليق موجود بالفعل.',
  },
  'Cette réponse existe déjà.': {
    en: 'This reply already exists.',
    es: 'Esta respuesta ya existe.',
    ar: 'هذا الرد موجود بالفعل.',
  },

  // --- Historique des versions ---------------------------------------------------------------
  'Aucune version enregistrée': {
    en: 'No version recorded',
    es: 'Ninguna versión registrada',
    ar: 'لا توجد إصدارات مسجّلة',
  },
  'Courante': { en: 'Current', es: 'Actual', ar: 'الحالي' },
  'Création': { en: 'Creation', es: 'Creación', ar: 'الإنشاء' },
  'Synchro depuis la source': {
    en: 'Sync from source',
    es: 'Sincronización desde el origen',
    ar: 'مزامنة من المصدر',
  },
  'Restauration': { en: 'Restoration', es: 'Restauración', ar: 'الاستعادة' },
  'Modification par l’IA': {
    en: 'Edited by AI',
    es: 'Modificado por la IA',
    ar: 'تعديل بواسطة الذكاء الاصطناعي',
  },
  'Restaurée depuis la v{numero}': {
    en: 'Restored from v{numero}',
    es: 'Restaurada desde la v{numero}',
    ar: 'تمت الاستعادة من الإصدار {numero}',
  },
  'Restaurer': { en: 'Restore', es: 'Restaurar', ar: 'استعادة' },
  'Restaurer cette version': { en: 'Restore this version', es: 'Restaurar esta versión', ar: 'استعادة هذا الإصدار' },
  'Restaurer la version {numero}': {
    en: 'Restore version {numero}',
    es: 'Restaurar la versión {numero}',
    ar: 'استعادة الإصدار {numero}',
  },
  'Restaurer la version {numero} ?': {
    en: 'Restore version {numero}?',
    es: '¿Restaurar la versión {numero}?',
    ar: 'هل تريد استعادة الإصدار {numero}؟',
  },
  'Le contenu actuel sera remplacé par celui de la version {numero} pour toutes les personnes connectées. Une nouvelle version est créée : l’historique est conservé.': {
    en: 'The current content will be replaced by that of version {numero} for everyone connected. A new version is created: the history is kept.',
    es: 'El contenido actual será reemplazado por el de la versión {numero} para todas las personas conectadas. Se crea una versión nueva: el historial se conserva.',
    ar: 'سيتم استبدال المحتوى الحالي بمحتوى الإصدار {numero} لجميع المتصلين. يتم إنشاء إصدار جديد: يبقى السجل محفوظًا.',
  },
  'Restauration impossible.': { en: 'Unable to restore.', es: 'No se pudo restaurar.', ar: 'تعذّرت الاستعادة.' },
  'Le chargement de l’historique a échoué.': {
    en: 'Loading the history failed.',
    es: 'Error al cargar el historial.',
    ar: 'فشل تحميل السجل.',
  },
  'Votre niveau d’accès ne permet pas de consulter l’historique de ce document.': {
    en: 'Your access level does not allow you to view the history of this document.',
    es: 'Su nivel de acceso no le permite consultar el historial de este documento.',
    ar: 'مستوى صلاحياتك لا يسمح لك بالاطلاع على سجل هذه الوثيقة.',
  },

  // --- Rédaction assistée ------------------------------------------------------------------------
  'Ce document est en lecture seule : l’insertion est désactivée.': {
    en: 'This document is read-only: insertion is disabled.',
    es: 'Este documento es de solo lectura: la inserción está desactivada.',
    ar: 'هذه الوثيقة للقراءة فقط: الإدراج معطّل.',
  },
  'L’IA est désactivée par l’administrateur.': {
    en: 'AI is disabled by the administrator.',
    es: 'La IA está desactivada por el administrador.',
    ar: 'تم تعطيل الذكاء الاصطناعي من قِبل المسؤول.',
  },
  'La génération de brouillons n’est pas disponible. Vous pouvez néanmoins insérer le squelette d’un modèle.': {
    en: 'Draft generation is not available. You can still insert the skeleton of a template.',
    es: 'La generación de borradores no está disponible. Aun así, puede insertar el esqueleto de una plantilla.',
    ar: 'توليد المسودات غير متاح. ما زال بإمكانك إدراج الهيكل الفارغ لقالب.',
  },
  'Aucun modèle à insérer.': {
    en: 'No template to insert.',
    es: 'Ninguna plantilla que insertar.',
    ar: 'لا يوجد قالب لإدراجه.',
  },
  'Modèles à insérer': { en: 'Templates to insert', es: 'Plantillas que insertar', ar: 'القوالب المراد إدراجها' },
  'Chargement des modèles': { en: 'Loading templates', es: 'Cargando plantillas', ar: 'جارٍ تحميل القوالب' },
  'Insérer le modèle vide': { en: 'Insert the empty template', es: 'Insertar la plantilla vacía', ar: 'إدراج القالب الفارغ' },
  'Insérer le modèle vide « {libelle} » au curseur': {
    en: 'Insert the empty template “{libelle}” at the cursor',
    es: 'Insertar la plantilla vacía «{libelle}» en el cursor',
    ar: 'إدراج القالب الفارغ «{libelle}» عند المؤشر',
  },
  'Le modèle « {libelle} » a été inséré au curseur.': {
    en: 'The template “{libelle}” was inserted at the cursor.',
    es: 'La plantilla «{libelle}» se ha insertado en el cursor.',
    ar: 'تم إدراج القالب «{libelle}» عند المؤشر.',
  },
  'Ex. : Rédige un compte rendu de la réunion du 12 mars, ton formel.': {
    en: 'E.g.: Write the minutes of the March 12 meeting, formal tone.',
    es: 'Ej.: Redacte el acta de la reunión del 12 de marzo, en tono formal.',
    ar: 'مثال: اكتب محضر اجتماع 12 مارس بأسلوب رسمي.',
  },
  'Utiliser ce document comme contexte': {
    en: 'Use this document as context',
    es: 'Usar este documento como contexto',
    ar: 'استخدام هذه الوثيقة كسياق',
  },
  'Générer un brouillon': { en: 'Generate a draft', es: 'Generar un borrador', ar: 'توليد مسودة' },
  'La consigne doit contenir au moins 3 caractères.': {
    en: 'The instructions must contain at least 3 characters.',
    es: 'La consigna debe contener al menos 3 caracteres.',
    ar: 'يجب أن تحتوي التعليمات على 3 أحرف على الأقل.',
  },
  'Génération du brouillon en cours…': {
    en: 'Generating the draft…',
    es: 'Generando el borrador…',
    ar: 'جارٍ توليد المسودة…',
  },
  'Proposition de l’IA prête. Elle n’est pas insérée dans le document.': {
    en: 'The AI proposal is ready. It has not been inserted into the document.',
    es: 'La propuesta de la IA está lista. No se ha insertado en el documento.',
    ar: 'اقتراح الذكاء الاصطناعي جاهز. لم يتم إدراجه في الوثيقة.',
  },
  'Proposition de l’IA — non insérée': {
    en: 'AI proposal — not inserted',
    es: 'Propuesta de la IA — no insertada',
    ar: 'اقتراح الذكاء الاصطناعي — غير مُدرج',
  },
  'Texte de la proposition': { en: 'Proposal text', es: 'Texto de la propuesta', ar: 'نص الاقتراح' },
  'Proposition déjà insérée dans le document.': {
    en: 'Proposal already inserted into the document.',
    es: 'Propuesta ya insertada en el documento.',
    ar: 'تم إدراج الاقتراح في الوثيقة بالفعل.',
  },
  'Cette proposition est vide ou trop longue pour être insérée.': {
    en: 'This proposal is empty or too long to be inserted.',
    es: 'Esta propuesta está vacía o es demasiado larga para insertarse.',
    ar: 'هذا الاقتراح فارغ أو أطول من أن يُدرج.',
  },
  'Insérer': { en: 'Insert', es: 'Insertar', ar: 'إدراج' },
  'Remplacer la sélection': { en: 'Replace the selection', es: 'Reemplazar la selección', ar: 'استبدال التحديد' },
  'Sélectionnez du texte dans le document pour le remplacer.': {
    en: 'Select some text in the document to replace it.',
    es: 'Seleccione texto en el documento para reemplazarlo.',
    ar: 'حدّد نصًا في الوثيقة لاستبداله.',
  },
  'Proposition rejetée. Le document n’a pas été modifié.': {
    en: 'Proposal rejected. The document has not been modified.',
    es: 'Propuesta rechazada. El documento no se ha modificado.',
    ar: 'تم رفض الاقتراح. لم يتم تعديل الوثيقة.',
  },
  'La sélection a été remplacée par la proposition.': {
    en: 'The selection was replaced by the proposal.',
    es: 'La selección se ha reemplazado por la propuesta.',
    ar: 'تم استبدال التحديد بالاقتراح.',
  },
  'La proposition a été insérée au curseur.': {
    en: 'The proposal was inserted at the cursor.',
    es: 'La propuesta se ha insertado en el cursor.',
    ar: 'تم إدراج الاقتراح عند المؤشر.',
  },
  'L’insertion a échoué : le document n’a pas été modifié.': {
    en: 'Insertion failed: the document has not been modified.',
    es: 'Error al insertar: el documento no se ha modificado.',
    ar: 'فشل الإدراج: لم يتم تعديل الوثيقة.',
  },
  '{message} (environ {secondes} s)': {
    en: '{message} (about {secondes} s)',
    es: '{message} (unos {secondes} s)',
    ar: '{message} (حوالي {secondes} ث)',
  },
} satisfies Messages;

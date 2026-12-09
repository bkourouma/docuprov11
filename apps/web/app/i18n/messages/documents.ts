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
  // ---- AccessTab ----
  'Choisissez un profil.': { en: 'Choose a profile.', es: 'Elija un perfil.', ar: 'اختر ملفًا.' },
  'Choisissez un utilisateur.': { en: 'Choose a user.', es: 'Elija un usuario.', ar: 'اختر مستخدمًا.' },
  'Choisissez un niveau.': { en: 'Choose a level.', es: 'Elija un nivel.', ar: 'اختر مستوى.' },
  'La date de fin précède la date de début.': {
    en: 'The end date is before the start date.',
    es: 'La fecha de fin es anterior a la fecha de inicio.',
    ar: 'تاريخ الانتهاء يسبق تاريخ البدء.',
  },
  'Chargement des choix en cours.': {
    en: 'Loading the choices.',
    es: 'Cargando las opciones.',
    ar: 'جارٍ تحميل الخيارات.',
  },
  'Les choix n’ont pas pu être chargés.': {
    en: 'The choices could not be loaded.',
    es: 'No se pudieron cargar las opciones.',
    ar: 'تعذّر تحميل الخيارات.',
  },
  'Droit accordé.': { en: 'Right granted.', es: 'Derecho concedido.', ar: 'تم منح الحق.' },
  'Le droit n’a pas pu être accordé.': {
    en: 'The right could not be granted.',
    es: 'No se pudo conceder el derecho.',
    ar: 'تعذّر منح الحق.',
  },
  'Droit retiré.': { en: 'Right removed.', es: 'Derecho retirado.', ar: 'تمت إزالة الحق.' },
  'Le droit n’a pas pu être retiré.': {
    en: 'The right could not be removed.',
    es: 'No se pudo retirar el derecho.',
    ar: 'تعذّرت إزالة الحق.',
  },
  'Profil': { en: 'Profile', es: 'Perfil', ar: 'الملف' },
  'Niveau': { en: 'Level', es: 'Nivel', ar: 'المستوى' },
  'Accordé le': { en: 'Granted on', es: 'Concedido el', ar: 'تاريخ المنح' },
  'Le profil perdra l’accès nominatif à ce document.': {
    en: 'The profile will lose its named access to this document.',
    es: 'El perfil perderá el acceso nominativo a este documento.',
    ar: 'سيفقد الملف وصوله الاسمي إلى هذه الوثيقة.',
  },
  'L’utilisateur perdra l’accès nominatif à ce document.': {
    en: 'The user will lose their named access to this document.',
    es: 'El usuario perderá el acceso nominativo a este documento.',
    ar: 'سيفقد المستخدم وصوله الاسمي إلى هذه الوثيقة.',
  },
  'Les profils et les niveaux n’ont pas pu être chargés': {
    en: 'The profiles and levels could not be loaded',
    es: 'No se pudieron cargar los perfiles y los niveles',
    ar: 'تعذّر تحميل الملفات والمستويات',
  },
  'Les utilisateurs et les niveaux n’ont pas pu être chargés': {
    en: 'The users and levels could not be loaded',
    es: 'No se pudieron cargar los usuarios y los niveles',
    ar: 'تعذّر تحميل المستخدمين والمستويات',
  },
  'Choisir un profil': { en: 'Choose a profile', es: 'Elegir un perfil', ar: 'اختيار ملف' },
  'Choisir un utilisateur': { en: 'Choose a user', es: 'Elegir un usuario', ar: 'اختيار مستخدم' },
  'Choisir un niveau': { en: 'Choose a level', es: 'Elegir un nivel', ar: 'اختيار مستوى' },
  'Date de début': { en: 'Start date', es: 'Fecha de inicio', ar: 'تاريخ البدء' },
  'Date de fin': { en: 'End date', es: 'Fecha de fin', ar: 'تاريخ الانتهاء' },
  'Les droits n’ont pas pu être chargés': {
    en: 'The rights could not be loaded',
    es: 'No se pudieron cargar los derechos',
    ar: 'تعذّر تحميل الحقوق',
  },
  'Aucun droit explicite': {
    en: 'No explicit right',
    es: 'Ningún derecho explícito',
    ar: 'لا يوجد حق صريح',
  },
  'Les droits par TYPE de document se gèrent dans l’administration, pas ici.': {
    en: 'Rights by document TYPE are managed in the administration area, not here.',
    es: 'Los derechos por TIPO de documento se gestionan en la administración, no aquí.',
    ar: 'تُدار الحقوق حسب نوع الوثيقة في الإدارة، وليس هنا.',
  },

  // ---- DocumentPicker ----
  'déjà rattaché': { en: 'already attached', es: 'ya vinculado', ar: 'مرتبط مسبقًا' },
  'La recherche a échoué.': {
    en: 'The search failed.',
    es: 'La búsqueda ha fallado.',
    ar: 'فشل البحث.',
  },
  'Recherche…': { en: 'Searching…', es: 'Buscando…', ar: 'جارٍ البحث…' },
  'Saisissez au moins 2 caractères': {
    en: 'Enter at least 2 characters',
    es: 'Introduzca al menos 2 caracteres',
    ar: 'أدخل حرفين على الأقل',
  },

  // ---- HistoryTab ----
  'L’historique n’a pas pu être chargé': {
    en: 'The history could not be loaded',
    es: 'No se pudo cargar el historial',
    ar: 'تعذّر تحميل السجل',
  },
  'Aucun événement': { en: 'No events', es: 'Ningún evento', ar: 'لا توجد أحداث' },
  'Auteur non journalisé': {
    en: 'Author not logged',
    es: 'Autor no registrado',
    ar: 'المنفّذ غير مسجَّل',
  },
  '{count} événements': {
    en: { one: '{count} event', other: '{count} events' },
    es: { one: '{count} evento', other: '{count} eventos' },
    ar: {
      zero: 'لا أحداث',
      one: 'حدث واحد',
      two: 'حدثان',
      few: '{count} أحداث',
      many: '{count} حدثًا',
      other: '{count} حدث',
    },
  },

  // ---- IndexationTab / indexationState ----
  'Le libellé est obligatoire.': {
    en: 'The label is required.',
    es: 'La etiqueta es obligatoria.',
    ar: 'التسمية إلزامية.',
  },
  'Les listes de choix n’ont pas pu être chargées.': {
    en: 'The selection lists could not be loaded.',
    es: 'No se pudieron cargar las listas de selección.',
    ar: 'تعذّر تحميل قوائم الاختيار.',
  },
  'Les champs du type n’ont pas pu être chargés.': {
    en: 'The type’s fields could not be loaded.',
    es: 'No se pudieron cargar los campos del tipo.',
    ar: 'تعذّر تحميل حقول النوع.',
  },
  'Chargement des champs du type en cours.': {
    en: 'Loading the type’s fields.',
    es: 'Cargando los campos del tipo.',
    ar: 'جارٍ تحميل حقول النوع.',
  },
  'Indexation enregistrée.': {
    en: 'Indexing saved.',
    es: 'Indexación guardada.',
    ar: 'تم حفظ الفهرسة.',
  },
  'L’indexation n’a pas pu être enregistrée.': {
    en: 'The indexing could not be saved.',
    es: 'No se pudo guardar la indexación.',
    ar: 'تعذّر حفظ الفهرسة.',
  },
  'Les listes de choix (types, dossiers, plans, confidentialités) n’ont pas pu être chargées': {
    en: 'The selection lists (types, folders, plans, confidentiality levels) could not be loaded',
    es: 'No se pudieron cargar las listas de selección (tipos, carpetas, cuadros, niveles de confidencialidad)',
    ar: 'تعذّر تحميل قوائم الاختيار (الأنواع والمجلدات والخطط ومستويات السرّية)',
  },
  'Libellé du document': {
    en: 'Document label',
    es: 'Etiqueta del documento',
    ar: 'تسمية الوثيقة',
  },
  'Sélectionner un dossier': {
    en: 'Select a folder',
    es: 'Seleccionar una carpeta',
    ar: 'اختر مجلدًا',
  },
  'Sélectionner un plan': { en: 'Select a plan', es: 'Seleccionar un cuadro', ar: 'اختر خطة' },
  'Sélectionner un niveau': { en: 'Select a level', es: 'Seleccionar un nivel', ar: 'اختر مستوى' },
  'Les champs de ce type n’ont pas pu être chargés': {
    en: 'The fields of this type could not be loaded',
    es: 'No se pudieron cargar los campos de este tipo',
    ar: 'تعذّر تحميل حقول هذا النوع',
  },
  'Choisissez un type de document pour voir ses champs.': {
    en: 'Choose a document type to see its fields.',
    es: 'Elija un tipo de documento para ver sus campos.',
    ar: 'اختر نوع وثيقة لعرض حقوله.',
  },
  'Enregistrer l’indexation': {
    en: 'Save indexing',
    es: 'Guardar la indexación',
    ar: 'حفظ الفهرسة',
  },

  // ---- LifeCycleTab ----
  'Cycle de vie indisponible : les règles de conservation n’ont pas pu être chargées': {
    en: 'Life cycle unavailable: the retention rules could not be loaded',
    es: 'Ciclo de vida no disponible: no se pudieron cargar las reglas de conservación',
    ar: 'دورة الحياة غير متاحة: تعذّر تحميل قواعد الحفظ',
  },
  'Règle du type « {label} »': {
    en: 'Rule for type “{label}”',
    es: 'Regla del tipo «{label}»',
    ar: 'قاعدة النوع «{label}»',
  },
  'Règle du type': { en: 'Type rule', es: 'Regla del tipo', ar: 'قاعدة النوع' },
  'Dates': { en: 'Dates', es: 'Fechas', ar: 'التواريخ' },
  'Durée d’utilité administrative': {
    en: 'Administrative usefulness period',
    es: 'Plazo de utilidad administrativa',
    ar: 'مدة النفع الإداري',
  },
  'Durée de conformité': {
    en: 'Compliance period',
    es: 'Plazo de conformidad',
    ar: 'مدة الامتثال',
  },
  'Échéance DUA calculée': {
    en: 'Calculated retention deadline',
    es: 'Vencimiento de conservación calculado',
    ar: 'أجل الحفظ المحسوب',
  },
  'Échéance conformité calculée': {
    en: 'Calculated compliance deadline',
    es: 'Vencimiento de conformidad calculado',
    ar: 'أجل الامتثال المحسوب',
  },
  'Aucune règle de conservation pour ce type': {
    en: 'No retention rule for this type',
    es: 'Ninguna regla de conservación para este tipo',
    ar: 'لا توجد قاعدة حفظ لهذا النوع',
  },
  'Définissez-la dans « Cycles de vie des documents » pour que les échéances se calculent automatiquement.': {
    en: 'Define it in “Document life cycles” so that deadlines are calculated automatically.',
    es: 'Defínala en «Ciclos de vida de los documentos» para que los vencimientos se calculen automáticamente.',
    ar: 'عرّفها في «دورات حياة الوثائق» لتُحتسب الآجال تلقائيًا.',
  },
  'Dérogation active': { en: 'Active exception', es: 'Excepción vigente', ar: 'استثناء ساري' },
  'Échéance DUA': { en: 'Retention deadline', es: 'Vencimiento de conservación', ar: 'أجل الحفظ' },
  'Échéance conformité': {
    en: 'Compliance deadline',
    es: 'Vencimiento de conformidad',
    ar: 'أجل الامتثال',
  },
  'Observations': { en: 'Remarks', es: 'Observaciones', ar: 'ملاحظات' },

  // ---- SecurityTab ----
  'Non scellé': { en: 'Not sealed', es: 'Sin sellar', ar: 'غير مختوم' },
  'Clé inconnue': { en: 'Unknown key', es: 'Clave desconocida', ar: 'مفتاح غير معروف' },
  'Cachet invalide': { en: 'Invalid seal', es: 'Sello no válido', ar: 'ختم غير صالح' },
  'Horodatage altéré': {
    en: 'Timestamp tampered with',
    es: 'Marca de tiempo alterada',
    ar: 'الطابع الزمني معدَّل',
  },
  'Contenu du coffre altéré': {
    en: 'Vault content altered',
    es: 'Contenido de la bóveda alterado',
    ar: 'محتوى الخزنة معدَّل',
  },
  'Contenu modifié depuis': {
    en: 'Content modified since',
    es: 'Contenido modificado desde entonces',
    ar: 'تم تعديل المحتوى منذ ذلك الحين',
  },
  'Scellé et intact': { en: 'Sealed and intact', es: 'Sellado e intacto', ar: 'مختوم وسليم' },
  'Empreinte conforme': {
    en: 'Fingerprint matches',
    es: 'Huella conforme',
    ar: 'البصمة مطابقة',
  },
  'Empreinte de référence posée': {
    en: 'Reference fingerprint set',
    es: 'Huella de referencia registrada',
    ar: 'تم تسجيل البصمة المرجعية',
  },
  'Empreinte NON conforme': {
    en: 'Fingerprint does NOT match',
    es: 'Huella NO conforme',
    ar: 'البصمة غير مطابقة',
  },
  'Fichier absent du coffre': {
    en: 'File missing from the vault',
    es: 'Archivo ausente de la bóveda',
    ar: 'الملف غير موجود في الخزنة',
  },
  'Cachet apposé.': { en: 'Seal applied.', es: 'Sello aplicado.', ar: 'تم وضع الختم.' },
  'Le cachet n’a pas pu être apposé.': {
    en: 'The seal could not be applied.',
    es: 'No se pudo aplicar el sello.',
    ar: 'تعذّر وضع الختم.',
  },
  'Intégrité NON conforme — voir le détail par fichier.': {
    en: 'Integrity NOT compliant — see the per-file details.',
    es: 'Integridad NO conforme: consulte el detalle por archivo.',
    ar: 'السلامة غير مطابقة — راجع التفاصيل لكل ملف.',
  },
  'Empreinte de référence posée.': {
    en: 'Reference fingerprint set.',
    es: 'Huella de referencia registrada.',
    ar: 'تم تسجيل البصمة المرجعية.',
  },
  'Intégrité conforme.': {
    en: 'Integrity compliant.',
    es: 'Integridad conforme.',
    ar: 'السلامة مطابقة.',
  },
  'La vérification n’a pas pu être faite.': {
    en: 'The check could not be performed.',
    es: 'No se pudo realizar la verificación.',
    ar: 'تعذّر إجراء التحقق.',
  },
  'L’intégrité du document n’a pas pu être chargée': {
    en: 'The document’s integrity could not be loaded',
    es: 'No se pudo cargar la integridad del documento',
    ar: 'تعذّر تحميل سلامة الوثيقة',
  },
  'Jamais vérifié': { en: 'Never verified', es: 'Nunca verificado', ar: 'لم يُتحقَّق منه قط' },
  'Conforme': { en: 'Compliant', es: 'Conforme', ar: 'مطابق' },
  'Non conforme': { en: 'Non-compliant', es: 'No conforme', ar: 'غير مطابق' },
  'Fichier': { en: 'File', es: 'Archivo', ar: 'الملف' },
  'Fichiers': { en: 'Files', es: 'Archivos', ar: 'الملفات' },
  'Nom au coffre': { en: 'Vault name', es: 'Nombre en la bóveda', ar: 'الاسم في الخزنة' },
  'Taille': { en: 'Size', es: 'Tamaño', ar: 'الحجم' },
  'Code calculé à partir du contenu du fichier : s’il change, le fichier a été modifié.': {
    en: 'A code computed from the file’s content: if it changes, the file has been modified.',
    es: 'Código calculado a partir del contenido del archivo: si cambia, el archivo ha sido modificado.',
    ar: 'رمز يُحسب من محتوى الملف: إذا تغيّر فهذا يعني أن الملف قد عُدِّل.',
  },
  'Empreinte (SHA-256)': {
    en: 'Fingerprint (SHA-256)',
    es: 'Huella (SHA-256)',
    ar: 'البصمة (SHA-256)',
  },
  'Non posée': { en: 'Not set', es: 'No registrada', ar: 'غير مسجّلة' },
  'Dernier passage': { en: 'Last run', es: 'Última ejecución', ar: 'آخر فحص' },
  'Intégrité du document': {
    en: 'Document integrity',
    es: 'Integridad del documento',
    ar: 'سلامة الوثيقة',
  },
  'Vérifier maintenant': { en: 'Verify now', es: 'Verificar ahora', ar: 'تحقق الآن' },
  'Niveau Modification requis pour lancer une vérification': {
    en: 'Edit level required to run a check',
    es: 'Se requiere el nivel Modificación para iniciar una verificación',
    ar: 'يلزم مستوى التعديل لإجراء التحقق',
  },
  'L’intégrité de ce document n’est pas garantie': {
    en: 'This document’s integrity is not guaranteed',
    es: 'La integridad de este documento no está garantizada',
    ar: 'سلامة هذه الوثيقة غير مضمونة',
  },
  'Au moins un binaire est absent du coffre ou son empreinte ne correspond plus à celle enregistrée. Le document a pu être modifié ou remplacé hors de l’application.': {
    en: 'At least one binary is missing from the vault or its fingerprint no longer matches the recorded one. The document may have been modified or replaced outside the application.',
    es: 'Al menos un binario falta en la bóveda o su huella ya no coincide con la registrada. El documento puede haber sido modificado o sustituido fuera de la aplicación.',
    ar: 'ملف ثنائي واحد على الأقل غير موجود في الخزنة أو لم تعد بصمته تطابق البصمة المسجّلة. ربما عُدِّلت الوثيقة أو استُبدلت خارج التطبيق.',
  },
  'Vérification': { en: 'Verification', es: 'Verificación', ar: 'التحقق' },
  'Dernière vérification': {
    en: 'Last verification',
    es: 'Última verificación',
    ar: 'آخر تحقق',
  },
  'Jamais': { en: 'Never', es: 'Nunca', ar: 'أبدًا' },
  'Algorithme': { en: 'Algorithm', es: 'Algoritmo', ar: 'الخوارزمية' },
  'Fichiers contrôlés': {
    en: 'Files checked',
    es: 'Archivos controlados',
    ar: 'الملفات المفحوصة',
  },
  // Compteur « 3 / 5 » : « 3 من 5 » en arabe (ordre de lecture RTL sans ambiguïté).
  '{done} / {total}': { en: '{done} / {total}', es: '{done} / {total}', ar: '{done} من {total}' },
  'Empreintes posées': {
    en: 'Fingerprints set',
    es: 'Huellas registradas',
    ar: 'البصمات المسجّلة',
  },
  'Cachet serveur': { en: 'Server seal', es: 'Sello del servidor', ar: 'ختم الخادم' },
  'Renouveler le cachet': { en: 'Renew the seal', es: 'Renovar el sello', ar: 'تجديد الختم' },
  'Apposer le cachet': { en: 'Apply the seal', es: 'Aplicar el sello', ar: 'وضع الختم' },
  'Niveau Archivistique requis pour renouveler un cachet': {
    en: 'Archival level required to renew a seal',
    es: 'Se requiere el nivel Archivístico para renovar un sello',
    ar: 'يلزم مستوى الأرشفة لتجديد الختم',
  },
  'Niveau Archivistique requis pour apposer un cachet': {
    en: 'Archival level required to apply a seal',
    es: 'Se requiere el nivel Archivístico para aplicar un sello',
    ar: 'يلزم مستوى الأرشفة لوضع الختم',
  },
  'Le cachet serveur n’a pas pu être chargé': {
    en: 'The server seal could not be loaded',
    es: 'No se pudo cargar el sello del servidor',
    ar: 'تعذّر تحميل ختم الخادم',
  },
  'Horodatage': { en: 'Timestamp', es: 'Marca de tiempo', ar: 'الطابع الزمني' },
  'Horodaté le': {
    en: 'Timestamped on',
    es: 'Con marca de tiempo el',
    ar: 'تاريخ الطابع الزمني',
  },
  'Altéré en base': {
    en: 'Altered in the database',
    es: 'Alterado en la base de datos',
    ar: 'معدَّل في قاعدة البيانات',
  },
  'Signature': { en: 'Signature', es: 'Firma', ar: 'التوقيع' },
  'Authentique': { en: 'Authentic', es: 'Auténtica', ar: 'أصلي' },
  'Invalide': { en: 'Invalid', es: 'No válida', ar: 'غير صالح' },
  'Empreintes scellées': {
    en: 'Sealed fingerprints',
    es: 'Huellas selladas',
    ar: 'البصمات المختومة',
  },
  'Non vérifiable': { en: 'Not verifiable', es: 'No verificable', ar: 'غير قابل للتحقق' },
  'Inchangées': { en: 'Unchanged', es: 'Sin cambios', ar: 'دون تغيير' },
  'Modifiées depuis le scellement': {
    en: 'Modified since sealing',
    es: 'Modificadas desde el sellado',
    ar: 'عُدِّلت منذ الختم',
  },
  'Empreinte de la clé': { en: 'Key fingerprint', es: 'Huella de la clave', ar: 'بصمة المفتاح' },
  'Cachet apposé par une autre clé': {
    en: 'Seal applied with a different key',
    es: 'Sello aplicado con otra clave',
    ar: 'ختم موضوع بمفتاح آخر',
  },
  'Ce cachet vient d’une autre installation, ou la clé de scellement a changé. Rien ne peut en être conclu : renouvelez le cachet pour repartir d’une attestation vérifiable.': {
    en: 'This seal comes from another installation, or the sealing key has changed. Nothing can be concluded from it: renew the seal to start again from a verifiable attestation.',
    es: 'Este sello procede de otra instalación, o la clave de sellado ha cambiado. No se puede concluir nada: renueve el sello para partir de nuevo de una atestación verificable.',
    ar: 'هذا الختم صادر من تثبيت آخر، أو تغيّر مفتاح الختم. لا يمكن استخلاص أي شيء منه: جدّد الختم لتبدأ من إفادة قابلة للتحقق.',
  },
  'La signature ne correspond pas à la charge scellée : le cachet a été altéré en base. Il ne prouve plus rien.': {
    en: 'The signature does not match the sealed payload: the seal was tampered with in the database. It no longer proves anything.',
    es: 'La firma no corresponde a la carga sellada: el sello ha sido alterado en la base de datos. Ya no prueba nada.',
    ar: 'لا يطابق التوقيع المحتوى المختوم: لقد عُدِّل الختم في قاعدة البيانات. ولم يعد يثبت شيئًا.',
  },
  'Le cachet n’atteste plus le fichier présent au coffre': {
    en: 'The seal no longer attests the file in the vault',
    es: 'El sello ya no certifica el archivo presente en la bóveda',
    ar: 'لم يعد الختم يشهد على الملف الموجود في الخزنة',
  },
  'La signature et les empreintes scellées sont intactes : le cachet n’a pas été touché. Mais la vérification d’intégrité ci-dessus établit que le binaire du coffre ne correspond plus à ces empreintes. Le fichier a donc été modifié ou remplacé hors de l’application, après le scellement. Restaurez le binaire d’origine ; ne renouvelez le cachet qu’une fois le contenu rétabli — re-sceller maintenant reviendrait à attester le fichier altéré.': {
    en: 'The signature and the sealed fingerprints are intact: the seal has not been touched. But the integrity check above establishes that the vault binary no longer matches those fingerprints. The file has therefore been modified or replaced outside the application, after sealing. Restore the original binary; only renew the seal once the content has been restored — re-sealing now would amount to attesting the altered file.',
    es: 'La firma y las huellas selladas están intactas: el sello no ha sido manipulado. Pero la verificación de integridad anterior establece que el binario de la bóveda ya no corresponde a esas huellas. Por tanto, el archivo ha sido modificado o sustituido fuera de la aplicación, después del sellado. Restaure el binario original; renueve el sello solo cuando el contenido se haya restablecido: volver a sellar ahora equivaldría a certificar el archivo alterado.',
    ar: 'التوقيع والبصمات المختومة سليمان: لم يُمسّ الختم. لكن فحص السلامة أعلاه يثبت أن الملف الثنائي في الخزنة لم يعد يطابق هذه البصمات. وعليه فقد عُدِّل الملف أو استُبدل خارج التطبيق بعد الختم. استعد الملف الثنائي الأصلي، ولا تجدّد الختم إلا بعد استعادة المحتوى — فإعادة الختم الآن تعني الشهادة على ملف معدَّل.',
  },
  'Horodatage altéré en base': {
    en: 'Timestamp altered in the database',
    es: 'Marca de tiempo alterada en la base de datos',
    ar: 'الطابع الزمني معدَّل في قاعدة البيانات',
  },
  'La date enregistrée diverge de celle couverte par la signature. La date affichée ci-dessus est la date SIGNÉE, seule digne de foi ; celle de la base a été modifiée hors de l’application.': {
    en: 'The recorded date differs from the one covered by the signature. The date shown above is the SIGNED date, the only trustworthy one; the database one was modified outside the application.',
    es: 'La fecha registrada difiere de la cubierta por la firma. La fecha mostrada arriba es la fecha FIRMADA, la única fiable; la de la base de datos ha sido modificada fuera de la aplicación.',
    ar: 'يختلف التاريخ المسجّل عن التاريخ الذي يغطيه التوقيع. التاريخ المعروض أعلاه هو التاريخ الموقَّع، وهو الوحيد الجدير بالثقة؛ أما تاريخ قاعدة البيانات فقد عُدِّل خارج التطبيق.',
  },
  'Nouvelle version depuis le scellement': {
    en: 'New version since sealing',
    es: 'Nueva versión desde el sellado',
    ar: 'إصدار جديد منذ الختم',
  },
  'Le cachet est authentique, mais les empreintes de référence ont changé depuis qu’il a été apposé — c’est ce qui se produit après une réindexation ou une nouvelle version numérisée. Il n’atteste donc plus le contenu actuel. Renouvelez-le si cette évolution est légitime.': {
    en: 'The seal is authentic, but the reference fingerprints have changed since it was applied — which happens after a re-indexing or a new scanned version. It therefore no longer attests the current content. Renew it if this change is legitimate.',
    es: 'El sello es auténtico, pero las huellas de referencia han cambiado desde que se aplicó, lo que ocurre tras una reindexación o una nueva versión digitalizada. Por tanto, ya no certifica el contenido actual. Renuévelo si esta evolución es legítima.',
    ar: 'الختم أصلي، لكن البصمات المرجعية تغيّرت منذ وضعه — وهو ما يحدث بعد إعادة الفهرسة أو إصدار ممسوح ضوئيًا جديد. لذلك لم يعد يشهد على المحتوى الحالي. جدّده إذا كان هذا التغيير مشروعًا.',
  },
  'Aucun cachet. L’apposer signe les empreintes des binaires et l’instant du scellement : toute modification ultérieure du contenu — ou de la date elle-même — devient détectable.': {
    en: 'No seal. Applying one signs the binaries’ fingerprints and the moment of sealing: any later change to the content — or to the date itself — becomes detectable.',
    es: 'Ningún sello. Al aplicarlo se firman las huellas de los binarios y el instante del sellado: cualquier modificación posterior del contenido —o de la propia fecha— pasa a ser detectable.',
    ar: 'لا يوجد ختم. وضعه يوقّع بصمات الملفات الثنائية ولحظة الختم: فأي تعديل لاحق للمحتوى — أو للتاريخ نفسه — يصبح قابلًا للكشف.',
  },

  // ---- VersionsTab ----
  'Création': { en: 'Creation', es: 'Creación', ar: 'الإنشاء' },
  'Synchro depuis la source': {
    en: 'Sync from source',
    es: 'Sincronización desde el origen',
    ar: 'مزامنة من المصدر',
  },
  'Restauration': { en: 'Restoration', es: 'Restauración', ar: 'الاستعادة' },
  "Modification par l'IA": {
    en: 'Edited by AI',
    es: 'Modificación por la IA',
    ar: 'تعديل بواسطة الذكاء الاصطناعي',
  },
  'Choisissez un fichier PDF.': {
    en: 'Choose a PDF file.',
    es: 'Elija un archivo PDF.',
    ar: 'اختر ملف PDF.',
  },
  'Version {n} créée': {
    en: 'Version {n} created',
    es: 'Versión {n} creada',
    ar: 'تم إنشاء الإصدار {n}',
  },
  'Création de la version impossible': {
    en: 'Unable to create the version',
    es: 'No se pudo crear la versión',
    ar: 'تعذّر إنشاء الإصدار',
  },
  'Version {from} restaurée en version {to}': {
    en: 'Version {from} restored as version {to}',
    es: 'Versión {from} restaurada como versión {to}',
    ar: 'تمت استعادة الإصدار {from} كإصدار {to}',
  },
  'Restauration impossible': {
    en: 'Unable to restore',
    es: 'No se pudo restaurar',
    ar: 'تعذّرت الاستعادة',
  },
  'Empreinte copiée': { en: 'Fingerprint copied', es: 'Huella copiada', ar: 'تم نسخ البصمة' },
  'Copie impossible': { en: 'Unable to copy', es: 'No se pudo copiar', ar: 'تعذّر النسخ' },
  'Ouverture du fichier impossible': {
    en: 'Unable to open the file',
    es: 'No se pudo abrir el archivo',
    ar: 'تعذّر فتح الملف',
  },
  'Nouvelle version': { en: 'New version', es: 'Nueva versión', ar: 'إصدار جديد' },
  'Les versions n’ont pas pu être chargées': {
    en: 'The versions could not be loaded',
    es: 'No se pudieron cargar las versiones',
    ar: 'تعذّر تحميل الإصدارات',
  },
  'Aucune version enregistrée': {
    en: 'No version recorded',
    es: 'Ninguna versión registrada',
    ar: 'لا توجد إصدارات مسجّلة',
  },
  'Version {n}': { en: 'Version {n}', es: 'Versión {n}', ar: 'الإصدار {n}' },
  'Courante': { en: 'Current', es: 'Actual', ar: 'الحالي' },
  'Validée': { en: 'Validated', es: 'Validada', ar: 'معتمد' },
  'Restaurée depuis la v{n}': {
    en: 'Restored from v{n}',
    es: 'Restaurada desde la v{n}',
    ar: 'استُعيد من الإصدار {n}',
  },
  'Restaurer la version {n} ?': {
    en: 'Restore version {n}?',
    es: '¿Restaurar la versión {n}?',
    ar: 'استعادة الإصدار {n}؟',
  },
  "Une nouvelle version sera créée à partir de la v{n} ; l'historique est conservé.": {
    en: 'A new version will be created from v{n}; the history is kept.',
    es: 'Se creará una nueva versión a partir de la v{n}; el historial se conserva.',
    ar: 'سيُنشأ إصدار جديد انطلاقًا من الإصدار {n}؛ ويُحتفظ بالسجل.',
  },
  'Restaurer': { en: 'Restore', es: 'Restaurar', ar: 'استعادة' },
  'Restaurer la version {n}': {
    en: 'Restore version {n}',
    es: 'Restaurar la versión {n}',
    ar: 'استعادة الإصدار {n}',
  },
  'Empreinte du fichier (SHA-256) : {hash}': {
    en: 'File fingerprint (SHA-256): {hash}',
    es: 'Huella del archivo (SHA-256): {hash}',
    ar: 'بصمة الملف (SHA-256): {hash}',
  },
  'Copier l’empreinte (SHA-256) de la version {n}': {
    en: 'Copy the fingerprint (SHA-256) of version {n}',
    es: 'Copiar la huella (SHA-256) de la versión {n}',
    ar: 'نسخ بصمة الإصدار {n} (SHA-256)',
  },
  'Ouvrir {name} (version {n})': {
    en: 'Open {name} (version {n})',
    es: 'Abrir {name} (versión {n})',
    ar: 'فتح {name} (الإصدار {n})',
  },
  'Ouvrir le fichier {id} (version {n})': {
    en: 'Open file {id} (version {n})',
    es: 'Abrir el archivo {id} (versión {n})',
    ar: 'فتح الملف {id} (الإصدار {n})',
  },
  'Ouvrir — {name}': { en: 'Open — {name}', es: 'Abrir — {name}', ar: 'فتح — {name}' },
  'Créer la version': { en: 'Create the version', es: 'Crear la versión', ar: 'إنشاء الإصدار' },
  "Le fichier déposé devient la version courante. La version actuelle est conservée dans l'historique et reste consultable.": {
    en: 'The uploaded file becomes the current version. The current version is kept in the history and remains viewable.',
    es: 'El archivo cargado pasa a ser la versión actual. La versión actual se conserva en el historial y sigue siendo consultable.',
    ar: 'يصبح الملف المرفوع هو الإصدار الحالي. ويُحتفظ بالإصدار الحالي في السجل ويبقى متاحًا للاطلاع.',
  },
  'Fichier PDF': { en: 'PDF file', es: 'Archivo PDF', ar: 'ملف PDF' },
  'Choisir un PDF': { en: 'Choose a PDF', es: 'Elegir un PDF', ar: 'اختيار ملف PDF' },
  'Seuls les fichiers PDF sont acceptés.': {
    en: 'Only PDF files are accepted.',
    es: 'Solo se aceptan archivos PDF.',
    ar: 'يُقبل ملفات PDF فقط.',
  },
  'Résumé du changement (facultatif)': {
    en: 'Summary of the change (optional)',
    es: 'Resumen del cambio (opcional)',
    ar: 'ملخص التغيير (اختياري)',
  },
  'Ex. : pages 3 et 4 remplacées après correction': {
    en: 'E.g. pages 3 and 4 replaced after correction',
    es: 'Ej.: páginas 3 y 4 sustituidas tras la corrección',
    ar: 'مثال: استُبدلت الصفحتان 3 و4 بعد التصحيح',
  },
} satisfies Messages;

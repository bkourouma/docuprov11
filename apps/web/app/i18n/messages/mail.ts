import type { Messages } from '../types';

/** Traductions de la zone « mail » (components/mail). */
export default {
  // --- Échéances (DeadlineAlert, libellés de @archivage/types) ------------------------------------
  'Échéance dans 7 jours': { en: 'Due in 7 days', es: 'Vence en 7 días', ar: 'الاستحقاق خلال 7 أيام' },
  'Échéance dans 3 jours': { en: 'Due in 3 days', es: 'Vence en 3 días', ar: 'الاستحقاق خلال 3 أيام' },
  'Échéance demain': { en: 'Due tomorrow', es: 'Vence mañana', ar: 'الاستحقاق غدًا' },
  "Échéance aujourd'hui": { en: 'Due today', es: 'Vence hoy', ar: 'الاستحقاق اليوم' },
  'Échéance dépassée': { en: 'Overdue', es: 'Vencida', ar: 'تجاوزت الموعد' },
  'Ce courrier devait être traité le {date} — {count} jours de retard.': {
    en: {
      one: 'This mail item was due to be processed on {date} — {count} day overdue.',
      other: 'This mail item was due to be processed on {date} — {count} days overdue.',
    },
    es: {
      one: 'Esta correspondencia debía procesarse el {date}: {count} día de retraso.',
      other: 'Esta correspondencia debía procesarse el {date}: {count} días de retraso.',
    },
    ar: {
      one: 'كان يجب معالجة هذه المراسلة بتاريخ {date} — متأخرة بيوم واحد.',
      two: 'كان يجب معالجة هذه المراسلة بتاريخ {date} — متأخرة بيومين.',
      few: 'كان يجب معالجة هذه المراسلة بتاريخ {date} — متأخرة {count} أيام.',
      many: 'كان يجب معالجة هذه المراسلة بتاريخ {date} — متأخرة {count} يومًا.',
      other: 'كان يجب معالجة هذه المراسلة بتاريخ {date} — متأخرة {count} يوم.',
    },
  },
  'Date butoir : {date}.': { en: 'Deadline: {date}.', es: 'Fecha límite: {date}.', ar: 'الموعد النهائي: {date}.' },
  'Date butoir :': { en: 'Deadline:', es: 'Fecha límite:', ar: 'الموعد النهائي:' },
  'Date butoir': { en: 'Deadline', es: 'Fecha límite', ar: 'الموعد النهائي' },

  // --- Fiche d'imputation ---------------------------------------------------------------------------
  "Fiche d'imputation": { en: 'Assignment sheet', es: 'Ficha de asignación', ar: 'بطاقة الإسناد' },
  'Fiche indisponible.': { en: 'Assignment sheet unavailable.', es: 'Ficha no disponible.', ar: 'البطاقة غير متاحة.' },
  'Fiche téléchargée (DOCX).': { en: 'Sheet downloaded (DOCX).', es: 'Ficha descargada (DOCX).', ar: 'تم تنزيل البطاقة (DOCX).' },
  'Téléchargement impossible.': { en: 'Download failed.', es: 'No se pudo descargar.', ar: 'تعذّر التنزيل.' },
  'Imprimer': { en: 'Print', es: 'Imprimir', ar: 'طباعة' },
  'Télécharger (DOCX)': { en: 'Download (DOCX)', es: 'Descargar (DOCX)', ar: 'تنزيل (DOCX)' },
  'Aperçu indisponible': { en: 'Preview unavailable', es: 'Vista previa no disponible', ar: 'المعاينة غير متاحة' },

  // --- Formulaire d'imputation ------------------------------------------------------------------------
  'Sélectionner un rôle': { en: 'Select a role', es: 'Seleccionar un rol', ar: 'اختر دورًا' },
  'Imputer à': { en: 'Assign to', es: 'Asignar a', ar: 'إسناد إلى' },
  'Choisissez d’abord un rôle': { en: 'Choose a role first', es: 'Elija primero un rol', ar: 'اختر دورًا أولًا' },
  'Un ou plusieurs destinataires': { en: 'One or more recipients', es: 'Uno o varios destinatarios', ar: 'مستلم واحد أو أكثر' },
  'Aucun utilisateur actif ne porte ce rôle': {
    en: 'No active user holds this role',
    es: 'Ningún usuario activo tiene este rol',
    ar: 'لا يوجد مستخدم نشط يحمل هذا الدور',
  },
  'Type d’imputation': { en: 'Assignment type', es: 'Tipo de asignación', ar: 'نوع الإسناد' },
  'JJ/MM/AAAA HH:mm': { en: 'DD/MM/YYYY HH:mm', es: 'DD/MM/AAAA HH:mm', ar: 'DD/MM/YYYY HH:mm' },
  'Instructions': { en: 'Instructions', es: 'Instrucciones', ar: 'التعليمات' },
  'Consignes de traitement à l’attention du destinataire': {
    en: 'Processing instructions for the recipient',
    es: 'Instrucciones de tramitación para el destinatario',
    ar: 'تعليمات المعالجة الموجهة إلى المستلم',
  },
  'Imputer': { en: 'Assign', es: 'Asignar', ar: 'إسناد' },
  'Choisissez un rôle, au moins un destinataire et un type.': {
    en: 'Choose a role, at least one recipient and a type.',
    es: 'Elija un rol, al menos un destinatario y un tipo.',
    ar: 'اختر دورًا ومستلمًا واحدًا على الأقل ونوعًا.',
  },

  // --- Fiche d'un courrier (MailDetailPage, MailViewer) -------------------------------------------------
  'Fichier introuvable : le binaire de ce document n’est pas disponible.': {
    en: 'File not found: the file content of this document is not available.',
    es: 'Archivo no encontrado: el contenido de este documento no está disponible.',
    ar: 'الملف غير موجود: محتوى هذه الوثيقة غير متاح.',
  },
  'Retour à la liste': { en: 'Back to the list', es: 'Volver a la lista', ar: 'العودة إلى القائمة' },
  'Chargement du courrier': { en: 'Loading mail item', es: 'Cargando la correspondencia', ar: 'جارٍ تحميل المراسلة' },
  'Chargement du courrier…': { en: 'Loading mail item…', es: 'Cargando la correspondencia…', ar: 'جارٍ تحميل المراسلة…' },
  'Le courrier n’a pas pu être chargé': {
    en: 'The mail item could not be loaded',
    es: 'No se pudo cargar la correspondencia',
    ar: 'تعذّر تحميل المراسلة',
  },
  'Le courrier n’a pas pu être chargé.': {
    en: 'The mail item could not be loaded.',
    es: 'No se pudo cargar la correspondencia.',
    ar: 'تعذّر تحميل المراسلة.',
  },
  'Courrier introuvable': { en: 'Mail item not found', es: 'Correspondencia no encontrada', ar: 'المراسلة غير موجودة' },
  'Introuvable': { en: 'Not found', es: 'No encontrado', ar: 'غير موجودة' },
  'Visualiser le courrier': { en: 'View the mail item', es: 'Ver la correspondencia', ar: 'عرض المراسلة' },
  'N° enregistrement': { en: 'Registration no.', es: 'N.º de registro', ar: 'رقم التسجيل' },
  'Date du courrier': { en: 'Mail date', es: 'Fecha de la correspondencia', ar: 'تاريخ المراسلة' },
  'Enregistré le': { en: 'Recorded on', es: 'Registrado el', ar: 'تاريخ التسجيل' },
  'Destinataire': { en: 'Recipient', es: 'Destinatario', ar: 'المستلم' },
  "{count} documents rattachés — l'aperçu affiche le premier.": {
    en: {
      one: '{count} document attached — the preview shows it.',
      other: '{count} documents attached — the preview shows the first one.',
    },
    es: {
      one: '{count} documento adjunto: la vista previa lo muestra.',
      other: '{count} documentos adjuntos: la vista previa muestra el primero.',
    },
    ar: {
      one: 'وثيقة واحدة مرفقة — تعرضها المعاينة.',
      two: 'وثيقتان مرفقتان — تعرض المعاينة الأولى.',
      few: '{count} وثائق مرفقة — تعرض المعاينة الأولى.',
      many: '{count} وثيقةً مرفقةً — تعرض المعاينة الأولى.',
      other: '{count} وثيقة مرفقة — تعرض المعاينة الأولى.',
    },
  },
  'Imputations ({count})': { en: 'Assignments ({count})', es: 'Asignaciones ({count})', ar: 'الإسنادات ({count})' },
  'Ajouter une imputation': { en: 'Add an assignment', es: 'Añadir una asignación', ar: 'إضافة إسناد' },
  'Aucune imputation': { en: 'No assignments', es: 'Ninguna asignación', ar: 'لا توجد إسنادات' },
  'Imputations de {name} traitées.': {
    en: 'Assignments for {name} processed.',
    es: 'Asignaciones de {name} procesadas.',
    ar: 'تمت معالجة إسنادات {name}.',
  },
  'Supprimer cette imputation ?': { en: 'Delete this assignment?', es: '¿Eliminar esta asignación?', ar: 'هل تريد حذف هذا الإسناد؟' },
  'L’imputation à {name} ({type}) sera supprimée avec ses instructions et son échéance. Cette action est définitive.': {
    en: 'The assignment to {name} ({type}) will be deleted along with its instructions and due date. This action is permanent.',
    es: 'La asignación a {name} ({type}) se eliminará junto con sus instrucciones y su vencimiento. Esta acción es definitiva.',
    ar: 'سيُحذف الإسناد إلى {name} ({type}) مع تعليماته وتاريخ استحقاقه. هذا الإجراء نهائي.',
  },
  'type inconnu': { en: 'unknown type', es: 'tipo desconocido', ar: 'نوع غير معروف' },
  'Type {id}': { en: 'Type {id}', es: 'Tipo {id}', ar: 'النوع {id}' },
  'Fichiers ({count})': { en: 'Files ({count})', es: 'Archivos ({count})', ar: 'الملفات ({count})' },
  'Aucun fichier rattaché': { en: 'No attached files', es: 'Ningún archivo adjunto', ar: 'لا توجد ملفات مرفقة' },
  'Visualiser': { en: 'View', es: 'Ver', ar: 'عرض' },
  'Télécharger': { en: 'Download', es: 'Descargar', ar: 'تنزيل' },
  'Document introuvable': { en: 'Document not found', es: 'Documento no encontrado', ar: 'الوثيقة غير موجودة' },
  'Décharge signée': { en: 'Signed receipt', es: 'Acuse de recibo firmado', ar: 'وصل الاستلام الموقّع' },
  'Aperçu du courrier': { en: 'Mail preview', es: 'Vista previa de la correspondencia', ar: 'معاينة المراسلة' },
  'Aucun aperçu': { en: 'No preview', es: 'Sin vista previa', ar: 'لا توجد معاينة' },
  'Créée le {date} par {name}': { en: 'Created on {date} by {name}', es: 'Creada el {date} por {name}', ar: 'أُنشئ في {date} بواسطة {name}' },
  'Créée le {date}': { en: 'Created on {date}', es: 'Creada el {date}', ar: 'أُنشئ في {date}' },
  'Échéance {date} — dépassée': {
    en: 'Due {date} — overdue',
    es: 'Vencimiento {date}: vencida',
    ar: 'تاريخ الاستحقاق {date} — تجاوز الموعد',
  },
  'Échéance {date}': { en: 'Due {date}', es: 'Vencimiento {date}', ar: 'تاريخ الاستحقاق {date}' },
  'Traitée le {date}': { en: 'Processed on {date}', es: 'Procesada el {date}', ar: 'تمت المعالجة في {date}' },

  // --- Référentiels courrier (MailRefPage) ---------------------------------------------------------------
  "L'élément ne sera plus proposé ; les courriers existants le conservent.": {
    en: 'The item will no longer be offered; existing mail items keep it.',
    es: 'El elemento ya no se ofrecerá; la correspondencia existente lo conserva.',
    ar: 'لن يُعرض العنصر بعد الآن؛ وتحتفظ به المراسلات الحالية.',
  },

  // --- Liste de courriers (MailWorklist) ----------------------------------------------------------------
  'Sens': { en: 'Direction', es: 'Sentido', ar: 'الاتجاه' },
  'Aucun courrier': { en: 'No mail items', es: 'Ninguna correspondencia', ar: 'لا توجد مراسلات' },
  'courriers': {
    en: { one: 'mail item', other: 'mail items' },
    es: { one: 'correspondencia', other: 'correspondencias' },
    ar: { one: 'مراسلة', two: 'مراسلتان', few: 'مراسلات', many: 'مراسلة', other: 'مراسلة' },
  },
  '{count} lignes': {
    en: { one: '{count} row', other: '{count} rows' },
    es: { one: '{count} fila', other: '{count} filas' },
    ar: { one: 'سطر واحد', two: 'سطران', few: '{count} أسطر', many: '{count} سطرًا', other: '{count} سطر' },
  },
  '{count} lignes à reporter': {
    en: { one: '{count} row to carry over', other: '{count} rows to carry over' },
    es: { one: '{count} fila por trasladar', other: '{count} filas por trasladar' },
    ar: {
      one: 'سطر واحد للترحيل',
      two: 'سطران للترحيل',
      few: '{count} أسطر للترحيل',
      many: '{count} سطرًا للترحيل',
      other: '{count} سطر للترحيل',
    },
  },
  '{count} en retard sur cette page': {
    en: '{count} overdue on this page',
    es: '{count} con retraso en esta página',
    ar: '{count} متأخرة في هذه الصفحة',
  },
  'Fin du registre': { en: 'End of register', es: 'Fin del registro', ar: 'نهاية السجل' },
  'Folio {page} sur {total}': { en: 'Folio {page} of {total}', es: 'Folio {page} de {total}', ar: 'الورقة {page} من {total}' },

  // --- Création d'un correspondant / d'un type d'entité externe ------------------------------------------
  'Correspondant créé': { en: 'Correspondent created', es: 'Corresponsal creado', ar: 'تم إنشاء المراسِل' },
  'Nouvel expéditeur (entité externe)': {
    en: 'New sender (external entity)',
    es: 'Nuevo remitente (entidad externa)',
    ar: 'مرسِل جديد (جهة خارجية)',
  },
  'Le nom est obligatoire pour créer l’expéditeur.': {
    en: 'The name is required to create the sender.',
    es: 'El nombre es obligatorio para crear el remitente.',
    ar: 'الاسم مطلوب لإنشاء المرسِل.',
  },
  'Les types n’ont pas pu être chargés': {
    en: 'The types could not be loaded',
    es: 'No se pudieron cargar los tipos',
    ar: 'تعذّر تحميل الأنواع',
  },
  'contact@exemple.org': { en: 'contact@example.org', es: 'contacto@ejemplo.org', ar: 'contact@example.org' },
  'Type d’entité externe créé': {
    en: 'External entity type created',
    es: 'Tipo de entidad externa creado',
    ar: 'تم إنشاء نوع الجهة الخارجية',
  },
  "Nouveau type d'entité externe": {
    en: 'New external entity type',
    es: 'Nuevo tipo de entidad externa',
    ar: 'نوع جديد للجهة الخارجية',
  },
  "Catégorie de correspondant (ex. Ministère, Entreprise). Les libellés sont normalisés et dédoublonnés à l'enregistrement.": {
    en: 'Correspondent category (e.g. Ministry, Company). Labels are normalized and de-duplicated on save.',
    es: 'Categoría de corresponsal (p. ej., Ministerio, Empresa). Las etiquetas se normalizan y se eliminan los duplicados al guardar.',
    ar: 'فئة المراسِل (مثل: وزارة، شركة). تُوحَّد التسميات ويُزال التكرار منها عند الحفظ.',
  },
  'Le libellé est obligatoire pour créer le type.': {
    en: 'The label is required to create the type.',
    es: 'La etiqueta es obligatoria para crear el tipo.',
    ar: 'التسمية مطلوبة لإنشاء النوع.',
  },

  // --- Actions de workflow (useMailWorkflow) --------------------------------------------------------------
  'Action impossible.': { en: 'Action failed.', es: 'No se pudo realizar la acción.', ar: 'تعذّر تنفيذ الإجراء.' },
  'Imputations créées.': { en: 'Assignments created.', es: 'Asignaciones creadas.', ar: 'تم إنشاء الإسنادات.' },
  'Imputation créée.': { en: 'Assignment created.', es: 'Asignación creada.', ar: 'تم إنشاء الإسناد.' },
  'Imputation supprimée.': { en: 'Assignment deleted.', es: 'Asignación eliminada.', ar: 'تم حذف الإسناد.' },
  'Acteur {id}': { en: 'Actor {id}', es: 'Actor {id}', ar: 'الفاعل {id}' },
  'Marquer traité': { en: 'Mark as processed', es: 'Marcar como procesado', ar: 'وضع علامة «تمت المعالجة»' },
  'Courrier traité.': { en: 'Mail item processed.', es: 'Correspondencia procesada.', ar: 'تمت معالجة المراسلة.' },
  'Validation DG': { en: 'DG approval', es: 'Validación DG', ar: 'اعتماد المدير العام' },
  'Validation DG enregistrée.': { en: 'DG approval recorded.', es: 'Validación DG registrada.', ar: 'تم تسجيل اعتماد المدير العام.' },
  'Enregistrer la validation DG ?': {
    en: 'Record the DG approval?',
    es: '¿Registrar la validación DG?',
    ar: 'هل تريد تسجيل اعتماد المدير العام؟',
  },
  'Cette validation ne pourra plus être retirée depuis l’application.': {
    en: 'This approval can no longer be withdrawn from the application.',
    es: 'Esta validación ya no podrá retirarse desde la aplicación.',
    ar: 'لن يمكن سحب هذا الاعتماد من التطبيق بعد الآن.',
  },
  'Valider': { en: 'Approve', es: 'Validar', ar: 'اعتماد' },
  'Décharger': { en: 'Discharge', es: 'Dar descargo', ar: 'إبراء الذمة' },
  'Courrier déchargé.': { en: 'Mail item discharged.', es: 'Descargo registrado.', ar: 'تم إبراء ذمة المراسلة.' },
  'Enregistrer la réponse': { en: 'Record the reply', es: 'Registrar la respuesta', ar: 'تسجيل الرد' },
  'Réponse enregistrée.': { en: 'Reply recorded.', es: 'Respuesta registrada.', ar: 'تم تسجيل الرد.' },
  'Courrier archivé.': { en: 'Mail item archived.', es: 'Correspondencia archivada.', ar: 'تمت أرشفة المراسلة.' },
  'Archiver ce courrier ?': { en: 'Archive this mail item?', es: '¿Archivar esta correspondencia?', ar: 'هل تريد أرشفة هذه المراسلة؟' },
  'L’archivage clôt le courrier : il ne pourra plus être rouvert depuis l’application.': {
    en: 'Archiving closes the mail item: it can no longer be reopened from the application.',
    es: 'El archivado cierra la correspondencia: ya no podrá reabrirse desde la aplicación.',
    ar: 'تؤدي الأرشفة إلى إغلاق المراسلة: لن يمكن إعادة فتحها من التطبيق.',
  },
} satisfies Messages;

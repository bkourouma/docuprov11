import type { Messages } from '../types';

/** Traductions de la zone « acquisition » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  // --- Réutilisées à l'identique d'autres zones (cohérence imposée par i18n.test.ts) ---
  'Acquisition par lot': { en: 'Batch acquisition', es: 'Adquisición por lotes', ar: 'الإدخال بالدفعات' },
  'Confidentialité': { en: 'Confidentiality', es: 'Confidencialidad', ar: 'السرية' },
  'Document': { en: 'Document', es: 'Documento', ar: 'وثيقة' },
  'Dossier': { en: 'Folder', es: 'Carpeta', ar: 'مجلد' },
  'Pages': { en: 'Pages', es: 'Páginas', ar: 'الصفحات' },
  'Enregistrement impossible.': { en: 'Unable to save.', es: 'No se pudo guardar.', ar: 'تعذّر الحفظ.' },
  'Enregistrer': { en: 'Save', es: 'Guardar', ar: 'حفظ' },
  'Le traitement du lot a échoué.': {
    en: 'Batch processing failed.',
    es: 'El procesamiento del lote ha fallado.',
    ar: 'فشلت معالجة الدفعة.',
  },
  'Modifications non enregistrées': { en: 'Unsaved changes', es: 'Cambios sin guardar', ar: 'تعديلات غير محفوظة' },
  'Paramétrage des types de documents': {
    en: 'Document type configuration',
    es: 'Configuración de los tipos de documento',
    ar: 'إعداد أنواع الوثائق',
  },
  'Plan de classement': { en: 'Classification plan', es: 'Cuadro de clasificación', ar: 'خطة التصنيف' },
  'Seuls les fichiers PDF sont acceptés.': {
    en: 'Only PDF files are accepted.',
    es: 'Solo se aceptan archivos PDF.',
    ar: 'يُقبل ملفات PDF فقط.',
  },
  'Statut': { en: 'Status', es: 'Estado', ar: 'الحالة' },
  'Type': { en: 'Type', es: 'Tipo', ar: 'النوع' },
  'Type de document': { en: 'Document type', es: 'Tipo de documento', ar: 'نوع الوثيقة' },
  '{count} documents': {
    en: { one: '{count} document', other: '{count} documents' },
    es: { one: '{count} documento', other: '{count} documentos' },
    ar: { one: 'وثيقة واحدة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
  },

  // --- Étapes et assistant ---
  'Destination': { en: 'Destination', es: 'Destino', ar: 'الوجهة' },
  'Fichiers': { en: 'Files', es: 'Archivos', ar: 'الملفات' },
  'Traitement': { en: 'Processing', es: 'Procesamiento', ar: 'المعالجة' },
  'Indexation': { en: 'Indexing', es: 'Indexación', ar: 'الفهرسة' },
  'Quels documents allez-vous numériser ?': {
    en: 'Which documents will you be scanning?',
    es: '¿Qué documentos va a digitalizar?',
    ar: 'ما الوثائق التي ستقوم بمسحها ضوئيًا؟',
  },
  'Type de repli, utilisé pour les documents dont l’intercalaire QR n’indique pas le type.': {
    en: 'Fallback type, used for documents whose QR separator sheet does not indicate the type.',
    es: 'Tipo de reserva, utilizado para los documentos cuya hoja separadora QR no indica el tipo.',
    ar: 'نوع احتياطي، يُستخدم للوثائق التي لا تحدد ورقة الفصل ذات رمز QR نوعها.',
  },
  'Les listes de choix n’ont pas pu être chargées.': {
    en: 'The selection lists could not be loaded.',
    es: 'No se pudieron cargar las listas de selección.',
    ar: 'تعذّر تحميل قوائم الاختيار.',
  },
  'Sélectionnez le type de document du lot': {
    en: 'Select the document type of the batch',
    es: 'Seleccione el tipo de documento del lote',
    ar: 'اختر نوع وثائق الدفعة',
  },
  'Destination déterminée par les intercalaires': {
    en: 'Destination determined by the separator sheets',
    es: 'Destino determinado por las hojas separadoras',
    ar: 'الوجهة تحددها أوراق الفصل',
  },
  'En mode « avec intercalaires », le dossier de destination et le plan de classement de chaque document sont déterminés automatiquement par la lecture de ses intercalaires QR.': {
    en: 'In “with separator sheets” mode, the destination folder and classification plan of each document are determined automatically by reading its QR separator sheets.',
    es: 'En el modo «con hojas separadoras», la carpeta de destino y el cuadro de clasificación de cada documento se determinan automáticamente leyendo sus hojas separadoras QR.',
    ar: 'في وضع «مع أوراق الفصل»، يتم تحديد مجلد الوجهة وخطة التصنيف لكل وثيقة تلقائيًا بقراءة أوراق الفصل ذات رمز QR الخاصة به.',
  },
  'Le paramétrage de ce type n’a pas pu être chargé.': {
    en: 'The configuration of this type could not be loaded.',
    es: 'No se pudo cargar la configuración de este tipo.',
    ar: 'تعذّر تحميل إعدادات هذا النوع.',
  },
  'Ce type de document n’est pas paramétré': {
    en: 'This document type is not configured',
    es: 'Este tipo de documento no está configurado',
    ar: 'نوع الوثيقة هذا غير مُعدّ',
  },
  'Aucun dossier ni plan par défaut n’est associé au type « {type} ». Choisissez-les ci-dessous, ou paramétrez le type pour la prochaine fois :': {
    en: 'No default folder or plan is associated with the type “{type}”. Choose them below, or configure the type for next time:',
    es: 'No hay ninguna carpeta ni cuadro de clasificación predeterminados asociados al tipo «{type}». Elíjalos a continuación o configure el tipo para la próxima vez:',
    ar: 'لا يوجد مجلد أو خطة افتراضية مرتبطة بالنوع «{type}». اخترهما أدناه، أو أعدّ النوع للمرة القادمة:',
  },
  'Dossier de destination': { en: 'Destination folder', es: 'Carpeta de destino', ar: 'مجلد الوجهة' },
  'Sélectionnez le dossier de destination': {
    en: 'Select the destination folder',
    es: 'Seleccione la carpeta de destino',
    ar: 'اختر مجلد الوجهة',
  },
  'Sélectionnez le plan de classement': {
    en: 'Select the classification plan',
    es: 'Seleccione el cuadro de clasificación',
    ar: 'اختر خطة التصنيف',
  },
  'Aucune — non paramétrée pour ce type': {
    en: 'None — not configured for this type',
    es: 'Ninguna — no configurada para este tipo',
    ar: 'لا شيء — غير مُعدّة لهذا النوع',
  },
  'Choisissez le type de document.': {
    en: 'Choose the document type.',
    es: 'Elija el tipo de documento.',
    ar: 'اختر نوع الوثيقة.',
  },
  'Choisissez le dossier de destination.': {
    en: 'Choose the destination folder.',
    es: 'Elija la carpeta de destino.',
    ar: 'اختر مجلد الوجهة.',
  },
  'Choisissez le plan de classement.': {
    en: 'Choose the classification plan.',
    es: 'Elija el cuadro de clasificación.',
    ar: 'اختر خطة التصنيف.',
  },
  'Ajoutez au moins un fichier PDF.': {
    en: 'Add at least one PDF file.',
    es: 'Añada al menos un archivo PDF.',
    ar: 'أضف ملف PDF واحدًا على الأقل.',
  },
  'Continuer': { en: 'Continue', es: 'Continuar', ar: 'متابعة' },
  'Précédent': { en: 'Previous', es: 'Anterior', ar: 'السابق' },
  'Suivant': { en: 'Next', es: 'Siguiente', ar: 'التالي' },
  'Ajoutez les fichiers scannés': {
    en: 'Add the scanned files',
    es: 'Añada los archivos escaneados',
    ar: 'أضف الملفات الممسوحة ضوئيًا',
  },
  'Glissez-déposez vos PDF ici': {
    en: 'Drag and drop your PDFs here',
    es: 'Arrastre y suelte aquí sus PDF',
    ar: 'اسحب ملفات PDF وأفلتها هنا',
  },
  'ou cliquez pour les sélectionner — format PDF uniquement': {
    en: 'or click to select them — PDF format only',
    es: 'o haga clic para seleccionarlos — solo formato PDF',
    ar: 'أو انقر لاختيارها — بصيغة PDF فقط',
  },
  '{count} fichiers sélectionnés · {size}': {
    en: { one: '{count} file selected · {size}', other: '{count} files selected · {size}' },
    es: { one: '{count} archivo seleccionado · {size}', other: '{count} archivos seleccionados · {size}' },
    ar: {
      one: 'ملف واحد محدد · {size}',
      two: 'ملفان محددان · {size}',
      few: '{count} ملفات محددة · {size}',
      many: '{count} ملفًا محددًا · {size}',
      other: '{count} ملف محدد · {size}',
    },
  },
  'Lancer le traitement': { en: 'Start processing', es: 'Iniciar el procesamiento', ar: 'بدء المعالجة' },

  // --- Suivi du lot ---
  'Lot #{id}': { en: 'Batch #{id}', es: 'Lote n.º {id}', ar: 'الدفعة رقم {id}' },
  'Indexer / Valider': { en: 'Index / Validate', es: 'Indexar / Validar', ar: 'فهرسة / اعتماد' },
  'Nouveau lot': { en: 'New batch', es: 'Nuevo lote', ar: 'دفعة جديدة' },
  'Lot téléversé, découpage QR + OCR en cours…': {
    en: 'Batch uploaded, QR + OCR splitting in progress…',
    es: 'Lote cargado, división por QR + OCR en curso…',
    ar: 'تم رفع الدفعة، وجارٍ التقسيم باستخدام QR + OCR…',
  },
  'Lot téléversé, chargement des documents en cours…': {
    en: 'Batch uploaded, loading the documents…',
    es: 'Lote cargado, cargando los documentos…',
    ar: 'تم رفع الدفعة، وجارٍ تحميل الوثائق…',
  },
  'L’envoi des fichiers a échoué.': {
    en: 'Sending the files failed.',
    es: 'Ha fallado el envío de los archivos.',
    ar: 'فشل إرسال الملفات.',
  },
  'La création du lot a échoué.': {
    en: 'Creating the batch failed.',
    es: 'Ha fallado la creación del lote.',
    ar: 'فشل إنشاء الدفعة.',
  },
  'La création du nouveau lot a échoué': {
    en: 'Creating the new batch failed',
    es: 'Ha fallado la creación del nuevo lote',
    ar: 'فشل إنشاء الدفعة الجديدة',
  },
  'Le lot #{id} reste incomplet': {
    en: 'Batch #{id} remains incomplete',
    es: 'El lote n.º {id} sigue incompleto',
    ar: 'الدفعة رقم {id} لا تزال غير مكتملة',
  },
  'Le lot #{id} reste incomplet : renvoyez les fichiers pour réessayer.': {
    en: 'Batch #{id} remains incomplete: resend the files to try again.',
    es: 'El lote n.º {id} sigue incompleto: vuelva a enviar los archivos para reintentarlo.',
    ar: 'الدفعة رقم {id} لا تزال غير مكتملة: أعد إرسال الملفات للمحاولة مجددًا.',
  },
  'Renvoyer les fichiers crée un nouveau lot.': {
    en: 'Resending the files creates a new batch.',
    es: 'Volver a enviar los archivos crea un nuevo lote.',
    ar: 'إعادة إرسال الملفات تُنشئ دفعة جديدة.',
  },
  'Renvoyer dans un nouveau lot': {
    en: 'Resend in a new batch',
    es: 'Reenviar en un nuevo lote',
    ar: 'إعادة الإرسال في دفعة جديدة',
  },
  'Le traitement dépasse le délai prévu': {
    en: 'Processing is taking longer than expected',
    es: 'El procesamiento supera el plazo previsto',
    ar: 'تجاوزت المعالجة المدة المتوقعة',
  },
  'Le suivi du traitement est interrompu': {
    en: 'Processing tracking is interrupted',
    es: 'El seguimiento del procesamiento está interrumpido',
    ar: 'توقف تتبّع المعالجة',
  },
  'Le lot est toujours en cours de traitement ou bloqué dans la file d’attente. Vérifiez son état, ou revenez plus tard.': {
    en: 'The batch is still being processed or is stuck in the queue. Check its status, or come back later.',
    es: 'El lote sigue en procesamiento o está bloqueado en la cola. Compruebe su estado o vuelva más tarde.',
    ar: 'لا تزال الدفعة قيد المعالجة أو عالقة في قائمة الانتظار. تحقق من حالتها أو عد لاحقًا.',
  },
  'Le serveur ne répond pas. Le traitement du lot se poursuit peut-être : vérifiez son état.': {
    en: 'The server is not responding. The batch may still be processing: check its status.',
    es: 'El servidor no responde. Es posible que el procesamiento del lote continúe: compruebe su estado.',
    ar: 'الخادم لا يستجيب. قد تستمر معالجة الدفعة: تحقق من حالتها.',
  },
  'Vérifier l’état': { en: 'Check status', es: 'Comprobar el estado', ar: 'التحقق من الحالة' },
  'Une erreur est survenue pendant le chargement des documents. Vous pouvez relancer le traitement. Les fichiers déjà envoyés sont conservés : la relance reprend ce même lot.': {
    en: 'An error occurred while loading the documents. You can restart processing. Files already sent are kept: the restart resumes this same batch.',
    es: 'Se produjo un error al cargar los documentos. Puede reiniciar el procesamiento. Los archivos ya enviados se conservan: el reinicio retoma este mismo lote.',
    ar: 'حدث خطأ أثناء تحميل الوثائق. يمكنك إعادة تشغيل المعالجة. الملفات المرسلة سابقًا محفوظة: تستأنف إعادة التشغيل الدفعة نفسها.',
  },
  'Relancer le traitement': { en: 'Restart processing', es: 'Reiniciar el procesamiento', ar: 'إعادة تشغيل المعالجة' },
  'La relance du traitement a échoué.': {
    en: 'Restarting the processing failed.',
    es: 'Ha fallado el reinicio del procesamiento.',
    ar: 'فشلت إعادة تشغيل المعالجة.',
  },
  'Documents produits': { en: 'Documents produced', es: 'Documentos generados', ar: 'الوثائق الناتجة' },
  'Validés': { en: 'Validated', es: 'Validados', ar: 'المعتمدة' },
  'Aucun document produit': { en: 'No document produced', es: 'Ningún documento generado', ar: 'لم يتم إنتاج أي وثيقة' },
  'Acquisition finalisée — prêt pour un nouveau lot.': {
    en: 'Acquisition completed — ready for a new batch.',
    es: 'Adquisición finalizada — listo para un nuevo lote.',
    ar: 'اكتمل الإدخال — جاهز لدفعة جديدة.',
  },

  // --- Documents du lot hors de portée du compte ---
  '{count} documents du lot ne vous sont pas accessibles': {
    en: { one: '{count} document in the batch is not accessible to you', other: '{count} documents in the batch are not accessible to you' },
    es: { one: '{count} documento del lote no es accesible para usted', other: '{count} documentos del lote no son accesibles para usted' },
    ar: {
      one: 'وثيقة واحدة من الدفعة غير متاحة لك',
      two: 'وثيقتان من الدفعة غير متاحتين لك',
      few: '{count} وثائق من الدفعة غير متاحة لك',
      many: '{count} وثيقةً من الدفعة غير متاحة لك',
      other: '{count} وثيقة من الدفعة غير متاحة لك',
    },
  },
  'Valider les documents affichés': {
    en: 'Validate the displayed documents',
    es: 'Validar los documentos mostrados',
    ar: 'اعتماد الوثائق المعروضة',
  },
  'Les documents affichés seront archivés. Continuer ?': {
    en: 'The displayed documents will be archived. Continue?',
    es: 'Los documentos mostrados se archivarán. ¿Continuar?',
    ar: 'ستتم أرشفة الوثائق المعروضة. هل تريد المتابعة؟',
  },
  'Documents validés.': { en: 'Documents validated.', es: 'Documentos validados.', ar: 'تم اعتماد الوثائق.' },

  // --- Fenêtre d'indexation ---
  'Indexation du lot #{id} — {count} documents': {
    en: { one: 'Indexing batch #{id} — {count} document', other: 'Indexing batch #{id} — {count} documents' },
    es: { one: 'Indexación del lote n.º {id} — {count} documento', other: 'Indexación del lote n.º {id} — {count} documentos' },
    ar: {
      one: 'فهرسة الدفعة رقم {id} — وثيقة واحدة',
      two: 'فهرسة الدفعة رقم {id} — وثيقتان',
      few: 'فهرسة الدفعة رقم {id} — {count} وثائق',
      many: 'فهرسة الدفعة رقم {id} — {count} وثيقةً',
      other: 'فهرسة الدفعة رقم {id} — {count} وثيقة',
    },
  },
  'Indexation du lot — {count} documents': {
    en: { one: 'Batch indexing — {count} document', other: 'Batch indexing — {count} documents' },
    es: { one: 'Indexación del lote — {count} documento', other: 'Indexación del lote — {count} documentos' },
    ar: {
      one: 'فهرسة الدفعة — وثيقة واحدة',
      two: 'فهرسة الدفعة — وثيقتان',
      few: 'فهرسة الدفعة — {count} وثائق',
      many: 'فهرسة الدفعة — {count} وثيقةً',
      other: 'فهرسة الدفعة — {count} وثيقة',
    },
  },
  'Vous avez des modifications non enregistrées. Fermer quand même ?': {
    en: 'You have unsaved changes. Close anyway?',
    es: 'Tiene cambios sin guardar. ¿Cerrar de todos modos?',
    ar: 'لديك تعديلات غير محفوظة. هل تريد الإغلاق على أي حال؟',
  },
  'Fermer sans enregistrer': { en: 'Close without saving', es: 'Cerrar sin guardar', ar: 'إغلاق دون حفظ' },
  'Renseignez au moins un champ commun à appliquer.': {
    en: 'Fill in at least one common field to apply.',
    es: 'Rellene al menos un campo común para aplicar.',
    ar: 'املأ حقلًا مشتركًا واحدًا على الأقل لتطبيقه.',
  },
  'Champs communs appliqués à tous les documents.': {
    en: 'Common fields applied to all documents.',
    es: 'Campos comunes aplicados a todos los documentos.',
    ar: 'تم تطبيق الحقول المشتركة على جميع الوثائق.',
  },
  'Indexation enregistrée.': { en: 'Indexing saved.', es: 'Indexación guardada.', ar: 'تم حفظ الفهرسة.' },
  'Valider le document': { en: 'Validate the document', es: 'Validar el documento', ar: 'اعتماد الوثيقة' },
  'Valider tout le lot': { en: 'Validate the whole batch', es: 'Validar todo el lote', ar: 'اعتماد الدفعة بأكملها' },
  'Valider le lot': { en: 'Validate the batch', es: 'Validar el lote', ar: 'اعتماد الدفعة' },
  'Le document sera archivé. Continuer ?': {
    en: 'The document will be archived. Continue?',
    es: 'El documento se archivará. ¿Continuar?',
    ar: 'سيتم أرشفة الوثيقة. هل تريد المتابعة؟',
  },
  'Tous les documents seront archivés. Cette action finalise le lot. Continuer ?': {
    en: 'All documents will be archived. This action finalizes the batch. Continue?',
    es: 'Todos los documentos se archivarán. Esta acción finaliza el lote. ¿Continuar?',
    ar: 'ستتم أرشفة جميع الوثائق. يؤدي هذا الإجراء إلى إنهاء الدفعة. هل تريد المتابعة؟',
  },
  'Les champs de ce type n’ont pas pu être chargés.': {
    en: 'The fields of this type could not be loaded.',
    es: 'No se pudieron cargar los campos de este tipo.',
    ar: 'تعذّر تحميل حقول هذا النوع.',
  },
  'Document {current} sur {total}': {
    en: 'Document {current} of {total}',
    es: 'Documento {current} de {total}',
    ar: 'الوثيقة {current} من {total}',
  },
  'Document validé': { en: 'Document validated', es: 'Documento validado', ar: 'تم اعتماد الوثيقة' },
  'Document à valider': { en: 'Document to validate', es: 'Documento por validar', ar: 'وثيقة بانتظار الاعتماد' },
  '{done}/{total} validés': {
    en: { one: '{done}/{total} validated', other: '{done}/{total} validated' },
    es: { one: '{done}/{total} validado', other: '{done}/{total} validados' },
    ar: { zero: '{done}/{total} معتمد', one: '{done}/{total} معتمد', two: '{done}/{total} معتمد', few: '{done}/{total} معتمد', many: '{done}/{total} معتمد', other: '{done}/{total} معتمد' },
  },
  '• modifications non enregistrées': {
    en: '• unsaved changes',
    es: '• cambios sin guardar',
    ar: '• تعديلات غير محفوظة',
  },
  'Aucune modification à enregistrer.': {
    en: 'No changes to save.',
    es: 'No hay cambios que guardar.',
    ar: 'لا توجد تعديلات للحفظ.',
  },
  'L’aperçu du document n’a pas pu être chargé.': {
    en: 'The document preview could not be loaded.',
    es: 'No se pudo cargar la vista previa del documento.',
    ar: 'تعذّر تحميل معاينة الوثيقة.',
  },
  'Aucun aperçu': { en: 'No preview', es: 'Sin vista previa', ar: 'لا توجد معاينة' },
  'Indexation du document': { en: 'Document indexing', es: 'Indexación del documento', ar: 'فهرسة الوثيقة' },
  'Indexation commune (appliquée à tous les documents)': {
    en: 'Common indexing (applied to all documents)',
    es: 'Indexación común (aplicada a todos los documentos)',
    ar: 'فهرسة مشتركة (تُطبّق على جميع الوثائق)',
  },
  'Plusieurs types dans ce lot': {
    en: 'Several types in this batch',
    es: 'Varios tipos en este lote',
    ar: 'عدة أنواع في هذه الدفعة',
  },
  'Champs du type « {type} »': {
    en: 'Fields of type “{type}”',
    es: 'Campos del tipo «{type}»',
    ar: 'حقول النوع «{type}»',
  },
  '{count} champs': {
    en: { one: '{count} field', other: '{count} fields' },
    es: { one: '{count} campo', other: '{count} campos' },
    ar: { one: 'حقل واحد', two: 'حقلان', few: '{count} حقول', many: '{count} حقلًا', other: '{count} حقل' },
  },
  'Un champ laissé vide n’est pas modifié.': {
    en: 'A field left empty is not changed.',
    es: 'Un campo que se deja vacío no se modifica.',
    ar: 'لا يتم تعديل الحقل الذي يُترك فارغًا.',
  },
  'Appliquer à tous': { en: 'Apply to all', es: 'Aplicar a todos', ar: 'تطبيق على الجميع' },
  'Ce type de document n’attend aucun champ supplémentaire.': {
    en: 'This document type expects no additional fields.',
    es: 'Este tipo de documento no requiere ningún campo adicional.',
    ar: 'لا يتطلب نوع الوثيقة هذا أي حقول إضافية.',
  },
  'Documents du lot': { en: 'Batch documents', es: 'Documentos del lote', ar: 'وثائق الدفعة' },
  'Champs du document {current}/{total}': {
    en: 'Fields of document {current}/{total}',
    es: 'Campos del documento {current}/{total}',
    ar: 'حقول الوثيقة {current}/{total}',
  },
  '{count} intercalaires QR ignorés': {
    en: { one: '{count} QR divider ignored', other: '{count} QR dividers ignored' },
    es: { one: '{count} separador QR ignorado', other: '{count} separadores QR ignorados' },
    ar: {
      one: 'تم تجاهل فاصل QR واحد',
      two: 'تم تجاهل فاصلَي QR',
      few: 'تم تجاهل {count} فواصل QR',
      many: 'تم تجاهل {count} فاصل QR',
      other: 'تم تجاهل {count} فاصل QR',
    },
  },
  'Intercalaire QR non reconnu : page traitée comme une page sans QR.': {
    en: 'Unrecognised QR divider: the page was processed as a page without QR.',
    es: 'Separador QR no reconocido: la página se trató como una página sin QR.',
    ar: 'فاصل QR غير معروف: عولجت الصفحة كصفحة بلا رمز QR.',
  },
  'Fichier {file}, page {page}': { en: 'File {file}, page {page}', es: 'Archivo {file}, página {page}', ar: 'الملف {file}، الصفحة {page}' },
  'Un document de ce lot est gelé, épuré ou en prêt : aucun document n’a été supprimé. La relance sera possible quand tous les documents du lot seront disponibles.': {
    en: 'A document in this batch is frozen, purged or on loan: no document was deleted. You can restart once every document in the batch is available.',
    es: 'Un documento de este lote está congelado, depurado o prestado: no se ha eliminado ningún documento. Podrá relanzar el tratamiento cuando todos los documentos del lote estén disponibles.',
    ar: 'إحدى وثائق هذه الدفعة مجمَّدة أو متلَفة أو مُعارة: لم تُحذف أي وثيقة. يمكن إعادة المعالجة عندما تصبح كل وثائق الدفعة متاحة.',
  },
} satisfies Messages;

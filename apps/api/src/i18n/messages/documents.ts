import type { Messages } from '../types';

/** Zone « documents » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  // --- Messages d'erreur : documents, onglets, versions ---------------------------------------
  'Document introuvable': {
    en: 'Document not found',
    es: 'Documento no encontrado',
    ar: 'الوثيقة غير موجودة',
  },
  'Fichier introuvable': {
    en: 'File not found',
    es: 'Archivo no encontrado',
    ar: 'الملف غير موجود',
  },
  'Fichier introuvable sur le coffre disque': {
    en: 'File not found in the disk vault',
    es: 'Archivo no encontrado en la bóveda de disco',
    ar: 'الملف غير موجود في خزنة القرص',
  },
  'Version introuvable': {
    en: 'Version not found',
    es: 'Versión no encontrada',
    ar: 'الإصدار غير موجود',
  },
  'Modification non autorisée sur ce document': {
    en: 'Editing is not allowed on this document',
    es: 'No se permite modificar este documento',
    ar: 'التعديل غير مسموح على هذه الوثيقة',
  },
  'Niveau Archivistique requis pour le cycle de vie de ce document': {
    en: 'Archival level required for this document’s life cycle',
    es: 'Se requiere el nivel Archivístico para el ciclo de vida de este documento',
    ar: 'يلزم مستوى الأرشفة لإدارة دورة حياة هذه الوثيقة',
  },
  'Niveau Archivistique requis pour sceller ce document': {
    en: 'Archival level required to seal this document',
    es: 'Se requiere el nivel Archivístico para sellar este documento',
    ar: 'يلزم مستوى الأرشفة لختم هذه الوثيقة',
  },
  'Niveau Modification requis pour vérifier l’intégrité de ce document': {
    en: 'Edit level required to check this document’s integrity',
    es: 'Se requiere el nivel Modificación para verificar la integridad de este documento',
    ar: 'يلزم مستوى التعديل للتحقق من سلامة هذه الوثيقة',
  },
  'Niveau de permission inconnu': {
    en: 'Unknown permission level',
    es: 'Nivel de permiso desconocido',
    ar: 'مستوى الصلاحية غير معروف',
  },
  'Le niveau « Denied » ne peut pas être accordé explicitement': {
    en: 'The “Denied” level cannot be granted explicitly',
    es: 'El nivel «Denied» no se puede conceder de forma explícita',
    ar: 'لا يمكن منح مستوى «Denied» صراحةً',
  },
  'Profil introuvable': {
    en: 'Profile not found',
    es: 'Perfil no encontrado',
    ar: 'الملف غير موجود',
  },
  'Utilisateur introuvable': {
    en: 'User not found',
    es: 'Usuario no encontrado',
    ar: 'المستخدم غير موجود',
  },
  'Droit introuvable': {
    en: 'Permission not found',
    es: 'Permiso no encontrado',
    ar: 'الصلاحية غير موجودة',
  },
  'Niveau de confidentialité inconnu': {
    en: 'Unknown confidentiality level',
    es: 'Nivel de confidencialidad desconocido',
    ar: 'مستوى السرية غير معروف',
  },
  'Aucun fichier à sceller sur ce document': {
    en: 'No file to seal on this document',
    es: 'No hay ningún archivo que sellar en este documento',
    ar: 'لا يوجد ملف لختمه في هذه الوثيقة',
  },
  'Empreinte de référence manquante : lancez une vérification d’intégrité avant de sceller': {
    en: 'Reference fingerprint missing: run an integrity check before sealing',
    es: 'Falta la huella de referencia: ejecute una verificación de integridad antes de sellar',
    ar: 'البصمة المرجعية مفقودة: أجرِ فحص السلامة قبل الختم',
  },
  "L'échéance de conformité ne peut pas précéder l'échéance d'utilité administrative": {
    en: 'The compliance deadline cannot precede the administrative usefulness deadline',
    es: 'El plazo de conformidad no puede ser anterior al plazo de utilidad administrativa',
    ar: 'لا يمكن أن يسبق أجل المطابقة أجل الفائدة الإدارية',
  },
  'La date de fin doit être postérieure ou égale à la date de début': {
    en: 'The end date must be on or after the start date',
    es: 'La fecha de fin debe ser igual o posterior a la fecha de inicio',
    ar: 'يجب أن يكون تاريخ الانتهاء مساويًا لتاريخ البدء أو بعده',
  },
  'Date attendue au format AAAA-MM-JJ': {
    en: 'Date expected in YYYY-MM-DD format',
    es: 'Fecha esperada en formato AAAA-MM-DD',
    ar: 'التاريخ المطلوب بصيغة السنة-الشهر-اليوم (AAAA-MM-JJ)',
  },
  'Aucun champ à mettre à jour': {
    en: 'No field to update',
    es: 'Ningún campo que actualizar',
    ar: 'لا يوجد أي حقل للتحديث',
  },
  'Fournir un utilisateur OU un profil, pas les deux': {
    en: 'Provide a user OR a profile, not both',
    es: 'Indique un usuario O un perfil, no ambos',
    ar: 'حدّد مستخدمًا أو ملفًا، وليس كليهما',
  },
  "La métadonnée #{id} n'est pas rattachée à ce type de document": {
    en: 'Metadata #{id} is not attached to this document type',
    es: 'El metadato n.º {id} no está asociado a este tipo de documento',
    ar: 'البيانات الوصفية رقم {id} غير مرتبطة بنوع الوثيقة هذا',
  },
  '« {label} » : {message}': {
    en: '“{label}”: {message}',
    es: '«{label}»: {message}',
    ar: '«{label}»: {message}',
  },
  '« {label} » : valeur de liste inconnue': {
    en: '“{label}”: unknown list value',
    es: '«{label}»: valor de lista desconocido',
    ar: '«{label}»: قيمة القائمة غير معروفة',
  },
  'nombre entier attendu': {
    en: 'whole number expected',
    es: 'se esperaba un número entero',
    ar: 'المطلوب عدد صحيح',
  },
  'date attendue au format AAAA-MM-JJ': {
    en: 'date expected in YYYY-MM-DD format',
    es: 'fecha esperada en formato AAAA-MM-DD',
    ar: 'المطلوب تاريخ بصيغة السنة-الشهر-اليوم (AAAA-MM-JJ)',
  },
  'valeur attendue : true ou false': {
    en: 'value expected: true or false',
    es: 'valor esperado: true o false',
    ar: 'القيمة المطلوبة: true أو false',
  },
  'type de saisie non défini pour cette métadonnée': {
    en: 'input type not defined for this metadata',
    es: 'tipo de entrada no definido para este metadato',
    ar: 'نوع الإدخال غير محدد لهذه البيانات الوصفية',
  },
  'Contenu identique à la version courante': {
    en: 'Content identical to the current version',
    es: 'Contenido idéntico al de la versión actual',
    ar: 'المحتوى مطابق للإصدار الحالي',
  },
  'Cette version est déjà la version courante': {
    en: 'This version is already the current version',
    es: 'Esta versión ya es la versión actual',
    ar: 'هذا الإصدار هو الإصدار الحالي بالفعل',
  },
  'La version à restaurer ne contient aucune pièce': {
    en: 'The version to restore contains no file',
    es: 'La versión que se va a restaurar no contiene ninguna pieza',
    ar: 'الإصدار المراد استعادته لا يحتوي على أي ملف',
  },
  'Binaire de la version v{version} introuvable sur le coffre disque (fichier {fileId})': {
    en: 'File content of version v{version} not found in the disk vault (file {fileId})',
    es: 'Contenido de la versión v{version} no encontrado en la bóveda de disco (archivo {fileId})',
    ar: 'محتوى الإصدار v{version} غير موجود في خزنة القرص (الملف {fileId})',
  },
  'Document gelé : suppression impossible': {
    en: 'Frozen document: it cannot be deleted',
    es: 'Documento congelado: no se puede eliminar',
    ar: 'وثيقة مجمّدة: لا يمكن حذفها',
  },
  'Document en prêt : suppression impossible': {
    en: 'Document on loan: it cannot be deleted',
    es: 'Documento prestado: no se puede eliminar',
    ar: 'وثيقة مُعارة: لا يمكن حذفها',
  },
  'Document gelé : les informations déjà enregistrées ne peuvent pas être modifiées': {
    en: 'Frozen document: information already recorded cannot be changed',
    es: 'Documento congelado: la información ya registrada no se puede modificar',
    ar: 'وثيقة مجمّدة: لا يمكن تعديل المعلومات المسجّلة سابقًا',
  },
  'Document gelé : versions non modifiables': {
    en: 'Frozen document: versions cannot be modified',
    es: 'Documento congelado: las versiones no se pueden modificar',
    ar: 'وثيقة مجمّدة: لا يمكن تعديل الإصدارات',
  },
  'Document épuré : versions non modifiables': {
    en: 'Purged document: versions cannot be modified',
    es: 'Documento depurado: las versiones no se pueden modificar',
    ar: 'وثيقة مُتلَفة: لا يمكن تعديل الإصدارات',
  },
  'Aucun fichier reçu (ou fichier vide)': {
    en: 'No file received (or empty file)',
    es: 'No se ha recibido ningún archivo (o el archivo está vacío)',
    ar: 'لم يتم استلام أي ملف (أو الملف فارغ)',
  },
  'Fichier trop volumineux': {
    en: 'File too large',
    es: 'Archivo demasiado grande',
    ar: 'الملف كبير جدًا',
  },
  'Seuls les fichiers PDF sont acceptés': {
    en: 'Only PDF files are accepted',
    es: 'Solo se aceptan archivos PDF',
    ar: 'يتم قبول ملفات PDF فقط',
  },
  "Le document n'a pas de version courante exploitable": {
    en: 'The document has no usable current version',
    es: 'El documento no tiene una versión actual utilizable',
    ar: 'لا تملك الوثيقة إصدارًا حاليًا قابلًا للاستخدام',
  },
  "Une autre version vient d'être créée : réessayez": {
    en: 'Another version has just been created: please try again',
    es: 'Se acaba de crear otra versión: inténtelo de nuevo',
    ar: 'تم إنشاء إصدار آخر للتو: أعد المحاولة',
  },

  // --- Historique d'un document ----------------------------------------------------------------
  'Consultation du document': {
    en: 'Document viewed',
    es: 'Consulta del documento',
    ar: 'الاطلاع على الوثيقة',
  },
  Consultation: {
    en: 'View',
    es: 'Consulta',
    ar: 'الاطلاع',
  },
  Modification: {
    en: 'Edit',
    es: 'Modificación',
    ar: 'التعديل',
  },
  'Indexation enregistrée': {
    en: 'Indexing saved',
    es: 'Indexación guardada',
    ar: 'تم حفظ الفهرسة',
  },
  'Indexation enregistrée et document validé': {
    en: 'Indexing saved and document validated',
    es: 'Indexación guardada y documento validado',
    ar: 'تم حفظ الفهرسة واعتماد الوثيقة',
  },
  'Document supprimé': {
    en: 'Document deleted',
    es: 'Documento eliminado',
    ar: 'تم حذف الوثيقة',
  },
  'Cachet serveur apposé': {
    en: 'Server seal applied',
    es: 'Sello del servidor aplicado',
    ar: 'تم وضع ختم الخادم',
  },
  'Version {version} créée': {
    en: 'Version {version} created',
    es: 'Versión {version} creada',
    ar: 'تم إنشاء الإصدار {version}',
  },
  'Version {source} restaurée (devenue la version {version})': {
    en: 'Version {source} restored (now version {version})',
    es: 'Versión {source} restaurada (ahora es la versión {version})',
    ar: 'تمت استعادة الإصدار {source} (أصبح الإصدار {version})',
  },
  'Cachet serveur renouvelé': {
    en: 'Server seal renewed',
    es: 'Sello del servidor renovado',
    ar: 'تم تجديد ختم الخادم',
  },
  'Intégrité vérifiée — conforme': {
    en: 'Integrity checked — compliant',
    es: 'Integridad verificada: conforme',
    ar: 'تم التحقق من السلامة — مطابقة',
  },
  'Intégrité vérifiée — NON conforme': {
    en: 'Integrity checked — NOT compliant',
    es: 'Integridad verificada: NO conforme',
    ar: 'تم التحقق من السلامة — غير مطابقة',
  },
  'Empreintes de référence posées': {
    en: 'Reference fingerprints recorded',
    es: 'Huellas de referencia registradas',
    ar: 'تم تسجيل البصمات المرجعية',
  },
  'Intégrité vérifiée — aucun fichier à contrôler': {
    en: 'Integrity checked — no file to check',
    es: 'Integridad verificada: ningún archivo que controlar',
    ar: 'تم التحقق من السلامة — لا يوجد ملف للفحص',
  },

  // --- Intercalaires ---------------------------------------------------------------------------
  'Catégorie inconnue': {
    en: 'Unknown category',
    es: 'Categoría desconocida',
    ar: 'فئة غير معروفة',
  },
  'Sélection vide : aucun élément sélectionné': {
    en: 'Empty selection: no item selected',
    es: 'Selección vacía: ningún elemento seleccionado',
    ar: 'تحديد فارغ: لم يتم اختيار أي عنصر',
  },
  'Aucun élément valide pour la catégorie': {
    en: 'No valid item for the category',
    es: 'Ningún elemento válido para la categoría',
    ar: 'لا يوجد عنصر صالح لهذه الفئة',
  },

  'intercalaires': {
    en: 'dividers',
    es: 'separadores',
    ar: 'الفواصل',
  },
  '(séparateur vierge)': {
    en: '(blank divider)',
    es: '(separador en blanco)',
    ar: '(فاصل فارغ)',
  },
  'Séparateur vierge': {
    en: 'Blank divider',
    es: 'Separador en blanco',
    ar: 'فاصل فارغ',
  },

  // --- Acquisition -----------------------------------------------------------------------------
  'Fournir un dossier existant OU un nouveau dossier, pas les deux.': {
    en: 'Provide an existing folder OR a new folder, not both.',
    es: 'Indique una carpeta existente O una carpeta nueva, no ambas.',
    ar: 'حدّد مجلدًا موجودًا أو مجلدًا جديدًا، وليس كليهما.',
  },
  'Dossier cible introuvable': {
    en: 'Target folder not found',
    es: 'Carpeta de destino no encontrada',
    ar: 'المجلد المستهدف غير موجود',
  },
  'Type de document introuvable': {
    en: 'Document type not found',
    es: 'Tipo de documento no encontrado',
    ar: 'نوع الوثيقة غير موجود',
  },
  'Plan de classement introuvable': {
    en: 'Classification plan not found',
    es: 'Cuadro de clasificación no encontrado',
    ar: 'خطة التصنيف غير موجودة',
  },
  'Confidentialité introuvable': {
    en: 'Confidentiality level not found',
    es: 'Confidencialidad no encontrada',
    ar: 'مستوى السرية غير موجود',
  },
  'Un dossier actif porte déjà ce libellé': {
    en: 'An active folder already has this label',
    es: 'Ya existe una carpeta activa con esta etiqueta',
    ar: 'يوجد مجلد نشط يحمل هذه التسمية بالفعل',
  },
  'Dossier parent introuvable': {
    en: 'Parent folder not found',
    es: 'Carpeta principal no encontrada',
    ar: 'المجلد الأصل غير موجود',
  },
  'Lot introuvable': {
    en: 'Batch not found',
    es: 'Lote no encontrado',
    ar: 'الدفعة غير موجودة',
  },
  'Aucun fichier reçu': {
    en: 'No file received',
    es: 'No se ha recibido ningún archivo',
    ar: 'لم يتم استلام أي ملف',
  },

  // --- Rédaction assistée ----------------------------------------------------------------------
  'Modèle introuvable': {
    en: 'Template not found',
    es: 'Plantilla no encontrada',
    ar: 'القالب غير موجود',
  },
  'Ce compte ne peut pas utiliser la rédaction assistée': {
    en: 'This account cannot use assisted drafting',
    es: 'Esta cuenta no puede usar la redacción asistida',
    ar: 'لا يمكن لهذا الحساب استخدام الصياغة بمساعدة الذكاء الاصطناعي',
  },
  'La consigne est vide : saisissez une demande de rédaction lisible.': {
    en: 'The instruction is empty: enter a readable drafting request.',
    es: 'La instrucción está vacía: escriba una solicitud de redacción legible.',
    ar: 'التعليمات فارغة: أدخل طلب صياغة واضحًا.',
  },
  'Le brouillon généré est inexploitable. Réessayez ou reformulez la consigne.': {
    en: 'The generated draft is unusable. Try again or rephrase the instruction.',
    es: 'El borrador generado no se puede utilizar. Inténtelo de nuevo o reformule la instrucción.',
    ar: 'المسودة المُنشأة غير صالحة للاستخدام. أعد المحاولة أو أعد صياغة التعليمات.',
  },
  "La configuration de l'IA est incomplète ou invalide. Contactez un administrateur.": {
    en: 'The AI configuration is incomplete or invalid. Contact an administrator.',
    es: 'La configuración de la IA está incompleta o no es válida. Póngase en contacto con un administrador.',
    ar: 'إعدادات الذكاء الاصطناعي غير مكتملة أو غير صالحة. تواصل مع أحد المسؤولين.',
  },
  "Le service d'IA n'a pas pu produire de brouillon. Réessayez plus tard.": {
    en: 'The AI service could not produce a draft. Please try again later.',
    es: 'El servicio de IA no pudo generar un borrador. Inténtelo de nuevo más tarde.',
    ar: 'تعذّر على خدمة الذكاء الاصطناعي إنتاج مسودة. يُرجى المحاولة لاحقًا.',
  },
  'Trop de requêtes : limite de {limit} brouillons par minute atteinte. Réessayez dans {retryAfter} s.': {
    en: 'Too many requests: limit of {limit} drafts per minute reached. Try again in {retryAfter} s.',
    es: 'Demasiadas solicitudes: se alcanzó el límite de {limit} borradores por minuto. Inténtelo de nuevo en {retryAfter} s.',
    ar: 'طلبات كثيرة جدًا: تم بلوغ حد {limit} مسودات في الدقيقة. أعد المحاولة بعد {retryAfter} ث.',
  },
  'IA désactivée': {
    en: 'AI disabled',
    es: 'IA desactivada',
    ar: 'الذكاء الاصطناعي معطّل',
  },
  'Brouillon proposé par l’IA : relisez-le et corrigez-le avant de l’insérer. Rien n’est enregistré sans votre action.': {
    en: 'Draft proposed by the AI: review and correct it before inserting it. Nothing is saved without your action.',
    es: 'Borrador propuesto por la IA: revíselo y corríjalo antes de insertarlo. No se guarda nada sin su intervención.',
    ar: 'مسودة مقترحة من الذكاء الاصطناعي: راجعها وصحّحها قبل إدراجها. لا يتم حفظ أي شيء دون إجراء منك.',
  },
  'Document vide': {
    en: 'Blank document',
    es: 'Documento en blanco',
    ar: 'وثيقة فارغة',
  },
  'Document sans structure imposée, à rédiger librement.': {
    en: 'Document with no imposed structure, to be written freely.',
    es: 'Documento sin estructura impuesta, para redactar libremente.',
    ar: 'وثيقة دون بنية مفروضة، تُحرَّر بحرية.',
  },
  'Courrier officiel': {
    en: 'Official letter',
    es: 'Carta oficial',
    ar: 'مراسلة رسمية',
  },
  "Courrier administratif structuré : objet, référence, corps et formules d'usage.": {
    en: 'Structured administrative letter: subject, reference, body and standard closing formulas.',
    es: 'Carta administrativa estructurada: asunto, referencia, cuerpo y fórmulas de cortesía.',
    ar: 'مراسلة إدارية منظّمة: الموضوع والمرجع والنص وعبارات المجاملة المعتادة.',
  },
  'Lettre de réponse': {
    en: 'Reply letter',
    es: 'Carta de respuesta',
    ar: 'رسالة رد',
  },
  'Réponse structurée à un courrier reçu, qui rappelle sa date et son objet.': {
    en: 'Structured reply to a received letter, recalling its date and subject.',
    es: 'Respuesta estructurada a una carta recibida, que recuerda su fecha y su asunto.',
    ar: 'رد منظّم على مراسلة واردة، يذكّر بتاريخها وموضوعها.',
  },
  'Compte rendu de réunion': {
    en: 'Meeting minutes',
    es: 'Acta de reunión',
    ar: 'محضر اجتماع',
  },
  'Compte rendu de réunion : participants, ordre du jour, décisions et actions attribuées.': {
    en: 'Meeting report: participants, agenda, decisions and assigned actions.',
    es: 'Informe de reunión: participantes, orden del día, decisiones y acciones asignadas.',
    ar: 'تقرير اجتماع: المشاركون وجدول الأعمال والقرارات والإجراءات المسندة.',
  },
  'Procès-verbal': {
    en: 'Minutes',
    es: 'Acta',
    ar: 'محضر',
  },
  "Procès-verbal de séance ou d'assemblée : présence, quorum, délibérations et résolutions.": {
    en: 'Minutes of a session or assembly: attendance, quorum, deliberations and resolutions.',
    es: 'Acta de sesión o asamblea: asistencia, quórum, deliberaciones y resoluciones.',
    ar: 'محضر جلسة أو جمعية: الحضور والنصاب والمداولات والقرارات.',
  },
  'Note de service': {
    en: 'Internal memo',
    es: 'Nota de servicio',
    ar: 'مذكرة خدمة',
  },
  'Note interne qui énonce des dispositions applicables à des services ou à des personnes.': {
    en: 'Internal note setting out provisions that apply to departments or individuals.',
    es: 'Nota interna que establece disposiciones aplicables a servicios o personas.',
    ar: 'مذكرة داخلية تحدد أحكامًا تسري على مصالح أو أشخاص.',
  },
  'Rapport de synthèse': {
    en: 'Summary report',
    es: 'Informe de síntesis',
    ar: 'تقرير تلخيصي',
  },
  'Rapport de synthèse en quatre parties : contexte, constats, recommandations et conclusion.': {
    en: 'Four-part summary report: context, findings, recommendations and conclusion.',
    es: 'Informe de síntesis en cuatro partes: contexto, constataciones, recomendaciones y conclusión.',
    ar: 'تقرير تلخيصي من أربعة أجزاء: السياق والملاحظات والتوصيات والخلاصة.',
  },
  Attestation: {
    en: 'Certificate',
    es: 'Certificado',
    ar: 'شهادة',
  },
  'Attestation écrite par une personne qui certifie des faits, avec formule de validité.': {
    en: 'Written statement by a person certifying facts, with a validity clause.',
    es: 'Declaración escrita de una persona que certifica hechos, con fórmula de validez.',
    ar: 'إفادة مكتوبة من شخص يشهد بوقائع، مع صيغة الصلاحية.',
  },

  // --- Tableau de bord Archives et exports ------------------------------------------------------
  'Chiffres clés': {
    en: 'Key figures',
    es: 'Cifras clave',
    ar: 'الأرقام الرئيسية',
  },
  "Documents archivés, en attente d'indexation, lots en cours et taux d'indexation.": {
    en: 'Archived documents, documents awaiting indexing, batches in progress and indexing rate.',
    es: 'Documentos archivados, pendientes de indexación, lotes en curso y tasa de indexación.',
    ar: 'الوثائق المؤرشفة والوثائق في انتظار الفهرسة والدفعات الجارية ومعدل الفهرسة.',
  },
  'Répartition par type': {
    en: 'Breakdown by type',
    es: 'Distribución por tipo',
    ar: 'التوزيع حسب النوع',
  },
  'Composition du fonds par type de document.': {
    en: 'Make-up of the collection by document type.',
    es: 'Composición del fondo por tipo de documento.',
    ar: 'تركيبة الرصيد حسب نوع الوثيقة.',
  },
  'Répartition par dossier': {
    en: 'Breakdown by folder',
    es: 'Distribución por carpeta',
    ar: 'التوزيع حسب المجلد',
  },
  'Documents par dossier de classement.': {
    en: 'Documents by filing folder.',
    es: 'Documentos por carpeta de clasificación.',
    ar: 'الوثائق حسب مجلد التصنيف.',
  },
  'Répartition par plan de classement': {
    en: 'Breakdown by classification plan',
    es: 'Distribución por cuadro de clasificación',
    ar: 'التوزيع حسب خطة التصنيف',
  },
  'Ventilation selon le plan de classement.': {
    en: 'Breakdown according to the classification plan.',
    es: 'Desglose según el cuadro de clasificación.',
    ar: 'التوزيع وفق خطة التصنيف.',
  },
  'Croissance du fonds': {
    en: 'Collection growth',
    es: 'Crecimiento del fondo',
    ar: 'نمو الرصيد',
  },
  'Production de la période et fonds cumulé dans le temps.': {
    en: 'Production for the period and cumulative collection over time.',
    es: 'Producción del período y fondo acumulado a lo largo del tiempo.',
    ar: 'إنتاج الفترة والرصيد التراكمي عبر الزمن.',
  },
  Global: {
    en: 'Global',
    es: 'Global',
    ar: 'عام',
  },
  'Tableau de bord — synthèse': {
    en: 'Dashboard — summary',
    es: 'Panel de control — resumen',
    ar: 'لوحة المتابعة — ملخص',
  },
  Section: {
    en: 'Section',
    es: 'Sección',
    ar: 'القسم',
  },
  Libellé: {
    en: 'Label',
    es: 'Etiqueta',
    ar: 'التسمية',
  },
  Valeur: {
    en: 'Value',
    es: 'Valor',
    ar: 'القيمة',
  },
  Synthèse: {
    en: 'Summary',
    es: 'Resumen',
    ar: 'ملخص',
  },
  'Total archivé (documents)': {
    en: 'Total archived (documents)',
    es: 'Total archivado (documentos)',
    ar: 'إجمالي المؤرشف (وثائق)',
  },
  'Pages numérisées': {
    en: 'Scanned pages',
    es: 'Páginas digitalizadas',
    ar: 'الصفحات الممسوحة ضوئيًا',
  },
  'Volume (octets)': {
    en: 'Volume (bytes)',
    es: 'Volumen (bytes)',
    ar: 'الحجم (بايت)',
  },
  'Documents sur la période': {
    en: 'Documents in the period',
    es: 'Documentos en el período',
    ar: 'وثائق الفترة',
  },
  "Taux d'indexation": {
    en: 'Indexing rate',
    es: 'Tasa de indexación',
    ar: 'معدل الفهرسة',
  },
  "Taux d'échec des lots": {
    en: 'Batch failure rate',
    es: 'Tasa de fallo de los lotes',
    ar: 'معدل فشل الدفعات',
  },
  'Par type': {
    en: 'By type',
    es: 'Por tipo',
    ar: 'حسب النوع',
  },
  'Par dossier': {
    en: 'By folder',
    es: 'Por carpeta',
    ar: 'حسب المجلد',
  },
  Documents: {
    en: 'Documents',
    es: 'Documentos',
    ar: 'الوثائق',
  },
  'Type de document': {
    en: 'Document type',
    es: 'Tipo de documento',
    ar: 'نوع الوثيقة',
  },
  'N° pièce': {
    en: 'Piece no.',
    es: 'N.º de pieza',
    ar: 'رقم القطعة',
  },
  'Date document': {
    en: 'Document date',
    es: 'Fecha del documento',
    ar: 'تاريخ الوثيقة',
  },
  Dossier: {
    en: 'Folder',
    es: 'Carpeta',
    ar: 'مجلد',
  },
  'Plan de classement': {
    en: 'Classification plan',
    es: 'Cuadro de clasificación',
    ar: 'خطة التصنيف',
  },
  Localisation: {
    en: 'Location',
    es: 'Ubicación',
    ar: 'الموقع',
  },
} satisfies Messages;

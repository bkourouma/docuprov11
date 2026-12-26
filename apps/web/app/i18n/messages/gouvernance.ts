import type { Messages } from '../types';

/**
 * Traductions de la zone « gouvernance » (lot 5).
 * Les entrées marquées « déjà ailleurs » reprennent à l'identique la traduction
 * d'une autre zone (test de cohérence : même clé, même traduction).
 */
export default {
  // --- Messages d'erreur (gouvernance-api.ts) ---------------------------------------------------
  'Votre niveau d’accès ne vous permet pas de relire cette proposition.': {
    en: 'Your access level does not allow you to review this proposal.',
    es: 'Su nivel de acceso no le permite revisar esta propuesta.',
    ar: 'مستوى صلاحيتك لا يسمح لك بمراجعة هذا الاقتراح.',
  },
  'Vous n’avez pas accès à la gouvernance.': {
    en: 'You do not have access to governance.',
    es: 'No tiene acceso a la gobernanza.',
    ar: 'ليس لديك صلاحية الوصول إلى الحوكمة.',
  },
  'Ce document est introuvable, n’est pas archivé ou ne vous est pas accessible.': {
    en: 'This document cannot be found, is not archived or is not accessible to you.',
    es: 'Este documento no existe, no está archivado o no tiene acceso a él.',
    ar: 'هذه الوثيقة غير موجودة أو غير مؤرشفة أو لا يمكنك الوصول إليها.',
  },
  'Cette proposition n’existe plus ou n’est plus accessible.': {
    en: 'This proposal no longer exists or is no longer accessible.',
    es: 'Esta propuesta ya no existe o ya no está accesible.',
    ar: 'هذا الاقتراح لم يعد موجودًا أو لم يعد متاحًا.',
  },
  'Cette proposition a déjà été traitée ou n’est plus à jour. La liste a été actualisée.': {
    en: 'This proposal has already been processed or is out of date. The list has been refreshed.',
    es: 'Esta propuesta ya se ha tratado o ya no está actualizada. Se ha actualizado la lista.',
    ar: 'تمت معالجة هذا الاقتراح بالفعل أو لم يعد محدّثًا. تم تحديث القائمة.',
  },
  'Cette décision abaisse la confidentialité : une confirmation explicite est nécessaire.': {
    en: 'This decision lowers confidentiality: explicit confirmation is required.',
    es: 'Esta decisión reduce la confidencialidad: es necesaria una confirmación explícita.',
    ar: 'هذا القرار يخفض مستوى السرية: يلزم تأكيد صريح.',
  },
  'Les documents choisis ne sont pas valides. Vérifiez la sélection et réessayez.': {
    en: 'The selected documents are not valid. Check the selection and try again.',
    es: 'Los documentos seleccionados no son válidos. Revise la selección e inténtelo de nuevo.',
    ar: 'الوثائق المحددة غير صالحة. تحقق من التحديد وأعد المحاولة.',
  },
  'La demande n’a pas pu être traitée. Réessayez.': {
    en: 'The request could not be processed. Try again.',
    es: 'No se ha podido procesar la solicitud. Inténtelo de nuevo.',
    ar: 'تعذرت معالجة الطلب. أعد المحاولة.',
  },
  'Le service est momentanément indisponible. Réessayez dans un instant.': { en: 'The service is temporarily unavailable. Try again in a moment.', es: 'El servicio no está disponible temporalmente. Inténtelo de nuevo en un momento.', ar: 'الخدمة غير متاحة مؤقتًا. أعد المحاولة بعد قليل.' },
  'La décision n’a pas pu être enregistrée. Réessayez dans un instant.': {
    en: 'The decision could not be saved. Try again in a moment.',
    es: 'No se ha podido registrar la decisión. Inténtelo de nuevo en un momento.',
    ar: 'تعذر حفظ القرار. أعد المحاولة بعد قليل.',
  },
  // déjà ailleurs (recherche-ia)
  'Une erreur est survenue. Réessayez dans un instant.': { en: 'An error occurred. Try again in a moment.', es: 'Se ha producido un error. Inténtelo de nuevo en un momento.', ar: 'حدث خطأ. أعد المحاولة بعد قليل.' },

  // --- Textes de gouvernance-text.ts ------------------------------------------------------------
  'Au plus {max} documents à la fois.': {
    en: 'At most {max} documents at a time.',
    es: 'Como máximo {max} documentos a la vez.',
    ar: 'بحد أقصى {max} وثيقة في المرة الواحدة.',
  },
  '{queued}.': { en: '{queued}.', es: '{queued}.', ar: '{queued}.' },
  '{queued}, {ignored}.': { en: '{queued}, {ignored}.', es: '{queued}, {ignored}.', ar: '{queued}، {ignored}.' },
  '{count} documents mis en file': {
    en: { one: '{count} document queued', other: '{count} documents queued' },
    es: { one: '{count} documento puesto en cola', other: '{count} documentos puestos en cola' },
    ar: {
      one: 'وثيقة واحدة في قائمة الانتظار',
      two: 'وثيقتان في قائمة الانتظار',
      few: '{count} وثائق في قائمة الانتظار',
      many: '{count} وثيقة في قائمة الانتظار',
      other: '{count} وثيقة في قائمة الانتظار',
    },
  },
  '{count} documents ignorés': {
    en: { one: '{count} document ignored', other: '{count} documents ignored' },
    es: { one: '{count} documento ignorado', other: '{count} documentos ignorados' },
    ar: {
      one: 'تم تجاهل وثيقة واحدة',
      two: 'تم تجاهل وثيقتين',
      few: 'تم تجاهل {count} وثائق',
      many: 'تم تجاهل {count} وثيقة',
      other: 'تم تجاهل {count} وثيقة',
    },
  },

  // --- Page (page.tsx) --------------------------------------------------------------------------
  // déjà ailleurs (admin)
  Toutes: { en: 'All', es: 'Todas', ar: 'الكل' },
  '50 % et plus': { en: '50% and above', es: '50 % o más', ar: '50% فأكثر' },
  '70 % et plus': { en: '70% and above', es: '70 % o más', ar: '70% فأكثر' },
  '90 % et plus': { en: '90% and above', es: '90 % o más', ar: '90% فأكثر' },
  'Groupe de doublons (original n° {id})': {
    en: 'Duplicate group (original no. {id})',
    es: 'Grupo de duplicados (original n.º {id})',
    ar: 'مجموعة النسخ المكررة (الأصل رقم {id})',
  },
  'Groupe de doublons': { en: 'Duplicate group', es: 'Grupo de duplicados', ar: 'مجموعة النسخ المكررة' },
  'Proposition rejetée pour {name}. Le document n’est pas modifié.': {
    en: 'Proposal rejected for {name}. The document is not modified.',
    es: 'Propuesta rechazada para {name}. El documento no se modifica.',
    ar: 'تم رفض الاقتراح بشأن {name}. لم يتم تعديل الوثيقة.',
  },
  'Niveau de confidentialité appliqué à {name}.': {
    en: 'Confidentiality level applied to {name}.',
    es: 'Nivel de confidencialidad aplicado a {name}.',
    ar: 'تم تطبيق مستوى السرية على {name}.',
  },
  'Prise d’acte enregistrée pour {name}.': {
    en: 'Acknowledgement recorded for {name}.',
    es: 'Toma de conocimiento registrada para {name}.',
    ar: 'تم تسجيل الإحاطة علمًا بشأن {name}.',
  },
  'Doublon {name} archivé. Archivage logique : le document n’est pas supprimé.': {
    en: 'Duplicate {name} archived. Logical archiving: the document is not deleted.',
    es: 'Duplicado {name} archivado. Archivado lógico: el documento no se elimina.',
    ar: 'تمت أرشفة النسخة المكررة {name}. أرشفة منطقية: لا يتم حذف الوثيقة.',
  },
  'La décision n’a pas pu être enregistrée.': {
    en: 'The decision could not be saved.',
    es: 'No se ha podido registrar la decisión.',
    ar: 'تعذر حفظ القرار.',
  },
  'Rejeter cette proposition ?': {
    en: 'Reject this proposal?',
    es: '¿Rechazar esta propuesta?',
    ar: 'هل تريد رفض هذا الاقتراح؟',
  },
  'Le document « {name} » n’est pas modifié. Une proposition rejetée ne peut pas être rétablie depuis cet écran.': {
    en: 'The document “{name}” is not modified. A rejected proposal cannot be restored from this screen.',
    es: 'El documento «{name}» no se modifica. Una propuesta rechazada no se puede restablecer desde esta pantalla.',
    ar: 'لن يتم تعديل الوثيقة «{name}». لا يمكن استعادة اقتراح مرفوض من هذه الشاشة.',
  },
  Rejeter: { en: 'Reject', es: 'Rechazar', ar: 'رفض' },
  Actualiser: { en: 'Refresh', es: 'Actualizar', ar: 'تحديث' },
  'Analyser un document': { en: 'Analyze a document', es: 'Analizar un documento', ar: 'تحليل وثيقة' },
  Gouvernance: { en: 'Governance', es: 'Gobernanza', ar: 'الحوكمة' },
  'IA désactivée : seules les détections par règles sont actives.': {
    en: 'AI disabled: only rule-based detections are active.',
    es: 'IA desactivada: solo están activas las detecciones por reglas.',
    ar: 'الذكاء الاصطناعي معطّل: الكشف المعتمد على القواعد فقط هو النشط.',
  },
  Précisions: { en: 'Details', es: 'Más información', ar: 'تفاصيل' },
  'Les noms de personnes ne sont repérés que par un modèle installé sur place.': {
    en: 'Personal names are only detected by a model installed on site.',
    es: 'Los nombres de personas solo los detecta un modelo instalado en el propio sitio.',
    ar: 'لا يتم رصد أسماء الأشخاص إلا بواسطة نموذج مثبّت محليًا.',
  },
  'Les noms de personnes ne sont repérés que par un modèle installé sur place (modèle local). Si l’IA est utilisée en ligne (mode cloud), cette détection est désactivée : aucun nom n’est envoyé hors de l’installation. Les motifs (e-mail, téléphone, IBAN, etc.) restent détectés par des règles.':
    {
      en: 'Personal names are only detected by a model installed on site (local model). If AI is used online (cloud mode), this detection is disabled: no name is sent outside the installation. Patterns (email, phone, IBAN, etc.) are still detected by rules.',
      es: 'Los nombres de personas solo los detecta un modelo instalado en el propio sitio (modelo local). Si la IA se utiliza en línea (modo nube), esta detección se desactiva: ningún nombre sale de la instalación. Los patrones (correo electrónico, teléfono, IBAN, etc.) se siguen detectando mediante reglas.',
      ar: 'لا يتم رصد أسماء الأشخاص إلا بواسطة نموذج مثبّت محليًا (نموذج محلي). وإذا استُخدم الذكاء الاصطناعي عبر الإنترنت (وضع السحابة) فإن هذا الكشف يتوقف: لا يُرسل أي اسم خارج المنشأة. أما الأنماط (البريد الإلكتروني والهاتف وIBAN وغيرها) فيستمر كشفها بالقواعد.',
    },
  Propositions: { en: 'Proposals', es: 'Propuestas', ar: 'الاقتراحات' },
  'Ces propositions viennent de règles et, si elle est active, de l’IA. Vous décidez de chacune : aucun document n’est jamais supprimé automatiquement.':
    {
      en: 'These proposals come from rules and, if enabled, from AI. You decide on each one: no document is ever deleted automatically.',
      es: 'Estas propuestas provienen de reglas y, si está activa, de la IA. Usted decide sobre cada una: ningún documento se elimina nunca automáticamente.',
      ar: 'تأتي هذه الاقتراحات من القواعد، ومن الذكاء الاصطناعي إن كان مفعّلًا. أنت من يقرر بشأن كل منها: لا تُحذف أي وثيقة تلقائيًا أبدًا.',
    },
  'Filtres de la liste': { en: 'List filters', es: 'Filtros de la lista', ar: 'عوامل تصفية القائمة' },
  Nature: { en: 'Nature', es: 'Naturaleza', ar: 'الطبيعة' },
  'Toutes les natures': { en: 'All types', es: 'Todas las naturalezas', ar: 'جميع الأنواع' },
  // déjà ailleurs (connecteurs)
  Statut: { en: 'Status', es: 'Estado', ar: 'الحالة' },
  'Tous les statuts': { en: 'All statuses', es: 'Todos los estados', ar: 'كل الحالات' },
  'Confiance minimale': { en: 'Minimum confidence', es: 'Confianza mínima', ar: 'الحد الأدنى للثقة' },
  'Retirer le filtre de groupe': { en: 'Remove the group filter', es: 'Quitar el filtro de grupo', ar: 'إزالة عامل تصفية المجموعة' },
  'Réinitialiser les filtres': { en: 'Reset filters', es: 'Restablecer filtros', ar: 'إعادة تعيين عوامل التصفية' },
  'Aucune proposition ne correspond à ces filtres.': {
    en: 'No proposal matches these filters.',
    es: 'Ninguna propuesta coincide con estos filtros.',
    ar: 'لا يوجد اقتراح يطابق عوامل التصفية هذه.',
  },
  'Aucune proposition en attente. Lancez une analyse pour en générer.': {
    en: 'No pending proposals. Run an analysis to generate some.',
    es: 'No hay propuestas pendientes. Inicie un análisis para generarlas.',
    ar: 'لا توجد اقتراحات قيد الانتظار. ابدأ تحليلًا لإنشاء اقتراحات.',
  },
  '{count} propositions': {
    en: { one: '{count} proposal', other: '{count} proposals' },
    es: { one: '{count} propuesta', other: '{count} propuestas' },
    ar: {
      one: 'اقتراح واحد',
      two: 'اقتراحان',
      few: '{count} اقتراحات',
      many: '{count} اقتراحًا',
      other: '{count} اقتراح',
    },
  },

  // --- Fenêtre d'analyse (AnalyzeModal.tsx) -----------------------------------------------------
  'Choisissez au moins un document.': {
    en: 'Choose at least one document.',
    es: 'Elija al menos un documento.',
    ar: 'اختر وثيقة واحدة على الأقل.',
  },
  // déjà ailleurs (admin)
  Fermer: { en: 'Close', es: 'Cerrar', ar: 'إغلاق' },
  'Analyser tout le fonds ?': {
    en: 'Analyze the entire collection?',
    es: '¿Analizar todo el fondo?',
    ar: 'هل تريد تحليل الرصيد بأكمله؟',
  },
  'Tous les documents archivés seront mis en file d’analyse. Cela peut prendre du temps.': {
    en: 'All archived documents will be queued for analysis. This may take some time.',
    es: 'Todos los documentos archivados se pondrán en la cola de análisis. Esto puede tardar.',
    ar: 'ستُضاف جميع الوثائق المؤرشفة إلى قائمة انتظار التحليل. قد يستغرق ذلك بعض الوقت.',
  },
  'Lancer l’analyse': { en: 'Start analysis', es: 'Iniciar el análisis', ar: 'بدء التحليل' },
  // déjà ailleurs (admin)
  Annuler: { en: 'Cancel', es: 'Cancelar', ar: 'إلغاء' },
  'Analyser tout le fonds': { en: 'Analyze the entire collection', es: 'Analizar todo el fondo', ar: 'تحليل الرصيد بأكمله' },
  'Documents à analyser': { en: 'Documents to analyze', es: 'Documentos que analizar', ar: 'الوثائق المراد تحليلها' },
  '{selected} ({max} au plus).': {
    en: '{selected} ({max} at most).',
    es: '{selected} ({max} como máximo).',
    ar: '{selected} ({max} كحد أقصى).',
  },
  'Cherchez un document par son titre, ou tapez son numéro, puis choisissez-en un ou plusieurs ({max} au plus).': {
    en: 'Search for a document by title, or type its number, then choose one or more ({max} at most).',
    es: 'Busque un documento por su título o escriba su número y elija uno o varios ({max} como máximo).',
    ar: 'ابحث عن وثيقة بعنوانها أو اكتب رقمها، ثم اختر وثيقة أو أكثر ({max} كحد أقصى).',
  },
  'L’analyse s’exécute en arrière-plan : les propositions apparaîtront dans la liste dans quelques instants.': {
    en: 'The analysis runs in the background: proposals will appear in the list in a few moments.',
    es: 'El análisis se ejecuta en segundo plano: las propuestas aparecerán en la lista en unos instantes.',
    ar: 'يعمل التحليل في الخلفية: ستظهر الاقتراحات في القائمة بعد لحظات.',
  },
  '{count} documents choisis': {
    en: { one: '{count} document selected', other: '{count} documents selected' },
    es: { one: '{count} documento seleccionado', other: '{count} documentos seleccionados' },
    ar: {
      one: 'وثيقة واحدة محددة',
      two: 'وثيقتان محددتان',
      few: '{count} وثائق محددة',
      many: '{count} وثيقة محددة',
      other: '{count} وثيقة محددة',
    },
  },

  // --- Comparaison de doublons (DuplicateComparison.tsx) ----------------------------------------
  // déjà ailleurs (admin)
  Libellé: { en: 'Label', es: 'Etiqueta', ar: 'التسمية' },
  Cote: { en: 'Reference', es: 'Signatura', ar: 'الرمز' },
  'Type de document': { en: 'Document type', es: 'Tipo de documento', ar: 'نوع الوثيقة' },
  // déjà ailleurs (search)
  'Date du document': { en: 'Document date', es: 'Fecha del documento', ar: 'تاريخ الوثيقة' },
  // déjà ailleurs (admin)
  Confidentialité: { en: 'Confidentiality', es: 'Confidencialidad', ar: 'السرية' },
  // déjà ailleurs (connecteurs)
  'Créé le': { en: 'Created on', es: 'Creado el', ar: 'تاريخ الإنشاء' },
  'Nombre de fichiers': { en: 'Number of files', es: 'Número de archivos', ar: 'عدد الملفات' },
  Pages: { en: 'Pages', es: 'Páginas', ar: 'الصفحات' },
  Taille: { en: 'Size', es: 'Tamaño', ar: 'الحجم' },
  'Extrait de la synthèse': { en: 'Summary excerpt', es: 'Extracto del resumen', ar: 'مقتطف من الملخص' },
  'Document figé': { en: 'Frozen document', es: 'Documento congelado', ar: 'وثيقة مجمّدة' },
  différent: { en: 'different', es: 'diferente', ar: 'مختلف' },
  Original: { en: 'Original', es: 'Original', ar: 'الأصل' },
  'Doublon proposé': { en: 'Proposed duplicate', es: 'Duplicado propuesto', ar: 'النسخة المكررة المقترحة' },

  // --- Accès refusé (ForbiddenState.tsx) --------------------------------------------------------
  'Accès refusé. Votre rôle ne donne pas accès à la gouvernance des documents. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not give access to document governance. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no da acceso a la gobernanza de documentos. Solicite el acceso a un administrador.',
      ar: 'تم رفض الوصول. دورك لا يمنح صلاحية الوصول إلى حوكمة الوثائق. اطلب الصلاحية من مسؤول.',
    },

  // --- Libellés (labels.tsx) --------------------------------------------------------------------
  'Adresses e-mail détectées': { en: 'Email addresses detected', es: 'Direcciones de correo electrónico detectadas', ar: 'تم رصد عناوين بريد إلكتروني' },
  'Numéros de téléphone détectés': { en: 'Phone numbers detected', es: 'Números de teléfono detectados', ar: 'تم رصد أرقام هواتف' },
  'IBAN détectés': { en: 'IBANs detected', es: 'IBAN detectados', ar: 'تم رصد أرقام IBAN' },
  'Numéros de carte bancaire détectés': {
    en: 'Bank card numbers detected',
    es: 'Números de tarjeta bancaria detectados',
    ar: 'تم رصد أرقام بطاقات مصرفية',
  },
  'Numéros de sécurité sociale détectés': {
    en: 'Social security numbers detected',
    es: 'Números de seguridad social detectados',
    ar: 'تم رصد أرقام الضمان الاجتماعي',
  },
  'Pièces d’identité détectées': { en: 'Identity documents detected', es: 'Documentos de identidad detectados', ar: 'تم رصد وثائق هوية' },
  'Noms de personnes détectés par le modèle': {
    en: 'Personal names detected by the model',
    es: 'Nombres de personas detectados por el modelo',
    ar: 'تم رصد أسماء أشخاص بواسطة النموذج',
  },
  'Vocabulaire lié à la santé': { en: 'Health-related vocabulary', es: 'Vocabulario relacionado con la salud', ar: 'مفردات متعلقة بالصحة' },
  'Vocabulaire lié aux ressources humaines': {
    en: 'Human resources vocabulary',
    es: 'Vocabulario relacionado con los recursos humanos',
    ar: 'مفردات متعلقة بالموارد البشرية',
  },
  'Vocabulaire juridique ou contentieux': {
    en: 'Legal or litigation vocabulary',
    es: 'Vocabulario jurídico o contencioso',
    ar: 'مفردات قانونية أو متعلقة بالنزاعات',
  },
  'Vocabulaire financier sensible': { en: 'Sensitive financial vocabulary', es: 'Vocabulario financiero sensible', ar: 'مفردات مالية حساسة' },
  'Mentions de confidentialité ou de secret': {
    en: 'Confidentiality or secrecy mentions',
    es: 'Menciones de confidencialidad o secreto',
    ar: 'إشارات إلى السرية أو الكتمان',
  },
  'Avis du modèle : sensibilité modérée': {
    en: 'Model opinion: moderate sensitivity',
    es: 'Opinión del modelo: sensibilidad moderada',
    ar: 'رأي النموذج: حساسية متوسطة',
  },
  'Avis du modèle : sensibilité élevée': {
    en: 'Model opinion: high sensitivity',
    es: 'Opinión del modelo: sensibilidad alta',
    ar: 'رأي النموذج: حساسية عالية',
  },
  'empreinte du fichier identique': { en: 'identical file fingerprint', es: 'huella del archivo idéntica', ar: 'بصمة الملف متطابقة' },
  'empreinte de la source identique': { en: 'identical source fingerprint', es: 'huella de la fuente idéntica', ar: 'بصمة المصدر متطابقة' },
  'similarité sémantique': { en: 'semantic similarity', es: 'similitud semántica', ar: 'تشابه دلالي' },
  'titre et métadonnées proches': { en: 'similar title and metadata', es: 'título y metadatos similares', ar: 'عنوان وبيانات وصفية متقاربة' },
  'Document n° {id}': { en: 'Document no. {id}', es: 'Documento n.º {id}', ar: 'الوثيقة رقم {id}' },
  'Document inconnu': { en: 'Unknown document', es: 'Documento desconocido', ar: 'وثيقة غير معروفة' },
  'Archiver le doublon': { en: 'Archive the duplicate', es: 'Archivar el duplicado', ar: 'أرشفة النسخة المكررة' },
  'Archiver ce doublon ?': { en: 'Archive this duplicate?', es: '¿Archivar este duplicado?', ar: 'هل تريد أرشفة هذه النسخة المكررة؟' },
  'Archivage logique : le document n’est pas supprimé.': {
    en: 'Logical archiving: the document is not deleted.',
    es: 'Archivado lógico: el documento no se elimina.',
    ar: 'أرشفة منطقية: لا يتم حذف الوثيقة.',
  },
  'Appliquer le niveau': { en: 'Apply the level', es: 'Aplicar el nivel', ar: 'تطبيق المستوى' },
  'Appliquer le niveau de confidentialité proposé ?': {
    en: 'Apply the proposed confidentiality level?',
    es: '¿Aplicar el nivel de confidencialidad propuesto?',
    ar: 'هل تريد تطبيق مستوى السرية المقترح؟',
  },
  'Prendre acte': { en: 'Acknowledge', es: 'Tomar conocimiento', ar: 'الإحاطة علمًا' },
  'Prendre acte de cette détection ?': {
    en: 'Acknowledge this detection?',
    es: '¿Tomar conocimiento de esta detección?',
    ar: 'هل تريد الإحاطة علمًا بهذا الرصد؟',
  },
  'Aucune modification n’est faite sur le document.': {
    en: 'No change is made to the document.',
    es: 'No se realiza ninguna modificación en el documento.',
    ar: 'لا يتم إجراء أي تعديل على الوثيقة.',
  },
  Élévation: { en: 'Raise', es: 'Elevación', ar: 'رفع' },
  Abaissement: { en: 'Lowering', es: 'Reducción', ar: 'خفض' },
  'Copie de « {name} »': { en: 'Copy of “{name}”', es: 'Copia de «{name}»', ar: 'نسخة من «{name}»' },
  '{method} · similarité {similarity}': {
    en: '{method} · similarity {similarity}',
    es: '{method} · similitud {similarity}',
    ar: '{method} · التشابه {similarity}',
  },
  '{current} → {proposed}': { en: '{current} → {proposed}', es: '{current} → {proposed}', ar: '{current} ← {proposed}' },
  // déjà ailleurs (admin)
  'Aucun niveau': { en: 'No levels', es: 'Ningún nivel', ar: 'لا توجد مستويات' },
  'Niveau proposé': { en: 'Proposed level', es: 'Nivel propuesto', ar: 'المستوى المقترح' },

  // --- Confirmation d'abaissement (LoweringConfirmModal.tsx) ------------------------------------
  'Confirmer l’abaissement de la confidentialité': {
    en: 'Confirm lowering of confidentiality',
    es: 'Confirmar la reducción de la confidencialidad',
    ar: 'تأكيد خفض مستوى السرية',
  },
  'Appliquer l’abaissement': { en: 'Apply the lowering', es: 'Aplicar la reducción', ar: 'تطبيق الخفض' },
  'Abaissement de la confidentialité': { en: 'Lowering of confidentiality', es: 'Reducción de la confidencialidad', ar: 'خفض مستوى السرية' },
  'Le document « {name} » passerait de « {current} » à « {proposed} ». Il serait accessible à davantage de personnes.': {
    en: 'The document “{name}” would change from “{current}” to “{proposed}”. It would be accessible to more people.',
    es: 'El documento «{name}» pasaría de «{current}» a «{proposed}». Sería accesible para más personas.',
    ar: 'ستنتقل الوثيقة «{name}» من «{current}» إلى «{proposed}». وستصبح متاحة لعدد أكبر من الأشخاص.',
  },
  'aucun niveau': { en: 'no level', es: 'ningún nivel', ar: 'لا يوجد مستوى' },
  'niveau proposé': { en: 'proposed level', es: 'nivel propuesto', ar: 'المستوى المقترح' },
  'Je confirme l’abaissement': { en: 'I confirm the lowering', es: 'Confirmo la reducción', ar: 'أؤكد الخفض' },

  // --- Données personnelles (PiiFindings.tsx) ---------------------------------------------------
  'Familles de données personnelles trouvées': {
    en: 'Personal data families found',
    es: 'Categorías de datos personales encontradas',
    ar: 'فئات البيانات الشخصية التي تم العثور عليها',
  },
  '· {occurrences} · confiance {confidence}': {
    en: '· {occurrences} · confidence {confidence}',
    es: '· {occurrences} · confianza {confidence}',
    ar: '· {occurrences} · الثقة {confidence}',
  },
  '{count} occurrences': {
    en: { one: '{count} occurrence', other: '{count} occurrences' },
    es: { one: '{count} aparición', other: '{count} apariciones' },
    ar: {
      one: 'ظهور واحد',
      two: 'ظهوران',
      few: '{count} مرات ظهور',
      many: '{count} مرة ظهور',
      other: '{count} مرة ظهور',
    },
  },

  // --- Détail d'une proposition (ProposalDrawer.tsx) --------------------------------------------
  // déjà ailleurs (connecteurs)
  Détail: { en: 'Details', es: 'Detalle', ar: 'التفاصيل' },
  // déjà ailleurs (documents)
  'Ouvrir le document': { en: 'Open the document', es: 'Abrir el documento', ar: 'فتح الوثيقة' },
  Confiance: { en: 'Confidence', es: 'Confianza', ar: 'الثقة' },
  'Analyse produite par': { en: 'Analysis produced by', es: 'Análisis producido por', ar: 'التحليل أنتجه' },
  'Modèle d’analyse, puis fournisseur, tels qu’enregistrés avec la proposition.': {
    en: 'Analysis model, then provider, as recorded with the proposal.',
    es: 'Modelo de análisis y, a continuación, proveedor, tal como se registraron con la propuesta.',
    ar: 'نموذج التحليل ثم المزوّد، كما تم تسجيلهما مع الاقتراح.',
  },
  '{model} (fournisseur : {provider})': {
    en: '{model} (provider: {provider})',
    es: '{model} (proveedor: {provider})',
    ar: '{model} (المزوّد: {provider})',
  },
  Détection: { en: 'Detection', es: 'Detección', ar: 'الرصد' },
  'Règles + IA': { en: 'Rules + AI', es: 'Reglas + IA', ar: 'القواعد + الذكاء الاصطناعي' },
  Règles: { en: 'Rules', es: 'Reglas', ar: 'القواعد' },
  'Proposée le': { en: 'Proposed on', es: 'Propuesta el', ar: 'تاريخ الاقتراح' },
  'Traitée le': { en: 'Processed on', es: 'Tratada el', ar: 'تاريخ المعالجة' },
  Extrait: { en: 'Excerpt', es: 'Extracto', ar: 'مقتطف' },
  'Extrait du texte analysé': { en: 'Excerpt of the analyzed text', es: 'Extracto del texto analizado', ar: 'مقتطف من النص المحلَّل' },
  'Valeurs personnelles masquées.': { en: 'Personal values masked.', es: 'Valores personales ocultados.', ar: 'تم إخفاء القيم الشخصية.' },
  'Données personnelles trouvées': { en: 'Personal data found', es: 'Datos personales encontrados', ar: 'البيانات الشخصية التي تم العثور عليها' },
  // déjà ailleurs (documents)
  'Niveau de confidentialité': { en: 'Confidentiality level', es: 'Nivel de confidencialidad', ar: 'مستوى السرية' },
  Raisons: { en: 'Reasons', es: 'Motivos', ar: 'الأسباب' },
  'Aucune raison détaillée.': { en: 'No detailed reason.', es: 'Ningún motivo detallado.', ar: 'لا يوجد سبب مفصّل.' },
  Comparaison: { en: 'Comparison', es: 'Comparación', ar: 'المقارنة' },
  // déjà ailleurs (recherche-ia)
  Réessayer: { en: 'Retry', es: 'Reintentar', ar: 'إعادة المحاولة' },
  'La comparaison n’est pas disponible pour cette proposition.': {
    en: 'The comparison is not available for this proposal.',
    es: 'La comparación no está disponible para esta propuesta.',
    ar: 'المقارنة غير متاحة لهذا الاقتراح.',
  },

  // --- Tableau (ProposalsTable.tsx, ReviewActions.tsx) ------------------------------------------
  // déjà ailleurs (documents)
  Document: { en: 'Document', es: 'Documento', ar: 'وثيقة' },
  'Voir le groupe': { en: 'View the group', es: 'Ver el grupo', ar: 'عرض المجموعة' },
  // déjà ailleurs (connecteurs)
  Actions: { en: 'Actions', es: 'Acciones', ar: 'الإجراءات' },
  // déjà ailleurs (admin)
  Date: { en: 'Date', es: 'Fecha', ar: 'التاريخ' },
  'document n° {id}': { en: 'document no. {id}', es: 'documento n.º {id}', ar: 'الوثيقة رقم {id}' },
  '{action} ({name})': { en: '{action} ({name})', es: '{action} ({name})', ar: '{action} ({name})' },
  Confirmer: { en: 'Confirm', es: 'Confirmar', ar: 'تأكيد' },
  'Rejeter la proposition ({name})': {
    en: 'Reject the proposal ({name})',
    es: 'Rechazar la propuesta ({name})',
    ar: 'رفض الاقتراح ({name})',
  },

  // --- Synthèse (SummaryCards.tsx) --------------------------------------------------------------
  'La synthèse n’a pas pu être chargée.': {
    en: 'The summary could not be loaded.',
    es: 'No se ha podido cargar el resumen.',
    ar: 'تعذر تحميل الملخص.',
  },
  'Groupes de doublons ouverts': { en: 'Open duplicate groups', es: 'Grupos de duplicados abiertos', ar: 'مجموعات النسخ المكررة المفتوحة' },
  'Synthèse des propositions': { en: 'Proposals summary', es: 'Resumen de las propuestas', ar: 'ملخص الاقتراحات' },
  '{label} : {pending} en attente, {validated}, {rejected}. {state}': {
    en: '{label}: {pending} pending, {validated}, {rejected}. {state}',
    es: '{label}: {pending} pendientes, {validated}, {rejected}. {state}',
    ar: '{label}: {pending} قيد الانتظار، {validated}، {rejected}. {state}',
  },
  'Filtre actif, activer pour le retirer.': {
    en: 'Filter active, activate to remove it.',
    es: 'Filtro activo, active para quitarlo.',
    ar: 'عامل التصفية مفعّل، فعّله لإزالته.',
  },
  'Activer pour filtrer la liste.': {
    en: 'Activate to filter the list.',
    es: 'Active para filtrar la lista.',
    ar: 'فعّله لتصفية القائمة.',
  },
  'en attente': { en: 'pending', es: 'pendientes', ar: 'قيد الانتظار' },
  'Filtre actif': { en: 'Filter active', es: 'Filtro activo', ar: 'عامل التصفية مفعّل' },
  'Groupes de doublons ouverts : {count}': {
    en: 'Open duplicate groups: {count}',
    es: 'Grupos de duplicados abiertos: {count}',
    ar: 'مجموعات النسخ المكررة المفتوحة: {count}',
  },
  'Un original et ses copies proposées': {
    en: 'An original and its proposed copies',
    es: 'Un original y sus copias propuestas',
    ar: 'أصل ونسخه المقترحة',
  },
  '{count} validées': {
    en: { one: '{count} validated', other: '{count} validated' },
    es: { one: '{count} validada', other: '{count} validadas' },
    ar: {
      one: 'معتمد واحد',
      two: 'معتمدان',
      few: '{count} معتمدة',
      many: '{count} معتمدًا',
      other: '{count} معتمد',
    },
  },
  '{count} rejetées': {
    en: { one: '{count} rejected', other: '{count} rejected' },
    es: { one: '{count} rechazada', other: '{count} rechazadas' },
    ar: {
      one: 'مرفوض واحد',
      two: 'مرفوضان',
      few: '{count} مرفوضة',
      many: '{count} مرفوضًا',
      other: '{count} مرفوض',
    },
  },
  groupes: {
    en: { one: 'group', other: 'groups' },
    es: { one: 'grupo', other: 'grupos' },
    ar: { one: 'مجموعة', two: 'مجموعتان', few: 'مجموعات', many: 'مجموعة', other: 'مجموعة' },
  },

  // --- Libellés du contrat @archivage/types (natures, statuts, familles de données) -------------
  'Doublon exact': { en: 'Exact duplicate', es: 'Duplicado exacto', ar: 'نسخة مكررة مطابقة' },
  'Quasi-doublon': { en: 'Near-duplicate', es: 'Casi duplicado', ar: 'نسخة شبه مكررة' },
  'Données personnelles': { en: 'Personal data', es: 'Datos personales', ar: 'البيانات الشخصية' },
  Sensibilité: { en: 'Sensitivity', es: 'Sensibilidad', ar: 'الحساسية' },
  Proposée: { en: 'Proposed', es: 'Propuesta', ar: 'مقترح' },
  Validée: { en: 'Validated', es: 'Validada', ar: 'معتمد' },
  Rejetée: { en: 'Rejected', es: 'Rechazada', ar: 'مرفوضة' },
  'Adresses e-mail': { en: 'Email addresses', es: 'Direcciones de correo electrónico', ar: 'عناوين البريد الإلكتروني' },
  'Numéros de téléphone': { en: 'Phone numbers', es: 'Números de teléfono', ar: 'أرقام الهواتف' },
  IBAN: { en: 'IBAN', es: 'IBAN', ar: 'IBAN' },
  'Cartes bancaires': { en: 'Bank cards', es: 'Tarjetas bancarias', ar: 'البطاقات المصرفية' },
  'Numéros de sécurité sociale': { en: 'Social security numbers', es: 'Números de seguridad social', ar: 'أرقام الضمان الاجتماعي' },
  'Pièces d’identité': { en: 'Identity documents', es: 'Documentos de identidad', ar: 'وثائق الهوية' },
  'Noms de personnes': { en: 'Personal names', es: 'Nombres de personas', ar: 'أسماء الأشخاص' },
} satisfies Messages;

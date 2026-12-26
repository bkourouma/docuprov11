import type { Messages } from '../types';

/** Zone « courriers » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  // ---- Courriers ------------------------------------------------------------------------------
  'Courrier introuvable': {
    en: 'Mail item not found',
    es: 'Correspondencia no encontrada',
    ar: 'المراسلة غير موجودة',
  },
  "Aucun acteur effectif : impossible de déterminer l'émetteur": {
    en: 'No effective actor: unable to determine the sender',
    es: 'Ningún actor efectivo: no se puede determinar el emisor',
    ar: 'لا يوجد فاعل فعلي: تعذّر تحديد المُرسِل',
  },
  'Aucun document de décharge fourni': {
    en: 'No discharge document provided',
    es: 'No se ha proporcionado ningún documento de descargo',
    ar: 'لم تُقدَّم وثيقة إبراء',
  },
  'Rôle destinataire introuvable ou inactif': {
    en: 'Recipient role not found or inactive',
    es: 'Rol destinatario no encontrado o inactivo',
    ar: 'دور المستلم غير موجود أو غير نشط',
  },
  'Fournissez le document de décharge (documentId ou scannedDocumentId)': {
    en: 'Provide the discharge document (documentId or scannedDocumentId)',
    es: 'Proporcione el documento de descargo (documentId o scannedDocumentId)',
    ar: 'قدِّم وثيقة الإبراء (documentId أو scannedDocumentId)',
  },
  'Fichier introuvable sur le coffre disque': {
    en: 'File not found in the disk vault',
    es: 'Archivo no encontrado en la bóveda de disco',
    ar: 'الملف غير موجود في خزنة القرص',
  },

  'La décharge ne s’intègre que sur un courrier départ': {
    en: 'A discharge can only be attached to outgoing mail',
    es: 'El descargo solo puede integrarse en una correspondencia de salida',
    ar: 'لا يمكن إدراج الإبراء إلا في مراسلة صادرة',
  },
  'Courrier hors de votre périmètre de suivi': {
    en: 'This mail item is outside your monitoring scope',
    es: 'Esta correspondencia está fuera de su ámbito de seguimiento',
    ar: 'هذه المراسلة خارج نطاق متابعتكم',
  },
  'Date inexistante (AAAA-MM-JJ attendu)': {
    en: 'Nonexistent date (YYYY-MM-DD expected)',
    es: 'Fecha inexistente (se esperaba AAAA-MM-DD)',
    ar: 'تاريخ غير موجود (الصيغة المتوقعة YYYY-MM-DD)',
  },
  '{champ} : date invalide (format AAAA-MM-JJ attendu)': {
    en: '{champ}: invalid date (YYYY-MM-DD format expected)',
    es: '{champ}: fecha no válida (se esperaba el formato AAAA-MM-DD)',
    ar: '{champ}: تاريخ غير صالح (الصيغة المتوقعة YYYY-MM-DD)',
  },

  // ---- Imputations ----------------------------------------------------------------------------
  'Imputation introuvable': {
    en: 'Assignment not found',
    es: 'Asignación no encontrada',
    ar: 'الإسناد غير موجود',
  },
  "Seul l'auteur de l'imputation peut la supprimer": {
    en: 'Only the author of the assignment can delete it',
    es: 'Solo el autor de la asignación puede eliminarla',
    ar: 'يمكن لمُنشئ الإسناد وحده حذفه',
  },

  // ---- Documents scannés ----------------------------------------------------------------------
  'Document scanné introuvable': {
    en: 'Scanned document not found',
    es: 'Documento escaneado no encontrado',
    ar: 'الوثيقة الممسوحة ضوئيًا غير موجودة',
  },
  'Ce document scanné a déjà été enregistré.': {
    en: 'This scanned document has already been registered.',
    es: 'Este documento escaneado ya ha sido registrado.',
    ar: 'سبق تسجيل هذه الوثيقة الممسوحة ضوئيًا.',
  },
  'Aucun fichier reçu': {
    en: 'No file received',
    es: 'No se ha recibido ningún archivo',
    ar: 'لم يتم استلام أي ملف',
  },
  'Aucun fichier reçu.': {
    en: 'No file received.',
    es: 'No se ha recibido ningún archivo.',
    ar: 'لم يتم استلام أي ملف.',
  },
  'Aucun fichier associé à ce document scanné': {
    en: 'No file is attached to this scanned document',
    es: 'Este documento escaneado no tiene ningún archivo asociado',
    ar: 'لا يوجد ملف مرتبط بهذه الوثيقة الممسوحة ضوئيًا',
  },
  'Ce document scanné n’a aucun fichier': {
    en: 'This scanned document has no file',
    es: 'Este documento escaneado no tiene ningún archivo',
    ar: 'هذه الوثيقة الممسوحة ضوئيًا لا تحتوي على أي ملف',
  },
  'Extension non acceptée ({ext}) — attendu : {attendu}': {
    en: 'Extension not accepted ({ext}) — expected: {attendu}',
    es: 'Extensión no aceptada ({ext}) — se esperaba: {attendu}',
    ar: 'الامتداد غير مقبول ({ext}) — المتوقع: {attendu}',
  },
  'Type de fichier inconnu pour l’extension {ext}': {
    en: 'Unknown file type for the extension {ext}',
    es: 'Tipo de archivo desconocido para la extensión {ext}',
    ar: 'نوع الملف غير معروف للامتداد {ext}',
  },
  inconnu: {
    en: 'unknown',
    es: 'desconocido',
    ar: 'غير معروف',
  },
  inconnue: {
    en: 'unknown',
    es: 'desconocida',
    ar: 'غير معروف',
  },

  // ---- Saisie assistée par IA et lecture locale -----------------------------------------------
  "Format non pris en charge par l'analyse ({ext}). Formats acceptés : PDF, JPG, PNG, GIF, WebP.": {
    en: 'Format not supported by the analysis ({ext}). Accepted formats: PDF, JPG, PNG, GIF, WebP.',
    es: 'Formato no admitido por el análisis ({ext}). Formatos aceptados: PDF, JPG, PNG, GIF, WebP.',
    ar: 'الصيغة غير مدعومة في التحليل ({ext}). الصيغ المقبولة: PDF وJPG وPNG وGIF وWebP.',
  },
  "Fichier trop volumineux pour l'analyse ({taille} Mo, maximum 10 Mo).": {
    en: 'File too large for the analysis ({taille} MB, maximum 10 MB).',
    es: 'Archivo demasiado grande para el análisis ({taille} MB, máximo 10 MB).',
    ar: 'الملف كبير جدًا للتحليل ({taille} ميغابايت، الحد الأقصى 10 ميغابايت).',
  },
  "L'analyse du document est indisponible : le texte n'a pas pu être masqué avant envoi. Saisissez le courrier manuellement.":
    {
      en: 'Document analysis is unavailable: the text could not be masked before sending. Enter the mail item manually.',
      es: 'El análisis del documento no está disponible: no se pudo ocultar el texto antes del envío. Introduzca la correspondencia manualmente.',
      ar: 'تحليل الوثيقة غير متاح: تعذّر إخفاء النص قبل الإرسال. أدخِل المراسلة يدويًا.',
    },
  "L'analyse du document a échoué. Vous pouvez saisir le courrier manuellement.": {
    en: 'Document analysis failed. You can enter the mail item manually.',
    es: 'El análisis del documento ha fallado. Puede introducir la correspondencia manualmente.',
    ar: 'فشل تحليل الوثيقة. يمكنك إدخال المراسلة يدويًا.',
  },
  "Le document n'a pas pu être analysé. Vous pouvez saisir le courrier manuellement.": {
    en: 'The document could not be analyzed. You can enter the mail item manually.',
    es: 'No se pudo analizar el documento. Puede introducir la correspondencia manualmente.',
    ar: 'تعذّر تحليل الوثيقة. يمكنك إدخال المراسلة يدويًا.',
  },
  "L'IA est désactivée : la saisie automatique est indisponible. Saisissez le courrier manuellement.": {
    en: 'AI is disabled: automatic entry is unavailable. Enter the mail item manually.',
    es: 'La IA está desactivada: la entrada automática no está disponible. Introduzca la correspondencia manualmente.',
    ar: 'الذكاء الاصطناعي معطّل: الإدخال التلقائي غير متاح. أدخِل المراسلة يدويًا.',
  },
  'La lecture locale du document est indisponible (données OCR introuvables). Saisissez le courrier manuellement.':
    {
      en: 'Local reading of the document is unavailable (OCR data not found). Enter the mail item manually.',
      es: 'La lectura local del documento no está disponible (datos de OCR no encontrados). Introduzca la correspondencia manualmente.',
      ar: 'القراءة المحلية للوثيقة غير متاحة (بيانات التعرّف الضوئي غير موجودة). أدخِل المراسلة يدويًا.',
    },
  'Aucun texte lisible dans ce document : saisissez le courrier manuellement.': {
    en: 'No readable text in this document: enter the mail item manually.',
    es: 'No hay texto legible en este documento: introduzca la correspondencia manualmente.',
    ar: 'لا يوجد نص مقروء في هذه الوثيقة: أدخِل المراسلة يدويًا.',
  },
  'Format non lisible localement : ce PDF est corrompu ou protégé.': {
    en: 'Format not readable locally: this PDF is corrupted or protected.',
    es: 'Formato no legible localmente: este PDF está dañado o protegido.',
    ar: 'الصيغة غير قابلة للقراءة محليًا: ملف PDF هذا تالف أو محمي.',
  },
  "Format non lisible localement : convertissez l'image en JPG ou PNG.": {
    en: 'Format not readable locally: convert the image to JPG or PNG.',
    es: 'Formato no legible localmente: convierta la imagen a JPG o PNG.',
    ar: 'الصيغة غير قابلة للقراءة محليًا: حوِّل الصورة إلى JPG أو PNG.',
  },
  'Format non lisible localement : image illisible.': {
    en: 'Format not readable locally: unreadable image.',
    es: 'Formato no legible localmente: imagen ilegible.',
    ar: 'الصيغة غير قابلة للقراءة محليًا: الصورة غير مقروءة.',
  },

  // ---- Référentiels ---------------------------------------------------------------------------
  'Aucun champ à mettre à jour': {
    en: 'No field to update',
    es: 'Ningún campo que actualizar',
    ar: 'لا يوجد أي حقل للتحديث',
  },
  'Nature introuvable': {
    en: 'Nature not found',
    es: 'Naturaleza no encontrada',
    ar: 'الطبيعة غير موجودة',
  },
  'Une nature active porte déjà ce libellé': {
    en: 'An active nature already has this label',
    es: 'Ya existe una naturaleza activa con esta etiqueta',
    ar: 'توجد طبيعة نشطة بهذا المسمّى بالفعل',
  },
  'Objet introuvable': {
    en: 'Subject not found',
    es: 'Asunto no encontrado',
    ar: 'الموضوع غير موجود',
  },
  'Un objet actif porte déjà ce libellé': {
    en: 'An active subject already has this label',
    es: 'Ya existe un asunto activo con esta etiqueta',
    ar: 'يوجد موضوع نشط بهذا المسمّى بالفعل',
  },
  "Type d'imputation introuvable": {
    en: 'Assignment type not found',
    es: 'Tipo de asignación no encontrado',
    ar: 'نوع الإسناد غير موجود',
  },
  "Un type d'imputation actif porte déjà ce libellé": {
    en: 'An active assignment type already has this label',
    es: 'Ya existe un tipo de asignación activo con esta etiqueta',
    ar: 'يوجد نوع إسناد نشط بهذا المسمّى بالفعل',
  },
  'Type de courrier départ introuvable': {
    en: 'Outgoing mail type not found',
    es: 'Tipo de correspondencia de salida no encontrado',
    ar: 'نوع المراسلة الصادرة غير موجود',
  },
  'Un type de courrier départ actif porte déjà ce libellé': {
    en: 'An active outgoing mail type already has this label',
    es: 'Ya existe un tipo de correspondencia de salida activo con esta etiqueta',
    ar: 'يوجد نوع مراسلة صادرة نشط بهذا المسمّى بالفعل',
  },
  'Confidentialité introuvable': {
    en: 'Confidentiality level not found',
    es: 'Confidencialidad no encontrada',
    ar: 'مستوى السرية غير موجود',
  },
  'Une confidentialité active porte déjà ce libellé': {
    en: 'An active confidentiality level already has this label',
    es: 'Ya existe una confidencialidad activa con esta etiqueta',
    ar: 'يوجد مستوى سرّية نشط بهذا المسمّى بالفعل',
  },
  "Type d'entité externe introuvable": {
    en: 'External entity type not found',
    es: 'Tipo de entidad externa no encontrado',
    ar: 'نوع الجهة الخارجية غير موجود',
  },
  "Un type d'entité externe actif porte déjà ce libellé": {
    en: 'An active external entity type already has this label',
    es: 'Ya existe un tipo de entidad externa activo con esta etiqueta',
    ar: 'يوجد نوع جهة خارجية نشط بهذا المسمّى بالفعل',
  },
  'Entité externe introuvable': {
    en: 'External entity not found',
    es: 'Entidad externa no encontrada',
    ar: 'الجهة الخارجية غير موجودة',
  },
  'Une propriété active porte déjà ce libellé': {
    en: 'An active property already has this label',
    es: 'Ya existe una propiedad activa con esta etiqueta',
    ar: 'توجد خاصية نشطة بهذا المسمّى بالفعل',
  },
  "« {label} » n'a pas de type d'entité externe : impossible d'enregistrer une métadonnée.": {
    en: '“{label}” has no external entity type: unable to save a metadata value.',
    es: '«{label}» no tiene tipo de entidad externa: no se puede guardar un metadato.',
    ar: 'لا يوجد نوع جهة خارجية لـ «{label}»: تعذّر حفظ البيانات الوصفية.',
  },

  // ---- Organigramme ---------------------------------------------------------------------------
  'Nœud introuvable': {
    en: 'Node not found',
    es: 'Nodo no encontrado',
    ar: 'العقدة غير موجودة',
  },
  'Nœud parent introuvable': {
    en: 'Parent node not found',
    es: 'Nodo padre no encontrado',
    ar: 'العقدة الأصل غير موجودة',
  },
  'Nœud d’organigramme introuvable': {
    en: 'Organization chart node not found',
    es: 'Nodo del organigrama no encontrado',
    ar: 'عقدة الهيكل التنظيمي غير موجودة',
  },
  'Nœud parent désactivé': {
    en: 'Parent node is deactivated',
    es: 'El nodo padre está desactivado',
    ar: 'العقدة الأصل معطّلة',
  },
  'Nœud d’organigramme désactivé': {
    en: 'Organization chart node is deactivated',
    es: 'El nodo del organigrama está desactivado',
    ar: 'عقدة الهيكل التنظيمي معطّلة',
  },
  'Un nœud ne peut être son propre parent': {
    en: 'A node cannot be its own parent',
    es: 'Un nodo no puede ser su propio padre',
    ar: 'لا يمكن أن تكون العقدة أصلًا لنفسها',
  },
  'Déplacement cyclique interdit': {
    en: 'Cyclic move not allowed',
    es: 'Movimiento cíclico no permitido',
    ar: 'لا يُسمح بنقل يُنشئ حلقة دائرية',
  },
  'Rôle introuvable': {
    en: 'Role not found',
    es: 'Rol no encontrado',
    ar: 'الدور غير موجود',
  },

  // ---- Tableau de bord ------------------------------------------------------------------------
  'La charge de travail n’est consultable qu’avec la permission de suivi permanent.': {
    en: 'Workload can only be viewed with the permanent monitoring permission.',
    es: 'La carga de trabajo solo se puede consultar con el permiso de seguimiento permanente.',
    ar: 'لا يمكن الاطلاع على عبء العمل إلا بصلاحية المتابعة الدائمة.',
  },
  Alertes: {
    en: 'Alerts',
    es: 'Alertas',
    ar: 'التنبيهات',
  },
  'Retards courriers et imputations, courriers sans imputation.': {
    en: 'Overdue mail and assignments, mail without an assignment.',
    es: 'Correspondencia y asignaciones con retraso, correspondencia sin asignación.',
    ar: 'المراسلات والإسنادات المتأخرة، والمراسلات دون إسناد.',
  },
  'Files de travail': {
    en: 'Work queues',
    es: 'Colas de trabajo',
    ar: 'قوائم العمل',
  },
  "Compteurs des files, avec l'ancienneté du plus vieil élément.": {
    en: 'Queue counters, with the age of the oldest item.',
    es: 'Contadores de las colas, con la antigüedad del elemento más antiguo.',
    ar: 'عدّادات القوائم مع عمر أقدم عنصر.',
  },
  'Chiffres clés': {
    en: 'Key figures',
    es: 'Cifras clave',
    ar: 'الأرقام الرئيسية',
  },
  'Enregistrés, archivés, en cours et délai de traitement sur la période.': {
    en: 'Registered, archived, in progress and processing time over the period.',
    es: 'Registrados, archivados, en curso y plazo de tratamiento en el período.',
    ar: 'المسجّلة والمؤرشفة والجارية ومدة المعالجة خلال الفترة.',
  },
  'Flux et encours': {
    en: 'Flow and backlog',
    es: 'Flujo y pendientes',
    ar: 'التدفق والمعلّق',
  },
  'Entrées/sorties par période et courbe d’encours cumulé.': {
    en: 'Incoming/outgoing by period and cumulative backlog curve.',
    es: 'Entradas/salidas por período y curva de pendientes acumulados.',
    ar: 'الوارد/الصادر حسب الفترة ومنحنى المعلّق التراكمي.',
  },
  Répartition: {
    en: 'Breakdown',
    es: 'Distribución',
    ar: 'التوزيع',
  },
  'Ventilation par type, statut, correspondant, service…': {
    en: 'Breakdown by type, status, correspondent, department…',
    es: 'Desglose por tipo, estado, corresponsal, servicio…',
    ar: 'التوزيع حسب النوع والحالة والمراسل والمصلحة…',
  },
  Retards: {
    en: 'Delays',
    es: 'Retrasos',
    ar: 'التأخيرات',
  },
  'Paliers d’échéance, ancienneté du backlog et retards les plus anciens.': {
    en: 'Due-date tiers, backlog age and oldest delays.',
    es: 'Tramos de vencimiento, antigüedad de los pendientes y retrasos más antiguos.',
    ar: 'شرائح المواعيد النهائية وعمر المعلّق وأقدم التأخيرات.',
  },
  'Délais et engagements': {
    en: 'Times and commitments',
    es: 'Plazos y compromisos',
    ar: 'الآجال والالتزامات',
  },
  'Délais de prise en charge et de traitement, respect du SLA.': {
    en: 'Acknowledgement and processing times, SLA compliance.',
    es: 'Plazos de asunción y de tratamiento, cumplimiento del SLA.',
    ar: 'آجال التكفّل والمعالجة، والالتزام باتفاقية مستوى الخدمة.',
  },
  'Charge de travail': {
    en: 'Workload',
    es: 'Carga de trabajo',
    ar: 'عبء العمل',
  },
  'Charge par agent et par service. Réservé au suivi permanent.': {
    en: 'Workload per agent and per department. Reserved for permanent monitoring.',
    es: 'Carga por agente y por servicio. Reservado al seguimiento permanente.',
    ar: 'العبء حسب الموظف وحسب المصلحة. مخصّص للمتابعة الدائمة.',
  },
  'Hygiène des données': {
    en: 'Data hygiene',
    es: 'Higiene de los datos',
    ar: 'سلامة البيانات',
  },
  'Défauts de saisie et de paramétrage qui dégradent les autres indicateurs.': {
    en: 'Entry and configuration defects that degrade the other indicators.',
    es: 'Defectos de entrada y de configuración que degradan los demás indicadores.',
    ar: 'عيوب الإدخال والإعداد التي تُضعف المؤشرات الأخرى.',
  },
  'Modèle de document non trouvé : {fileName}': {
    en: 'Document template not found: {fileName}',
    es: 'Plantilla de documento no encontrada: {fileName}',
    ar: 'قالب الوثيقة غير موجود: {fileName}',
  },
} satisfies Messages;

import type { Messages } from '../types';

/**
 * Traductions de la zone « lib » : messages de la couche logique `app/lib/*` (erreurs, validations,
 * libellés d'énumérations, aides). Voir ../README.md.
 *
 * Les phrases d'erreur sont aussi celles que des clients de module (workflows, rédaction…)
 * construisent en français dans un `Error` : elles sont traduites à l'affichage, par `t`.
 */
export default {
  // --- api.ts : erreurs HTTP, réseau, connexion -------------------------------------------------
  'Une erreur est survenue. Réessayez.': {
    en: 'An error occurred. Please try again.',
    es: 'Se ha producido un error. Inténtelo de nuevo.',
    ar: 'حدث خطأ. أعد المحاولة.',
  },
  'Le serveur est injoignable. Vérifiez votre connexion.': {
    en: 'The server is unreachable. Check your connection.',
    es: 'No se puede acceder al servidor. Compruebe su conexión.',
    ar: 'تعذّر الوصول إلى الخادم. تحقق من اتصالك.',
  },
  'Les informations envoyées sont refusées par le serveur. Corrigez-les puis réessayez.': {
    en: 'The information sent was rejected by the server. Correct it and try again.',
    es: 'El servidor ha rechazado la información enviada. Corríjala e inténtelo de nuevo.',
    ar: 'رفض الخادم المعلومات المرسلة. صحّحها ثم أعد المحاولة.',
  },
  'Votre session a expiré. Reconnectez-vous.': {
    en: 'Your session has expired. Sign in again.',
    es: 'Su sesión ha caducado. Vuelva a iniciar sesión.',
    ar: 'انتهت جلستك. سجّل الدخول من جديد.',
  },
  'Votre niveau d’accès ne permet pas cette action.': {
    en: 'Your access level does not allow this action.',
    es: 'Su nivel de acceso no permite esta acción.',
    ar: 'مستوى صلاحياتك لا يسمح بهذا الإجراء.',
  },
  'Élément introuvable ou hors de votre périmètre.': {
    en: 'Item not found or outside your scope.',
    es: 'Elemento no encontrado o fuera de su ámbito.',
    ar: 'العنصر غير موجود أو خارج نطاقك.',
  },
  'L’état a changé entre-temps. Actualisez puis réessayez.': {
    en: 'The state has changed in the meantime. Refresh and try again.',
    es: 'El estado ha cambiado entretanto. Actualice e inténtelo de nuevo.',
    ar: 'تغيّرت الحالة في هذه الأثناء. حدّث الصفحة ثم أعد المحاولة.',
  },
  'Le fichier est trop volumineux.': {
    en: 'The file is too large.',
    es: 'El archivo es demasiado grande.',
    ar: 'حجم الملف كبير جدًا.',
  },
  'Les informations saisies sont refusées.': {
    en: 'The information entered was rejected.',
    es: 'La información introducida ha sido rechazada.',
    ar: 'تم رفض المعلومات المُدخلة.',
  },
  'Trop de demandes en peu de temps. Patientez quelques instants puis réessayez.': {
    en: 'Too many requests in a short time. Wait a few moments and try again.',
    es: 'Demasiadas solicitudes en poco tiempo. Espere unos instantes e inténtelo de nuevo.',
    ar: 'طلبات كثيرة في وقت قصير. انتظر لحظات ثم أعد المحاولة.',
  },
  'Le service est momentanément indisponible. Réessayez dans un instant.': {
    en: 'The service is temporarily unavailable. Try again in a moment.',
    es: 'El servicio no está disponible temporalmente. Inténtelo de nuevo en un momento.',
    ar: 'الخدمة غير متاحة مؤقتًا. أعد المحاولة بعد قليل.',
  },
  'Cette fonction n’est pas disponible sur ce serveur.': {
    en: 'This feature is not available on this server.',
    es: 'Esta función no está disponible en este servidor.',
    ar: 'هذه الميزة غير متاحة على هذا الخادم.',
  },
  'Identifiants invalides — vérifiez votre nom d’utilisateur et votre mot de passe.': {
    en: 'Invalid credentials — check your username and password.',
    es: 'Credenciales no válidas: compruebe su nombre de usuario y su contraseña.',
    ar: 'بيانات الدخول غير صحيحة — تحقق من اسم المستخدم وكلمة المرور.',
  },
  'Saisissez votre nom d’utilisateur et votre mot de passe.': {
    en: 'Enter your username and password.',
    es: 'Introduzca su nombre de usuario y su contraseña.',
    ar: 'أدخل اسم المستخدم وكلمة المرور.',
  },
  'Le service ne répond pas. Réessayez dans un instant.': {
    en: 'The service is not responding. Try again in a moment.',
    es: 'El servicio no responde. Inténtelo de nuevo en un momento.',
    ar: 'الخدمة لا تستجيب. أعد المحاولة بعد قليل.',
  },
  'Trop d’essais. Patientez quelques minutes puis réessayez.': {
    en: 'Too many attempts. Wait a few minutes and try again.',
    es: 'Demasiados intentos. Espere unos minutos e inténtelo de nuevo.',
    ar: 'محاولات كثيرة. انتظر بضع دقائق ثم أعد المحاولة.',
  },
  'Trop d’essais. Réessayez dans {delai}.': {
    en: 'Too many attempts. Try again in {delai}.',
    es: 'Demasiados intentos. Inténtelo de nuevo en {delai}.',
    ar: 'محاولات كثيرة. أعد المحاولة بعد {delai}.',
  },
  '{count} secondes': {
    en: { one: '{count} second', other: '{count} seconds' },
    es: { one: '{count} segundo', other: '{count} segundos' },
    ar: { one: 'ثانية واحدة', two: 'ثانيتان', few: '{count} ثوانٍ', many: '{count} ثانية', other: '{count} ثانية' },
  },
  '{count} minutes': {
    en: { one: '{count} minute', other: '{count} minutes' },
    es: { one: '{count} minuto', other: '{count} minutos' },
    ar: { one: 'دقيقة واحدة', two: 'دقيقتان', few: '{count} دقائق', many: '{count} دقيقة', other: '{count} دقيقة' },
  },
  '{count} heures': {
    en: { one: '{count} hour', other: '{count} hours' },
    es: { one: '{count} hora', other: '{count} horas' },
    ar: { one: 'ساعة واحدة', two: 'ساعتان', few: '{count} ساعات', many: '{count} ساعة', other: '{count} ساعة' },
  },

  // --- workflows-api.ts -------------------------------------------------------------------------
  'Les informations envoyées sont refusées par le serveur (champs concernés : {champs}). Corrigez-les puis réessayez.': {
    en: 'The information sent was rejected by the server (fields concerned: {champs}). Correct it and try again.',
    es: 'El servidor ha rechazado la información enviada (campos afectados: {champs}). Corríjala e inténtelo de nuevo.',
    ar: 'رفض الخادم المعلومات المرسلة (الحقول المعنية: {champs}). صحّحها ثم أعد المحاولة.',
  },
  'Étape introuvable.': { en: 'Step not found.', es: 'Paso no encontrado.', ar: 'الخطوة غير موجودة.' },
  'Modèle introuvable.': { en: 'Template not found.', es: 'Plantilla no encontrada.', ar: 'القالب غير موجود.' },

  // --- assistant-api.ts -------------------------------------------------------------------------
  'dans {secondes} s': { en: 'in {secondes} s', es: 'en {secondes} s', ar: 'خلال {secondes} ث' },
  'dans quelques instants': { en: 'in a few moments', es: 'en unos instantes', ar: 'بعد لحظات' },
  'Fonction indisponible pour l’instant.': {
    en: 'This feature is unavailable for now.',
    es: 'Función no disponible por el momento.',
    ar: 'الميزة غير متاحة حاليًا.',
  },
  'Élément introuvable. Il a peut-être été supprimé.': {
    en: 'Item not found. It may have been deleted.',
    es: 'Elemento no encontrado. Puede que se haya eliminado.',
    ar: 'العنصر غير موجود. ربما تم حذفه.',
  },
  'Accès refusé pour ce compte. Reconnectez-vous ou contactez un administrateur.': {
    en: 'Access denied for this account. Sign in again or contact an administrator.',
    es: 'Acceso denegado para esta cuenta. Vuelva a iniciar sesión o póngase en contacto con un administrador.',
    ar: 'تم رفض الوصول لهذا الحساب. سجّل الدخول من جديد أو تواصل مع مسؤول.',
  },
  'Cette proposition a expiré. Reformulez votre demande.': {
    en: 'This proposal has expired. Rephrase your request.',
    es: 'Esta propuesta ha caducado. Reformule su solicitud.',
    ar: 'انتهت صلاحية هذا الاقتراح. أعد صياغة طلبك.',
  },
  'Cette proposition n’est plus en attente.': {
    en: 'This proposal is no longer pending.',
    es: 'Esta propuesta ya no está pendiente.',
    ar: 'لم يعد هذا الاقتراح قيد الانتظار.',
  },
  'La proposition a changé. Relisez-la avant de confirmer.': {
    en: 'The proposal has changed. Review it before confirming.',
    es: 'La propuesta ha cambiado. Revísela antes de confirmar.',
    ar: 'تغيّر الاقتراح. راجعه قبل التأكيد.',
  },
  'Vos droits ne permettent pas d’appliquer cette action.': {
    en: 'Your permissions do not allow this action to be applied.',
    es: 'Sus permisos no permiten aplicar esta acción.',
    ar: 'صلاحياتك لا تسمح بتطبيق هذا الإجراء.',
  },
  'L’action n’a pas pu être appliquée.': {
    en: 'The action could not be applied.',
    es: 'No se ha podido aplicar la acción.',
    ar: 'تعذّر تطبيق الإجراء.',
  },
  'Le plafond d’utilisation de l’assistant est atteint. Réessayez dans {secondes} s.': {
    en: 'The assistant usage limit has been reached. Try again in {secondes} s.',
    es: 'Se ha alcanzado el límite de uso del asistente. Inténtelo de nuevo en {secondes} s.',
    ar: 'تم بلوغ حد استخدام المساعد. أعد المحاولة بعد {secondes} ث.',
  },
  'Le plafond d’utilisation de l’assistant est atteint. Réessayez plus tard.': {
    en: 'The assistant usage limit has been reached. Try again later.',
    es: 'Se ha alcanzado el límite de uso del asistente. Inténtelo de nuevo más tarde.',
    ar: 'تم بلوغ حد استخدام المساعد. أعد المحاولة لاحقًا.',
  },
  'L’assistant est indisponible pour le moment (désactivé ou arrêt d’urgence).': {
    en: 'The assistant is currently unavailable (disabled or emergency stop).',
    es: 'El asistente no está disponible por el momento (desactivado o parada de emergencia).',
    ar: 'المساعد غير متاح حاليًا (معطّل أو إيقاف طارئ).',
  },
  'Votre demande n’a pas pu être traitée. Vérifiez la saisie et réessayez.': {
    en: 'Your request could not be processed. Check your input and try again.',
    es: 'No se ha podido procesar su solicitud. Compruebe lo introducido e inténtelo de nuevo.',
    ar: 'تعذّرت معالجة طلبك. تحقق مما أدخلته ثم أعد المحاولة.',
  },
  'Impossible de joindre le serveur. Vérifiez votre connexion.': {
    en: 'Unable to reach the server. Check your connection.',
    es: 'No se puede contactar con el servidor. Compruebe su conexión.',
    ar: 'تعذّر الاتصال بالخادم. تحقق من اتصالك.',
  },
  'Vous n’avez pas accès à l’assistant.': {
    en: 'You do not have access to the assistant.',
    es: 'No tiene acceso al asistente.',
    ar: 'ليس لديك صلاحية الوصول إلى المساعد.',
  },
  'Trop de demandes en peu de temps. Réessayez {delai}.': {
    en: 'Too many requests in a short time. Try again {delai}.',
    es: 'Demasiadas solicitudes en poco tiempo. Inténtelo de nuevo {delai}.',
    ar: 'طلبات كثيرة في وقت قصير. أعد المحاولة {delai}.',
  },
  'Une erreur est survenue. Réessayez dans un instant.': {
    en: 'An error occurred. Try again in a moment.',
    es: 'Se ha producido un error. Inténtelo de nuevo en un momento.',
    ar: 'حدث خطأ. أعد المحاولة بعد قليل.',
  },

  // --- redaction.ts -----------------------------------------------------------------------------
  'Le serveur est injoignable. Vérifiez votre connexion : votre consigne est conservée.': {
    en: 'The server is unreachable. Check your connection: your instruction is kept.',
    es: 'No se puede acceder al servidor. Compruebe su conexión: su instrucción se conserva.',
    ar: 'تعذّر الوصول إلى الخادم. تحقق من اتصالك: تعليماتك محفوظة.',
  },
  'Trop de demandes, patientez quelques secondes.': {
    en: 'Too many requests, wait a few seconds.',
    es: 'Demasiadas solicitudes, espere unos segundos.',
    ar: 'طلبات كثيرة، انتظر بضع ثوانٍ.',
  },
  'Ce modèle ou ce document n’est plus accessible.': {
    en: 'This template or document is no longer accessible.',
    es: 'Esta plantilla o este documento ya no es accesible.',
    ar: 'لم يعد هذا القالب أو الوثيقة متاحًا.',
  },
  'Opération impossible en l’état : le document a changé. Rechargez la page puis réessayez.': {
    en: 'Operation not possible in the current state: the document has changed. Reload the page and try again.',
    es: 'Operación imposible en el estado actual: el documento ha cambiado. Recargue la página e inténtelo de nuevo.',
    ar: 'العملية غير ممكنة في الوضع الحالي: تغيّرت الوثيقة. أعد تحميل الصفحة ثم أعد المحاولة.',
  },
  'Le service de rédaction est momentanément indisponible. Réessayez dans un instant.': {
    en: 'The drafting service is temporarily unavailable. Try again in a moment.',
    es: 'El servicio de redacción no está disponible temporalmente. Inténtelo de nuevo en un momento.',
    ar: 'خدمة الصياغة غير متاحة مؤقتًا. أعد المحاولة بعد قليل.',
  },
  'Vous n’avez pas le droit d’effectuer cette action.': {
    en: 'You do not have permission to perform this action.',
    es: 'No tiene permiso para realizar esta acción.',
    ar: 'ليس لديك الحق في تنفيذ هذا الإجراء.',
  },
  'La rédaction a échoué. Réessayez.': {
    en: 'Drafting failed. Please try again.',
    es: 'La redacción ha fallado. Inténtelo de nuevo.',
    ar: 'فشلت الصياغة. أعد المحاولة.',
  },

  // --- back-navigation.ts, editeur-ui.ts --------------------------------------------------------
  'Retour à la recherche': { en: 'Back to search', es: 'Volver a la búsqueda', ar: 'العودة إلى البحث' },
  'Retour': { en: 'Back', es: 'Volver', ar: 'رجوع' },
  'Enregistré': { en: 'Saved', es: 'Guardado', ar: 'تم الحفظ' },
  'Enregistré à {heure}': { en: 'Saved at {heure}', es: 'Guardado a las {heure}', ar: 'تم الحفظ في {heure}' },

  // --- security.ts ------------------------------------------------------------------------------
  '{actors} — {rights}': { en: '{actors} — {rights}', es: '{actors} — {rights}', ar: '{actors} — {rights}' },
  '{count} rôles': {
    en: { one: '{count} role', other: '{count} roles' },
    es: { one: '{count} rol', other: '{count} roles' },
    ar: { zero: '{count} دور', one: 'دور واحد', two: 'دوران', few: '{count} أدوار', many: '{count} دورًا', other: '{count} دور' },
  },
  '{count} utilisateurs': {
    en: { one: '{count} user', other: '{count} users' },
    es: { one: '{count} usuario', other: '{count} usuarios' },
    ar: { zero: '{count} مستخدم', one: 'مستخدم واحد', two: 'مستخدمان', few: '{count} مستخدمين', many: '{count} مستخدمًا', other: '{count} مستخدم' },
  },
  '{count} droits': {
    en: { one: '{count} right', other: '{count} rights' },
    es: { one: '{count} derecho', other: '{count} derechos' },
    ar: { zero: 'لا حقوق', one: 'حق واحد', two: 'حقان', few: '{count} حقوق', many: '{count} حقًا', other: '{count} حق' },
  },

  // --- espaces-logic.ts, espaces.ts -------------------------------------------------------------
  'L’adresse doit compter au moins {min} caractères.': {
    en: 'The address must be at least {min} characters long.',
    es: 'La dirección debe tener al menos {min} caracteres.',
    ar: 'يجب ألا يقل العنوان عن {min} أحرف.',
  },
  'L’adresse ne peut pas dépasser {max} caractères.': {
    en: 'The address cannot exceed {max} characters.',
    es: 'La dirección no puede superar los {max} caracteres.',
    ar: 'يجب ألا يتجاوز العنوان {max} حرفًا.',
  },
  'Utilisez des minuscules, des chiffres et des tirets entre les mots (ex. rapport-annuel-2026).': {
    en: 'Use lowercase letters, digits and hyphens between words (e.g. annual-report-2026).',
    es: 'Use minúsculas, números y guiones entre las palabras (p. ej. informe-anual-2026).',
    ar: 'استخدم أحرفًا صغيرة وأرقامًا وشرطات بين الكلمات (مثال: rapport-annuel-2026).',
  },
  'Cette adresse est déjà utilisée par une autre publication. Choisissez-en une autre.': {
    en: 'This address is already used by another publication. Choose another one.',
    es: 'Esta dirección ya la utiliza otra publicación. Elija otra.',
    ar: 'هذا العنوان مستخدم بالفعل في منشور آخر. اختر عنوانًا آخر.',
  },
  'Réservé à vous : seul le propriétaire y accède.': {
    en: 'Private to you: only the owner can access it.',
    es: 'Reservado para usted: solo el propietario puede acceder.',
    ar: 'مخصّص لك: لا يصل إليه سوى المالك.',
  },
  'Vous choisissez des membres (utilisateurs ou rôles), avec un droit de lecture, de contribution ou de gestion.': {
    en: 'You choose members (users or roles), with read, contribute or manage rights.',
    es: 'Usted elige a los miembros (usuarios o roles), con derecho de lectura, de contribución o de gestión.',
    ar: 'تختار الأعضاء (مستخدمين أو أدوارًا) مع حق القراءة أو المساهمة أو الإدارة.',
  },
  'Espace de travail commun : les membres contributeurs y rattachent et détachent des documents.': {
    en: 'Shared workspace: contributing members attach and detach documents.',
    es: 'Espacio de trabajo común: los miembros colaboradores asocian y desasocian documentos.',
    ar: 'مساحة عمل مشتركة: يربط الأعضاء المساهمون الوثائق بها ويفصلونها عنها.',
  },
  'Privé': { en: 'Private', es: 'Privado', ar: 'خاص' },
  'Partagé': { en: 'Shared', es: 'Compartido', ar: 'مشترك' },
  'Collaboration': { en: 'Collaboration', es: 'Colaboración', ar: 'تعاون' },
  'Publication': { en: 'Publication', es: 'Publicación', ar: 'نشر' },
  'Lecture': { en: 'Read', es: 'Lectura', ar: 'قراءة' },
  'Contribution': { en: 'Contribute', es: 'Contribución', ar: 'مساهمة' },
  'Gestion': { en: 'Manage', es: 'Gestión', ar: 'إدارة' },

  // --- archives.ts ------------------------------------------------------------------------------
  '{count} {noun}': { en: '{count} {noun}', es: '{count} {noun}', ar: '{count} {noun}' },
  '{count} ignoré(s) (doublon)': {
    en: '{count} skipped (duplicate)',
    es: '{count} omitido(s) (duplicado)',
    ar: 'تم تخطي {count} (مكرر)',
  },
  'Rien à créer': { en: 'Nothing to create', es: 'Nada que crear', ar: 'لا شيء لإنشائه' },
  'Non archivé': { en: 'Not archived', es: 'No archivado', ar: 'غير مؤرشف' },
  'Archivé': { en: 'Archived', es: 'Archivado', ar: 'مؤرشف' },
  'Restreint': { en: 'Restricted', es: 'Restringido', ar: 'مقيّد' },
  'Épuré': { en: 'Purged', es: 'Depurado', ar: 'مُتلَف' },
  'Vidéo-codage': { en: 'Video coding', es: 'Videocodificación', ar: 'الترميز بالفيديو' },
  'Non défini': { en: 'Not defined', es: 'No definido', ar: 'غير محدد' },
  'Texte': { en: 'Text', es: 'Texto', ar: 'نص' },
  'Nombre entier': { en: 'Whole number', es: 'Número entero', ar: 'عدد صحيح' },
  'Date': { en: 'Date', es: 'Fecha', ar: 'التاريخ' },
  'Texte long': { en: 'Long text', es: 'Texto largo', ar: 'نص طويل' },
  'Oui / Non': { en: 'Yes / No', es: 'Sí / No', ar: 'نعم / لا' },
  'Liste de valeurs': { en: 'List of values', es: 'Lista de valores', ar: 'قائمة قيم' },

  // --- courriers.ts -----------------------------------------------------------------------------
  'Rédaction': { en: 'Drafting', es: 'Redacción', ar: 'قيد التحرير' },
  'Rédigé': { en: 'Drafted', es: 'Redactado', ar: 'تمت صياغته' },
  'Déchargé': { en: 'Receipted', es: 'Con acuse de recibo', ar: 'تم تسجيل وصل الاستلام' },
  'Traité': { en: 'Processed', es: 'Tratado', ar: 'تمت معالجته' },
  'Supprimé': { en: 'Deleted', es: 'Eliminado', ar: 'محذوف' },
  'Arrivée': { en: 'Incoming', es: 'Entrada', ar: 'وارد' },
  'Départ': { en: 'Outgoing', es: 'Salida', ar: 'صادر' },
  'Interne': { en: 'Internal', es: 'Interno', ar: 'داخلي' },

  // --- connecteurs.ts ---------------------------------------------------------------------------
  'Le fichier est importé dans DocuPro, qui en devient dépositaire : la source n’est plus nécessaire ensuite.': {
    en: 'The file is imported into DocuPro, which becomes its custodian: the source is no longer needed afterwards.',
    es: 'El archivo se importa en DocuPro, que pasa a ser su depositario: después ya no se necesita el origen.',
    ar: 'يُستورد الملف إلى DocuPro الذي يصبح الجهة الحافظة له: لا حاجة إلى المصدر بعد ذلك.',
  },
  'Seul le texte est conservé pour la recherche ; le fichier reste à la source.': {
    en: 'Only the text is kept for search; the file stays at the source.',
    es: 'Solo se conserva el texto para la búsqueda; el archivo permanece en el origen.',
    ar: 'يُحتفظ بالنص فقط للبحث؛ ويبقى الملف في المصدر.',
  },
  'Copie tenue à jour : les modifications et suppressions à la source sont répercutées.': {
    en: 'Copy kept up to date: changes and deletions at the source are carried over.',
    es: 'Copia actualizada: las modificaciones y eliminaciones en el origen se reflejan.',
    ar: 'نسخة محدّثة باستمرار: تنعكس التعديلات وعمليات الحذف في المصدر.',
  },
  'Un document n’est jamais plus ouvert qu’à la source. Sans correspondance, il n’est visible que des groupes de repli. Par défaut : votre groupe.': {
    en: 'A document is never more open than at the source. With no match, it is visible only to the fallback groups. Default: your group.',
    es: 'Un documento nunca es más abierto que en el origen. Sin correspondencia, solo lo ven los grupos de reserva. Por defecto: su grupo.',
    ar: 'لا تكون الوثيقة أكثر انفتاحًا مما هو عليه في المصدر. وعند عدم وجود تطابق لا يراه سوى مجموعات الاحتياط. الافتراضي: مجموعتك.',
  },
  'Copie': { en: 'Copy', es: 'Copia', ar: 'نسخ' },
  'Indexation en place': { en: 'In-place indexing', es: 'Indexación en el sitio', ar: 'الفهرسة في المكان' },
  'Synchronisation': { en: 'Synchronization', es: 'Sincronización', ar: 'المزامنة' },
  'Inactif': { en: 'Inactive', es: 'Inactivo', ar: 'غير نشط' },
  'Actif': { en: 'Active', es: 'Activo', ar: 'نشط' },
  'En erreur': { en: 'Failed with error', es: 'Con error', ar: 'بها خطأ' },
  'Autorisation expirée': { en: 'Authorization expired', es: 'Autorización caducada', ar: 'انتهت صلاحية التفويض' },
  'En cours': { en: 'In progress', es: 'En curso', ar: 'قيد التنفيذ' },
  'Réussie': { en: 'Succeeded', es: 'Correcta', ar: 'ناجحة' },
  'Partielle': { en: 'Partial', es: 'Parcial', ar: 'جزئية' },
  'Échouée': { en: 'Failed', es: 'Fallida', ar: 'فاشلة' },
  'Découvert': { en: 'Discovered', es: 'Descubierto', ar: 'تم اكتشافه' },
  'Copié': { en: 'Copied', es: 'Copiado', ar: 'تم نسخه' },
  'Indexé en place': { en: 'Indexed in place', es: 'Indexado en el sitio', ar: 'مفهرس في المكان' },
  'Modifié à la source': { en: 'Modified at the source', es: 'Modificado en el origen', ar: 'تم تعديله في المصدر' },
  'Supprimé à la source': { en: 'Deleted at the source', es: 'Eliminado en el origen', ar: 'تم حذفه من المصدر' },
  'Doublon': { en: 'Duplicate', es: 'Duplicado', ar: 'مكرر' },
  'Oui': { en: 'Yes', es: 'Sí', ar: 'نعم' },
  'Non': { en: 'No', es: 'No', ar: 'لا' },
  'Non autorisé': { en: 'Not authorized', es: 'No autorizado', ar: 'غير مفوَّض' },
  'Expire bientôt': { en: 'Expires soon', es: 'Caduca pronto', ar: 'تنتهي صلاحيته قريبًا' },
  'Autorisé': { en: 'Authorized', es: 'Autorizado', ar: 'مفوَّض' },
  'Autoriser avec {provider}': { en: 'Authorize with {provider}', es: 'Autorizar con {provider}', ar: 'التفويض عبر {provider}' },
  'Autoriser de nouveau avec {provider}': {
    en: 'Authorize again with {provider}',
    es: 'Autorizar de nuevo con {provider}',
    ar: 'إعادة التفويض عبر {provider}',
  },
  'Autorisations demandées : {scopes}.': {
    en: 'Permissions requested: {scopes}.',
    es: 'Permisos solicitados: {scopes}.',
    ar: 'الأذونات المطلوبة: {scopes}.',
  },
  'DocuPro demande l’accès aux éléments du compte relié. {list}': {
    en: 'DocuPro requests access to the items of the linked account. {list}',
    es: 'DocuPro solicita acceso a los elementos de la cuenta vinculada. {list}',
    ar: 'يطلب DocuPro الوصول إلى عناصر الحساب المرتبط. {list}',
  },
  'DocuPro demande un accès en lecture seule : il peut lire les messages du compte relié, jamais les modifier ni les supprimer. {list}': {
    en: 'DocuPro requests read-only access: it can read the messages of the linked account, never modify or delete them. {list}',
    es: 'DocuPro solicita acceso de solo lectura: puede leer los mensajes de la cuenta vinculada, nunca modificarlos ni eliminarlos. {list}',
    ar: 'يطلب DocuPro وصولًا للقراءة فقط: يمكنه قراءة رسائل الحساب المرتبط، ولا يمكنه تعديلها أو حذفها أبدًا. {list}',
  },
  'DocuPro demande un accès en lecture seule : il peut lire les fichiers du compte relié, jamais les modifier ni les supprimer. {list}': {
    en: 'DocuPro requests read-only access: it can read the files of the linked account, never modify or delete them. {list}',
    es: 'DocuPro solicita acceso de solo lectura: puede leer los archivos de la cuenta vinculada, nunca modificarlos ni eliminarlos. {list}',
    ar: 'يطلب DocuPro وصولًا للقراءة فقط: يمكنه قراءة ملفات الحساب المرتبط، ولا يمكنه تعديلها أو حذفها أبدًا. {list}',
  },
  'DocuPro demande un accès en lecture seule : il peut lire les éléments (fichiers, messages) du compte relié, jamais les modifier ni les supprimer. {list}': {
    en: 'DocuPro requests read-only access: it can read the items (files, messages) of the linked account, never modify or delete them. {list}',
    es: 'DocuPro solicita acceso de solo lectura: puede leer los elementos (archivos, mensajes) de la cuenta vinculada, nunca modificarlos ni eliminarlos. {list}',
    ar: 'يطلب DocuPro وصولًا للقراءة فقط: يمكنه قراءة عناصر (ملفات، رسائل) الحساب المرتبط، ولا يمكنه تعديلها أو حذفها أبدًا. {list}',
  },
} satisfies Messages;

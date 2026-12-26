import type { Messages } from '../types';

/**
 * Traductions de la zone « platform-admin » (socle multi-tenant, lot G) : clé = texte français. Voir ../README.md.
 * Volet « exploitation » de la console exploitant : exploitants, racines de connecteurs, journal,
 * réglages IA d'un tenant. Vocabulaire : « tenant » = organisation, « exploitant » = operator
 * (comme la zone platform-console). Les libellés génériques déjà traduits ailleurs (Identifiant,
 * Prénom, Valeur, Libellé, Actions, Système, Date, Motif, Enregistrer…) ne sont pas redéfinis ici.
 */
export default {
  // --- Exploitants ---
  'Ajouter un exploitant': { en: 'Add an operator', es: 'Añadir un operador', ar: 'إضافة مشغّل' },
  'Créer l’exploitant': { en: 'Create the operator', es: 'Crear el operador', ar: 'إنشاء المشغّل' },
  'Aucun exploitant.': { en: 'No operator.', es: 'Ningún operador.', ar: 'لا يوجد مشغّلون.' },
  'Exploitant créé.': { en: 'Operator created.', es: 'Operador creado.', ar: 'تم إنشاء المشغّل.' },
  'Exploitant désactivé.': { en: 'Operator deactivated.', es: 'Operador desactivado.', ar: 'تم تعطيل المشغّل.' },
  'Exploitant réactivé.': { en: 'Operator reactivated.', es: 'Operador reactivado.', ar: 'تمت إعادة تفعيل المشغّل.' },
  'Exploitant actif': { en: 'Active operator', es: 'Operador activo', ar: 'مشغّل نشط' },
  'Exploitant désactivé': { en: 'Operator deactivated', es: 'Operador desactivado', ar: 'مشغّل معطّل' },
  'Désactiver l’exploitant « {nom} » ?': {
    en: 'Deactivate the operator “{nom}”?',
    es: '¿Desactivar al operador «{nom}»?',
    ar: 'هل تريد تعطيل المشغّل «{nom}»؟',
  },
  'Réactiver l’exploitant « {nom} » ?': {
    en: 'Reactivate the operator “{nom}”?',
    es: '¿Reactivar al operador «{nom}»?',
    ar: 'هل تريد إعادة تفعيل المشغّل «{nom}»؟',
  },
  'Ses sessions en cours seront fermées. Ses appartenances à des tenants ne changent pas.': {
    en: 'Their current sessions will be closed. Their memberships in organizations do not change.',
    es: 'Sus sesiones en curso se cerrarán. Sus pertenencias a organizaciones no cambian.',
    ar: 'ستُغلق جلساته الحالية. ولا تتغيّر عضوياته في المؤسسات.',
  },
  'Ce compte retrouvera l’accès à la console exploitant.': {
    en: 'This account will regain access to the operator console.',
    es: 'Esta cuenta recuperará el acceso a la consola del operador.',
    ar: 'سيستعيد هذا الحساب الوصول إلى وحدة تحكم المشغّل.',
  },
  'Dernier exploitant actif : désactivez-le seulement après avoir ajouté ou réactivé un autre exploitant.': {
    en: 'Last active operator: deactivate them only after adding or reactivating another operator.',
    es: 'Último operador activo: desactívelo solo después de añadir o reactivar a otro operador.',
    ar: 'آخر مشغّل نشط: عطّله فقط بعد إضافة مشغّل آخر أو إعادة تفعيله.',
  },
  '{min} à {max} caractères. Il devra être changé à la première connexion et ne sera plus affiché.': {
    en: '{min} to {max} characters. It must be changed at first sign-in and will not be shown again.',
    es: 'De {min} a {max} caracteres. Deberá cambiarse en el primer inicio de sesión y no se volverá a mostrar.',
    ar: 'من {min} إلى {max} حرفًا. يجب تغييرها عند أول تسجيل دخول ولن تُعرض مرة أخرى.',
  },
  'Le mot de passe doit contenir au moins 12 caractères.': {
    en: 'The password must contain at least 12 characters.',
    es: 'La contraseña debe tener al menos 12 caracteres.',
    ar: 'يجب أن تتكوّن كلمة المرور من 12 حرفًا على الأقل.',
  },
  'Le mot de passe ne peut pas dépasser 72 caractères.': {
    en: 'The password cannot exceed 72 characters.',
    es: 'La contraseña no puede superar los 72 caracteres.',
    ar: 'لا يمكن أن تتجاوز كلمة المرور 72 حرفًا.',
  },
  'Impossible : il ne resterait aucun exploitant actif.': {
    en: 'Not possible: no active operator would remain.',
    es: 'Imposible: no quedaría ningún operador activo.',
    ar: 'غير ممكن: لن يبقى أي مشغّل نشط.',
  },
  'Cet identifiant est déjà utilisé.': {
    en: 'This identifier is already in use.',
    es: 'Este identificador ya está en uso.',
    ar: 'هذا المعرّف مستخدم بالفعل.',
  },
  'Ce compte ne peut pas être réactivé comme exploitant.': {
    en: 'This account cannot be reactivated as an operator.',
    es: 'Esta cuenta no puede reactivarse como operador.',
    ar: 'لا يمكن إعادة تفعيل هذا الحساب كمشغّل.',
  },

  // --- Racines de connecteurs ---
  'Ajouter une racine': { en: 'Add a root', es: 'Añadir una raíz', ar: 'إضافة جذر' },
  'Ajouter la racine': { en: 'Add the root', es: 'Añadir la raíz', ar: 'إضافة الجذر' },
  'Racine ajoutée.': { en: 'Root added.', es: 'Raíz añadida.', ar: 'تمت إضافة الجذر.' },
  'Racine supprimée.': { en: 'Root deleted.', es: 'Raíz eliminada.', ar: 'تم حذف الجذر.' },
  'Aucune racine de connecteur.': {
    en: 'No connector root.',
    es: 'Ninguna raíz de conector.',
    ar: 'لا توجد جذور موصّلات.',
  },
  'Aucune racine pour ce tenant.': {
    en: 'No root for this organization.',
    es: 'Ninguna raíz para esta organización.',
    ar: 'لا توجد جذور لهذه المؤسسة.',
  },
  'Supprimer la racine « {valeur} » ?': {
    en: 'Delete the root “{valeur}”?',
    es: '¿Eliminar la raíz «{valeur}»?',
    ar: 'هل تريد حذف الجذر «{valeur}»؟',
  },
  'Le tenant ne pourra plus l’utiliser pour ses connecteurs. La suppression est tracée au journal.': {
    en: 'The organization will no longer be able to use it for its connectors. The deletion is recorded in the audit log.',
    es: 'La organización ya no podrá usarla para sus conectores. La eliminación queda registrada en el registro de auditoría.',
    ar: 'لن تتمكن المؤسسة من استخدامه لموصّلاتها بعد الآن. ويُسجَّل الحذف في سجل التدقيق.',
  },
  'Filtrer par numéro de tenant': {
    en: 'Filter by organization number',
    es: 'Filtrar por número de organización',
    ar: 'التصفية برقم المؤسسة',
  },
  'Numéro du tenant': { en: 'Organization number', es: 'Número de la organización', ar: 'رقم المؤسسة' },
  'Saisissez le numéro du tenant (entier positif).': {
    en: 'Enter the organization number (positive integer).',
    es: 'Introduzca el número de la organización (entero positivo).',
    ar: 'أدخل رقم المؤسسة (عدد صحيح موجب).',
  },
  Tenant: { en: 'Organization', es: 'Organización', ar: 'المؤسسة' },
  'Tenant n° {id}': { en: 'Organization no. {id}', es: 'Organización n.º {id}', ar: 'المؤسسة رقم {id}' },
  'Racine n° {id}': { en: 'Root no. {id}', es: 'Raíz n.º {id}', ar: 'الجذر رقم {id}' },
  'Invitation n° {id}': { en: 'Invitation no. {id}', es: 'Invitación n.º {id}', ar: 'الدعوة رقم {id}' },
  'Type de racine': { en: 'Root type', es: 'Tipo de raíz', ar: 'نوع الجذر' },
  'Dossier partagé': { en: 'Shared folder', es: 'Carpeta compartida', ar: 'مجلد مشترك' },
  'Hôte autorisé': { en: 'Allowed host', es: 'Host autorizado', ar: 'مضيف مسموح' },
  'Chemin du dossier': { en: 'Folder path', es: 'Ruta de la carpeta', ar: 'مسار المجلد' },
  'Nom ou adresse de l’hôte': { en: 'Host name or address', es: 'Nombre o dirección del host', ar: 'اسم المضيف أو عنوانه' },
  'Nom DNS ou adresse IP, sans schéma, port ni chemin.': {
    en: 'DNS name or IP address, without scheme, port or path.',
    es: 'Nombre DNS o dirección IP, sin esquema, puerto ni ruta.',
    ar: 'اسم DNS أو عنوان IP، دون بروتوكول أو منفذ أو مسار.',
  },
  'Chemin absolu : /dossier, C:\\dossier ou \\\\hote\\partage. Sans « .. ».': {
    en: 'Absolute path: /folder, C:\\folder or \\\\host\\share. No “..”.',
    es: 'Ruta absoluta: /carpeta, C:\\carpeta o \\\\host\\recurso. Sin «..».',
    ar: 'مسار مطلق: /folder أو C:\\folder أو \\\\host\\share. دون «..».',
  },
  'Enregistré sous :': { en: 'Saved as:', es: 'Se guardará como:', ar: 'سيُحفظ باسم:' },
  'Le libellé ne peut pas dépasser 200 caractères.': {
    en: 'The label cannot exceed 200 characters.',
    es: 'La etiqueta no puede superar los 200 caracteres.',
    ar: 'لا يمكن أن تتجاوز التسمية 200 حرف.',
  },
  'Cette racine est déjà attribuée.': {
    en: 'This root is already assigned.',
    es: 'Esta raíz ya está asignada.',
    ar: 'هذا الجذر مُسنَد بالفعل.',
  },
  'Ce dossier recouvre le coffre des archives : choisissez un dossier distinct.': {
    en: 'This folder overlaps the archive vault: choose a separate folder.',
    es: 'Esta carpeta se superpone con la bóveda de archivos: elija una carpeta distinta.',
    ar: 'يتداخل هذا المجلد مع خزنة الأرشيف: اختر مجلدًا مختلفًا.',
  },
  'Ce dossier recoupe la racine d’une autre organisation.': {
    en: 'This folder overlaps another organization’s root.',
    es: 'Esta carpeta se superpone con la raíz de otra organización.',
    ar: 'يتداخل هذا المجلد مع جذر مؤسسة أخرى.',
  },
  'Le chemin est obligatoire.': { en: 'The path is required.', es: 'La ruta es obligatoria.', ar: 'المسار مطلوب.' },
  'Le chemin contient un caractère interdit.': {
    en: 'The path contains a forbidden character.',
    es: 'La ruta contiene un carácter prohibido.',
    ar: 'يحتوي المسار على حرف غير مسموح.',
  },
  'Le chemin est trop long (1000 caractères au plus).': {
    en: 'The path is too long (1,000 characters at most).',
    es: 'La ruta es demasiado larga (1000 caracteres como máximo).',
    ar: 'المسار طويل جدًا (1000 حرف كحد أقصى).',
  },
  'Les préfixes de chemin Windows « \\\\?\\ » et « \\\\.\\ » ne sont pas admis.': {
    en: 'The Windows path prefixes “\\\\?\\” and “\\\\.\\” are not allowed.',
    es: 'No se admiten los prefijos de ruta de Windows «\\\\?\\» y «\\\\.\\».',
    ar: 'لا يُسمح ببادئتَي مسار ويندوز «\\\\?\\» و«\\\\.\\».',
  },
  'Le chemin doit être absolu (/dossier, C:\\dossier ou \\\\hote\\partage).': {
    en: 'The path must be absolute (/folder, C:\\folder or \\\\host\\share).',
    es: 'La ruta debe ser absoluta (/carpeta, C:\\carpeta o \\\\host\\recurso).',
    ar: 'يجب أن يكون المسار مطلقًا (/folder أو C:\\folder أو \\\\host\\share).',
  },
  'Le chemin ne doit pas contenir « .. ».': {
    en: 'The path must not contain “..”.',
    es: 'La ruta no debe contener «..».',
    ar: 'يجب ألا يحتوي المسار على «..».',
  },
  'Le caractère « : » n’est admis que pour la lettre du volume.': {
    en: 'The “:” character is only allowed for the drive letter.',
    es: 'El carácter «:» solo se admite para la letra de la unidad.',
    ar: 'لا يُسمح بالحرف «:» إلا لحرف القرص.',
  },
  'Le chemin contient un caractère interdit sous Windows (< > " | ? *).': {
    en: 'The path contains a character forbidden on Windows (< > " | ? *).',
    es: 'La ruta contiene un carácter prohibido en Windows (< > " | ? *).',
    ar: 'يحتوي المسار على حرف غير مسموح في ويندوز (< > " | ? *).',
  },
  'Un nom de dossier ne doit pas se terminer par un point ou un espace.': {
    en: 'A folder name must not end with a dot or a space.',
    es: 'El nombre de una carpeta no debe terminar en punto ni en espacio.',
    ar: 'يجب ألا ينتهي اسم المجلد بنقطة أو مسافة.',
  },
  'Les noms courts (ex. PROGRA~1) ne sont pas admis : indiquez le nom complet.': {
    en: 'Short names (e.g. PROGRA~1) are not allowed: enter the full name.',
    es: 'No se admiten nombres cortos (p. ej. PROGRA~1): indique el nombre completo.',
    ar: 'لا يُسمح بالأسماء المختصرة (مثل PROGRA~1): أدخل الاسم الكامل.',
  },
  'Les partages administratifs (C$, ADMIN$) ne sont pas admis.': {
    en: 'Administrative shares (C$, ADMIN$) are not allowed.',
    es: 'No se admiten los recursos compartidos administrativos (C$, ADMIN$).',
    ar: 'لا يُسمح بالمشاركات الإدارية (C$ وADMIN$).',
  },
  'Le chemin contient un nom réservé par Windows (CON, NUL, COM1…).': {
    en: 'The path contains a name reserved by Windows (CON, NUL, COM1…).',
    es: 'La ruta contiene un nombre reservado por Windows (CON, NUL, COM1…).',
    ar: 'يحتوي المسار على اسم محجوز في ويندوز (CON وNUL وCOM1…).',
  },
  'Un chemin réseau doit désigner un partage (\\\\hote\\partage).': {
    en: 'A network path must point to a share (\\\\host\\share).',
    es: 'Una ruta de red debe designar un recurso compartido (\\\\host\\recurso).',
    ar: 'يجب أن يشير مسار الشبكة إلى مشاركة (\\\\host\\share).',
  },
  'La racine d’un volume n’est pas admise : choisissez un sous-dossier.': {
    en: 'The root of a volume is not allowed: choose a subfolder.',
    es: 'No se admite la raíz de una unidad: elija una subcarpeta.',
    ar: 'لا يُسمح بجذر القرص: اختر مجلدًا فرعيًا.',
  },
  'L’hôte est obligatoire.': { en: 'The host is required.', es: 'El host es obligatorio.', ar: 'المضيف مطلوب.' },
  'L’hôte est trop long (253 caractères au plus).': {
    en: 'The host is too long (253 characters at most).',
    es: 'El host es demasiado largo (253 caracteres como máximo).',
    ar: 'المضيف طويل جدًا (253 حرفًا كحد أقصى).',
  },
  'Indiquez seulement le nom ou l’adresse de l’hôte, sans schéma, port ni chemin.': {
    en: 'Enter only the host name or address, without scheme, port or path.',
    es: 'Indique solo el nombre o la dirección del host, sin esquema, puerto ni ruta.',
    ar: 'أدخل اسم المضيف أو عنوانه فقط، دون بروتوكول أو منفذ أو مسار.',
  },
  'Le nom d’hôte n’est pas valide.': {
    en: 'The host name is not valid.',
    es: 'El nombre del host no es válido.',
    ar: 'اسم المضيف غير صالح.',
  },

  // --- Journal ---
  Acteur: { en: 'Actor', es: 'Actor', ar: 'المنفّذ' },
  'Tenant concerné': { en: 'Organization concerned', es: 'Organización afectada', ar: 'المؤسسة المعنية' },
  Détails: { en: 'Details', es: 'Detalles', ar: 'التفاصيل' },
  'Numéro du compte acteur': { en: 'Actor account number', es: 'Número de cuenta del actor', ar: 'رقم حساب المنفّذ' },
  'Code de l’action': { en: 'Action code', es: 'Código de la acción', ar: 'رمز الإجراء' },
  Filtrer: { en: 'Filter', es: 'Filtrar', ar: 'تصفية' },
  'Aucune entrée ne correspond à ces filtres.': {
    en: 'No entry matches these filters.',
    es: 'Ninguna entrada coincide con estos filtros.',
    ar: 'لا توجد أي مدخلة تطابق عوامل التصفية هذه.',
  },
  'Le journal est vide.': { en: 'The audit log is empty.', es: 'El registro de auditoría está vacío.', ar: 'سجل التدقيق فارغ.' },
  'Le numéro du tenant doit être un entier positif.': {
    en: 'The organization number must be a positive integer.',
    es: 'El número de la organización debe ser un entero positivo.',
    ar: 'يجب أن يكون رقم المؤسسة عددًا صحيحًا موجبًا.',
  },
  'Le numéro du compte doit être un entier positif.': {
    en: 'The account number must be a positive integer.',
    es: 'El número de cuenta debe ser un entero positivo.',
    ar: 'يجب أن يكون رقم الحساب عددًا صحيحًا موجبًا.',
  },
  'Le code de l’action ne peut pas dépasser 80 caractères.': {
    en: 'The action code cannot exceed 80 characters.',
    es: 'El código de la acción no puede superar los 80 caracteres.',
    ar: 'لا يمكن أن يتجاوز رمز الإجراء 80 حرفًا.',
  },

  // --- Réglages IA d'un tenant (part exploitant) ---
  'Retour à la fiche du tenant': {
    en: 'Back to the organization page',
    es: 'Volver a la ficha de la organización',
    ar: 'العودة إلى بطاقة المؤسسة',
  },
  'Réglages enregistrés.': { en: 'Settings saved.', es: 'Ajustes guardados.', ar: 'تم حفظ الإعدادات.' },
  'Le mode d’IA et le masquage des données sont réglés par le tenant lui-même : ils ne sont pas modifiables ici.': {
    en: 'The AI mode and data masking are set by the organization itself: they cannot be changed here.',
    es: 'El modo de IA y el enmascaramiento de datos los define la propia organización: no se pueden modificar aquí.',
    ar: 'تضبط المؤسسة نفسها وضع الذكاء الاصطناعي وإخفاء البيانات: لا يمكن تعديلهما هنا.',
  },
  'Fournisseur et point d’accès renseignés': {
    en: 'Provider and endpoint set',
    es: 'Proveedor y punto de acceso definidos',
    ar: 'تم تحديد المزوّد ونقطة الوصول',
  },
  'Fournisseur ou point d’accès non renseigné': {
    en: 'Provider or endpoint not set',
    es: 'Proveedor o punto de acceso sin definir',
    ar: 'لم يُحدَّد المزوّد أو نقطة الوصول',
  },
  'Dernière modification : {date}': {
    en: 'Last modified: {date}',
    es: 'Última modificación: {date}',
    ar: 'آخر تعديل: {date}',
  },
  Fournisseur: { en: 'Provider', es: 'Proveedor', ar: 'المزوّد' },
  'Modèle d’embeddings': { en: 'Embedding model', es: 'Modelo de embeddings', ar: 'نموذج التضمين' },
  'Point d’accès du modèle': { en: 'Model endpoint', es: 'Punto de acceso del modelo', ar: 'نقطة وصول النموذج' },
  'Référence de la clé d’API': { en: 'API key reference', es: 'Referencia de la clave de API', ar: 'مرجع مفتاح API' },
  'Une référence est enregistrée mais n’est pas affichée. Saisissez-en une nouvelle pour la remplacer.': {
    en: 'A reference is saved but is not shown. Enter a new one to replace it.',
    es: 'Hay una referencia guardada pero no se muestra. Introduzca una nueva para reemplazarla.',
    ar: 'هناك مرجع محفوظ لكنه غير معروض. أدخل مرجعًا جديدًا لاستبداله.',
  },
  'Nom de la variable du serveur qui contient la clé (OPENAI_API_KEY ou GED_AI_…). Ne saisissez jamais la clé elle-même.': {
    en: 'Name of the server variable that holds the key (OPENAI_API_KEY or GED_AI_…). Never enter the key itself.',
    es: 'Nombre de la variable del servidor que contiene la clave (OPENAI_API_KEY o GED_AI_…). No introduzca nunca la clave en sí.',
    ar: 'اسم متغيّر الخادم الذي يحتوي على المفتاح (OPENAI_API_KEY أو GED_AI_…). لا تُدخل المفتاح نفسه أبدًا.',
  },
  'Seuil d’application automatique': {
    en: 'Automatic application threshold',
    es: 'Umbral de aplicación automática',
    ar: 'عتبة التطبيق التلقائي',
  },
  'Nombre de 0 à 1. Laissez vide pour ne pas fixer de seuil.': {
    en: 'A number from 0 to 1. Leave empty to set no threshold.',
    es: 'Un número de 0 a 1. Déjelo vacío para no fijar un umbral.',
    ar: 'رقم من 0 إلى 1. اتركه فارغًا لعدم تحديد عتبة.',
  },
  'Délai d’attente (secondes)': { en: 'Timeout (seconds)', es: 'Tiempo de espera (segundos)', ar: 'مهلة الانتظار (بالثواني)' },
  'Le fournisseur ne peut pas dépasser 50 caractères.': {
    en: 'The provider cannot exceed 50 characters.',
    es: 'El proveedor no puede superar los 50 caracteres.',
    ar: 'لا يمكن أن يتجاوز اسم المزوّد 50 حرفًا.',
  },
  'Le nom du modèle ne peut pas dépasser 200 caractères.': {
    en: 'The model name cannot exceed 200 characters.',
    es: 'El nombre del modelo no puede superar los 200 caracteres.',
    ar: 'لا يمكن أن يتجاوز اسم النموذج 200 حرف.',
  },
  'Le point d’accès ne peut pas dépasser 500 caractères.': {
    en: 'The endpoint cannot exceed 500 characters.',
    es: 'El punto de acceso no puede superar los 500 caracteres.',
    ar: 'لا يمكن أن تتجاوز نقطة الوصول 500 حرف.',
  },
  'Le point d’accès doit être une URL http ou https valide, sans identifiant ni mot de passe.': {
    en: 'The endpoint must be a valid http or https URL, without username or password.',
    es: 'El punto de acceso debe ser una URL http o https válida, sin usuario ni contraseña.',
    ar: 'يجب أن تكون نقطة الوصول عنوان URL صالحًا بصيغة http أو https، دون اسم مستخدم أو كلمة مرور.',
  },
  'Référence invalide : OPENAI_API_KEY, ou un nom commençant par GED_AI_ (majuscules, chiffres et _).': {
    en: 'Invalid reference: OPENAI_API_KEY, or a name starting with GED_AI_ (capitals, digits and _).',
    es: 'Referencia no válida: OPENAI_API_KEY, o un nombre que empiece por GED_AI_ (mayúsculas, dígitos y _).',
    ar: 'مرجع غير صالح: OPENAI_API_KEY، أو اسم يبدأ بـ GED_AI_ (أحرف كبيرة وأرقام و_).',
  },
  'Le seuil doit être un nombre entre 0 et 1.': {
    en: 'The threshold must be a number between 0 and 1.',
    es: 'El umbral debe ser un número entre 0 y 1.',
    ar: 'يجب أن تكون العتبة رقمًا بين 0 و1.',
  },
  'Le délai doit être un entier entre 1 et 600 secondes.': {
    en: 'The timeout must be a whole number between 1 and 600 seconds.',
    es: 'El tiempo de espera debe ser un entero entre 1 y 600 segundos.',
    ar: 'يجب أن تكون المهلة عددًا صحيحًا بين 1 و600 ثانية.',
  },
} satisfies Messages;

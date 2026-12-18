import type { Messages } from '../types';

/** Zone « platform » (exploitant de la plateforme, organisations, racines, clés d'agent de numérisation, IA par organisation) : voir ../README.md (clé = texte français exact). */
export default {
  // ---- Exploitants et sessions ----------------------------------------------------------------
  "L'identifiant ne doit ni contenir d'espace ni avoir la forme d'une adresse e-mail": {
    en: 'The identifier must contain no spaces and must not look like an email address',
    es: 'El identificador no debe contener espacios ni tener forma de dirección de correo electrónico',
    ar: 'يجب ألا يحتوي المعرّف على مسافات، ولا أن يكون على شكل عنوان بريد إلكتروني',
  },
  'Impossible : il ne resterait aucun exploitant actif': {
    en: 'Impossible: no active operator would remain',
    es: 'Imposible: no quedaría ningún operador activo',
    ar: 'تعذّر ذلك: لن يبقى أي مشغّل نشط',
  },
  'Ce compte ne peut pas être réactivé comme exploitant': {
    en: 'This account cannot be reactivated as an operator',
    es: 'Esta cuenta no se puede reactivar como operador',
    ar: 'لا يمكن إعادة تفعيل هذا الحساب كمشغّل',
  },
  'Session expirée, veuillez vous reconnecter.': {
    en: 'Session expired, please sign in again.',
    es: 'La sesión ha caducado. Vuelva a iniciar sesión.',
    ar: 'انتهت الجلسة، يُرجى تسجيل الدخول مجددًا.',
  },

  // ---- Invitations d'administrateur d'organisation --------------------------------------------
  'Invitation introuvable': {
    en: 'Invitation not found',
    es: 'Invitación no encontrada',
    ar: 'الدعوة غير موجودة',
  },
  "Cette invitation n'est plus en attente": {
    en: 'This invitation is no longer pending',
    es: 'Esta invitación ya no está pendiente',
    ar: 'لم تعد هذه الدعوة في انتظار الرد',
  },
  "La référence de l'accord écrit du contact est obligatoire": {
    en: "The reference of the contact's written agreement is required",
    es: 'La referencia del acuerdo escrito del contacto es obligatoria',
    ar: 'مرجع الاتفاق الكتابي مع جهة الاتصال مطلوب',
  },
  'Organisation introuvable': {
    en: 'Organization not found',
    es: 'Organización no encontrada',
    ar: 'المؤسسة غير موجودة',
  },
  'Cette organisation a encore un administrateur qui peut se connecter': {
    en: 'This organization still has an administrator who can sign in',
    es: 'Esta organización todavía tiene un administrador que puede iniciar sesión',
    ar: 'ما زال لدى هذه المؤسسة مسؤول يستطيع تسجيل الدخول',
  },
  "Cette organisation n'a pas d'adresse de contact : l'accord écrit ne peut pas être vérifié": {
    en: 'This organization has no contact address: the written agreement cannot be verified',
    es: 'Esta organización no tiene dirección de contacto: no se puede verificar el acuerdo escrito',
    ar: 'لا يوجد عنوان اتصال لهذه المؤسسة: يتعذّر التحقق من الاتفاق الكتابي',
  },
  'Cette organisation a déjà des membres : la création directe est réservée à une organisation neuve': {
    en: 'This organization already has members: direct creation is reserved for a new organization',
    es: 'Esta organización ya tiene miembros: la creación directa está reservada a una organización nueva',
    ar: 'هذه المؤسسة تضم أعضاء بالفعل: الإنشاء المباشر مخصّص لمؤسسة جديدة',
  },
  "Le jeu de départ de cette organisation est incomplet : rôle ou groupe d'administration introuvable": {
    en: 'The starting set of this organization is incomplete: administration role or group not found',
    es: 'El conjunto inicial de esta organización está incompleto: no se encuentra el rol o grupo de administración',
    ar: 'مجموعة البداية لهذه المؤسسة ناقصة: لم يُعثر على دور أو مجموعة الإدارة',
  },

  // ---- Courriels d'invitation (administrateur de dépannage) -----------------------------------
  'Invitation à administrer {tenant}': {
    en: 'Invitation to administer {tenant}',
    es: 'Invitación para administrar {tenant}',
    ar: 'دعوة لإدارة {tenant}',
  },
  "Vous êtes invité à administrer l'espace « {tenant} » pour une opération de dépannage.": {
    en: 'You have been invited to administer the organization « {tenant} » for a troubleshooting operation.',
    es: 'Ha sido invitado a administrar la organización « {tenant} » para una operación de soporte técnico.',
    ar: 'أنت مدعوّ لإدارة المؤسسة « {tenant} » في إطار عملية لمعالجة عطل.',
  },
  "Vous êtes invité à administrer l'espace « {tenant} ».": {
    en: 'You have been invited to administer the organization « {tenant} ».',
    es: 'Ha sido invitado a administrar la organización « {tenant} ».',
    ar: 'أنت مدعوّ لإدارة المؤسسة « {tenant} ».',
  },
  "Valable jusqu'au": {
    en: 'Valid until',
    es: 'Válida hasta',
    ar: 'صالحة حتى',
  },
  "Accepter l'invitation": {
    en: 'Accept the invitation',
    es: 'Aceptar la invitación',
    ar: 'قبول الدعوة',
  },
  "Ce lien est personnel. Si vous n'attendiez pas ce message, ignorez-le.": {
    en: 'This link is personal. If you were not expecting this message, ignore it.',
    es: 'Este enlace es personal. Si no esperaba este mensaje, ignórelo.',
    ar: 'هذا الرابط شخصي. إن لم تكن تنتظر هذه الرسالة فتجاهلها.',
  },
  'Administrateur de dépannage invité': {
    en: 'Troubleshooting administrator invited',
    es: 'Administrador de soporte invitado',
    ar: 'تمت دعوة مسؤول لمعالجة الأعطال',
  },
  'Administrateur de dépannage invité pour {tenant}': {
    en: 'Troubleshooting administrator invited for {tenant}',
    es: 'Administrador de soporte invitado para {tenant}',
    ar: 'تمت دعوة مسؤول لمعالجة الأعطال للمؤسسة {tenant}',
  },
  "L'exploitant de la plateforme a invité {email} à administrer l'espace « {tenant} », avec votre accord écrit.": {
    en: 'The platform operator has invited {email} to administer the organization « {tenant} », with your written agreement.',
    es: 'El operador de la plataforma ha invitado a {email} a administrar la organización « {tenant} », con su acuerdo escrito.',
    ar: 'دعا مشغّل المنصة {email} لإدارة المؤسسة « {tenant} »، بموافقتك الكتابية.',
  },
  "Si vous ne reconnaissez pas cette demande, contactez l'exploitant sans attendre.": {
    en: 'If you do not recognize this request, contact the operator without delay.',
    es: 'Si no reconoce esta solicitud, póngase en contacto con el operador sin demora.',
    ar: 'إن لم تتعرّف على هذا الطلب فاتصل بالمشغّل دون تأخير.',
  },

  // ---- Organisations (profil, création, cycle de vie) -----------------------------------------
  'Au moins un champ à modifier est attendu': {
    en: 'At least one field to modify is required',
    es: 'Se requiere al menos un campo que modificar',
    ar: 'يجب تحديد حقل واحد على الأقل للتعديل',
  },
  'Nom indisponible': {
    en: 'Name unavailable',
    es: 'Nombre no disponible',
    ar: 'الاسم غير متاح',
  },
  'Identifiant court invalide (minuscules, chiffres et tirets)': {
    en: 'Invalid short identifier (lowercase letters, digits and hyphens)',
    es: 'Identificador corto no válido (minúsculas, cifras y guiones)',
    ar: 'معرّف مختصر غير صالح (أحرف صغيرة وأرقام وشرطات)',
  },
  'Code pays à deux lettres attendu': {
    en: 'A two-letter country code is expected',
    es: 'Se espera un código de país de dos letras',
    ar: 'يُنتظر رمز بلد من حرفين',
  },
  'Fuseau horaire inconnu': {
    en: 'Unknown time zone',
    es: 'Zona horaria desconocida',
    ar: 'منطقة زمنية غير معروفة',
  },
  'Un tenant porte déjà ce nom': {
    en: 'An organization already has this name',
    es: 'Ya existe una organización con este nombre',
    ar: 'توجد مؤسسة تحمل هذا الاسم بالفعل',
  },
  'Un tenant porte déjà cet identifiant court': {
    en: 'An organization already uses this short identifier',
    es: 'Ya existe una organización con este identificador corto',
    ar: 'توجد مؤسسة تستخدم هذا المعرّف المختصر بالفعل',
  },
  "Cet identifiant d'administrateur est déjà utilisé": {
    en: 'This administrator identifier is already in use',
    es: 'Este identificador de administrador ya está en uso',
    ar: 'معرّف المسؤول هذا مستخدم بالفعل',
  },
  'Cette clé de création a déjà servi pour un autre tenant': {
    en: 'This creation key has already been used for another organization',
    es: 'Esta clave de creación ya se ha utilizado para otra organización',
    ar: 'مفتاح الإنشاء هذا استُخدم من قبل لمؤسسة أخرى',
  },
  "Ce nom d'organisation est déjà utilisé": {
    en: 'This organization name is already in use',
    es: 'Este nombre de organización ya está en uso',
    ar: 'اسم المؤسسة هذا مستخدم بالفعل',
  },

  // ---- Clés d'agent de numérisation -----------------------------------------------------------
  'Cette clé est déjà révoquée : émettez une nouvelle clé.': {
    en: 'This key has already been revoked: issue a new key.',
    es: 'Esta clave ya está revocada: emita una nueva clave.',
    ar: 'هذا المفتاح مُلغى بالفعل: أصدر مفتاحًا جديدًا.',
  },
  "Cette première clé remplace la clé d'installation : celle-ci cesse de valoir. Mettez à jour les agents de numérisation.": {
    en: 'This first key replaces the installation key: the latter stops being valid. Update the scanning agents.',
    es: 'Esta primera clave sustituye a la clave de instalación, que deja de ser válida. Actualice los agentes de digitalización.',
    ar: 'يحلّ هذا المفتاح الأول محل مفتاح التثبيت، فيتوقف الأخير عن العمل. حدّث وكلاء المسح الضوئي.',
  },
  'Clé introuvable': {
    en: 'Key not found',
    es: 'Clave no encontrada',
    ar: 'المفتاح غير موجود',
  },
  'Nombre maximal de clés actives atteint : révoquez une clé avant d’en émettre une autre.': {
    en: 'Maximum number of active keys reached: revoke a key before issuing another one.',
    es: 'Se ha alcanzado el número máximo de claves activas: revoque una clave antes de emitir otra.',
    ar: 'تم بلوغ الحد الأقصى من المفاتيح النشطة: ألغِ مفتاحًا قبل إصدار مفتاح آخر.',
  },

  // ---- Racines de connecteurs -----------------------------------------------------------------
  'Cette racine est déjà attribuée': {
    en: 'This root is already assigned',
    es: 'Esta raíz ya está asignada',
    ar: 'هذا الجذر مُسنَد بالفعل',
  },
  'Ce dossier recoupe la racine d’une autre organisation.': {
    en: 'This folder overlaps the root of another organization.',
    es: 'Esta carpeta se superpone con la raíz de otra organización.',
    ar: 'يتداخل هذا المجلد مع جذر مؤسسة أخرى.',
  },
  'Racine introuvable': {
    en: 'Root not found',
    es: 'Raíz no encontrada',
    ar: 'الجذر غير موجود',
  },
  // Messages de validation d'un chemin (connector-root-path.ts, passés à t() par le service).
  'Le chemin est obligatoire.': {
    en: 'The path is required.',
    es: 'La ruta es obligatoria.',
    ar: 'المسار مطلوب.',
  },
  'Le chemin contient un caractère interdit.': {
    en: 'The path contains a forbidden character.',
    es: 'La ruta contiene un carácter no permitido.',
    ar: 'يحتوي المسار على حرف غير مسموح به.',
  },
  'Le chemin est trop long (1000 caractères au plus).': {
    en: 'The path is too long (1000 characters at most).',
    es: 'La ruta es demasiado larga (1000 caracteres como máximo).',
    ar: 'المسار طويل جدًا (1000 حرف كحد أقصى).',
  },
  'Le chemin doit être absolu (/dossier, C:\\dossier ou \\\\hote\\partage).': {
    en: 'The path must be absolute (/folder, C:\\folder or \\\\host\\share).',
    es: 'La ruta debe ser absoluta (/carpeta, C:\\carpeta o \\\\servidor\\recurso).',
    ar: 'يجب أن يكون المسار مطلقًا (/مجلد أو C:\\مجلد أو \\\\مضيف\\مشاركة).',
  },
  'Le chemin ne doit pas contenir « .. ».': {
    en: 'The path must not contain « .. ».',
    es: 'La ruta no debe contener « .. ».',
    ar: 'يجب ألا يحتوي المسار على « .. ».',
  },
  'Un chemin réseau doit désigner un partage (\\\\hote\\partage).': {
    en: 'A network path must designate a share (\\\\host\\share).',
    es: 'Una ruta de red debe designar un recurso compartido (\\\\servidor\\recurso).',
    ar: 'يجب أن يشير المسار الشبكي إلى مشاركة (\\\\مضيف\\مشاركة).',
  },
  'La racine d’un volume n’est pas admise : choisissez un sous-dossier.': {
    en: 'The root of a volume is not allowed: choose a subfolder.',
    es: 'La raíz de un volumen no está permitida: elija una subcarpeta.',
    ar: 'لا يُقبل جذر وحدة التخزين: اختر مجلدًا فرعيًا.',
  },
  'L’hôte est obligatoire.': {
    en: 'The host is required.',
    es: 'El host es obligatorio.',
    ar: 'المضيف مطلوب.',
  },
  'L’hôte est trop long (253 caractères au plus).': {
    en: 'The host is too long (253 characters at most).',
    es: 'El host es demasiado largo (253 caracteres como máximo).',
    ar: 'اسم المضيف طويل جدًا (253 حرفًا كحد أقصى).',
  },
  'Indiquez seulement le nom ou l’adresse de l’hôte, sans schéma, port ni chemin.': {
    en: 'Enter only the host name or address, without scheme, port or path.',
    es: 'Indique solo el nombre o la dirección del host, sin esquema, puerto ni ruta.',
    ar: 'أدخل اسم المضيف أو عنوانه فقط، دون مخطط أو منفذ أو مسار.',
  },
  'Le nom d’hôte n’est pas valide.': {
    en: 'The host name is not valid.',
    es: 'El nombre de host no es válido.',
    ar: 'اسم المضيف غير صالح.',
  },

  // ---- IA de l'organisation (part exploitant et politique) -------------------------------------
  'URL http ou https valide, sans identifiants, attendue': {
    en: 'A valid http or https URL, without credentials, is expected',
    es: 'Se espera una URL http o https válida, sin credenciales',
    ar: 'يُنتظر عنوان URL صالح بصيغة http أو https، دون بيانات اعتماد',
  },
  "Ce réglage est fixé par l'exploitant de la plateforme.": {
    en: 'This setting is set by the platform operator.',
    es: 'Este ajuste lo establece el operador de la plataforma.',
    ar: 'يحدّد هذا الإعداد مشغّل المنصة.',
  },
  'Réglage inconnu.': {
    en: 'Unknown setting.',
    es: 'Ajuste desconocido.',
    ar: 'إعداد غير معروف.',
  },
  "Le mode local n'est pas disponible : l'exploitant n'a pas encore fixé le point d'accès du modèle.": {
    en: 'Local mode is not available: the operator has not yet set the model access point.',
    es: 'El modo local no está disponible: el operador aún no ha configurado el punto de acceso del modelo.',
    ar: 'وضع التشغيل المحلي غير متاح: لم يحدّد المشغّل بعد نقطة الوصول إلى النموذج.',
  },
  "Le mode cloud n'est pas disponible : l'exploitant n'a pas encore fixé le fournisseur.": {
    en: 'Cloud mode is not available: the operator has not yet set the provider.',
    es: 'El modo nube no está disponible: el operador aún no ha configurado el proveedor.',
    ar: 'وضع السحابة غير متاح: لم يحدّد المشغّل بعد المزوّد.',
  },
  'Le masquage des données est obligatoire en mode cloud.': {
    en: 'Data masking is mandatory in cloud mode.',
    es: 'El enmascaramiento de datos es obligatorio en modo nube.',
    ar: 'إخفاء البيانات إلزامي في وضع السحابة.',
  },
  "Mode d'usage de l'IA inconnu.": {
    en: 'Unknown AI usage mode.',
    es: 'Modo de uso de la IA desconocido.',
    ar: 'وضع استخدام الذكاء الاصطناعي غير معروف.',
  },
  'Les préfixes de chemin Windows « \\\\?\\ » et « \\\\.\\ » ne sont pas admis.': {
    en: 'Windows path prefixes « \\\\?\\ » and « \\\\.\\ » are not allowed.',
    es: 'Los prefijos de ruta de Windows « \\\\?\\ » y « \\\\.\\ » no se admiten.',
    ar: 'بادئتا مسار ويندوز « \\\\?\\ » و« \\\\.\\ » غير مقبولتين.',
  },
  'Un nom de dossier ne doit pas se terminer par un point ou un espace.': {
    en: 'A folder name must not end with a dot or a space.',
    es: 'Un nombre de carpeta no debe terminar con un punto o un espacio.',
    ar: 'يجب ألا ينتهي اسم المجلد بنقطة أو بمسافة.',
  },
  'Les noms courts (ex. PROGRA~1) ne sont pas admis : indiquez le nom complet.': {
    en: 'Short names (e.g. PROGRA~1) are not allowed: enter the full name.',
    es: 'Los nombres cortos (p. ej. PROGRA~1) no se admiten: indique el nombre completo.',
    ar: 'الأسماء المختصرة (مثل PROGRA~1) غير مقبولة: أدخل الاسم الكامل.',
  },
  'Les partages administratifs (C$, ADMIN$) ne sont pas admis.': {
    en: 'Administrative shares (C$, ADMIN$) are not allowed.',
    es: 'No se admiten los recursos compartidos administrativos (C$, ADMIN$).',
    ar: 'المشاركات الإدارية (C$، ADMIN$) غير مقبولة.',
  },
  'Le caractère « : » n’est admis que pour la lettre du volume.': {
    en: 'The « : » character is only allowed for the drive letter.',
    es: 'El carácter « : » solo se admite para la letra de la unidad.',
    ar: 'الحرف « : » مقبول فقط لحرف القرص.',
  },
  'Le chemin contient un caractère interdit sous Windows (< > " | ? *).': {
    en: 'The path contains a character not allowed on Windows (< > " | ? *).',
    es: 'La ruta contiene un carácter no permitido en Windows (< > " | ? *).',
    ar: 'يحتوي المسار على حرف غير مسموح به في ويندوز (< > " | ? *).',
  },
  'Le chemin contient un nom réservé par Windows (CON, NUL, COM1…).': {
    en: 'The path contains a name reserved by Windows (CON, NUL, COM1…).',
    es: 'La ruta contiene un nombre reservado por Windows (CON, NUL, COM1…).',
    ar: 'يحتوي المسار على اسم محجوز في ويندوز (CON وNUL وCOM1…).',
  },
} satisfies Messages;

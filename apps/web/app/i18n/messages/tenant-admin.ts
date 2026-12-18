import type { Messages } from '../types';

/** Traductions de la zone « tenant-admin » (socle multi-tenant, lot G) : clé = texte français. Voir ../README.md. */
export default {
  // --- Profil de l'organisation ---------------------------------------------------------------
  'Profil de l’organisation enregistré': {
    en: 'Organization profile saved',
    es: 'Perfil de la organización guardado',
    ar: 'تم حفظ ملف المؤسسة',
  },
  'Réservé aux administrateurs de l’organisation.': {
    en: 'Reserved for the organization’s administrators.',
    es: 'Reservado a los administradores de la organización.',
    ar: 'مخصّص لمديري المؤسسة.',
  },
  'Le chargement du profil a échoué': {
    en: 'The profile could not be loaded',
    es: 'No se pudo cargar el perfil',
    ar: 'تعذّر تحميل الملف',
  },
  'Identité': { en: 'Identity', es: 'Identidad', ar: 'الهوية' },
  'Nom de l’organisation': { en: 'Organization name', es: 'Nombre de la organización', ar: 'اسم المؤسسة' },
  'Raison sociale': { en: 'Legal name', es: 'Razón social', ar: 'الاسم القانوني' },
  'Cet identifiant est fixé à l’ouverture de l’organisation et ne peut pas être modifié.': {
    en: 'This identifier is set when the organization is opened and cannot be changed.',
    es: 'Este identificador se fija al abrir la organización y no se puede modificar.',
    ar: 'يُحدَّد هذا المعرّف عند فتح المؤسسة ولا يمكن تغييره.',
  },
  'Coordonnées': { en: 'Contact details', es: 'Datos de contacto', ar: 'بيانات الاتصال' },
  'Adresse postale': { en: 'Postal address', es: 'Dirección postal', ar: 'العنوان البريدي' },
  'Pays': { en: 'Country', es: 'País', ar: 'البلد' },
  'Code du pays sur deux lettres, par exemple GN.': {
    en: 'Two-letter country code, for example GN.',
    es: 'Código del país de dos letras, por ejemplo GN.',
    ar: 'رمز البلد من حرفين، مثل GN.',
  },
  'La langue et le fuseau horaire de l’organisation ne sont pas modifiables ici.': {
    en: 'The organization’s language and time zone cannot be changed here.',
    es: 'El idioma y la zona horaria de la organización no se pueden modificar aquí.',
    ar: 'لا يمكن تغيير لغة المؤسسة ومنطقتها الزمنية من هنا.',
  },
  'Saisissez le nom de l’organisation (2 caractères au moins).': {
    en: 'Enter the organization name (at least 2 characters).',
    es: 'Introduzca el nombre de la organización (al menos 2 caracteres).',
    ar: 'أدخل اسم المؤسسة (حرفان على الأقل).',
  },
  'Ce champ est trop long.': { en: 'This field is too long.', es: 'Este campo es demasiado largo.', ar: 'هذا الحقل أطول من اللازم.' },
  'Cette adresse e-mail n’est pas valide.': {
    en: 'This email address is not valid.',
    es: 'Este correo electrónico no es válido.',
    ar: 'عنوان البريد الإلكتروني هذا غير صالح.',
  },
  'Saisissez le code du pays sur deux lettres (par exemple GN).': {
    en: 'Enter the two-letter country code (for example GN).',
    es: 'Introduzca el código del país de dos letras (por ejemplo GN).',
    ar: 'أدخل رمز البلد من حرفين (مثل GN).',
  },

  // --- Clés d'agent de numérisation ----------------------------------------------------------
  'Émission impossible.': { en: 'The key could not be issued.', es: 'No se pudo emitir la clave.', ar: 'تعذّر إصدار المفتاح.' },
  'Renouveler la clé « {name} » ?': {
    en: 'Renew the key “{name}”?',
    es: '¿Renovar la clave «{name}»?',
    ar: 'تجديد المفتاح «{name}»؟',
  },
  'Une nouvelle clé est émise et l’ancienne cesse de fonctionner immédiatement : mettez à jour les agents de numérisation qui l’utilisent.': {
    en: 'A new key is issued and the old one stops working immediately: update the scan agents that use it.',
    es: 'Se emite una clave nueva y la anterior deja de funcionar de inmediato: actualice los agentes de digitalización que la usan.',
    ar: 'يُصدَر مفتاح جديد ويتوقف المفتاح القديم عن العمل فورًا: حدّث وكلاء المسح الضوئي الذين يستخدمونه.',
  },
  'Renouveler': { en: 'Renew', es: 'Renovar', ar: 'تجديد' },
  'Révoquer la clé « {name} » ?': {
    en: 'Revoke the key “{name}”?',
    es: '¿Revocar la clave «{name}»?',
    ar: 'إلغاء المفتاح «{name}»؟',
  },
  'Les agents de numérisation qui utilisent cette clé ne pourront plus se connecter. Cette action est définitive.': {
    en: 'Scan agents that use this key will no longer be able to connect. This action is final.',
    es: 'Los agentes de digitalización que usan esta clave ya no podrán conectarse. Esta acción es definitiva.',
    ar: 'لن يتمكن وكلاء المسح الضوئي الذين يستخدمون هذا المفتاح من الاتصال بعد الآن. هذا الإجراء نهائي.',
  },
  'Clé révoquée': { en: 'Key revoked', es: 'Clave revocada', ar: 'تم إلغاء المفتاح' },
  'Clé copiée': { en: 'Key copied', es: 'Clave copiada', ar: 'تم نسخ المفتاح' },
  'Préfixe': { en: 'Prefix', es: 'Prefijo', ar: 'البادئة' },
  'Dernière utilisation': { en: 'Last used', es: 'Último uso', ar: 'آخر استخدام' },
  'Active': { en: 'Active', es: 'Activa', ar: 'نشط' },
  'Actions': { en: 'Actions', es: 'Acciones', ar: 'الإجراءات' },
  'Émettre une clé': { en: 'Issue a key', es: 'Emitir una clave', ar: 'إصدار مفتاح' },
  'Clés d’agent de numérisation': { en: 'Scan agent keys', es: 'Claves de agente de digitalización', ar: 'مفاتيح وكيل المسح الضوئي' },
  'Le chargement des clés a échoué': {
    en: 'The keys could not be loaded',
    es: 'No se pudieron cargar las claves',
    ar: 'تعذّر تحميل المفاتيح',
  },
  'L’ancienne clé unique d’installation est encore utilisée par vos agents.': {
    en: 'Your agents still use the old single installation key.',
    es: 'Sus agentes todavía usan la antigua clave única de instalación.',
    ar: 'لا يزال وكلاؤك يستخدمون مفتاح التثبيت الوحيد القديم.',
  },
  'Dès que vous émettez votre première clé, l’ancienne clé cesse de fonctionner. Préparez la mise à jour des agents de numérisation.': {
    en: 'As soon as you issue your first key, the old key stops working. Prepare to update the scan agents.',
    es: 'En cuanto emita su primera clave, la antigua deja de funcionar. Prepare la actualización de los agentes de digitalización.',
    ar: 'بمجرد إصدار أول مفتاح لك يتوقف المفتاح القديم عن العمل. استعدّ لتحديث وكلاء المسح الضوئي.',
  },
  'Le nombre maximal de {max} clés actives est atteint. Révoquez une clé avant d’en émettre une autre.': {
    en: 'The maximum of {max} active keys has been reached. Revoke a key before issuing another.',
    es: 'Se ha alcanzado el máximo de {max} claves activas. Revoque una clave antes de emitir otra.',
    ar: 'تم بلوغ الحد الأقصى وهو {max} مفتاحًا نشطًا. ألغِ مفتاحًا قبل إصدار مفتاح آخر.',
  },
  'Aucune clé d’agent de numérisation': {
    en: 'No scan agent key',
    es: 'Ninguna clave de agente de digitalización',
    ar: 'لا يوجد مفتاح وكيل مسح ضوئي',
  },
  'Émettre': { en: 'Issue', es: 'Emitir', ar: 'إصدار' },
  'Libellé de la clé': { en: 'Key label', es: 'Etiqueta de la clave', ar: 'تسمية المفتاح' },
  'Par exemple le nom du poste ou du site où l’agent est installé.': {
    en: 'For example the name of the workstation or site where the agent is installed.',
    es: 'Por ejemplo, el nombre del puesto o del sitio donde está instalado el agente.',
    ar: 'مثلًا اسم المحطة أو الموقع الذي ثُبّت فيه الوكيل.',
  },
  'Clé renouvelée': { en: 'Key renewed', es: 'Clave renovada', ar: 'تم تجديد المفتاح' },
  'Clé émise': { en: 'Key issued', es: 'Clave emitida', ar: 'تم إصدار المفتاح' },
  'Cette clé ne sera plus jamais affichée. Copiez-la maintenant et conservez-la en lieu sûr.': {
    en: 'This key will never be shown again. Copy it now and keep it in a safe place.',
    es: 'Esta clave no se volverá a mostrar nunca. Cópiela ahora y guárdela en un lugar seguro.',
    ar: 'لن يُعرض هذا المفتاح مرة أخرى أبدًا. انسخه الآن واحتفظ به في مكان آمن.',
  },
  'L’ancienne clé « {name} » a cessé de fonctionner. Mettez à jour les agents qui l’utilisaient.': {
    en: 'The old key “{name}” has stopped working. Update the agents that used it.',
    es: 'La clave anterior «{name}» ha dejado de funcionar. Actualice los agentes que la usaban.',
    ar: 'توقف المفتاح القديم «{name}» عن العمل. حدّث الوكلاء الذين كانوا يستخدمونه.',
  },
  'Cette première clé remplace la clé d’installation : celle-ci cesse de valoir. Mettez à jour les agents de numérisation.': {
    en: 'This first key replaces the installation key, which is no longer valid. Update the scan agents.',
    es: 'Esta primera clave sustituye a la clave de instalación, que deja de ser válida. Actualice los agentes de digitalización.',
    ar: 'يحلّ هذا المفتاح الأول محلّ مفتاح التثبيت الذي لم يعد صالحًا. حدّث وكلاء المسح الضوئي.',
  },
  'Clé en clair': { en: 'Key in plain text', es: 'Clave en texto claro', ar: 'المفتاح بنص واضح' },
  'Copier la clé': { en: 'Copy the key', es: 'Copiar la clave', ar: 'نسخ المفتاح' },
  'La copie automatique a échoué. Sélectionnez la clé et copiez-la à la main.': {
    en: 'Automatic copy failed. Select the key and copy it manually.',
    es: 'Falló la copia automática. Seleccione la clave y cópiela manualmente.',
    ar: 'فشل النسخ التلقائي. حدّد المفتاح وانسخه يدويًا.',
  },
  'J’ai copié la clé': { en: 'I have copied the key', es: 'He copiado la clave', ar: 'لقد نسخت المفتاح' },
  '{count} clés actives sur {max}': {
    en: { one: '{count} active key out of {max}', other: '{count} active keys out of {max}' },
    es: { one: '{count} clave activa de {max}', other: '{count} claves activas de {max}' },
    ar: {
      zero: 'لا مفاتيح نشطة من أصل {max}',
      one: 'مفتاح نشط واحد من أصل {max}',
      two: 'مفتاحان نشطان من أصل {max}',
      few: '{count} مفاتيح نشطة من أصل {max}',
      many: '{count} مفتاحًا نشطًا من أصل {max}',
      other: '{count} مفتاح نشط من أصل {max}',
    },
  },
  'Saisissez un libellé pour cette clé.': {
    en: 'Enter a label for this key.',
    es: 'Introduzca una etiqueta para esta clave.',
    ar: 'أدخل تسمية لهذا المفتاح.',
  },

  // --- Réglages IA ----------------------------------------------------------------------------
  'Réglages IA enregistrés': { en: 'AI settings saved', es: 'Ajustes de IA guardados', ar: 'تم حفظ إعدادات الذكاء الاصطناعي' },
  'Le chargement des réglages IA a échoué': {
    en: 'The AI settings could not be loaded',
    es: 'No se pudieron cargar los ajustes de IA',
    ar: 'تعذّر تحميل إعدادات الذكاء الاصطناعي',
  },
  'Le fournisseur, les modèles et le point d’accès de l’IA sont gérés par l’exploitant de la plateforme.': {
    en: 'The AI provider, models and access point are managed by the platform operator.',
    es: 'El proveedor, los modelos y el punto de acceso de la IA los gestiona el operador de la plataforma.',
    ar: 'يتولى مشغّل المنصة إدارة مزوّد الذكاء الاصطناعي والنماذج ونقطة الوصول.',
  },
  'Usage de l’IA': { en: 'AI usage', es: 'Uso de la IA', ar: 'استخدام الذكاء الاصطناعي' },
  'Locale': { en: 'Local', es: 'Local', ar: 'محلي' },
  'Cloud': { en: 'Cloud', es: 'Nube', ar: 'سحابي' },
  'Aucune donnée n’est envoyée à un modèle.': {
    en: 'No data is sent to a model.',
    es: 'No se envía ningún dato a un modelo.',
    ar: 'لا تُرسَل أي بيانات إلى نموذج.',
  },
  'Le modèle tourne sur un service local fixé par l’exploitant.': {
    en: 'The model runs on a local service set by the operator.',
    es: 'El modelo se ejecuta en un servicio local fijado por el operador.',
    ar: 'يعمل النموذج على خدمة محلية يحدّدها المشغّل.',
  },
  'Le modèle est un service cloud fixé par l’exploitant ; le masquage des données est obligatoire.': {
    en: 'The model is a cloud service set by the operator; data masking is mandatory.',
    es: 'El modelo es un servicio en la nube fijado por el operador; el enmascaramiento de datos es obligatorio.',
    ar: 'النموذج خدمة سحابية يحدّدها المشغّل؛ إخفاء البيانات إلزامي.',
  },
  'Masquage des données sensibles': {
    en: 'Sensitive data masking',
    es: 'Enmascaramiento de datos sensibles',
    ar: 'إخفاء البيانات الحسّاسة',
  },
  'Les données sensibles sont masquées avant tout envoi à un modèle.': {
    en: 'Sensitive data is masked before anything is sent to a model.',
    es: 'Los datos sensibles se enmascaran antes de cualquier envío a un modelo.',
    ar: 'تُخفى البيانات الحسّاسة قبل أي إرسال إلى نموذج.',
  },
  'Réglages fixés par l’exploitant': {
    en: 'Settings set by the operator',
    es: 'Ajustes fijados por el operador',
    ar: 'إعدادات يحدّدها المشغّل',
  },
  'Seuil d’application automatique': {
    en: 'Automatic application threshold',
    es: 'Umbral de aplicación automática',
    ar: 'عتبة التطبيق التلقائي',
  },
  'Délai d’attente d’une analyse': {
    en: 'Analysis timeout',
    es: 'Tiempo de espera de un análisis',
    ar: 'مهلة التحليل',
  },
  'Ces deux réglages sont en lecture seule : demandez à l’exploitant de les modifier.': {
    en: 'These two settings are read-only: ask the operator to change them.',
    es: 'Estos dos ajustes son de solo lectura: pida al operador que los modifique.',
    ar: 'هذان الإعدادان للقراءة فقط: اطلب من المشغّل تعديلهما.',
  },
  'Le masquage des données est obligatoire en mode cloud.': {
    en: 'Data masking is mandatory in cloud mode.',
    es: 'El enmascaramiento de datos es obligatorio en modo nube.',
    ar: 'إخفاء البيانات إلزامي في الوضع السحابي.',
  },
  'Le mode local n’est pas disponible tant que l’exploitant n’a pas configuré de point d’accès pour votre organisation.': {
    en: 'Local mode is not available until the operator has configured an access point for your organization.',
    es: 'El modo local no está disponible mientras el operador no haya configurado un punto de acceso para su organización.',
    ar: 'الوضع المحلي غير متاح ما لم يضبط المشغّل نقطة وصول لمؤسستك.',
  },
  'Le mode cloud n’est pas disponible tant que l’exploitant n’a pas configuré de fournisseur pour votre organisation.': {
    en: 'Cloud mode is not available until the operator has configured a provider for your organization.',
    es: 'El modo nube no está disponible mientras el operador no haya configurado un proveedor para su organización.',
    ar: 'الوضع السحابي غير متاح ما لم يضبط المشغّل مزوّدًا لمؤسستك.',
  },

  // --- Erreurs par code ------------------------------------------------------------------------
  'Ce nom n’est pas disponible. Choisissez-en un autre.': {
    en: 'This name is not available. Please choose another one.',
    es: 'Este nombre no está disponible. Elija otro.',
    ar: 'هذا الاسم غير متاح. اختر اسمًا آخر.',
  },
  'Le nombre maximal de clés actives est atteint. Révoquez une clé avant d’en émettre une autre.': {
    en: 'The maximum number of active keys has been reached. Revoke a key before issuing another.',
    es: 'Se ha alcanzado el número máximo de claves activas. Revoque una clave antes de emitir otra.',
    ar: 'تم بلوغ الحد الأقصى لعدد المفاتيح النشطة. ألغِ مفتاحًا قبل إصدار مفتاح آخر.',
  },
  'Cette clé est déjà révoquée : émettez une nouvelle clé.': {
    en: 'This key is already revoked: issue a new key.',
    es: 'Esta clave ya está revocada: emita una nueva.',
    ar: 'هذا المفتاح مُلغى بالفعل: أصدر مفتاحًا جديدًا.',
  },
  'Ce réglage est fixé par l’exploitant de la plateforme.': {
    en: 'This setting is set by the platform operator.',
    es: 'Este ajuste lo fija el operador de la plataforma.',
    ar: 'يحدّد مشغّل المنصة هذا الإعداد.',
  },
  'Ce réglage n’existe pas.': { en: 'This setting does not exist.', es: 'Este ajuste no existe.', ar: 'هذا الإعداد غير موجود.' },
} satisfies Messages;

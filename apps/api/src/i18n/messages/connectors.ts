import type { Messages } from '../types';

/** Zone « connectors » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  // --- Test de connexion ---
  'Connexion réussie.': {
    en: 'Connection succeeded.',
    es: 'Conexión correcta.',
    ar: 'نجح الاتصال.',
  },
  'Délai dépassé : la source n’a pas répondu en {secondes} s': {
    en: 'Timed out: the source did not respond within {secondes} s',
    es: 'Tiempo agotado: la fuente no respondió en {secondes} s',
    ar: 'انتهت المهلة: لم يستجب المصدر خلال {secondes} ثانية',
  },
  'Autorisation expirée': {
    en: 'Authorization expired',
    es: 'Autorización caducada',
    ar: 'انتهت صلاحية التفويض',
  },
  'Authentification refusée': {
    en: 'Authentication refused',
    es: 'Autenticación rechazada',
    ar: 'تم رفض المصادقة',
  },
  '{entete} : {detail}': {
    en: '{entete}: {detail}',
    es: '{entete}: {detail}',
    ar: '{entete}: {detail}',
  },
  'Limite de débit de la source atteinte : réessayez plus tard ({detail})': {
    en: 'The source rate limit has been reached: try again later ({detail})',
    es: 'Se alcanzó el límite de velocidad de la fuente: inténtelo de nuevo más tarde ({detail})',
    ar: 'تم بلوغ حدّ معدّل الطلبات للمصدر: أعد المحاولة لاحقًا ({detail})',
  },
  'Limite de débit de la source atteinte : réessayez plus tard': {
    en: 'The source rate limit has been reached: try again later',
    es: 'Se alcanzó el límite de velocidad de la fuente: inténtelo de nuevo más tarde',
    ar: 'تم بلوغ حدّ معدّل الطلبات للمصدر: أعد المحاولة لاحقًا',
  },
  'Adresse refusée : {detail}': {
    en: 'Address refused: {detail}',
    es: 'Dirección rechazada: {detail}',
    ar: 'تم رفض العنوان: {detail}',
  },
  'Échec de la connexion : {detail}': {
    en: 'Connection failed: {detail}',
    es: 'Error de conexión: {detail}',
    ar: 'فشل الاتصال: {detail}',
  },
  'erreur inconnue': {
    en: 'unknown error',
    es: 'error desconocido',
    ar: 'خطأ غير معروف',
  },

  // --- Connecteurs : administration ---
  'Connecteur introuvable': {
    en: 'Connector not found',
    es: 'Conector no encontrado',
    ar: 'الموصّل غير موجود',
  },
  'Élément introuvable': {
    en: 'Item not found',
    es: 'Elemento no encontrado',
    ar: 'العنصر غير موجود',
  },
  'Connecteur inactif : activez-le avant de lancer une synchronisation': {
    en: 'Connector inactive: activate it before starting a synchronization',
    es: 'Conector inactivo: actívelo antes de iniciar una sincronización',
    ar: 'الموصّل غير نشط: فعّله قبل بدء المزامنة',
  },
  'Une synchronisation est déjà en cours pour ce connecteur': {
    en: 'A synchronization is already in progress for this connector',
    es: 'Ya hay una sincronización en curso para este conector',
    ar: 'هناك مزامنة قيد التنفيذ بالفعل لهذا الموصّل',
  },
  'Clé de chiffrement des connecteurs absente (GED_CONNECTOR_KEY) : identifiants non enregistrables': {
    en: 'Connector encryption key missing (GED_CONNECTOR_KEY): credentials cannot be saved',
    es: 'Falta la clave de cifrado de los conectores (GED_CONNECTOR_KEY): no se pueden guardar las credenciales',
    ar: 'مفتاح تشفير الموصّلات غير موجود (GED_CONNECTOR_KEY): لا يمكن حفظ بيانات الاعتماد',
  },
  'GED_CONNECTOR_KEY absente : impossible de chiffrer les identifiants des connecteurs': {
    en: 'GED_CONNECTOR_KEY missing: connector credentials cannot be encrypted',
    es: 'Falta GED_CONNECTOR_KEY: no se pueden cifrar las credenciales de los conectores',
    ar: 'المتغيّر GED_CONNECTOR_KEY غير موجود: لا يمكن تشفير بيانات اعتماد الموصّلات',
  },
  'Référence d’identifiants refusée : seules les variables GED_CONNECTOR_SECRET_… sont autorisées': {
    en: 'Credentials reference refused: only GED_CONNECTOR_SECRET_… variables are allowed',
    es: 'Referencia de credenciales rechazada: solo se permiten las variables GED_CONNECTOR_SECRET_…',
    ar: 'تم رفض مرجع بيانات الاعتماد: لا يُسمح إلا بالمتغيّرات GED_CONNECTOR_SECRET_…',
  },
  'Référence refusée : seules les variables GED_CONNECTOR_SECRET_… sont autorisées': {
    en: 'Reference refused: only GED_CONNECTOR_SECRET_… variables are allowed',
    es: 'Referencia rechazada: solo se permiten las variables GED_CONNECTOR_SECRET_…',
    ar: 'تم رفض المرجع: لا يُسمح إلا بالمتغيّرات GED_CONNECTOR_SECRET_…',
  },
  'credentials et credentialsRef sont exclusifs : fournissez l’un ou l’autre': {
    en: 'credentials and credentialsRef are mutually exclusive: provide one or the other',
    es: 'credentials y credentialsRef son excluyentes: indique uno u otro',
    ar: 'credentials و credentialsRef متنافيان: قدّم أحدهما فقط',
  },
  'Ce type de connecteur s’autorise uniquement par le bouton « Autoriser » : la saisie d’identifiants est refusée': {
    en: 'This connector type can only be authorized with the “Authorize” button: entering credentials is refused',
    es: 'Este tipo de conector solo se autoriza con el botón «Autorizar»: no se admite introducir credenciales',
    ar: 'لا يُفوَّض هذا النوع من الموصّلات إلا عبر زر «تفويض»: إدخال بيانات الاعتماد مرفوض',
  },
  'Aucun groupe de repli pour les droits : votre compte n’appartient à aucun groupe, indiquez rights.fallbackUserGroupIds': {
    en: 'No fallback group for permissions: your account belongs to no group, specify rights.fallbackUserGroupIds',
    es: 'No hay grupo de reserva para los permisos: su cuenta no pertenece a ningún grupo, indique rights.fallbackUserGroupIds',
    ar: 'لا توجد مجموعة احتياطية للصلاحيات: حسابك لا ينتمي إلى أي مجموعة، حدّد rights.fallbackUserGroupIds',
  },
  'rights.fallbackUserGroupIds ne peut pas être vide : un document sans permission serait visible de tous': {
    en: 'rights.fallbackUserGroupIds cannot be empty: a document without permissions would be visible to everyone',
    es: 'rights.fallbackUserGroupIds no puede estar vacío: un documento sin permisos sería visible para todos',
    ar: 'لا يمكن أن يكون rights.fallbackUserGroupIds فارغًا: وثيقة بلا صلاحيات ستكون مرئية للجميع',
  },
  'Groupe(s) de droits inexistant(s) : {liste}': {
    en: 'Permission group(s) not found: {liste}',
    es: 'Grupo(s) de permisos inexistente(s): {liste}',
    ar: 'مجموعات الصلاحيات غير موجودة: {liste}',
  },
  'Dossier cible introuvable': {
    en: 'Target folder not found',
    es: 'Carpeta de destino no encontrada',
    ar: 'المجلد الهدف غير موجود',
  },

  // --- Autorisation OAuth ---
  'Clé de chiffrement des connecteurs absente (GED_CONNECTOR_KEY) : autorisation OAuth impossible': {
    en: 'Connector encryption key missing (GED_CONNECTOR_KEY): OAuth authorization is not possible',
    es: 'Falta la clave de cifrado de los conectores (GED_CONNECTOR_KEY): no es posible la autorización OAuth',
    ar: 'مفتاح تشفير الموصّلات غير موجود (GED_CONNECTOR_KEY): تفويض OAuth غير ممكن',
  },
  'Liste blanche des URI de redirection non configurée (GED_OAUTH_REDIRECT_URIS)': {
    en: 'Redirect URI allow-list not configured (GED_OAUTH_REDIRECT_URIS)',
    es: 'Lista de URI de redirección permitidas no configurada (GED_OAUTH_REDIRECT_URIS)',
    ar: 'القائمة المسموح بها لعناوين إعادة التوجيه غير مهيأة (GED_OAUTH_REDIRECT_URIS)',
  },
  'Autorisation invalide ou expirée : recommencez': {
    en: 'Authorization invalid or expired: start again',
    es: 'Autorización no válida o caducada: vuelva a empezar',
    ar: 'التفويض غير صالح أو منتهي الصلاحية: أعد العملية',
  },
  'Autorisation déjà utilisée ou expirée : recommencez': {
    en: 'Authorization already used or expired: start again',
    es: 'Autorización ya utilizada o caducada: vuelva a empezar',
    ar: 'تم استخدام التفويض بالفعل أو انتهت صلاحيته: أعد العملية',
  },
  'Le fournisseur a refusé l’autorisation': {
    en: 'The provider refused the authorization',
    es: 'El proveedor rechazó la autorización',
    ar: 'رفض المزوّد التفويض',
  },
  'Autorisation liée à un autre administrateur': {
    en: 'Authorization linked to another administrator',
    es: 'Autorización vinculada a otro administrador',
    ar: 'التفويض مرتبط بمسؤول آخر',
  },
  'Ce type de connecteur ne s’autorise pas par OAuth': {
    en: 'This connector type is not authorized through OAuth',
    es: 'Este tipo de conector no se autoriza mediante OAuth',
    ar: 'لا يُفوَّض هذا النوع من الموصّلات عبر OAuth',
  },
  'URI de redirection invalide.': {
    en: 'Invalid redirect URI.',
    es: 'URI de redirección no válida.',
    ar: 'عنوان إعادة التوجيه غير صالح.',
  },
  'Paramètre state invalide.': {
    en: 'Invalid state parameter.',
    es: 'Parámetro state no válido.',
    ar: 'معامل state غير صالح.',
  },
  'Fournisseur OAuth inconnu.': {
    en: 'Unknown OAuth provider.',
    es: 'Proveedor OAuth desconocido.',
    ar: 'مزوّد OAuth غير معروف.',
  },
} satisfies Messages;

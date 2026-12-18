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

  // --- Erreurs du paquet connecteurs (modèles à variables, voir connector-error-text.ts) ---
  'GED_CONNECTOR_KEY : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)': {
    en: 'GED_CONNECTOR_KEY : the key must be encoded in standard base64 (e.g. “openssl rand -base64 32”)',
    es: 'GED_CONNECTOR_KEY : la clave debe estar codificada en base64 estándar (p. ej., «openssl rand -base64 32»)',
    ar: 'GED_CONNECTOR_KEY : يجب ترميز المفتاح بصيغة base64 القياسية (مثال: «openssl rand -base64 32»)',
  },
  'GED_CONNECTOR_KEY : la clé doit faire exactement {bytes} octets (AES-256)': {
    en: 'GED_CONNECTOR_KEY : the key must be exactly {bytes} bytes (AES-256)',
    es: 'GED_CONNECTOR_KEY : la clave debe tener exactamente {bytes} bytes (AES-256)',
    ar: 'GED_CONNECTOR_KEY : يجب أن يكون طول المفتاح {bytes} بايت بالضبط (AES-256)',
  },
  'GED_CONNECTOR_KEY_ID invalide : 1 à 50 caractères parmi lettres, chiffres, « _ » et « - »': {
    en: 'GED_CONNECTOR_KEY_ID invalid: 1 to 50 characters among letters, digits, “_” and “-”',
    es: 'GED_CONNECTOR_KEY_ID no válido: de 1 a 50 caracteres entre letras, dígitos, «_» y «-»',
    ar: 'GED_CONNECTOR_KEY_ID غير صالح: من 1 إلى 50 حرفًا من الحروف والأرقام و«_» و«-»',
  },
  'GED_CONNECTOR_KEY_PREVIOUS (entrée n° {n}) : la clé doit être encodée en base64 standard (ex. « openssl rand -base64 32 »)': {
    en: 'GED_CONNECTOR_KEY_PREVIOUS (entry no. {n}) : the key must be encoded in standard base64 (e.g. “openssl rand -base64 32”)',
    es: 'GED_CONNECTOR_KEY_PREVIOUS (entrada n.º {n}) : la clave debe estar codificada en base64 estándar (p. ej., «openssl rand -base64 32»)',
    ar: 'GED_CONNECTOR_KEY_PREVIOUS (الإدخال رقم {n}) : يجب ترميز المفتاح بصيغة base64 القياسية (مثال: «openssl rand -base64 32»)',
  },
  'GED_CONNECTOR_KEY_PREVIOUS (entrée n° {n}) : la clé doit faire exactement {bytes} octets (AES-256)': {
    en: 'GED_CONNECTOR_KEY_PREVIOUS (entry no. {n}) : the key must be exactly {bytes} bytes (AES-256)',
    es: 'GED_CONNECTOR_KEY_PREVIOUS (entrada n.º {n}) : la clave debe tener exactamente {bytes} bytes (AES-256)',
    ar: 'GED_CONNECTOR_KEY_PREVIOUS (الإدخال رقم {n}) : يجب أن يكون طول المفتاح {bytes} بايت بالضبط (AES-256)',
  },
  'GED_CONNECTOR_KEY_PREVIOUS (entrée n° {n}) : format attendu « identifiant:clé_base64 »': {
    en: 'GED_CONNECTOR_KEY_PREVIOUS (entry no. {n}) : expected format “identifier:base64_key”',
    es: 'GED_CONNECTOR_KEY_PREVIOUS (entrada n.º {n}) : formato esperado «identificador:clave_base64»',
    ar: 'GED_CONNECTOR_KEY_PREVIOUS (الإدخال رقم {n}) : الصيغة المتوقعة «المعرّف:المفتاح_base64»',
  },
  'GED_CONNECTOR_KEY_PREVIOUS (entrée n° {n}) : identifiant invalide (1 à 50 caractères parmi lettres, chiffres, « _ » et « - »)': {
    en: 'GED_CONNECTOR_KEY_PREVIOUS (entry no. {n}) : invalid identifier (1 to 50 characters among letters, digits, “_” and “-”)',
    es: 'GED_CONNECTOR_KEY_PREVIOUS (entrada n.º {n}) : identificador no válido (de 1 a 50 caracteres entre letras, dígitos, «_» y «-»)',
    ar: 'GED_CONNECTOR_KEY_PREVIOUS (الإدخال رقم {n}) : معرّف غير صالح (من 1 إلى 50 حرفًا من الحروف والأرقام و«_» و«-»)',
  },
  'GED_CONNECTOR_KEY_PREVIOUS (entrée n° {n}) : identifiant de clé en double': {
    en: 'GED_CONNECTOR_KEY_PREVIOUS (entry no. {n}) : duplicate key identifier',
    es: 'GED_CONNECTOR_KEY_PREVIOUS (entrada n.º {n}) : identificador de clave duplicado',
    ar: 'GED_CONNECTOR_KEY_PREVIOUS (الإدخال رقم {n}) : معرّف المفتاح مكرّر',
  },
  'Identifiants à chiffrer : objet « nom → valeur » attendu': {
    en: 'Credentials to encrypt : expected a “name → value” object',
    es: 'Credenciales que se van a cifrar : se esperaba un objeto «nombre → valor»',
    ar: 'بيانات الاعتماد المراد تشفيرها : يُنتظر كائن «اسم ← قيمة»',
  },
  'Identifiants à chiffrer : nom de champ interdit': {
    en: 'Credentials to encrypt : forbidden field name',
    es: 'Credenciales que se van a cifrar : nombre de campo no permitido',
    ar: 'بيانات الاعتماد المراد تشفيرها : اسم حقل غير مسموح به',
  },
  'Identifiants à chiffrer : toutes les valeurs doivent être des chaînes': {
    en: 'Credentials to encrypt : all values must be strings',
    es: 'Credenciales que se van a cifrar : todos los valores deben ser cadenas de texto',
    ar: 'بيانات الاعتماد المراد تشفيرها : يجب أن تكون كل القيم سلاسل نصية',
  },
  'Identifiants déchiffrés : objet « nom → valeur » attendu': {
    en: 'Decrypted credentials : expected a “name → value” object',
    es: 'Credenciales descifradas : se esperaba un objeto «nombre → valor»',
    ar: 'بيانات الاعتماد بعد فك التشفير : يُنتظر كائن «اسم ← قيمة»',
  },
  'Identifiants déchiffrés : nom de champ interdit': {
    en: 'Decrypted credentials : forbidden field name',
    es: 'Credenciales descifradas : nombre de campo no permitido',
    ar: 'بيانات الاعتماد بعد فك التشفير : اسم حقل غير مسموح به',
  },
  'Identifiants déchiffrés : toutes les valeurs doivent être des chaînes': {
    en: 'Decrypted credentials : all values must be strings',
    es: 'Credenciales descifradas : todos los valores deben ser cadenas de texto',
    ar: 'بيانات الاعتماد بعد فك التشفير : يجب أن تكون كل القيم سلاسل نصية',
  },
  'Variable d’environnement {ref} : objet « nom → valeur » attendu': {
    en: 'Environment variable {ref} : expected a “name → value” object',
    es: 'Variable de entorno {ref} : se esperaba un objeto «nombre → valor»',
    ar: 'متغيّر البيئة {ref} : يُنتظر كائن «اسم ← قيمة»',
  },
  'Variable d’environnement {ref} : nom de champ interdit': {
    en: 'Environment variable {ref} : forbidden field name',
    es: 'Variable de entorno {ref} : nombre de campo no permitido',
    ar: 'متغيّر البيئة {ref} : اسم حقل غير مسموح به',
  },
  'Variable d’environnement {ref} : toutes les valeurs doivent être des chaînes': {
    en: 'Environment variable {ref} : all values must be strings',
    es: 'Variable de entorno {ref} : todos los valores deben ser cadenas de texto',
    ar: 'متغيّر البيئة {ref} : يجب أن تكون كل القيم سلاسل نصية',
  },
  'Trousseau invalide : clé de chiffrement active introuvable': {
    en: 'Invalid key ring: active encryption key not found',
    es: 'Llavero no válido: no se encuentra la clave de cifrado activa',
    ar: 'مجموعة المفاتيح غير صالحة: تعذّر العثور على مفتاح التشفير النشط',
  },
  'Identifiants trop volumineux pour être chiffrés': {
    en: 'Credentials too large to be encrypted',
    es: 'Credenciales demasiado voluminosas para cifrarse',
    ar: 'بيانات الاعتماد كبيرة جدًا بحيث يتعذّر تشفيرها',
  },
  'Déchiffrement des identifiants impossible (données altérées ou clé incorrecte)': {
    en: 'Credentials cannot be decrypted (data altered or incorrect key)',
    es: 'No se pueden descifrar las credenciales (datos alterados o clave incorrecta)',
    ar: 'تعذّر فك تشفير بيانات الاعتماد (بيانات تالفة أو مفتاح غير صحيح)',
  },
  'Identifiant de clé de chiffrement manquant ou invalide': {
    en: 'Encryption key identifier missing or invalid',
    es: 'Falta el identificador de la clave de cifrado o no es válido',
    ar: 'معرّف مفتاح التشفير مفقود أو غير صالح',
  },
  'Clé de chiffrement inconnue (rotation ?) : remettez l’ancienne clé dans GED_CONNECTOR_KEY_PREVIOUS': {
    en: 'Unknown encryption key (rotation?): put the old key back in GED_CONNECTOR_KEY_PREVIOUS',
    es: 'Clave de cifrado desconocida (¿rotación?): vuelva a poner la clave anterior en GED_CONNECTOR_KEY_PREVIOUS',
    ar: 'مفتاح التشفير غير معروف (تدوير؟): أعد المفتاح القديم إلى GED_CONNECTOR_KEY_PREVIOUS',
  },
  'Variable d’environnement {ref} absente ou vide': {
    en: 'Environment variable {ref} missing or empty',
    es: 'Variable de entorno {ref} ausente o vacía',
    ar: 'متغيّر البيئة {ref} غير موجود أو فارغ',
  },
  'Variable d’environnement {ref} trop volumineuse': {
    en: 'Environment variable {ref} too large',
    es: 'Variable de entorno {ref} demasiado voluminosa',
    ar: 'متغيّر البيئة {ref} كبير جدًا',
  },
  'Variable d’environnement {ref} : JSON invalide (objet « nom → valeur » attendu)': {
    en: 'Environment variable {ref}: invalid JSON (a “name → value” object is expected)',
    es: 'Variable de entorno {ref}: JSON no válido (se esperaba un objeto «nombre → valor»)',
    ar: 'متغيّر البيئة {ref}: JSON غير صالح (يُنتظر كائن «اسم ← قيمة»)',
  },
  'Fournisseur Google non configuré : variable(s) d’environnement manquante(s) {missing}.': {
    en: 'Google provider not configured: missing environment variable(s) {missing}.',
    es: 'Proveedor de Google no configurado: faltan variables de entorno {missing}.',
    ar: 'مزوّد Google غير مُهيّأ: متغيّرات البيئة التالية مفقودة: {missing}.',
  },
  'Fournisseur Microsoft non configuré : variable(s) d’environnement manquante(s) {missing}.': {
    en: 'Microsoft provider not configured: missing environment variable(s) {missing}.',
    es: 'Proveedor de Microsoft no configurado: faltan variables de entorno {missing}.',
    ar: 'مزوّد Microsoft غير مُهيّأ: متغيّرات البيئة التالية مفقودة: {missing}.',
  },
  'GED_MS_TENANT invalide : identifiant de locataire (GUID), nom de domaine, ou common / organizations / consumers attendu.': {
    en: 'GED_MS_TENANT invalid: a tenant identifier (GUID), a domain name, or common / organizations / consumers is expected.',
    es: 'GED_MS_TENANT no válido: se espera un identificador de inquilino (GUID), un nombre de dominio, o common / organizations / consumers.',
    ar: 'GED_MS_TENANT غير صالح: يُنتظر معرّف مستأجر (GUID) أو اسم نطاق أو إحدى القيم common / organizations / consumers.',
  },
  'GED_CONNECTOR_KEY absente : impossible de signer l’état d’une autorisation OAuth.': {
    en: 'GED_CONNECTOR_KEY missing: the state of an OAuth authorization cannot be signed.',
    es: 'Falta GED_CONNECTOR_KEY: no se puede firmar el estado de una autorización OAuth.',
    ar: 'المتغيّر GED_CONNECTOR_KEY غير موجود: لا يمكن توقيع حالة تفويض OAuth.',
  },
  'Aucun périmètre d’accès demandé.': {
    en: 'No access scope requested.',
    es: 'No se ha solicitado ningún ámbito de acceso.',
    ar: 'لم يُطلب أي نطاق وصول.',
  },
  'Périmètre d’accès invalide.': {
    en: 'Invalid access scope.',
    es: 'Ámbito de acceso no válido.',
    ar: 'نطاق وصول غير صالح.',
  },
  'Vérificateur PKCE invalide.': {
    en: 'Invalid PKCE verifier.',
    es: 'Verificador PKCE no válido.',
    ar: 'مُتحقّق PKCE غير صالح.',
  },
  'Défi PKCE invalide (S256 attendu).': {
    en: 'Invalid PKCE challenge (S256 expected).',
    es: 'Desafío PKCE no válido (se espera S256).',
    ar: 'تحدّي PKCE غير صالح (يُنتظر S256).',
  },
  'Clé de signature du state invalide.': {
    en: 'Invalid state signing key.',
    es: 'Clave de firma del state no válida.',
    ar: 'مفتاح توقيع state غير صالح.',
  },
  'Charge utile du state invalide.': {
    en: 'Invalid state payload.',
    es: 'Carga útil del state no válida.',
    ar: 'حمولة state غير صالحة.',
  },
  'Autorisation refusée : paramètre state invalide.': {
    en: 'Authorization refused: invalid state parameter.',
    es: 'Autorización rechazada: parámetro state no válido.',
    ar: 'رُفض التفويض: معامل state غير صالح.',
  },
  'Autorisation expirée : recommencez depuis l’écran du connecteur.': {
    en: 'Authorization expired: start again from the connector screen.',
    es: 'Autorización caducada: vuelva a empezar desde la pantalla del conector.',
    ar: 'انتهت صلاحية التفويض: أعد العملية من شاشة الموصّل.',
  },
  'URI de redirection non autorisée : elle doit figurer exactement dans GED_OAUTH_REDIRECT_URIS.': {
    en: 'Redirect URI not allowed: it must appear exactly in GED_OAUTH_REDIRECT_URIS.',
    es: 'URI de redirección no permitida: debe figurar exactamente en GED_OAUTH_REDIRECT_URIS.',
    ar: 'عنوان إعادة التوجيه غير مسموح به: يجب أن يرد تمامًا في GED_OAUTH_REDIRECT_URIS.',
  },
  'Code d’autorisation absent ou mal formé.': {
    en: 'Authorization code missing or malformed.',
    es: 'Código de autorización ausente o mal formado.',
    ar: 'رمز التفويض مفقود أو غير سليم الصياغة.',
  },
  'Échange du code d’autorisation impossible : fournisseur injoignable ({detail}).': {
    en: 'Authorization code exchange failed: provider unreachable ({detail}).',
    es: 'No se puede canjear el código de autorización: proveedor inaccesible ({detail}).',
    ar: 'تعذّر تبادل رمز التفويض: المزوّد غير قابل للوصول ({detail}).',
  },
  'Échange du code d’autorisation impossible : fournisseur injoignable.': {
    en: 'Authorization code exchange failed: provider unreachable.',
    es: 'No se puede canjear el código de autorización: proveedor inaccesible.',
    ar: 'تعذّر تبادل رمز التفويض: المزوّد غير قابل للوصول.',
  },
  'Échange du code refusé (invalid_grant) : code expiré ou déjà utilisé, recommencez l’autorisation.': {
    en: 'Code exchange refused (invalid_grant): code expired or already used, start the authorization again.',
    es: 'Canje del código rechazado (invalid_grant): código caducado o ya utilizado, vuelva a iniciar la autorización.',
    ar: 'رُفض تبادل الرمز (invalid_grant): الرمز منتهي الصلاحية أو مستخدم سابقًا، أعد التفويض.',
  },
  'Échange du code refusé par le fournisseur ({code}).': {
    en: 'Code exchange refused by the provider ({code}).',
    es: 'El proveedor rechazó el canje del código ({code}).',
    ar: 'رفض المزوّد تبادل الرمز ({code}).',
  },
  'Échange du code refusé par le fournisseur (réponse {status}).': {
    en: 'Code exchange refused by the provider (response {status}).',
    es: 'El proveedor rechazó el canje del código (respuesta {status}).',
    ar: 'رفض المزوّد تبادل الرمز (الاستجابة {status}).',
  },
  'Le fournisseur n’a pas délivré de jeton de rafraîchissement : retirez l’accès de DocuPro dans le compte concerné, puis autorisez de nouveau.': {
    en: 'The provider did not issue a refresh token: remove DocuPro’s access in the relevant account, then authorize again.',
    es: 'El proveedor no ha emitido un token de actualización: retire el acceso de DocuPro en la cuenta correspondiente y vuelva a autorizar.',
    ar: 'لم يُصدر المزوّد رمز تحديث: أزل وصول DocuPro في الحساب المعني ثم فوّض من جديد.',
  },
  'Réponse du fournisseur invalide (jeton de rafraîchissement mal formé).': {
    en: 'Invalid provider response (malformed refresh token).',
    es: 'Respuesta del proveedor no válida (token de actualización mal formado).',
    ar: 'استجابة المزوّد غير صالحة (رمز التحديث غير سليم الصياغة).',
  },
  'Autorisation incomplète : tous les accès demandés doivent être acceptés. Recommencez en cochant toutes les cases.': {
    en: 'Incomplete authorization: all requested accesses must be accepted. Start again and tick all the boxes.',
    es: 'Autorización incompleta: deben aceptarse todos los accesos solicitados. Vuelva a empezar marcando todas las casillas.',
    ar: 'التفويض غير مكتمل: يجب قبول جميع الصلاحيات المطلوبة. أعد العملية مع تحديد كل الخانات.',
  },
} satisfies Messages;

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

  // --- Messages écrits par le worker (stockés en français, traduits à la lecture) ---
  'type de fichier non accepté ({extension})': {
    en: 'file type not accepted ({extension})',
    es: 'tipo de archivo no aceptado ({extension})',
    ar: 'نوع الملف غير مقبول ({extension})',
  },
  'type de fichier non accepté (sans extension)': {
    en: 'file type not accepted (no extension)',
    es: 'tipo de archivo no aceptado (sin extensión)',
    ar: 'نوع الملف غير مقبول (بدون امتداد)',
  },
  'fichier trop volumineux': {
    en: 'file too large',
    es: 'archivo demasiado grande',
    ar: 'الملف كبير جدًا',
  },
  'droits d’origine non transposables et aucun groupe de repli : document non créé (configurer la correspondance des droits)': {
    en: 'original permissions cannot be mapped and there is no fallback group: document not created (configure the permission mapping)',
    es: 'los permisos de origen no se pueden transponer y no hay grupo de respaldo: documento no creado (configure la correspondencia de permisos)',
    ar: 'تعذّر نقل صلاحيات المصدر ولا توجد مجموعة بديلة: لم يتم إنشاء الوثيقة (اضبط مطابقة الصلاحيات)',
  },
  'configuration des droits invalide : document non créé': {
    en: 'invalid permission configuration: document not created',
    es: 'configuración de permisos no válida: documento no creado',
    ar: 'إعدادات الصلاحيات غير صالحة: لم يتم إنشاء الوثيقة',
  },
  'configuration du connecteur illisible : document non créé': {
    en: 'connector configuration unreadable: document not created',
    es: 'configuración del conector ilegible: documento no creado',
    ar: 'تعذّرت قراءة إعدادات الموصّل: لم يتم إنشاء الوثيقة',
  },
  'identifiants du connecteur illisibles : document non créé': {
    en: 'connector credentials unreadable: document not created',
    es: 'credenciales del conector ilegibles: documento no creado',
    ar: 'تعذّرت قراءة بيانات اعتماد الموصّل: لم يتم إنشاء الوثيقة',
  },
  'données du message illisibles : document non créé': {
    en: 'message data unreadable: document not created',
    es: 'datos del mensaje ilegibles: documento no creado',
    ar: 'تعذّرت قراءة بيانات الرسالة: لم يتم إنشاء الوثيقة',
  },
  'expéditeur non autorisé : document non créé': {
    en: 'sender not authorized: document not created',
    es: 'remitente no autorizado: documento no creado',
    ar: 'المرسل غير مصرّح له: لم يتم إنشاء الوثيقة',
  },
  'traitement impossible après plusieurs tentatives : document non créé': {
    en: 'processing failed after several attempts: document not created',
    es: 'no se pudo procesar tras varios intentos: documento no creado',
    ar: 'تعذّرت المعالجة بعد عدة محاولات: لم يتم إنشاء الوثيقة',
  },
  'erreur de traitement : document non créé': {
    en: 'processing error: document not created',
    es: 'error de procesamiento: documento no creado',
    ar: 'خطأ في المعالجة: لم يتم إنشاء الوثيقة',
  },
  'passe abandonnée (en cours depuis plus de 2 h) : fermée comme échouée': {
    en: 'run abandoned (in progress for more than 2 h): closed as failed',
    es: 'pasada abandonada (en curso desde hace más de 2 h): cerrada como fallida',
    ar: 'تم التخلي عن الدورة (قيد التنفيذ منذ أكثر من ساعتين): أُغلقت كفاشلة',
  },
  'détection des suppressions impossible : {detail}': {
    en: 'deletion detection impossible: {detail}',
    es: 'detección de eliminaciones imposible: {detail}',
    ar: 'تعذّر اكتشاف عمليات الحذف: {detail}',
  },
  'quota atteint : reprise automatique dans {minutes} min': {
    en: 'quota reached: automatic resume in {minutes} min',
    es: 'cuota alcanzada: reanudación automática en {minutes} min',
    ar: 'تم بلوغ الحصة: استئناف تلقائي بعد {minutes} دقيقة',
  },
  'type de connecteur absent du registre': {
    en: 'connector type missing from the registry',
    es: 'tipo de conector ausente del registro',
    ar: 'نوع الموصّل غير موجود في السجل',
  },

  // --- Messages du paquet connecteurs (stockés en français, traduits à la lecture) ---
  'Le chemin du dossier contient un caractère interdit.': {
    en: 'The folder path contains a forbidden character.',
    es: 'La ruta de la carpeta contiene un carácter prohibido.',
    ar: 'يحتوي مسار المجلد على حرف غير مسموح به.',
  },
  'Le chemin du dossier doit être absolu (ex. /mnt/partage/scans).': {
    en: 'The folder path must be absolute (e.g. /mnt/share/scans).',
    es: 'La ruta de la carpeta debe ser absoluta (p. ej. /mnt/compartido/scans).',
    ar: 'يجب أن يكون مسار المجلد مطلقًا (مثال: /mnt/share/scans).',
  },
  'Le chemin du dossier ne doit pas contenir « .. ».': {
    en: 'The folder path must not contain "..".',
    es: 'La ruta de la carpeta no debe contener «..».',
    ar: 'يجب ألا يحتوي مسار المجلد على «..».',
  },
  "Aucun dossier n'est autorisé sur ce serveur : l'exploitant doit renseigner {variable}.": {
    en: 'No folder is allowed on this server: the operator must set {variable}.',
    es: 'No se permite ninguna carpeta en este servidor: el operador debe configurar {variable}.',
    ar: 'لا يُسمح بأي مجلد على هذا الخادم: يجب على المشغّل ضبط {variable}.',
  },
  "Ce dossier n'est pas dans les racines autorisées par l'exploitant.": {
    en: 'This folder is not within the roots allowed by the operator.',
    es: 'Esta carpeta no está en las raíces autorizadas por el operador.',
    ar: 'هذا المجلد ليس ضمن الجذور التي سمح بها المشغّل.',
  },
  'Ce dossier recouvre le coffre des archives (ARCHIVES_PATH) : choisissez un dossier distinct.': {
    en: 'This folder overlaps the archive vault (ARCHIVES_PATH): choose a separate folder.',
    es: 'Esta carpeta se superpone con la bóveda de archivos (ARCHIVES_PATH): elija una carpeta distinta.',
    ar: 'يتداخل هذا المجلد مع خزنة الأرشيف (ARCHIVES_PATH): اختر مجلدًا مختلفًا.',
  },
  'Le chemin réel du dossier ne peut pas être vérifié : dossier refusé par précaution.': {
    en: 'The real folder path cannot be verified: folder refused as a precaution.',
    es: 'No se puede verificar la ruta real de la carpeta: carpeta rechazada por precaución.',
    ar: 'تعذّر التحقق من المسار الفعلي للمجلد: رُفض المجلد احتياطًا.',
  },
  'Le chemin réel du dossier ne peut pas être résolu : dossier refusé par précaution.': {
    en: 'The real folder path cannot be resolved: folder refused as a precaution.',
    es: 'No se puede resolver la ruta real de la carpeta: carpeta rechazada por precaución.',
    ar: 'تعذّر تحديد المسار الفعلي للمجلد: رُفض المجلد احتياطًا.',
  },
  "Ce dossier n'est pas dans les racines autorisées par l'exploitant (liens symboliques résolus).": {
    en: 'This folder is not within the roots allowed by the operator (symbolic links resolved).',
    es: 'Esta carpeta no está en las raíces autorizadas por el operador (enlaces simbólicos resueltos).',
    ar: 'هذا المجلد ليس ضمن الجذور التي سمح بها المشغّل (بعد حلّ الروابط الرمزية).',
  },
  'Le chemin réel du coffre (ARCHIVES_PATH) ne peut pas être vérifié : dossier refusé.': {
    en: 'The real path of the vault (ARCHIVES_PATH) cannot be verified: folder refused.',
    es: 'No se puede verificar la ruta real de la bóveda (ARCHIVES_PATH): carpeta rechazada.',
    ar: 'تعذّر التحقق من المسار الفعلي للخزنة (ARCHIVES_PATH): رُفض المجلد.',
  },
  'Le jeton de changement du dossier surveillé est illisible : réinitialisez-le pour relister le dossier.': {
    en: 'The change token of the watched folder is unreadable: reset it to list the folder again.',
    es: 'El token de cambios de la carpeta vigilada es ilegible: restablézcalo para volver a listar la carpeta.',
    ar: 'رمز التغييرات الخاص بالمجلد المراقَب غير قابل للقراءة: أعد تعيينه لإعادة سرد المجلد.',
  },
  'Accès refusé au dossier surveillé (droits du compte du serveur).': {
    en: 'Access to the watched folder denied (server account permissions).',
    es: 'Acceso denegado a la carpeta vigilada (permisos de la cuenta del servidor).',
    ar: 'تم رفض الوصول إلى المجلد المراقَب (صلاحيات حساب الخادم).',
  },
  'Dossier surveillé introuvable ou inaccessible ({code}) : vérifiez le montage.': {
    en: 'Watched folder not found or inaccessible ({code}): check the mount.',
    es: 'Carpeta vigilada no encontrada o inaccesible ({code}): compruebe el montaje.',
    ar: 'المجلد المراقَب غير موجود أو يتعذّر الوصول إليه ({code}): تحقق من الربط.',
  },
  'Dossier surveillé introuvable ou inaccessible (erreur) : vérifiez le montage.': {
    en: 'Watched folder not found or inaccessible (error): check the mount.',
    es: 'Carpeta vigilada no encontrada o inaccesible (error): compruebe el montaje.',
    ar: 'المجلد المراقَب غير موجود أو يتعذّر الوصول إليه (خطأ): تحقق من الربط.',
  },
  'Dossier surveillé injoignable : suppression non évaluée (partage démonté ou indisponible ?).': {
    en: 'Watched folder unreachable: deletions not evaluated (share unmounted or unavailable?).',
    es: 'Carpeta vigilada inaccesible: eliminaciones no evaluadas (¿recurso compartido desmontado o no disponible?).',
    ar: 'تعذّر الوصول إلى المجلد المراقَب: لم يتم تقييم عمليات الحذف (هل المشاركة غير مربوطة أو غير متاحة؟).',
  },
  'Dossier refusé.': {
    en: 'Folder refused.',
    es: 'Carpeta rechazada.',
    ar: 'تم رفض المجلد.',
  },
  'Chemin de fichier invalide.': {
    en: 'Invalid file path.',
    es: 'Ruta de archivo no válida.',
    ar: 'مسار الملف غير صالح.',
  },
  'Fichier temporaire, caché ou de dossier de service.': {
    en: 'Temporary, hidden or service-folder file.',
    es: 'Archivo temporal, oculto o de carpeta de servicio.',
    ar: 'ملف مؤقت أو مخفي أو من مجلد خدمة.',
  },
  'Type de fichier non autorisé ({extension}).': {
    en: 'File type not allowed ({extension}).',
    es: 'Tipo de archivo no permitido ({extension}).',
    ar: 'نوع الملف غير مسموح به ({extension}).',
  },
  'Type de fichier non autorisé (sans extension).': {
    en: 'File type not allowed (no extension).',
    es: 'Tipo de archivo no permitido (sin extensión).',
    ar: 'نوع الملف غير مسموح به (بدون امتداد).',
  },
  'Fichier trop volumineux (limite {max} octets).': {
    en: 'File too large (limit: {max} bytes).',
    es: 'Archivo demasiado grande (límite: {max} bytes).',
    ar: 'الملف كبير جدًا (الحدّ الأقصى: {max} بايت).',
  },
  'Le fichier sort du dossier surveillé (lien symbolique).': {
    en: 'The file lies outside the watched folder (symbolic link).',
    es: 'El archivo queda fuera de la carpeta vigilada (enlace simbólico).',
    ar: 'يقع الملف خارج المجلد المراقَب (رابط رمزي).',
  },
  'Fichier introuvable ou illisible.': {
    en: 'File not found or unreadable.',
    es: 'Archivo no encontrado o ilegible.',
    ar: 'الملف غير موجود أو غير قابل للقراءة.',
  },
  "Ce n'est pas un fichier ordinaire.": {
    en: 'This is not a regular file.',
    es: 'No es un archivo normal.',
    ar: 'هذا ليس ملفًا عاديًا.',
  },
  'Le jeton de changement Google Drive est illisible : réinitialisez-le pour relister le Drive.': {
    en: 'The Google Drive change token is unreadable: reset it to list the Drive again.',
    es: 'El token de cambios de Google Drive es ilegible: restablézcalo para volver a listar el Drive.',
    ar: 'رمز التغييرات في Google Drive غير قابل للقراءة: أعد تعيينه لإعادة سرد Drive.',
  },
  "non autorisé : autorisez d'abord l'accès à Google Drive (bouton d'autorisation).": {
    en: 'not authorized: first authorize access to Google Drive (authorization button).',
    es: 'no autorizado: autorice primero el acceso a Google Drive (botón de autorización).',
    ar: 'غير مصرّح: فوّض أولًا الوصول إلى Google Drive (زر التفويض).',
  },
  'Google Drive a refusé la requête de listage (jeton de changement périmé ou configuration invalide) : réinitialisez le jeton pour relister le Drive.': {
    en: 'Google Drive refused the listing request (outdated change token or invalid configuration): reset the token to list the Drive again.',
    es: 'Google Drive rechazó la solicitud de listado (token de cambios obsoleto o configuración no válida): restablezca el token para volver a listar el Drive.',
    ar: 'رفض Google Drive طلب السرد (رمز التغييرات قديم أو الإعدادات غير صالحة): أعد تعيين الرمز لإعادة سرد Drive.',
  },
  'Drive partagé ou dossier introuvable, ou inaccessible avec cette autorisation : vérifiez la configuration.': {
    en: 'Shared drive or folder not found, or inaccessible with this authorization: check the configuration.',
    es: 'Unidad compartida o carpeta no encontrada, o inaccesible con esta autorización: compruebe la configuración.',
    ar: 'لم يتم العثور على المساحة المشتركة أو المجلد، أو يتعذّر الوصول إليه بهذا التفويض: تحقق من الإعدادات.',
  },
  "Google Drive n'a pas fourni de jeton de départ des changements.": {
    en: 'Google Drive did not provide a starting change token.',
    es: 'Google Drive no proporcionó un token inicial de cambios.',
    ar: 'لم يوفّر Google Drive رمز بدء التغييرات.',
  },
  "Google Drive n'a fourni ni page suivante ni nouveau jeton de changements.": {
    en: 'Google Drive provided neither a next page nor a new change token.',
    es: 'Google Drive no proporcionó ni una página siguiente ni un nuevo token de cambios.',
    ar: 'لم يوفّر Google Drive صفحة تالية ولا رمز تغييرات جديدًا.',
  },
  'Identifiant de fichier Drive invalide.': {
    en: 'Invalid Drive file identifier.',
    es: 'Identificador de archivo de Drive no válido.',
    ar: 'معرّف ملف Drive غير صالح.',
  },
  "Format d'export Google non pris en charge pour ce fichier.": {
    en: 'Google export format not supported for this file.',
    es: 'Formato de exportación de Google no admitido para este archivo.',
    ar: 'صيغة تصدير Google غير مدعومة لهذا الملف.',
  },
  'Export Google trop volumineux (limite de 10 Mo imposée par Google pour les fichiers natifs).': {
    en: 'Google export too large (10 MB limit imposed by Google for native files).',
    es: 'Exportación de Google demasiado grande (límite de 10 MB impuesto por Google para archivos nativos).',
    ar: 'تصدير Google كبير جدًا (الحدّ الذي تفرضه Google للملفات الأصلية هو 10 ميغابايت).',
  },
  "Le fichier n'existe plus à la source.": {
    en: 'The file no longer exists at the source.',
    es: 'El archivo ya no existe en el origen.',
    ar: 'لم يعد الملف موجودًا في المصدر.',
  },
  'Accès refusé à ce fichier par Google Drive.': {
    en: 'Access to this file denied by Google Drive.',
    es: 'Google Drive denegó el acceso a este archivo.',
    ar: 'رفض Google Drive الوصول إلى هذا الملف.',
  },
  'Pièce jointe introuvable.': {
    en: 'Attachment not found.',
    es: 'Archivo adjunto no encontrado.',
    ar: 'المرفق غير موجود.',
  },
  'Pièce jointe trop volumineuse (limite {max} octets).': {
    en: 'Attachment too large (limit: {max} bytes).',
    es: 'Archivo adjunto demasiado grande (límite: {max} bytes).',
    ar: 'المرفق كبير جدًا (الحدّ الأقصى: {max} بايت).',
  },
  'Erreur IMAP : hôte « {host} » sans adresse.': {
    en: 'IMAP error: host "{host}" has no address.',
    es: 'Error IMAP: el host «{host}» no tiene dirección.',
    ar: 'خطأ IMAP: لا يوجد عنوان للمضيف «{host}».',
  },
  "L'autorisation d'accès à la boîte IMAP a expiré.": {
    en: 'Authorization to access the IMAP mailbox has expired.',
    es: 'La autorización de acceso al buzón IMAP ha caducado.',
    ar: 'انتهت صلاحية تفويض الوصول إلى صندوق IMAP.',
  },
  'Authentification IMAP refusée : vérifiez le compte et le mot de passe.': {
    en: 'IMAP authentication refused: check the account and password.',
    es: 'Autenticación IMAP rechazada: compruebe la cuenta y la contraseña.',
    ar: 'تم رفض مصادقة IMAP: تحقق من الحساب وكلمة المرور.',
  },
  'La boîte IMAP limite le débit : la synchronisation reprendra plus tard.': {
    en: 'The IMAP mailbox is rate-limiting: synchronization will resume later.',
    es: 'El buzón IMAP limita la velocidad: la sincronización se reanudará más tarde.',
    ar: 'يحدّ صندوق IMAP من معدّل الطلبات: ستُستأنف المزامنة لاحقًا.',
  },
  'Erreur IMAP : erreur inconnue': {
    en: 'IMAP error: unknown error',
    es: 'Error IMAP: error desconocido',
    ar: 'خطأ IMAP: خطأ غير معروف',
  },
  'Erreur IMAP : {detail}': {
    en: 'IMAP error: {detail}',
    es: 'Error IMAP: {detail}',
    ar: 'خطأ IMAP: {detail}',
  },
  'Le jeton de changement IMAP est illisible : réinitialisez-le pour relister la boîte.': {
    en: 'The IMAP change token is unreadable: reset it to list the mailbox again.',
    es: 'El token de cambios IMAP es ilegible: restablézcalo para volver a listar el buzón.',
    ar: 'رمز التغييرات في IMAP غير قابل للقراءة: أعد تعيينه لإعادة سرد الصندوق.',
  },
  'Identifiant de pièce jointe invalide.': {
    en: 'Invalid attachment identifier.',
    es: 'Identificador de archivo adjunto no válido.',
    ar: 'معرّف المرفق غير صالح.',
  },
  "Le message n'est plus joignable : la boîte a été réinitialisée (UIDVALIDITY).": {
    en: 'The message can no longer be reached: the mailbox was reset (UIDVALIDITY).',
    es: 'Ya no se puede acceder al mensaje: el buzón se ha restablecido (UIDVALIDITY).',
    ar: 'تعذّر الوصول إلى الرسالة: أُعيد تعيين الصندوق (UIDVALIDITY).',
  },
  'Jeton de changement invalide (illisible) : réinitialisez-le pour relister la source.': {
    en: 'Invalid change token (unreadable): reset it to list the source again.',
    es: 'Token de cambios no válido (ilegible): restablézcalo para volver a listar el origen.',
    ar: 'رمز التغييرات غير صالح (غير قابل للقراءة): أعد تعيينه لإعادة سرد المصدر.',
  },
  'Jeton de changement invalide (adresse hors de Microsoft Graph) : réinitialisez-le pour relister la source.': {
    en: 'Invalid change token (address outside Microsoft Graph): reset it to list the source again.',
    es: 'Token de cambios no válido (dirección fuera de Microsoft Graph): restablézcalo para volver a listar el origen.',
    ar: 'رمز التغييرات غير صالح (عنوان خارج Microsoft Graph): أعد تعيينه لإعادة سرد المصدر.',
  },
  'Jeton de changement invalide (lien de page hors de Microsoft Graph) : réinitialisez-le pour relister la source.': {
    en: 'Invalid change token (page link outside Microsoft Graph): reset it to list the source again.',
    es: 'Token de cambios no válido (enlace de página fuera de Microsoft Graph): restablézcalo para volver a listar el origen.',
    ar: 'رمز التغييرات غير صالح (رابط صفحة خارج Microsoft Graph): أعد تعيينه لإعادة سرد المصدر.',
  },
  'Jeton de changement invalide (lien de suivi hors de Microsoft Graph) : réinitialisez-le pour relister la source.': {
    en: 'Invalid change token (tracking link outside Microsoft Graph): reset it to list the source again.',
    es: 'Token de cambios no válido (enlace de seguimiento fuera de Microsoft Graph): restablézcalo para volver a listar el origen.',
    ar: 'رمز التغييرات غير صالح (رابط متابعة خارج Microsoft Graph): أعد تعيينه لإعادة سرد المصدر.',
  },
  'Jeton de changement expiré : Microsoft Graph demande une resynchronisation complète. Réinitialisez le jeton de changement du connecteur pour relister la source.': {
    en: "Change token expired: Microsoft Graph requires a full resynchronization. Reset the connector's change token to list the source again.",
    es: 'Token de cambios caducado: Microsoft Graph exige una resincronización completa. Restablezca el token de cambios del conector para volver a listar el origen.',
    ar: 'انتهت صلاحية رمز التغييرات: يطلب Microsoft Graph مزامنة كاملة من جديد. أعد تعيين رمز التغييرات الخاص بالموصّل لإعادة سرد المصدر.',
  },
  'Réponse Microsoft Graph inattendue : aucun lien de suite ni de suivi.': {
    en: 'Unexpected Microsoft Graph response: no continuation or tracking link.',
    es: 'Respuesta inesperada de Microsoft Graph: ningún enlace de continuación ni de seguimiento.',
    ar: 'استجابة غير متوقعة من Microsoft Graph: لا يوجد رابط متابعة ولا رابط تتبّع.',
  },
  "Connecteur non autorisé : lancez l'autorisation Microsoft depuis l'écran d'administration.": {
    en: 'Connector not authorized: start the Microsoft authorization from the administration screen.',
    es: 'Conector no autorizado: inicie la autorización de Microsoft desde la pantalla de administración.',
    ar: 'الموصّل غير مصرّح: ابدأ تفويض Microsoft من شاشة الإدارة.',
  },
  'Identifiant de fichier invalide.': {
    en: 'Invalid file identifier.',
    es: 'Identificador de archivo no válido.',
    ar: 'معرّف الملف غير صالح.',
  },
  'Microsoft OneDrive : le lecteur de l’utilisateur est introuvable.': {
    en: "Microsoft OneDrive: the user's drive was not found.",
    es: 'Microsoft OneDrive: no se encuentra la unidad del usuario.',
    ar: 'Microsoft OneDrive: تعذّر العثور على محرّك المستخدم.',
  },
  "La pièce jointe n'existe plus à la source.": {
    en: 'The attachment no longer exists at the source.',
    es: 'El archivo adjunto ya no existe en el origen.',
    ar: 'لم يعد المرفق موجودًا في المصدر.',
  },
  'Site SharePoint introuvable : vérifiez le nom d’hôte et le chemin du site.': {
    en: 'SharePoint site not found: check the host name and the site path.',
    es: 'Sitio de SharePoint no encontrado: compruebe el nombre de host y la ruta del sitio.',
    ar: 'موقع SharePoint غير موجود: تحقق من اسم المضيف ومسار الموقع.',
  },
  'Site SharePoint introuvable : réponse sans identifiant de site.': {
    en: 'SharePoint site not found: response without a site identifier.',
    es: 'Sitio de SharePoint no encontrado: respuesta sin identificador de sitio.',
    ar: 'موقع SharePoint غير موجود: استجابة بلا معرّف موقع.',
  },
  'Bibliothèque par défaut du site SharePoint introuvable.': {
    en: 'Default library of the SharePoint site not found.',
    es: 'Biblioteca predeterminada del sitio de SharePoint no encontrada.',
    ar: 'المكتبة الافتراضية لموقع SharePoint غير موجودة.',
  },
  'Bibliothèque « {nom} » introuvable sur le site SharePoint.': {
    en: 'Library "{nom}" not found on the SharePoint site.',
    es: 'Biblioteca «{nom}» no encontrada en el sitio de SharePoint.',
    ar: 'المكتبة «{nom}» غير موجودة في موقع SharePoint.',
  },
  'Le connecteur WhatsApp reçoit ses documents par le webhook : pas de récupération à la demande.': {
    en: 'The WhatsApp connector receives its documents through the webhook: no on-demand retrieval.',
    es: 'El conector de WhatsApp recibe sus documentos por el webhook: no hay recuperación bajo demanda.',
    ar: 'يستقبل موصّل WhatsApp وثائقه عبر الـ webhook: لا يوجد استرجاع عند الطلب.',
  },
  'URL d’API manquante ou trop longue.': {
    en: 'API URL missing or too long.',
    es: 'URL de la API ausente o demasiado larga.',
    ar: 'عنوان URL لواجهة API مفقود أو طويل جدًا.',
  },
  'URL d’API invalide (caractères interdits).': {
    en: 'Invalid API URL (forbidden characters).',
    es: 'URL de la API no válida (caracteres prohibidos).',
    ar: 'عنوان URL لواجهة API غير صالح (أحرف غير مسموح بها).',
  },
  'URL d’API invalide.': {
    en: 'Invalid API URL.',
    es: 'URL de la API no válida.',
    ar: 'عنوان URL لواجهة API غير صالح.',
  },
  'URL refusée pour {hote} : https obligatoire.': {
    en: 'URL refused for {hote}: https required.',
    es: 'URL rechazada para {hote}: se requiere https.',
    ar: 'تم رفض عنوان URL الخاص بـ {hote}: يلزم استخدام https.',
  },
  'URL refusée pour {hote} : identifiant interdit dans l’URL.': {
    en: 'URL refused for {hote}: credentials not allowed in the URL.',
    es: 'URL rechazada para {hote}: no se permiten credenciales en la URL.',
    ar: 'تم رفض عنوان URL الخاص بـ {hote}: لا يُسمح بوجود بيانات اعتماد في العنوان.',
  },
  'URL refusée pour {hote} : seul le port 443 est admis.': {
    en: 'URL refused for {hote}: only port 443 is allowed.',
    es: 'URL rechazada para {hote}: solo se admite el puerto 443.',
    ar: 'تم رفض عنوان URL الخاص بـ {hote}: المنفذ 443 فقط مسموح به.',
  },
  'URL refusée : adresse IP littérale interdite, nom d’hôte officiel attendu.': {
    en: 'URL refused: literal IP address not allowed, official host name expected.',
    es: 'URL rechazada: no se permite una dirección IP literal, se espera el nombre de host oficial.',
    ar: 'تم رفض عنوان URL: عنوان IP الصريح غير مسموح به، المطلوب اسم المضيف الرسمي.',
  },
  'Hôte non autorisé pour {fournisseur} : {hote}.': {
    en: 'Host not allowed for {fournisseur}: {hote}.',
    es: 'Host no autorizado para {fournisseur}: {hote}.',
    ar: 'المضيف غير مسموح به لـ {fournisseur}: {hote}.',
  },
  'Hôte d’API non officiel refusé : {hote}.': {
    en: 'Unofficial API host refused: {hote}.',
    es: 'Host de API no oficial rechazado: {hote}.',
    ar: 'تم رفض مضيف API غير رسمي: {hote}.',
  },
  'Redirection refusée vers un hôte qui n’est pas un hôte de téléchargement officiel : {hote}.': {
    en: 'Redirect refused to a host that is not an official download host: {hote}.',
    es: 'Redirección rechazada hacia un host que no es un host de descarga oficial: {hote}.',
    ar: 'تم رفض إعادة التوجيه إلى مضيف ليس مضيف تنزيل رسميًا: {hote}.',
  },
  'Réponse de {hote} trop volumineuse (plafond {max} octets).': {
    en: 'Response from {hote} too large (limit: {max} bytes).',
    es: 'Respuesta de {hote} demasiado grande (límite: {max} bytes).',
    ar: 'استجابة {hote} كبيرة جدًا (الحدّ الأقصى: {max} بايت).',
  },
  'Hôte {hote} refusé : introuvable, ou résolu vers une adresse interne ou réservée.': {
    en: 'Host {hote} refused: not found, or resolved to an internal or reserved address.',
    es: 'Host {hote} rechazado: no encontrado, o resuelto a una dirección interna o reservada.',
    ar: 'تم رفض المضيف {hote}: غير موجود، أو تم تحليله إلى عنوان داخلي أو محجوز.',
  },
  'Hôte {hote} refusé : résolu vers une adresse interne ou réservée.': {
    en: 'Host {hote} refused: resolved to an internal or reserved address.',
    es: 'Host {hote} rechazado: resuelto a una dirección interna o reservada.',
    ar: 'تم رفض المضيف {hote}: تم تحليله إلى عنوان داخلي أو محجوز.',
  },
  'Redirection refusée (réponse {statut} de {hote}).': {
    en: 'Redirect refused (response {statut} from {hote}).',
    es: 'Redirección rechazada (respuesta {statut} de {hote}).',
    ar: 'تم رفض إعادة التوجيه (استجابة {statut} من {hote}).',
  },
  'Trop de redirections (plus de {max}) depuis {hote}.': {
    en: 'Too many redirects (more than {max}) from {hote}.',
    es: 'Demasiadas redirecciones (más de {max}) desde {hote}.',
    ar: 'عدد كبير جدًا من عمليات إعادة التوجيه (أكثر من {max}) من {hote}.',
  },
  'Redirection sans destination depuis {hote}.': {
    en: 'Redirect without a destination from {hote}.',
    es: 'Redirección sin destino desde {hote}.',
    ar: 'إعادة توجيه بلا وجهة من {hote}.',
  },
  'Redirection invalide depuis {hote}.': {
    en: 'Invalid redirect from {hote}.',
    es: 'Redirección no válida desde {hote}.',
    ar: 'إعادة توجيه غير صالحة من {hote}.',
  },
  'Délai dépassé ({secondes} s) pour {hote}.': {
    en: 'Timed out ({secondes} s) for {hote}.',
    es: 'Tiempo agotado ({secondes} s) para {hote}.',
    ar: 'انتهت المهلة ({secondes} ثانية) لـ {hote}.',
  },
  'Échec de la connexion à {hote} ({code}).': {
    en: 'Connection to {hote} failed ({code}).',
    es: 'Error de conexión con {hote} ({code}).',
    ar: 'فشل الاتصال بـ {hote} ({code}).',
  },
  'Échec de la connexion à {hote}.': {
    en: 'Connection to {hote} failed.',
    es: 'Error de conexión con {hote}.',
    ar: 'فشل الاتصال بـ {hote}.',
  },
  'Requête annulée.': {
    en: 'Request cancelled.',
    es: 'Solicitud cancelada.',
    ar: 'تم إلغاء الطلب.',
  },
  'Limite de débit de l’API {fournisseur} atteinte (réponse {statut}) : reprise dans {secondes} s.': {
    en: '{fournisseur} API rate limit reached (response {statut}): resuming in {secondes} s.',
    es: 'Límite de velocidad de la API de {fournisseur} alcanzado (respuesta {statut}): se reanuda en {secondes} s.',
    ar: 'تم بلوغ حدّ معدّل طلبات واجهة {fournisseur} (استجابة {statut}): الاستئناف بعد {secondes} ثانية.',
  },
  'Connecteur non autorisé : autorisez l’accès au compte depuis l’écran du connecteur.': {
    en: 'Connector not authorized: authorize access to the account from the connector screen.',
    es: 'Conector no autorizado: autorice el acceso a la cuenta desde la pantalla del conector.',
    ar: 'الموصّل غير مصرّح: فوّض الوصول إلى الحساب من شاشة الموصّل.',
  },
  'Autorisation expirée ou révoquée : autorisez de nouveau l’accès au compte.': {
    en: 'Authorization expired or revoked: authorize access to the account again.',
    es: 'Autorización caducada o revocada: vuelva a autorizar el acceso a la cuenta.',
    ar: 'انتهت صلاحية التفويض أو أُلغي: فوّض الوصول إلى الحساب من جديد.',
  },
  'Identifiants de l’application {fournisseur} refusés ({code}) : vérifiez {variables}.': {
    en: '{fournisseur} application credentials refused ({code}): check {variables}.',
    es: 'Credenciales de la aplicación {fournisseur} rechazadas ({code}): compruebe {variables}.',
    ar: 'تم رفض بيانات اعتماد تطبيق {fournisseur} ({code}): تحقق من {variables}.',
  },
  'Rafraîchissement du jeton {fournisseur} refusé (réponse {statut}, {code}).': {
    en: '{fournisseur} token refresh refused (response {statut}, {code}).',
    es: 'Actualización del token de {fournisseur} rechazada (respuesta {statut}, {code}).',
    ar: 'تم رفض تحديث رمز {fournisseur} (استجابة {statut}، {code}).',
  },
  'Rafraîchissement du jeton {fournisseur} refusé (réponse {statut}).': {
    en: '{fournisseur} token refresh refused (response {statut}).',
    es: 'Actualización del token de {fournisseur} rechazada (respuesta {statut}).',
    ar: 'تم رفض تحديث رمز {fournisseur} (استجابة {statut}).',
  },
  'Réponse de jeton {fournisseur} invalide.': {
    en: 'Invalid {fournisseur} token response.',
    es: 'Respuesta de token de {fournisseur} no válida.',
    ar: 'استجابة رمز {fournisseur} غير صالحة.',
  },
  'Accès refusé par l’API {fournisseur} malgré un jeton neuf : vérifiez l’autorisation du connecteur.': {
    en: "Access refused by the {fournisseur} API despite a new token: check the connector's authorization.",
    es: 'Acceso denegado por la API de {fournisseur} a pesar de un token nuevo: compruebe la autorización del conector.',
    ar: 'رفضت واجهة {fournisseur} الوصول رغم وجود رمز جديد: تحقق من تفويض الموصّل.',
  },
  'Erreur {statut} de l’API {fournisseur} ({motif}).': {
    en: '{fournisseur} API error {statut} ({motif}).',
    es: 'Error {statut} de la API de {fournisseur} ({motif}).',
    ar: 'خطأ {statut} من واجهة {fournisseur} ({motif}).',
  },
  'Erreur {statut} de l’API {fournisseur}.': {
    en: '{fournisseur} API error {statut}.',
    es: 'Error {statut} de la API de {fournisseur}.',
    ar: 'خطأ {statut} من واجهة {fournisseur}.',
  },
  'Réponse JSON invalide de l’API {fournisseur}.': {
    en: 'Invalid JSON response from the {fournisseur} API.',
    es: 'Respuesta JSON no válida de la API de {fournisseur}.',
    ar: 'استجابة JSON غير صالحة من واجهة {fournisseur}.',
  },
  'Fichier trop volumineux (plafond {max} octets).': {
    en: 'File too large (limit: {max} bytes).',
    es: 'Archivo demasiado grande (límite: {max} bytes).',
    ar: 'الملف كبير جدًا (الحدّ الأقصى: {max} بايت).',
  },
  'Type de connecteur invalide : « {type} » (minuscules, chiffres et _ uniquement, {max} caractères au plus).': {
    en: 'Invalid connector type: "{type}" (lowercase letters, digits and _ only, {max} characters at most).',
    es: 'Tipo de conector no válido: «{type}» (solo minúsculas, dígitos y _, como máximo {max} caracteres).',
    ar: 'نوع الموصّل غير صالح: «{type}» (أحرف صغيرة وأرقام و _ فقط، بحد أقصى {max} حرفًا).',
  },
  'Le type de connecteur « {type} » est déjà enregistré.': {
    en: 'The connector type "{type}" is already registered.',
    es: 'El tipo de conector «{type}» ya está registrado.',
    ar: 'نوع الموصّل «{type}» مسجّل بالفعل.',
  },
  'La configuration du connecteur doit être un objet.': {
    en: 'The connector configuration must be an object.',
    es: 'La configuración del conector debe ser un objeto.',
    ar: 'يجب أن تكون إعدادات الموصّل كائنًا.',
  },
  'Type de connecteur inconnu : « {type} ».': {
    en: 'Unknown connector type: "{type}".',
    es: 'Tipo de conector desconocido: «{type}».',
    ar: 'نوع الموصّل غير معروف: «{type}».',
  },
  "Le mode demandé n'est pas supporté par le connecteur « {nom} ».": {
    en: 'The requested mode is not supported by the connector "{nom}".',
    es: 'El modo solicitado no es compatible con el conector «{nom}».',
    ar: 'الوضع المطلوب غير مدعوم من الموصّل «{nom}».',
  },
  'Configuration du connecteur « {nom} » invalide : {problemes}': {
    en: 'Invalid configuration of the connector "{nom}": {problemes}',
    es: 'Configuración no válida del conector «{nom}»: {problemes}',
    ar: 'إعدادات الموصّل «{nom}» غير صالحة: {problemes}',
  },
  'Identifiants du connecteur « {nom} » invalides : {problemes}': {
    en: 'Invalid credentials for the connector "{nom}": {problemes}',
    es: 'Credenciales no válidas del conector «{nom}»: {problemes}',
    ar: 'بيانات اعتماد الموصّل «{nom}» غير صالحة: {problemes}',
  },
  'Configuration refusée : {raison}': {
    en: 'Configuration refused: {raison}',
    es: 'Configuración rechazada: {raison}',
    ar: 'تم رفض الإعدادات: {raison}',
  },
  'Configuration refusée : refusée': {
    en: 'Configuration refused: refused',
    es: 'Configuración rechazada: rechazada',
    ar: 'تم رفض الإعدادات: مرفوضة',
  },
  'Résultat de mapping des droits invalide': {
    en: 'Invalid permission mapping result',
    es: 'Resultado de correspondencia de permisos no válido',
    ar: 'نتيجة مطابقة الصلاحيات غير صالحة',
  },
  'Droit DocuPro invalide (groupe non entier positif)': {
    en: 'Invalid DocuPro permission (group is not a positive integer)',
    es: 'Permiso de DocuPro no válido (el grupo no es un entero positivo)',
    ar: 'صلاحية DocuPro غير صالحة (المجموعة ليست عددًا صحيحًا موجبًا)',
  },
  'Droit DocuPro au-delà de la Consultation': {
    en: 'DocuPro permission beyond Read access',
    es: 'Permiso de DocuPro superior a la Consulta',
    ar: 'صلاحية DocuPro تتجاوز الاطلاع',
  },
  'Droit DocuPro en double': {
    en: 'Duplicate DocuPro permission',
    es: 'Permiso de DocuPro duplicado',
    ar: 'صلاحية DocuPro مكرّرة',
  },
  'Droit DocuPro sans fondement dans les droits d’origine ni le repli': {
    en: 'DocuPro permission with no basis in the original permissions or the fallback',
    es: 'Permiso de DocuPro sin fundamento en los permisos de origen ni en el respaldo',
    ar: 'صلاحية DocuPro بلا أساس في صلاحيات المصدر أو المجموعة البديلة',
  },
  'Aucun droit DocuPro applicable : le document serait visible par tous, il n’est pas créé': {
    en: 'No applicable DocuPro permission: the document would be visible to everyone, so it is not created',
    es: 'Ningún permiso de DocuPro aplicable: el documento sería visible para todos, por lo que no se crea',
    ar: 'لا توجد صلاحية DocuPro قابلة للتطبيق: ستكون الوثيقة مرئية للجميع، لذلك لم يتم إنشاؤها',
  },
  'Aucun droit applicable : document non créé (un document sans droit serait visible par tous)': {
    en: 'No applicable permission: document not created (a document without permissions would be visible to everyone)',
    es: 'Ningún permiso aplicable: documento no creado (un documento sin permisos sería visible para todos)',
    ar: 'لا توجد صلاحية قابلة للتطبيق: لم يتم إنشاء الوثيقة (وثيقة بلا صلاحيات ستكون مرئية للجميع)',
  },
  'Nom de serveur manquant ou trop long.': {
    en: 'Server name missing or too long.',
    es: 'Nombre de servidor ausente o demasiado largo.',
    ar: 'اسم الخادم مفقود أو طويل جدًا.',
  },
  'Nom de serveur invalide : espaces, accents ou caractères spéciaux interdits (utilisez la forme punycode pour un nom accentué).': {
    en: 'Invalid server name: spaces, accents or special characters are not allowed (use the punycode form for an accented name).',
    es: 'Nombre de servidor no válido: no se permiten espacios, acentos ni caracteres especiales (use la forma punycode para un nombre con acentos).',
    ar: 'اسم الخادم غير صالح: المسافات والحروف المشكّلة والرموز الخاصة غير مسموح بها (استخدم صيغة punycode للاسم ذي الحروف المشكّلة).',
  },
  'Nom de serveur invalide : n’y mettez pas d’identifiant (« utilisateur@ ») ; ils se saisissent dans les champs prévus.': {
    en: 'Invalid server name: do not include credentials ("user@"); they are entered in the dedicated fields.',
    es: 'Nombre de servidor no válido: no incluya credenciales («usuario@»); se introducen en los campos previstos.',
    ar: 'اسم الخادم غير صالح: لا تضع فيه بيانات اعتماد («مستخدم@»)؛ تُدخل في الحقول المخصصة لها.',
  },
  'Nom de serveur invalide : indiquez seulement le nom du serveur, sans « https:// » ni chemin.': {
    en: 'Invalid server name: enter only the server name, without "https://" or a path.',
    es: 'Nombre de servidor no válido: indique solo el nombre del servidor, sin «https://» ni ruta.',
    ar: 'اسم الخادم غير صالح: أدخل اسم الخادم فقط، دون «https://» ودون مسار.',
  },
  'Nom de serveur invalide : n’y mettez pas de port, il se règle dans un champ séparé.': {
    en: 'Invalid server name: do not include a port, it is set in a separate field.',
    es: 'Nombre de servidor no válido: no incluya un puerto, se configura en un campo aparte.',
    ar: 'اسم الخادم غير صالح: لا تضع فيه منفذًا، فهو يُضبط في حقل منفصل.',
  },
  'Nom de serveur invalide.': {
    en: 'Invalid server name.',
    es: 'Nombre de servidor no válido.',
    ar: 'اسم الخادم غير صالح.',
  },
  'Adresse IP invalide.': {
    en: 'Invalid IP address.',
    es: 'Dirección IP no válida.',
    ar: 'عنوان IP غير صالح.',
  },
  'Adresse IP en notation inhabituelle : saisissez-la sous la forme a.b.c.d, ou indiquez un nom de serveur.': {
    en: 'IP address in an unusual notation: enter it in the form a.b.c.d, or provide a server name.',
    es: 'Dirección IP en notación inusual: introdúzcala con la forma a.b.c.d o indique un nombre de servidor.',
    ar: 'عنوان IP بصيغة غير معتادة: أدخله على الشكل a.b.c.d أو أدخل اسم خادم.',
  },
  'Ce nom désigne un serveur du réseau interne : il est refusé par sécurité. Si ce serveur interne est voulu, l’exploitant doit l’autoriser explicitement (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).': {
    en: 'This name designates a server on the internal network: it is refused for safety. If this internal server is intended, the operator must explicitly allow it (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
    es: 'Este nombre designa un servidor de la red interna: se rechaza por seguridad. Si se desea usar este servidor interno, el operador debe autorizarlo explícitamente (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
    ar: 'يشير هذا الاسم إلى خادم في الشبكة الداخلية: تم رفضه لأسباب أمنية. إذا كان هذا الخادم الداخلي مقصودًا، فيجب على المشغّل السماح به صراحةً (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
  },
  'Ce serveur correspond à une adresse interne ou réservée : il est refusé par sécurité. Si ce serveur interne est voulu, l’exploitant doit l’autoriser explicitement (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).': {
    en: 'This server corresponds to an internal or reserved address: it is refused for safety. If this internal server is intended, the operator must explicitly allow it (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
    es: 'Este servidor corresponde a una dirección interna o reservada: se rechaza por seguridad. Si se desea usar este servidor interno, el operador debe autorizarlo explícitamente (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
    ar: 'يطابق هذا الخادم عنوانًا داخليًا أو محجوزًا: تم رفضه لأسباب أمنية. إذا كان هذا الخادم الداخلي مقصودًا، فيجب على المشغّل السماح به صراحةً (GED_CONNECTOR_ALLOWED_INTERNAL_HOSTS).',
  },
  'Serveur introuvable : vérifiez le nom saisi.': {
    en: 'Server not found: check the name entered.',
    es: 'Servidor no encontrado: compruebe el nombre introducido.',
    ar: 'الخادم غير موجود: تحقق من الاسم المُدخل.',
  },
  'Configuration WhatsApp invalide : {problemes}': {
    en: 'Invalid WhatsApp configuration: {problemes}',
    es: 'Configuración de WhatsApp no válida: {problemes}',
    ar: 'إعدادات WhatsApp غير صالحة: {problemes}',
  },
  'Délai dépassé lors de l’appel à l’API WhatsApp.': {
    en: 'Timed out while calling the WhatsApp API.',
    es: 'Tiempo agotado al llamar a la API de WhatsApp.',
    ar: 'انتهت المهلة أثناء استدعاء واجهة WhatsApp.',
  },
  'Erreur réseau lors de l’appel à l’API WhatsApp ({code}).': {
    en: 'Network error while calling the WhatsApp API ({code}).',
    es: 'Error de red al llamar a la API de WhatsApp ({code}).',
    ar: 'خطأ في الشبكة أثناء استدعاء واجهة WhatsApp ({code}).',
  },
  'Erreur réseau lors de l’appel à l’API WhatsApp.': {
    en: 'Network error while calling the WhatsApp API.',
    es: 'Error de red al llamar a la API de WhatsApp.',
    ar: 'خطأ في الشبكة أثناء استدعاء واجهة WhatsApp.',
  },
  'Réponse de l’API WhatsApp interrompue.': {
    en: 'WhatsApp API response interrupted.',
    es: 'Respuesta de la API de WhatsApp interrumpida.',
    ar: 'انقطعت استجابة واجهة WhatsApp.',
  },
  'API WhatsApp injoignable : résolution DNS impossible.': {
    en: 'WhatsApp API unreachable: DNS resolution failed.',
    es: 'API de WhatsApp inaccesible: no se pudo resolver el DNS.',
    ar: 'تعذّر الوصول إلى واجهة WhatsApp: فشل تحليل DNS.',
  },
  'Connexion à l’API WhatsApp refusée : le nom ne résout pas vers une adresse publique.': {
    en: 'Connection to the WhatsApp API refused: the name does not resolve to a public address.',
    es: 'Conexión a la API de WhatsApp rechazada: el nombre no se resuelve a una dirección pública.',
    ar: 'تم رفض الاتصال بواجهة WhatsApp: الاسم لا يُحلَّل إلى عنوان عام.',
  },
  'API WhatsApp injoignable.': {
    en: 'WhatsApp API unreachable.',
    es: 'API de WhatsApp inaccesible.',
    ar: 'تعذّر الوصول إلى واجهة WhatsApp.',
  },
  'Jeton d’accès WhatsApp manquant ou invalide.': {
    en: 'WhatsApp access token missing or invalid.',
    es: 'Token de acceso de WhatsApp ausente o no válido.',
    ar: 'رمز الوصول إلى WhatsApp مفقود أو غير صالح.',
  },
  'Le jeton ne donne pas accès à ce numéro WhatsApp Business.': {
    en: 'The token does not give access to this WhatsApp Business number.',
    es: 'El token no da acceso a este número de WhatsApp Business.',
    ar: 'الرمز لا يمنح الوصول إلى رقم WhatsApp Business هذا.',
  },
  'Réponse inattendue de l’API WhatsApp.': {
    en: 'Unexpected response from the WhatsApp API.',
    es: 'Respuesta inesperada de la API de WhatsApp.',
    ar: 'استجابة غير متوقعة من واجهة WhatsApp.',
  },
  'Réponse inattendue de l’API WhatsApp (média).': {
    en: 'Unexpected response from the WhatsApp API (media).',
    es: 'Respuesta inesperada de la API de WhatsApp (multimedia).',
    ar: 'استجابة غير متوقعة من واجهة WhatsApp (وسائط).',
  },
  'Identifiant de média invalide.': {
    en: 'Invalid media identifier.',
    es: 'Identificador de multimedia no válido.',
    ar: 'معرّف الوسائط غير صالح.',
  },
  'Adresse du média refusée : hôte non officiel.': {
    en: 'Media address refused: unofficial host.',
    es: 'Dirección del archivo multimedia rechazada: host no oficial.',
    ar: 'تم رفض عنوان الوسائط: مضيف غير رسمي.',
  },
  'Média trop volumineux : non téléchargé.': {
    en: 'Media too large: not downloaded.',
    es: 'Archivo multimedia demasiado grande: no descargado.',
    ar: 'الوسائط كبيرة جدًا: لم يتم تنزيلها.',
  },
  'Média trop volumineux : téléchargement interrompu.': {
    en: 'Media too large: download interrupted.',
    es: 'Archivo multimedia demasiado grande: descarga interrumpida.',
    ar: 'الوسائط كبيرة جدًا: انقطع التنزيل.',
  },
  'Réponse trop volumineuse : téléchargement interrompu.': {
    en: 'Response too large: download interrupted.',
    es: 'Respuesta demasiado grande: descarga interrumpida.',
    ar: 'الاستجابة كبيرة جدًا: انقطع التنزيل.',
  },
  'Redirection refusée : trop de redirections.': {
    en: 'Redirect refused: too many redirects.',
    es: 'Redirección rechazada: demasiadas redirecciones.',
    ar: 'تم رفض إعادة التوجيه: عدد كبير جدًا من عمليات إعادة التوجيه.',
  },
  'Redirection refusée : destination non autorisée.': {
    en: 'Redirect refused: destination not allowed.',
    es: 'Redirección rechazada: destino no autorizado.',
    ar: 'تم رفض إعادة التوجيه: الوجهة غير مسموح بها.',
  },
  'Numéro de destinataire WhatsApp invalide.': {
    en: 'Invalid WhatsApp recipient number.',
    es: 'Número de destinatario de WhatsApp no válido.',
    ar: 'رقم مستلم WhatsApp غير صالح.',
  },
  'Message WhatsApp vide.': {
    en: 'Empty WhatsApp message.',
    es: 'Mensaje de WhatsApp vacío.',
    ar: 'رسالة WhatsApp فارغة.',
  },
  'Message WhatsApp trop long ({max} caractères au plus).': {
    en: 'WhatsApp message too long ({max} characters at most).',
    es: 'Mensaje de WhatsApp demasiado largo (máximo {max} caracteres).',
    ar: 'رسالة WhatsApp طويلة جدًا ({max} حرفًا كحد أقصى).',
  },
  'Réponse de l’API WhatsApp trop volumineuse.': {
    en: 'WhatsApp API response too large.',
    es: 'Respuesta de la API de WhatsApp demasiado grande.',
    ar: 'استجابة واجهة WhatsApp كبيرة جدًا.',
  },
  'Jeton d’accès WhatsApp expiré ou révoqué.': {
    en: 'WhatsApp access token expired or revoked.',
    es: 'Token de acceso de WhatsApp caducado o revocado.',
    ar: 'رمز الوصول إلى WhatsApp منتهي الصلاحية أو ملغى.',
  },
  'Limite de débit de l’API WhatsApp atteinte.': {
    en: 'WhatsApp API rate limit reached.',
    es: 'Límite de velocidad de la API de WhatsApp alcanzado.',
    ar: 'تم بلوغ حدّ معدّل الطلبات لواجهة WhatsApp.',
  },
  'Accès refusé par l’API WhatsApp (jeton ou permissions).': {
    en: 'Access refused by the WhatsApp API (token or permissions).',
    es: 'Acceso denegado por la API de WhatsApp (token o permisos).',
    ar: 'رفضت واجهة WhatsApp الوصول (الرمز أو الصلاحيات).',
  },
  'Média introuvable ou expiré': {
    en: 'Media not found or expired',
    es: 'Archivo multimedia no encontrado o caducado',
    ar: 'الوسائط غير موجودة أو منتهية الصلاحية',
  },
  'Numéro WhatsApp Business introuvable pour ce jeton.': {
    en: 'WhatsApp Business number not found for this token.',
    es: 'Número de WhatsApp Business no encontrado para este token.',
    ar: 'لم يتم العثور على رقم WhatsApp Business لهذا الرمز.',
  },
  'L’API WhatsApp est momentanément indisponible (statut {statut}).': {
    en: 'The WhatsApp API is temporarily unavailable (status {statut}).',
    es: 'La API de WhatsApp no está disponible temporalmente (estado {statut}).',
    ar: 'واجهة WhatsApp غير متاحة مؤقتًا (الحالة {statut}).',
  },
  'Redirection inattendue de l’API WhatsApp (statut {statut}).': {
    en: 'Unexpected redirect from the WhatsApp API (status {statut}).',
    es: 'Redirección inesperada de la API de WhatsApp (estado {statut}).',
    ar: 'إعادة توجيه غير متوقعة من واجهة WhatsApp (الحالة {statut}).',
  },
  'Requête refusée par l’API WhatsApp (statut {statut}, code {code}).': {
    en: 'Request refused by the WhatsApp API (status {statut}, code {code}).',
    es: 'Solicitud rechazada por la API de WhatsApp (estado {statut}, código {code}).',
    ar: 'رفضت واجهة WhatsApp الطلب (الحالة {statut}، الرمز {code}).',
  },
  'Requête refusée par l’API WhatsApp (statut {statut}).': {
    en: 'Request refused by the WhatsApp API (status {statut}).',
    es: 'Solicitud rechazada por la API de WhatsApp (estado {statut}).',
    ar: 'رفضت واجهة WhatsApp الطلب (الحالة {statut}).',
  },
  'Erreur lors de l’appel à l’API WhatsApp.': {
    en: 'Error while calling the WhatsApp API.',
    es: 'Error al llamar a la API de WhatsApp.',
    ar: 'خطأ أثناء استدعاء واجهة WhatsApp.',
  },
  'Adresse du média refusée : hôte non officiel ou forme non autorisée.': {
    en: 'Media address refused: unofficial host or disallowed form.',
    es: 'Dirección del archivo multimedia rechazada: host no oficial o forma no permitida.',
    ar: 'تم رفض عنوان الوسائط: مضيف غير رسمي أو صيغة غير مسموح بها.',
  },
  'Fichier vide : document non pris en compte.': {
    en: 'Empty file: document not taken into account.',
    es: 'Archivo vacío: documento no tenido en cuenta.',
    ar: 'ملف فارغ: لم تُؤخذ الوثيقة في الاعتبار.',
  },
  'Fichier trop volumineux : document non pris en compte.': {
    en: 'File too large: document not taken into account.',
    es: 'Archivo demasiado grande: documento no tenido en cuenta.',
    ar: 'الملف كبير جدًا: لم تُؤخذ الوثيقة في الاعتبار.',
  },
  'Nom de fichier invalide : document non pris en compte.': {
    en: 'Invalid file name: document not taken into account.',
    es: 'Nombre de archivo no válido: documento no tenido en cuenta.',
    ar: 'اسم الملف غير صالح: لم تُؤخذ الوثيقة في الاعتبار.',
  },
  'Type de fichier non pris en charge.': {
    en: 'File type not supported.',
    es: 'Tipo de archivo no admitido.',
    ar: 'نوع الملف غير مدعوم.',
  },
  'Type de fichier incohérent avec son extension.': {
    en: 'File type inconsistent with its extension.',
    es: 'Tipo de archivo incoherente con su extensión.',
    ar: 'نوع الملف لا يتوافق مع امتداده.',
  },
  'Type de fichier indéterminé : document non pris en compte.': {
    en: 'Undetermined file type: document not taken into account.',
    es: 'Tipo de archivo indeterminado: documento no tenido en cuenta.',
    ar: 'نوع الملف غير محدد: لم تُؤخذ الوثيقة في الاعتبار.',
  },
  'Contenu du fichier incohérent avec son type.': {
    en: 'File content inconsistent with its type.',
    es: 'Contenido del archivo incoherente con su tipo.',
    ar: 'محتوى الملف لا يتوافق مع نوعه.',
  },
  'Empreinte annoncée illisible : document non pris en compte.': {
    en: 'Announced fingerprint unreadable: document not taken into account.',
    es: 'Huella anunciada ilegible: documento no tenido en cuenta.',
    ar: 'البصمة المعلنة غير قابلة للقراءة: لم تُؤخذ الوثيقة في الاعتبار.',
  },
  'Empreinte inattendue : le fichier reçu ne correspond pas à celui annoncé.': {
    en: 'Unexpected fingerprint: the received file does not match the announced one.',
    es: 'Huella inesperada: el archivo recibido no coincide con el anunciado.',
    ar: 'بصمة غير متوقعة: الملف المستلم لا يطابق الملف المعلن.',
  },
  'Numéro d’expéditeur illisible : document non créé.': {
    en: 'Sender number unreadable: document not created.',
    es: 'Número del remitente ilegible: documento no creado.',
    ar: 'رقم المرسل غير قابل للقراءة: لم يتم إنشاء الوثيقة.',
  },
  'Correspondance « wa: » ambiguë pour cet expéditeur (plusieurs entrées de la table des droits qui ne diffèrent que par la casse ou les espaces, vers des groupes différents) : document non créé.': {
    en: 'Ambiguous "wa:" mapping for this sender (several entries in the permission table differing only in case or spaces, pointing to different groups): document not created.',
    es: 'Correspondencia «wa:» ambigua para este remitente (varias entradas de la tabla de permisos que solo difieren en mayúsculas o espacios, hacia grupos distintos): documento no creado.',
    ar: 'مطابقة «wa:» ملتبسة لهذا المرسل (عدة مدخلات في جدول الصلاحيات تختلف فقط في حالة الأحرف أو المسافات وتشير إلى مجموعات مختلفة): لم يتم إنشاء الوثيقة.',
  },
  'Aucun groupe DocuPro pour cet expéditeur (ni correspondance « wa: » dans la table des droits, ni groupe de repli) : document non créé.': {
    en: 'No DocuPro group for this sender (neither a "wa:" mapping in the permission table nor a fallback group): document not created.',
    es: 'Ningún grupo de DocuPro para este remitente (ni correspondencia «wa:» en la tabla de permisos ni grupo de respaldo): documento no creado.',
    ar: 'لا توجد مجموعة DocuPro لهذا المرسل (لا مطابقة «wa:» في جدول الصلاحيات ولا مجموعة بديلة): لم يتم إنشاء الوثيقة.',
  },
  'Configuration du connecteur WhatsApp invalide.': {
    en: 'Invalid WhatsApp connector configuration.',
    es: 'Configuración del conector de WhatsApp no válida.',
    ar: 'إعدادات موصّل WhatsApp غير صالحة.',
  },
  'Dossier surveillé': {
    en: 'Watched folder',
    es: 'Carpeta vigilada',
    ar: 'مجلد مراقَب',
  },
  'Google Drive': {
    en: 'Google Drive',
    es: 'Google Drive',
    ar: 'Google Drive',
  },
  'Boîte IMAP dédiée': {
    en: 'Dedicated IMAP mailbox',
    es: 'Buzón IMAP dedicado',
    ar: 'صندوق IMAP مخصّص',
  },
  'Microsoft OneDrive': {
    en: 'Microsoft OneDrive',
    es: 'Microsoft OneDrive',
    ar: 'Microsoft OneDrive',
  },
  'Microsoft Outlook (pièces jointes)': {
    en: 'Microsoft Outlook (attachments)',
    es: 'Microsoft Outlook (archivos adjuntos)',
    ar: 'Microsoft Outlook (المرفقات)',
  },
  'Microsoft SharePoint': {
    en: 'Microsoft SharePoint',
    es: 'Microsoft SharePoint',
    ar: 'Microsoft SharePoint',
  },
  'WhatsApp Business': {
    en: 'WhatsApp Business',
    es: 'WhatsApp Business',
    ar: 'WhatsApp Business',
  },
  // --- Descripteurs des types de source (formulaire et fiche) ---
  'Lit un dossier du serveur (partage SFTP/SMB monté) sans jamais rien y modifier : les fichiers nouveaux ou modifiés sont repris, ceux qui disparaissent sont signalés.': {
    en: 'Reads a folder on the server (mounted SFTP/SMB share) without ever changing anything in it: new or modified files are picked up, missing ones are reported.',
    es: 'Lee una carpeta del servidor (recurso SFTP/SMB montado) sin modificar nunca nada: recoge los archivos nuevos o modificados y señala los que desaparecen.',
    ar: 'يقرأ مجلدًا على الخادم (مشاركة SFTP/SMB موصولة) دون تعديل أي شيء فيه: تُؤخذ الملفات الجديدة أو المعدلة ويُبلَّغ عن المختفية.',
  },
  'Dossier à surveiller': {
    en: 'Folder to watch',
    es: 'Carpeta que se va a vigilar',
    ar: 'المجلد المراد مراقبته',
  },
  'Chemin absolu sur le serveur, dans les dossiers autorisés par l\'exploitant.': {
    en: 'Absolute path on the server, within the folders allowed by the operator.',
    es: 'Ruta absoluta en el servidor, dentro de las carpetas autorizadas por el operador.',
    ar: 'مسار مطلق على الخادم، ضمن المجلدات التي يسمح بها المشغّل.',
  },
  'Inclure les sous-dossiers': {
    en: 'Include subfolders',
    es: 'Incluir las subcarpetas',
    ar: 'تضمين المجلدات الفرعية',
  },
  'Délai de stabilité (secondes)': {
    en: 'Stability delay (seconds)',
    es: 'Plazo de estabilidad (segundos)',
    ar: 'مهلة الاستقرار (بالثواني)',
  },
  'Un fichier modifié depuis moins de ce délai est ignoré (copie probablement en cours).': {
    en: 'A file modified more recently than this delay is skipped (copy probably in progress).',
    es: 'Un archivo modificado hace menos de este plazo se omite (probablemente se está copiando).',
    ar: 'يُتجاهل الملف المعدل قبل أقل من هذه المهلة (يرجّح أن النسخ جارٍ).',
  },
  'Extensions retenues': {
    en: 'Accepted extensions',
    es: 'Extensiones admitidas',
    ar: 'الامتدادات المقبولة',
  },
  'Sous-ensemble des extensions autorisées (ex. .pdf, .docx). Vide = toutes les autorisées.': {
    en: 'Subset of the allowed extensions (e.g. .pdf, .docx). Empty = all allowed ones.',
    es: 'Subconjunto de las extensiones autorizadas (p. ej. .pdf, .docx). Vacío = todas las autorizadas.',
    ar: 'مجموعة جزئية من الامتدادات المسموح بها (مثل ‎.pdf و‎.docx). فارغ = جميع المسموح بها.',
  },
  'Reprend les pièces jointes des messages d\'une boîte IMAP dédiée (les corps de messages ne sont pas importés). La boîte n\'est jamais modifiée : messages ni indicateurs.': {
    en: 'Picks up the attachments of messages in a dedicated IMAP mailbox (message bodies are not imported). The mailbox is never modified: neither messages nor flags.',
    es: 'Recoge los archivos adjuntos de los mensajes de un buzón IMAP dedicado (no se importan los cuerpos). El buzón nunca se modifica: ni mensajes ni indicadores.',
    ar: 'يأخذ مرفقات رسائل صندوق IMAP مخصّص (لا تُستورد نصوص الرسائل). لا يُعدَّل الصندوق أبدًا: لا الرسائل ولا العلامات.',
  },
  'Serveur IMAP': {
    en: 'IMAP server',
    es: 'Servidor IMAP',
    ar: 'خادم IMAP',
  },
  'Port': {
    en: 'Port',
    es: 'Puerto',
    ar: 'المنفذ',
  },
  'Connexion chiffrée (TLS direct)': {
    en: 'Encrypted connection (direct TLS)',
    es: 'Conexión cifrada (TLS directo)',
    ar: 'اتصال مشفّر (TLS مباشر)',
  },
  'Désactivé = STARTTLS exigé. Le certificat du serveur est toujours vérifié.': {
    en: 'Off = STARTTLS required. The server certificate is always checked.',
    es: 'Desactivado = se exige STARTTLS. El certificado del servidor siempre se comprueba.',
    ar: 'معطّل = يُشترط STARTTLS. يُتحقق دائمًا من شهادة الخادم.',
  },
  'Dossier IMAP': {
    en: 'IMAP folder',
    es: 'Carpeta IMAP',
    ar: 'مجلد IMAP',
  },
  'Compte': {
    en: 'Account',
    es: 'Cuenta',
    ar: 'الحساب',
  },
  'Mot de passe': {
    en: 'Password',
    es: 'Contraseña',
    ar: 'كلمة المرور',
  },
  'Reprend les fichiers de Google Drive (Mon Drive ou un drive partagé) en lecture seule. L\'accès s\'autorise par le bouton Google ; rien n\'est jamais modifié ni supprimé dans le Drive. Les Docs, Sheets et Slides sont exportés en PDF ou en format bureautique.': {
    en: 'Picks up files from Google Drive (My Drive or a shared drive) in read-only mode. Access is authorized with the Google button; nothing is ever modified or deleted in the Drive. Docs, Sheets and Slides are exported as PDF or office format.',
    es: 'Recoge los archivos de Google Drive (Mi unidad o una unidad compartida) en solo lectura. El acceso se autoriza con el botón de Google; nunca se modifica ni se elimina nada en Drive. Los Documentos, Hojas de cálculo y Presentaciones se exportan a PDF o a formato ofimático.',
    ar: 'يأخذ الملفات من Google Drive (ملفاتي أو مساحة تخزين مشتركة) للقراءة فقط. يُمنح الوصول عبر زر Google، ولا يُعدَّل أو يُحذف أي شيء في Drive. تُصدَّر المستندات وجداول البيانات والعروض بصيغة PDF أو بصيغة مكتبية.',
  },
  'Drive partagé (identifiant)': {
    en: 'Shared drive (identifier)',
    es: 'Unidad compartida (identificador)',
    ar: 'مساحة التخزين المشتركة (المعرّف)',
  },
  'Identifiant d\'un drive partagé. Vide = « Mon Drive ».': {
    en: 'Identifier of a shared drive. Empty = "My Drive".',
    es: 'Identificador de una unidad compartida. Vacío = «Mi unidad».',
    ar: 'معرّف مساحة تخزين مشتركة. فارغ = «ملفاتي».',
  },
  'Inclure les drives partagés': {
    en: 'Include shared drives',
    es: 'Incluir las unidades compartidas',
    ar: 'تضمين مساحات التخزين المشتركة',
  },
  'Sans identifiant de drive partagé : inclut aussi les drives partagés accessibles.': {
    en: 'Without a shared drive identifier: also includes the accessible shared drives.',
    es: 'Sin identificador de unidad compartida: incluye también las unidades compartidas accesibles.',
    ar: 'دون معرّف مساحة مشتركة: تُضمَّن أيضًا المساحات المشتركة المتاحة.',
  },
  'Dossier (identifiant)': {
    en: 'Folder (identifier)',
    es: 'Carpeta (identificador)',
    ar: 'المجلد (المعرّف)',
  },
  'Restreint la reprise à ce dossier et à ses sous-dossiers (20 niveaux au plus).': {
    en: 'Restricts the import to this folder and its subfolders (20 levels at most).',
    es: 'Limita la recogida a esta carpeta y sus subcarpetas (20 niveles como máximo).',
    ar: 'يقصر الأخذ على هذا المجلد ومجلداته الفرعية (20 مستوى كحد أقصى).',
  },
  'Format d\'export des Docs, Sheets et Slides': {
    en: 'Export format for Docs, Sheets and Slides',
    es: 'Formato de exportación de Documentos, Hojas de cálculo y Presentaciones',
    ar: 'صيغة تصدير المستندات وجداول البيانات والعروض',
  },
  '« pdf » (défaut) ou « office » (docx, xlsx, pptx). Les dessins sont toujours exportés en PDF.': {
    en: '"pdf" (default) or "office" (docx, xlsx, pptx). Drawings are always exported as PDF.',
    es: '«pdf» (predeterminado) u «office» (docx, xlsx, pptx). Los dibujos siempre se exportan a PDF.',
    ar: '«pdf» (الافتراضي) أو «office» ‏(docx وxlsx وpptx). تُصدَّر الرسومات دائمًا بصيغة PDF.',
  },
  'Reprend les fichiers du OneDrive de l\'utilisateur qui a autorisé l\'accès (lecture seule, suivi des modifications et suppressions par Microsoft Graph). Aucun fichier de la source n’est modifié.': {
    en: 'Picks up the files of the OneDrive of the user who authorized access (read-only, changes and deletions tracked through Microsoft Graph). No source file is modified.',
    es: 'Recoge los archivos del OneDrive del usuario que autorizó el acceso (solo lectura; cambios y eliminaciones seguidos mediante Microsoft Graph). No se modifica ningún archivo de origen.',
    ar: 'يأخذ ملفات OneDrive للمستخدم الذي منح الوصول (للقراءة فقط، مع تتبع التعديلات والحذف عبر Microsoft Graph). لا يُعدَّل أي ملف في المصدر.',
  },
  'Dossier à reprendre': {
    en: 'Folder to import',
    es: 'Carpeta que se va a recoger',
    ar: 'المجلد المراد أخذه',
  },
  'Vide = tout le OneDrive. Le dossier et ses sous-dossiers sont repris.': {
    en: 'Empty = the whole OneDrive. The folder and its subfolders are imported.',
    es: 'Vacío = todo el OneDrive. Se recogen la carpeta y sus subcarpetas.',
    ar: 'فارغ = كامل OneDrive. يُؤخذ المجلد ومجلداته الفرعية.',
  },
  'Extensions (restriction)': {
    en: 'Extensions (restriction)',
    es: 'Extensiones (restricción)',
    ar: 'الامتدادات (تقييد)',
  },
  'Liste d’extensions (ex. .pdf, .docx). Ne peut que restreindre la liste commune.': {
    en: 'List of extensions (e.g. .pdf, .docx). Can only narrow the common list.',
    es: 'Lista de extensiones (p. ej. .pdf, .docx). Solo puede restringir la lista común.',
    ar: 'قائمة امتدادات (مثل ‎.pdf و‎.docx). يمكنها فقط تضييق القائمة المشتركة.',
  },
  'Reprend les fichiers d\'une bibliothèque de documents SharePoint Online (lecture seule, suivi des modifications et suppressions par Microsoft Graph). Aucun fichier de la source n’est modifié.': {
    en: 'Picks up the files of a SharePoint Online document library (read-only, changes and deletions tracked through Microsoft Graph). No source file is modified.',
    es: 'Recoge los archivos de una biblioteca de documentos de SharePoint Online (solo lectura; cambios y eliminaciones seguidos mediante Microsoft Graph). No se modifica ningún archivo de origen.',
    ar: 'يأخذ ملفات مكتبة مستندات في SharePoint Online (للقراءة فقط، مع تتبع التعديلات والحذف عبر Microsoft Graph). لا يُعدَّل أي ملف في المصدر.',
  },
  'Domaine SharePoint': {
    en: 'SharePoint domain',
    es: 'Dominio de SharePoint',
    ar: 'نطاق SharePoint',
  },
  'Chemin du site': {
    en: 'Site path',
    es: 'Ruta del sitio',
    ar: 'مسار الموقع',
  },
  'Bibliothèque de documents': {
    en: 'Document library',
    es: 'Biblioteca de documentos',
    ar: 'مكتبة المستندات',
  },
  'Vide = bibliothèque par défaut du site.': {
    en: 'Empty = default library of the site.',
    es: 'Vacío = biblioteca predeterminada del sitio.',
    ar: 'فارغ = المكتبة الافتراضية للموقع.',
  },
  'Vide = toute la bibliothèque. Le dossier et ses sous-dossiers sont repris.': {
    en: 'Empty = the whole library. The folder and its subfolders are imported.',
    es: 'Vacío = toda la biblioteca. Se recogen la carpeta y sus subcarpetas.',
    ar: 'فارغ = المكتبة كلها. يُؤخذ المجلد ومجلداته الفرعية.',
  },
  'Reprend les pièces jointes des messages d\'une boîte Outlook / Microsoft 365 dédiée (les corps de messages ne sont pas importés). La boîte n\'est jamais modifiée : messages ni indicateurs.': {
    en: 'Picks up the attachments of messages in a dedicated Outlook / Microsoft 365 mailbox (message bodies are not imported). The mailbox is never modified: neither messages nor flags.',
    es: 'Recoge los archivos adjuntos de los mensajes de un buzón dedicado de Outlook / Microsoft 365 (no se importan los cuerpos). El buzón nunca se modifica: ni mensajes ni indicadores.',
    ar: 'يأخذ مرفقات رسائل صندوق Outlook / Microsoft 365 مخصّص (لا تُستورد نصوص الرسائل). لا يُعدَّل الصندوق أبدًا: لا الرسائل ولا العلامات.',
  },
  'Adresse de la boîte': {
    en: 'Mailbox address',
    es: 'Dirección del buzón',
    ar: 'عنوان الصندوق',
  },
  'Compte qui a autorisé l’accès : il sert de principal pour les droits (rights.principalMap).': {
    en: 'Account that authorized access: it is used as the principal for rights (rights.principalMap).',
    es: 'Cuenta que autorizó el acceso: sirve de principal para los permisos (rights.principalMap).',
    ar: 'الحساب الذي منح الوصول: يُستعمل هوية أساسية للصلاحيات (rights.principalMap).',
  },
  'Dossier': {
    en: 'Folder',
    es: 'Carpeta',
    ar: 'مجلد',
  },
  'Nom connu (inbox, archive…) ou identifiant de dossier Outlook.': {
    en: 'Well-known name (inbox, archive…) or Outlook folder identifier.',
    es: 'Nombre conocido (inbox, archive…) o identificador de carpeta de Outlook.',
    ar: 'اسم معروف (inbox وarchive…) أو معرّف مجلد Outlook.',
  },
  'Reprendre les images incorporées': {
    en: 'Import embedded images',
    es: 'Recoger las imágenes incrustadas',
    ar: 'أخذ الصور المضمّنة',
  },
  'Désactivé par défaut. Les images de moins de 10 Ko (logos, signatures) sont toujours écartées.': {
    en: 'Off by default. Images under 10 KB (logos, signatures) are always discarded.',
    es: 'Desactivado de forma predeterminada. Las imágenes de menos de 10 KB (logotipos, firmas) siempre se descartan.',
    ar: 'معطّل افتراضيًا. تُستبعد دائمًا الصور الأصغر من 10 كيلوبايت (الشعارات والتواقيع).',
  },
  'Les expéditeurs autorisés envoient des documents (PDF, photos, fichiers bureautiques) au numéro WhatsApp Business de l\'organisation ; ils sont ingérés en copie, avec les droits du groupe de l\'expéditeur.': {
    en: 'Authorized senders send documents (PDF, photos, office files) to the organization’s WhatsApp Business number; they are ingested as copies, with the rights of the sender’s group.',
    es: 'Los remitentes autorizados envían documentos (PDF, fotos, archivos ofimáticos) al número de WhatsApp Business de la organización; se incorporan como copia, con los permisos del grupo del remitente.',
    ar: 'يرسل المرسلون المصرّح لهم وثائق (PDF وصور وملفات مكتبية) إلى رقم WhatsApp Business الخاص بالمنظمة، فتُستوعَب نسخًا بصلاحيات مجموعة المرسل.',
  },
  'Identifiant du numéro WhatsApp Business': {
    en: 'WhatsApp Business number identifier',
    es: 'Identificador del número de WhatsApp Business',
    ar: 'معرّف رقم WhatsApp Business',
  },
  'Console Meta (developers.facebook.com) > votre application > WhatsApp > Configuration de l’API : « Identifiant du numéro de téléphone » (Phone number ID). Ce n’est pas le numéro lui-même : chiffres seulement.': {
    en: 'Meta console (developers.facebook.com) > your app > WhatsApp > API Setup: "Phone number ID". This is not the number itself: digits only.',
    es: 'Consola de Meta (developers.facebook.com) > su aplicación > WhatsApp > Configuración de la API: «Identificador del número de teléfono» (Phone number ID). No es el propio número: solo cifras.',
    ar: 'وحدة تحكم Meta ‏(developers.facebook.com) > تطبيقك > WhatsApp > إعداد API: ‏«Phone number ID». ليس هو الرقم نفسه: أرقام فقط.',
  },
  'Version de l’API Graph': {
    en: 'Graph API version',
    es: 'Versión de la API Graph',
    ar: 'إصدار Graph API',
  },
  'Laisser vide pour utiliser v21.0. Format vNN.N, tel qu’affiché dans les exemples d’appels de la console Meta.': {
    en: 'Leave empty to use v21.0. Format vNN.N, as shown in the sample calls of the Meta console.',
    es: 'Déjelo vacío para usar v21.0. Formato vNN.N, tal como aparece en los ejemplos de llamadas de la consola de Meta.',
    ar: 'اتركه فارغًا لاستعمال v21.0. الصيغة vNN.N كما تظهر في أمثلة الاستدعاء بوحدة تحكم Meta.',
  },
  'Taille maximale d’un fichier reçu (octets)': {
    en: 'Maximum size of a received file (bytes)',
    es: 'Tamaño máximo de un archivo recibido (bytes)',
    ar: 'الحجم الأقصى للملف المستلم (بالبايت)',
  },
  'Laisser vide pour le plafond commun (50 Mio). Une valeur ne peut que l’abaisser.': {
    en: 'Leave empty for the common limit (50 MiB). A value can only lower it.',
    es: 'Déjelo vacío para el límite común (50 MiB). Un valor solo puede reducirlo.',
    ar: 'اتركه فارغًا للحد المشترك (50 ميبيبايت). لا يمكن للقيمة إلا خفضه.',
  },
  'Envoyer un accusé de réception': {
    en: 'Send an acknowledgement',
    es: 'Enviar un acuse de recibo',
    ar: 'إرسال إشعار بالاستلام',
  },
  'Répond « Document reçu » à l’expéditeur une fois le document enregistré. Activé par défaut.': {
    en: 'Replies "Document received" to the sender once the document is saved. On by default.',
    es: 'Responde «Documento recibido» al remitente una vez guardado el documento. Activado de forma predeterminada.',
    ar: 'يردّ على المرسل «تم استلام الوثيقة» بعد حفظها. مفعّل افتراضيًا.',
  },
  'Répondre aux numéros non autorisés': {
    en: 'Reply to unauthorized numbers',
    es: 'Responder a los números no autorizados',
    ar: 'الرد على الأرقام غير المصرّح لها',
  },
  'Envoie un message poli de refus aux numéros absents de la liste des expéditeurs. Désactivé par défaut : leurs messages sont ignorés sans réponse.': {
    en: 'Sends a polite refusal to numbers missing from the sender list. Off by default: their messages are ignored without reply.',
    es: 'Envía un mensaje cortés de rechazo a los números que no están en la lista de remitentes. Desactivado de forma predeterminada: sus mensajes se ignoran sin respuesta.',
    ar: 'يرسل رسالة اعتذار مهذبة إلى الأرقام غير المدرجة في قائمة المرسلين. معطّل افتراضيًا: تُتجاهل رسائلهم دون رد.',
  },
  'Jeton d’accès permanent': {
    en: 'Permanent access token',
    es: 'Token de acceso permanente',
    ar: 'رمز الوصول الدائم',
  },
  'Meta Business Suite > Paramètres de l’entreprise > Utilisateurs > Utilisateurs système : sélectionner l’utilisateur système, « Générer un nouveau jeton » pour l’application, avec les autorisations whatsapp_business_messaging et whatsapp_business_management. Éviter le jeton temporaire de la page « Configuration de l’API » : il expire au bout de 24 heures.': {
    en: 'Meta Business Suite > Business settings > Users > System users: select the system user, "Generate new token" for the app, with the whatsapp_business_messaging and whatsapp_business_management permissions. Avoid the temporary token of the "API Setup" page: it expires after 24 hours.',
    es: 'Meta Business Suite > Configuración del negocio > Usuarios > Usuarios del sistema: seleccione el usuario del sistema y «Generar nuevo token» para la aplicación, con los permisos whatsapp_business_messaging y whatsapp_business_management. Evite el token temporal de la página «Configuración de la API»: caduca a las 24 horas.',
    ar: 'Meta Business Suite > إعدادات النشاط التجاري > المستخدمون > مستخدمو النظام: اختر مستخدم النظام ثم «إنشاء رمز جديد» للتطبيق مع الإذنين whatsapp_business_messaging وwhatsapp_business_management. تجنّب الرمز المؤقت في صفحة «إعداد API»: تنتهي صلاحيته بعد 24 ساعة.',
  },
  'Clé secrète de l’application': {
    en: 'App secret',
    es: 'Clave secreta de la aplicación',
    ar: 'المفتاح السري للتطبيق',
  },
  'Console Meta > votre application > Paramètres de l’application > Général > « Clé secrète » (bouton Afficher). Sert à vérifier la signature de chaque appel reçu sur le webhook.': {
    en: 'Meta console > your app > App settings > Basic > "App secret" (Show button). Used to check the signature of every call received on the webhook.',
    es: 'Consola de Meta > su aplicación > Configuración de la aplicación > Básica > «Clave secreta» (botón Mostrar). Sirve para comprobar la firma de cada llamada recibida en el webhook.',
    ar: 'وحدة تحكم Meta > تطبيقك > إعدادات التطبيق > عام > «المفتاح السري» (زر إظهار). يُستعمل للتحقق من توقيع كل استدعاء يصل إلى الـ webhook.',
  },
  'Jeton de vérification du webhook': {
    en: 'Webhook verification token',
    es: 'Token de verificación del webhook',
    ar: 'رمز التحقق من الـ webhook',
  },
  'Valeur de votre choix (8 caractères au moins, sans espace), à recopier à l’identique dans la console Meta > WhatsApp > Configuration > Webhook > « Jeton de vérification ». Doit différer de la clé secrète et du jeton d’accès.': {
    en: 'A value of your choice (at least 8 characters, no spaces), to be copied identically into the Meta console > WhatsApp > Configuration > Webhook > "Verify token". Must differ from the app secret and the access token.',
    es: 'Un valor de su elección (8 caracteres como mínimo, sin espacios), que debe copiar de forma idéntica en la consola de Meta > WhatsApp > Configuración > Webhook > «Token de verificación». Debe ser distinto de la clave secreta y del token de acceso.',
    ar: 'قيمة تختارها (8 أحرف على الأقل دون مسافات) تُنسخ حرفيًا في وحدة تحكم Meta > WhatsApp > Configuration > Webhook > «Verify token». يجب أن تختلف عن المفتاح السري ورمز الوصول.',
  },
} satisfies Messages;

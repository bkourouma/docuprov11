import type { Messages } from '../types';

/**
 * Zone « common » : textes transverses (filtre d'exceptions, validation, limiteur de débit).
 * Voir ../README.md (clé = texte français exact).
 *
 * Les dernières phrases remplacent les messages PAR DÉFAUT de zod (en anglais) : le pipe de validation
 * les choisit d'après le code de l'issue. « Internal server error » reste la seule clé en anglais.
 */
export default {
  'Trop d’essais de connexion. Réessayez plus tard.': {
    en: 'Too many sign-in attempts. Please try again later.',
    es: 'Demasiados intentos de inicio de sesión. Inténtelo de nuevo más tarde.',
    ar: 'محاولات تسجيل دخول كثيرة جدًا. يُرجى المحاولة لاحقًا.',
  },
  'Internal server error': {
    en: 'Internal server error',
    es: 'Error interno del servidor',
    ar: 'خطأ داخلي في الخادم',
  },
  'Élément introuvable': {
    en: 'Item not found',
    es: 'Elemento no encontrado',
    ar: 'العنصر غير موجود',
  },
  'Identifiant invalide': {
    en: 'Invalid identifier',
    es: 'Identificador no válido',
    ar: 'معرّف غير صالح',
  },
  'Valeur invalide': {
    en: 'Invalid value',
    es: 'Valor no válido',
    ar: 'قيمة غير صالحة',
  },
  'Une valeur n’a pas le format attendu': {
    en: 'A value does not have the expected format',
    es: 'Un valor no tiene el formato esperado',
    ar: 'إحدى القيم ليست بالصيغة المتوقعة',
  },
  'La date n’est pas valide': {
    en: 'The date is not valid',
    es: 'La fecha no es válida',
    ar: 'التاريخ غير صالح',
  },
  'Une valeur ne fait pas partie des choix possibles': {
    en: 'A value is not one of the possible choices',
    es: 'Un valor no está entre las opciones posibles',
    ar: 'إحدى القيم ليست من الخيارات المتاحة',
  },
  'Une valeur obligatoire est manquante': {
    en: 'A required value is missing',
    es: 'Falta un valor obligatorio',
    ar: 'توجد قيمة مطلوبة ناقصة',
  },
  'Un nombre entier est attendu': {
    en: 'A whole number is expected',
    es: 'Se espera un número entero',
    ar: 'المطلوب عدد صحيح',
  },
  'L’adresse e-mail n’est pas valide': {
    en: 'The e-mail address is not valid',
    es: 'La dirección de correo electrónico no es válida',
    ar: 'عنوان البريد الإلكتروني غير صالح',
  },
  'L’adresse web n’est pas valide': {
    en: 'The web address is not valid',
    es: 'La dirección web no es válida',
    ar: 'عنوان الويب غير صالح',
  },
  'Une valeur doit contenir exactement {n} caractère(s)': {
    en: 'A value must be exactly {n} character(s) long',
    es: 'Un valor debe tener exactamente {n} carácter(es)',
    ar: 'يجب أن تتكون إحدى القيم من {n} حرف بالضبط',
  },
  'Une valeur est trop courte ({min} caractère(s) au minimum)': {
    en: 'A value is too short (at least {min} character(s))',
    es: 'Un valor es demasiado corto ({min} carácter(es) como mínimo)',
    ar: 'إحدى القيم قصيرة جدًا ({min} حرف على الأقل)',
  },
  'Une valeur est trop longue ({max} caractère(s) au maximum)': {
    en: 'A value is too long (at most {max} character(s))',
    es: 'Un valor es demasiado largo ({max} carácter(es) como máximo)',
    ar: 'إحدى القيم طويلة جدًا ({max} حرف على الأكثر)',
  },
  'Une liste doit contenir exactement {n} élément(s)': {
    en: 'A list must contain exactly {n} item(s)',
    es: 'Una lista debe contener exactamente {n} elemento(s)',
    ar: 'يجب أن تحتوي القائمة على {n} عنصر بالضبط',
  },
  'Une liste doit contenir au moins {min} élément(s)': {
    en: 'A list must contain at least {min} item(s)',
    es: 'Una lista debe contener al menos {min} elemento(s)',
    ar: 'يجب أن تحتوي القائمة على {min} عنصر على الأقل',
  },
  'Une liste doit contenir au plus {max} élément(s)': {
    en: 'A list must contain at most {max} item(s)',
    es: 'Una lista debe contener como máximo {max} elemento(s)',
    ar: 'يجب ألا تتجاوز القائمة {max} عنصرًا',
  },
  'Un nombre doit être supérieur ou égal à {min}': {
    en: 'A number must be greater than or equal to {min}',
    es: 'Un número debe ser mayor o igual que {min}',
    ar: 'يجب أن يكون الرقم أكبر من {min} أو مساويًا له',
  },
  'Un nombre doit être supérieur à {min}': {
    en: 'A number must be greater than {min}',
    es: 'Un número debe ser mayor que {min}',
    ar: 'يجب أن يكون الرقم أكبر من {min}',
  },
  'Un nombre doit être inférieur ou égal à {max}': {
    en: 'A number must be less than or equal to {max}',
    es: 'Un número debe ser menor o igual que {max}',
    ar: 'يجب أن يكون الرقم أصغر من {max} أو مساويًا له',
  },
  'Un nombre doit être inférieur à {max}': {
    en: 'A number must be less than {max}',
    es: 'Un número debe ser menor que {max}',
    ar: 'يجب أن يكون الرقم أصغر من {max}',
  },
  'La demande contient une information non prévue': {
    en: 'The request contains unexpected information',
    es: 'La solicitud contiene información no prevista',
    ar: 'يحتوي الطلب على معلومة غير متوقعة',
  },
  'Un nombre doit être un multiple de {step}': {
    en: 'A number must be a multiple of {step}',
    es: 'Un número debe ser múltiplo de {step}',
    ar: 'يجب أن يكون الرقم من مضاعفات {step}',
  },
} satisfies Messages;

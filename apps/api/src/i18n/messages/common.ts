import type { Messages } from '../types';

/**
 * Zone « common » : textes transverses (filtre d'exceptions, validation, limiteur de débit).
 * Voir ../README.md (clé = texte français exact).
 *
 * Les clés en anglais sont les messages PAR DÉFAUT de zod v3 (le pipe de validation les reconnaît par
 * le code de l'issue et reconstruit la clé paramétrée) : sans traduction, le texte d'origine reste.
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
  Required: {
    en: 'Required',
    es: 'Obligatorio',
    ar: 'مطلوب',
  },
  'Invalid input': {
    en: 'Invalid input',
    es: 'Entrada no válida',
    ar: 'مُدخل غير صالح',
  },
  Invalid: {
    en: 'Invalid',
    es: 'No válido',
    ar: 'غير صالح',
  },
  'Invalid email': {
    en: 'Invalid email',
    es: 'Correo electrónico no válido',
    ar: 'بريد إلكتروني غير صالح',
  },
  'Invalid url': {
    en: 'Invalid URL',
    es: 'URL no válida',
    ar: 'عنوان URL غير صالح',
  },
  'Invalid uuid': {
    en: 'Invalid UUID',
    es: 'UUID no válido',
    ar: 'معرّف UUID غير صالح',
  },
  'Expected {expected}, received {received}': {
    en: 'Expected {expected}, received {received}',
    es: 'Se esperaba {expected}, se recibió {received}',
    ar: 'المتوقع {expected}، والمستلم {received}',
  },
  "Invalid enum value. Expected {expected}, received '{received}'": {
    en: "Invalid enum value. Expected {expected}, received '{received}'",
    es: "Valor de enumeración no válido. Se esperaba {expected}, se recibió '{received}'",
    ar: "قيمة غير صالحة. المتوقع {expected}، والمستلم '{received}'",
  },
  'String must contain at least {min} character(s)': {
    en: 'Must contain at least {min} character(s)',
    es: 'Debe contener al menos {min} carácter(es)',
    ar: 'يجب أن يحتوي على {min} حرف على الأقل',
  },
  'String must contain at most {max} character(s)': {
    en: 'Must contain at most {max} character(s)',
    es: 'Debe contener como máximo {max} carácter(es)',
    ar: 'يجب ألا يتجاوز {max} حرفًا',
  },
  'Number must be greater than or equal to {min}': {
    en: 'Number must be greater than or equal to {min}',
    es: 'El número debe ser mayor o igual que {min}',
    ar: 'يجب أن يكون الرقم أكبر من {min} أو مساويًا له',
  },
  'Number must be less than or equal to {max}': {
    en: 'Number must be less than or equal to {max}',
    es: 'El número debe ser menor o igual que {max}',
    ar: 'يجب أن يكون الرقم أصغر من {max} أو مساويًا له',
  },
  'Number must be greater than {min}': {
    en: 'Number must be greater than {min}',
    es: 'El número debe ser mayor que {min}',
    ar: 'يجب أن يكون الرقم أكبر من {min}',
  },
  'Number must be less than {max}': {
    en: 'Number must be less than {max}',
    es: 'El número debe ser menor que {max}',
    ar: 'يجب أن يكون الرقم أصغر من {max}',
  },
  'Array must contain at least {min} element(s)': {
    en: 'List must contain at least {min} item(s)',
    es: 'La lista debe contener al menos {min} elemento(s)',
    ar: 'يجب أن تحتوي القائمة على {min} عنصر على الأقل',
  },
  'Array must contain at most {max} element(s)': {
    en: 'List must contain at most {max} item(s)',
    es: 'La lista debe contener como máximo {max} elemento(s)',
    ar: 'يجب ألا تتجاوز القائمة {max} عنصرًا',
  },
} satisfies Messages;

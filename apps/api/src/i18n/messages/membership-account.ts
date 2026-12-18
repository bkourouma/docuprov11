import type { Messages } from '../types';

/** Zone « membership-account » (lot A : comptes) : voir ../README.md (clé = texte français exact). */
export default {
  'Trop de tentatives. Réessayez dans quelques instants.': {
    en: 'Too many attempts. Please try again in a few moments.',
    es: 'Demasiados intentos. Inténtelo de nuevo en unos instantes.',
    ar: 'محاولات كثيرة جدًا. يرجى المحاولة مرة أخرى بعد لحظات.',
  },
  'Le mot de passe ne doit pas dépasser 128 caractères': {
    en: 'The password must not exceed 128 characters',
    es: 'La contraseña no debe superar los 128 caracteres',
    ar: 'يجب ألا تتجاوز كلمة المرور 128 حرفًا',
  },
  // ---- E-mail de réinitialisation du mot de passe ---------------------------------------------
  'Réinitialisation de votre mot de passe': {
    en: 'Reset your password',
    es: 'Restablecimiento de su contraseña',
    ar: 'إعادة تعيين كلمة المرور',
  },
  'L’organisation {organisation} a demandé la réinitialisation de votre mot de passe. Ouvrez le lien ci-dessous pour en choisir un nouveau. Il est valable 24 heures.': {
    en: 'The organization {organisation} has requested a reset of your password. Open the link below to choose a new one. It is valid for 24 hours.',
    es: 'La organización {organisation} ha solicitado restablecer su contraseña. Abra el enlace siguiente para elegir una nueva. Es válido durante 24 horas.',
    ar: 'طلبت المؤسسة {organisation} إعادة تعيين كلمة المرور الخاصة بك. افتح الرابط أدناه لاختيار كلمة مرور جديدة. الرابط صالح لمدة 24 ساعة.',
  },
  'Choisir un nouveau mot de passe': {
    en: 'Choose a new password',
    es: 'Elegir una nueva contraseña',
    ar: 'اختيار كلمة مرور جديدة',
  },
  'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : votre mot de passe actuel reste valable.': {
    en: 'If you did not make this request, ignore this message: your current password remains valid.',
    es: 'Si usted no ha hecho esta solicitud, ignore este mensaje: su contraseña actual sigue siendo válida.',
    ar: 'إذا لم تكن صاحب هذا الطلب، تجاهل هذه الرسالة: كلمة مرورك الحالية تبقى صالحة.',
  },
  'Ce compte n’a pas d’adresse e-mail confirmée : aucun lien ne peut être envoyé.': {
    en: 'This account has no confirmed e-mail address: no link can be sent.',
    es: 'Esta cuenta no tiene una dirección de correo confirmada: no se puede enviar ningún enlace.',
    ar: 'ليس لهذا الحساب عنوان بريد إلكتروني مؤكد: لا يمكن إرسال أي رابط.',
  },
  // ---- E-mail de confirmation d'adresse (conversion d'identifiant) ----------------------------
  'Confirmation de votre adresse e-mail': {
    en: 'Confirm your e-mail address',
    es: 'Confirmación de su dirección de correo electrónico',
    ar: 'تأكيد عنوان بريدك الإلكتروني',
  },
  'Vous avez demandé à utiliser cette adresse comme identifiant de connexion. Ouvrez le lien ci-dessous pour la confirmer. Il est valable 24 heures.': {
    en: 'You asked to use this address as your login. Open the link below to confirm it. It is valid for 24 hours.',
    es: 'Ha solicitado usar esta dirección como identificador de acceso. Abra el enlace siguiente para confirmarla. Es válido durante 24 horas.',
    ar: 'طلبت استخدام هذا العنوان كمعرّف لتسجيل الدخول. افتح الرابط أدناه لتأكيده. الرابط صالح لمدة 24 ساعة.',
  },
  'Confirmer mon adresse': {
    en: 'Confirm my address',
    es: 'Confirmar mi dirección',
    ar: 'تأكيد عنواني',
  },
  'Si vous n’êtes pas à l’origine de cette demande, ignorez ce message : rien ne sera modifié.': {
    en: 'If you did not make this request, ignore this message: nothing will be changed.',
    es: 'Si usted no ha hecho esta solicitud, ignore este mensaje: no se modificará nada.',
    ar: 'إذا لم تكن صاحب هذا الطلب، تجاهل هذه الرسالة: لن يتم تغيير أي شيء.',
  },
  // ---- Réponses des routes --------------------------------------------------------------------
  'Lien invalide ou expiré.': {
    en: 'This link is invalid or has expired.',
    es: 'Este enlace no es válido o ha caducado.',
    ar: 'هذا الرابط غير صالح أو منتهي الصلاحية.',
  },
  'Ce compte a déjà une adresse e-mail confirmée.': {
    en: 'This account already has a confirmed e-mail address.',
    es: 'Esta cuenta ya tiene una dirección de correo confirmada.',
    ar: 'لهذا الحساب بالفعل عنوان بريد إلكتروني مؤكد.',
  },
  'Adresse e-mail indisponible.': {
    en: 'E-mail address unavailable.',
    es: 'Dirección de correo no disponible.',
    ar: 'عنوان البريد الإلكتروني غير متاح.',
  },
  'Trop d’essais. Réessayez plus tard.': {
    en: 'Too many attempts. Try again later.',
    es: 'Demasiados intentos. Inténtelo de nuevo más tarde.',
    ar: 'محاولات كثيرة جدًا. أعد المحاولة لاحقًا.',
  },
  'Le prénom doit faire entre 1 et 50 caractères': {
    en: 'The first name must be between 1 and 50 characters long',
    es: 'El nombre debe tener entre 1 y 50 caracteres',
    ar: 'يجب أن يتراوح الاسم الأول بين 1 و50 حرفًا',
  },
  'Le nom doit faire entre 1 et 50 caractères': {
    en: 'The last name must be between 1 and 50 characters long',
    es: 'El apellido debe tener entre 1 y 50 caracteres',
    ar: 'يجب أن يتراوح اسم العائلة بين 1 و50 حرفًا',
  },
} satisfies Messages;

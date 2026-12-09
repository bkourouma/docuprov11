import type { Messages } from '../types';

/** Zone « auth » (auth, utilisateurs, rôles, demandes d'accès, paramétrage) : voir ../README.md (clé = texte français exact). */
export default {
  // ---- Authentification et accès --------------------------------------------------------------
  'Identifiants invalides': {
    en: 'Invalid credentials',
    es: 'Credenciales no válidas',
    ar: 'بيانات الدخول غير صحيحة',
  },
  'Compte introuvable': {
    en: 'Account not found',
    es: 'Cuenta no encontrada',
    ar: 'الحساب غير موجود',
  },
  'Mot de passe actuel incorrect': {
    en: 'Current password is incorrect',
    es: 'La contraseña actual es incorrecta',
    ar: 'كلمة المرور الحالية غير صحيحة',
  },
  'Le mot de passe doit faire au moins 6 caractères': {
    en: 'The password must be at least 6 characters long',
    es: 'La contraseña debe tener al menos 6 caracteres',
    ar: 'يجب ألا تقل كلمة المرور عن 6 أحرف',
  },
  'Non authentifié': {
    en: 'Not authenticated',
    es: 'No autenticado',
    ar: 'لم تتم المصادقة',
  },
  'Réservé aux administrateurs': {
    en: 'Restricted to administrators',
    es: 'Reservado a los administradores',
    ar: 'مخصّص للمسؤولين',
  },
  "Vous n'avez pas accès à cette section.": {
    en: 'You do not have access to this section.',
    es: 'No tiene acceso a esta sección.',
    ar: 'ليس لديك صلاحية الوصول إلى هذا القسم.',
  },

  // ---- Utilisateurs ---------------------------------------------------------------------------
  'Cet identifiant est déjà utilisé': {
    en: 'This username is already in use',
    es: 'Este identificador ya está en uso',
    ar: 'اسم المستخدم هذا مستخدم بالفعل',
  },
  'Le compte administrateur par défaut ne peut pas être modifié.': {
    en: 'The default administrator account cannot be modified.',
    es: 'La cuenta de administrador predeterminada no se puede modificar.',
    ar: 'لا يمكن تعديل حساب المسؤول الافتراضي.',
  },
  'Le compte administrateur par défaut ne peut pas être supprimé.': {
    en: 'The default administrator account cannot be deleted.',
    es: 'La cuenta de administrador predeterminada no se puede eliminar.',
    ar: 'لا يمكن حذف حساب المسؤول الافتراضي.',
  },
  'Suppression impossible : des données (documents, lots…) sont liées à cet utilisateur.': {
    en: 'Deletion impossible: data (documents, batches…) is linked to this user.',
    es: 'No se puede eliminar: hay datos (documentos, lotes…) vinculados a este usuario.',
    ar: 'تعذّر الحذف: توجد بيانات (وثائق، دفعات…) مرتبطة بهذا المستخدم.',
  },
  "L'adresse e-mail est obligatoire et doit être valide": {
    en: 'The email address is required and must be valid',
    es: 'La dirección de correo electrónico es obligatoria y debe ser válida',
    ar: 'عنوان البريد الإلكتروني مطلوب ويجب أن يكون صالحًا',
  },
  'Adresse e-mail invalide': {
    en: 'Invalid email address',
    es: 'Dirección de correo electrónico no válida',
    ar: 'عنوان البريد الإلكتروني غير صالح',
  },

  // ---- Rôles ----------------------------------------------------------------------------------
  'Le rôle système par défaut ne peut pas être modifié.': {
    en: 'The default system role cannot be modified.',
    es: 'El rol de sistema predeterminado no se puede modificar.',
    ar: 'لا يمكن تعديل دور النظام الافتراضي.',
  },
  'Le rôle système par défaut ne peut pas être supprimé.': {
    en: 'The default system role cannot be deleted.',
    es: 'El rol de sistema predeterminado no se puede eliminar.',
    ar: 'لا يمكن حذف دور النظام الافتراضي.',
  },

  // ---- Demandes d'accès -----------------------------------------------------------------------
  'Aucun groupe utilisateur associé à ce compte': {
    en: 'No user group is associated with this account',
    es: 'Ningún grupo de usuarios asociado a esta cuenta',
    ar: 'لا توجد مجموعة مستخدمين مرتبطة بهذا الحساب',
  },
  'Demande introuvable': {
    en: 'Request not found',
    es: 'Solicitud no encontrada',
    ar: 'الطلب غير موجود',
  },
  'Cette demande a déjà été traitée': {
    en: 'This request has already been processed',
    es: 'Esta solicitud ya ha sido tramitada',
    ar: 'تمت معالجة هذا الطلب من قبل',
  },
  'Justifiez votre demande.': {
    en: 'Please justify your request.',
    es: 'Justifique su solicitud.',
    ar: 'يُرجى تبرير طلبك.',
  },

  // ---- Paramétrage e-mail ---------------------------------------------------------------------
  'URL absolue attendue (https://…)': {
    en: 'Absolute URL expected (https://…)',
    es: 'Se espera una URL absoluta (https://…)',
    ar: 'يُنتظر عنوان URL مطلق (https://…)',
  },
} satisfies Messages;

import type { Messages } from '../types';

/**
 * Zone « membership-users » (lot A : collaborateurs) : voir ../README.md (clé = texte français exact).
 * Déjà traduits ailleurs (même traduction partout) : « Cet identifiant est déjà utilisé » et
 * « Suppression impossible : … » (auth), « Utilisateur introuvable » (documents), « Rôle
 * introuvable », « Profil introuvable », « Niveau de confidentialité introuvable », « Adresse
 * e-mail invalide ».
 */
export default {
  "Un identifiant libre ne peut pas avoir la forme d'une adresse e-mail.": {
    en: 'A username cannot have the form of an email address.',
    es: 'Un identificador no puede tener la forma de una dirección de correo electrónico.',
    ar: 'لا يمكن أن يكون لاسم المستخدم شكل عنوان بريد إلكتروني.',
  },
  "L'organisation doit garder au moins un administrateur actif.": {
    en: 'The organization must keep at least one active administrator.',
    es: 'La organización debe conservar al menos un administrador activo.',
    ar: 'يجب أن تحتفظ المؤسسة بمسؤول نشط واحد على الأقل.',
  },
  "Vous ne pouvez pas vous désactiver, vous supprimer ni retirer votre propre qualité d'administrateur.": {
    en: 'You cannot disable or delete yourself, nor remove your own administrator status.',
    es: 'No puede desactivarse ni eliminarse a sí mismo, ni retirar su propia condición de administrador.',
    ar: 'لا يمكنك تعطيل نفسك أو حذفها أو إزالة صفة المسؤول عن نفسك.',
  },
  'Seul un administrateur peut agir sur un administrateur ou attribuer cette qualité.': {
    en: 'Only an administrator can act on an administrator or grant this status.',
    es: 'Solo un administrador puede actuar sobre un administrador o conceder esta condición.',
    ar: 'يمكن للمسؤول وحده التصرف في حساب مسؤول أو منح هذه الصفة.',
  },
  'Seul un administrateur peut attribuer le rôle système.': {
    en: 'Only an administrator can assign the system role.',
    es: 'Solo un administrador puede asignar el rol de sistema.',
    ar: 'يمكن للمسؤول وحده إسناد دور النظام.',
  },
  'Le mot de passe ne doit ni commencer ni finir par un espace.': {
    en: 'The password must not start or end with a space.',
    es: 'La contraseña no debe empezar ni terminar con un espacio.',
    ar: 'يجب ألا تبدأ كلمة المرور بمسافة أو تنتهي بها.',
  },
  "L'identité de ce compte ne peut pas être modifiée ici.": {
    en: "This account's identity cannot be changed here.",
    es: 'La identidad de esta cuenta no se puede modificar aquí.',
    ar: 'لا يمكن تعديل هوية هذا الحساب من هنا.',
  },
  'Saisissez un mot de passe provisoire pour ce compte.': {
    en: 'Enter a temporary password for this account.',
    es: 'Introduzca una contraseña provisional para esta cuenta.',
    ar: 'أدخل كلمة مرور مؤقتة لهذا الحساب.',
  },
} satisfies Messages;

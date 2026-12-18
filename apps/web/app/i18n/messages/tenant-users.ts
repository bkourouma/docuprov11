import type { Messages } from '../types';

/** Traductions de la zone « tenant-users » (socle multi-tenant, lot G) : clé = texte français. Voir ../README.md. */
export default {
  // --- Collaborateurs ---------------------------------------------------------------------
  'Nature de l’identifiant': { en: 'Identifier type', es: 'Tipo de identificador', ar: 'نوع المعرّف' },
  'Identifiant libre': { en: 'Free identifier', es: 'Identificador libre', ar: 'معرّف حر' },
  'Dernière connexion': { en: 'Last sign-in', es: 'Último inicio de sesión', ar: 'آخر تسجيل دخول' },
  'Aucun groupe affecté': { en: 'No group assigned', es: 'Sin grupo asignado', ar: 'لم تُعيَّن أي مجموعة' },
  'Affecter un groupe': { en: 'Assign a group', es: 'Asignar un grupo', ar: 'تعيين مجموعة' },
  'Affecter un groupe à « {name} »': {
    en: 'Assign a group to “{name}”',
    es: 'Asignar un grupo a «{name}»',
    ar: 'تعيين مجموعة لـ «{name}»',
  },
  'Affecter': { en: 'Assign', es: 'Asignar', ar: 'تعيين' },
  'Groupe': { en: 'Group', es: 'Grupo', ar: 'مجموعة' },
  'Groupe affecté': { en: 'Group assigned', es: 'Grupo asignado', ar: 'تم تعيين المجموعة' },
  'Sélectionnez un groupe': { en: 'Select a group', es: 'Seleccione un grupo', ar: 'اختر مجموعة' },
  'Affectation impossible.': { en: 'The group could not be assigned.', es: 'No se pudo asignar el grupo.', ar: 'تعذّر تعيين المجموعة.' },
  '{count} collaborateurs actifs n’ont aucun groupe affecté': {
    en: { one: '{count} active member has no group assigned', other: '{count} active members have no group assigned' },
    es: { one: '{count} colaborador activo no tiene grupo asignado', other: '{count} colaboradores activos no tienen grupo asignado' },
    ar: {
      zero: 'لا يوجد متعاون نشط بلا مجموعة',
      one: 'متعاون نشط واحد بلا مجموعة',
      two: 'متعاونان نشطان بلا مجموعة',
      few: '{count} متعاونين نشطين بلا مجموعة',
      many: '{count} متعاونًا نشطًا بلا مجموعة',
      other: '{count} متعاون نشط بلا مجموعة',
    },
  },
  'Sans groupe, un collaborateur n’accède à rien. Affectez-lui un groupe depuis sa ligne.': {
    en: 'Without a group, a member cannot access anything. Assign a group from their row.',
    es: 'Sin grupo, un colaborador no accede a nada. Asígnele un grupo desde su fila.',
    ar: 'بدون مجموعة لا يستطيع المتعاون الوصول إلى أي شيء. عيّن له مجموعة من سطره.',
  },
  'Une personne qui accepte une invitation n’a aucun groupe tant que vous ne lui en affectez pas un.': {
    en: 'A person who accepts an invitation has no group until you assign one.',
    es: 'Una persona que acepta una invitación no tiene ningún grupo hasta que usted le asigne uno.',
    ar: 'الشخص الذي يقبل دعوة لا يملك أي مجموعة إلى أن تعيّن له واحدة.',
  },
  'Autres actions pour {name}': { en: 'More actions for {name}', es: 'Más acciones para {name}', ar: 'إجراءات أخرى لـ {name}' },
  'Réactiver': { en: 'Reactivate', es: 'Reactivar', ar: 'إعادة التفعيل' },
  'Compte réactivé': { en: 'Account reactivated', es: 'Cuenta reactivada', ar: 'تمت إعادة تفعيل الحساب' },
  'Réactivation impossible.': { en: 'The account could not be reactivated.', es: 'No se pudo reactivar la cuenta.', ar: 'تعذّرت إعادة تفعيل الحساب.' },
  'Désactiver le compte « {name} » ?': {
    en: 'Deactivate the account “{name}”?',
    es: '¿Desactivar la cuenta «{name}»?',
    ar: 'هل تريد تعطيل الحساب «{name}»؟',
  },
  'La personne ne pourra plus se connecter et ses sessions ouvertes seront fermées. Le compte n’est pas supprimé.': {
    en: 'The person will no longer be able to sign in and their open sessions will be closed. The account is not deleted.',
    es: 'La persona ya no podrá iniciar sesión y se cerrarán sus sesiones abiertas. La cuenta no se elimina.',
    ar: 'لن يتمكن الشخص من تسجيل الدخول وستُغلق جلساته المفتوحة. لا يُحذف الحساب.',
  },
  'Fermer les sessions': { en: 'Close sessions', es: 'Cerrar sesiones', ar: 'إغلاق الجلسات' },
  'Fermer les sessions de « {name} » ?': {
    en: 'Close the sessions of “{name}”?',
    es: '¿Cerrar las sesiones de «{name}»?',
    ar: 'هل تريد إغلاق جلسات «{name}»؟',
  },
  'La personne devra se reconnecter sur tous ses appareils.': {
    en: 'The person will have to sign in again on all their devices.',
    es: 'La persona deberá volver a iniciar sesión en todos sus dispositivos.',
    ar: 'سيتعين على الشخص تسجيل الدخول مجددًا على جميع أجهزته.',
  },
  'Sessions fermées': { en: 'Sessions closed', es: 'Sesiones cerradas', ar: 'تم إغلاق الجلسات' },
  'Fermeture impossible.': { en: 'The sessions could not be closed.', es: 'No se pudieron cerrar las sesiones.', ar: 'تعذّر إغلاق الجلسات.' },
  'Réinitialiser le mot de passe': { en: 'Reset password', es: 'Restablecer la contraseña', ar: 'إعادة تعيين كلمة المرور' },
  'Réinitialiser le mot de passe de « {name} »': {
    en: 'Reset the password of “{name}”',
    es: 'Restablecer la contraseña de «{name}»',
    ar: 'إعادة تعيين كلمة مرور «{name}»',
  },
  'Envoyer un lien de réinitialisation à « {name} » ?': {
    en: 'Send a reset link to “{name}”?',
    es: '¿Enviar un enlace de restablecimiento a «{name}»?',
    ar: 'هل تريد إرسال رابط إعادة التعيين إلى «{name}»؟',
  },
  'Un lien est envoyé à l’adresse du compte ; vous ne fixez aucun mot de passe.': {
    en: 'A link is sent to the account address; you do not set any password.',
    es: 'Se envía un enlace a la dirección de la cuenta; usted no fija ninguna contraseña.',
    ar: 'يُرسل رابط إلى عنوان الحساب؛ ولا تحدد أنت أي كلمة مرور.',
  },
  'Envoyer le lien': { en: 'Send the link', es: 'Enviar el enlace', ar: 'إرسال الرابط' },
  'Définir le mot de passe': { en: 'Set the password', es: 'Definir la contraseña', ar: 'تحديد كلمة المرور' },
  'Un lien de réinitialisation a été envoyé.': {
    en: 'A reset link has been sent.',
    es: 'Se ha enviado un enlace de restablecimiento.',
    ar: 'تم إرسال رابط إعادة التعيين.',
  },
  'Le canal e-mail est inactif : le lien de réinitialisation n’a pas été envoyé.': {
    en: 'The email channel is inactive: the reset link was not sent.',
    es: 'El canal de correo está inactivo: el enlace de restablecimiento no se envió.',
    ar: 'قناة البريد الإلكتروني غير مفعّلة: لم يُرسل رابط إعادة التعيين.',
  },
  'Mot de passe provisoire défini. La personne devra le changer à sa prochaine connexion.': {
    en: 'Temporary password set. The person will have to change it at their next sign-in.',
    es: 'Contraseña provisional definida. La persona deberá cambiarla en su próximo inicio de sesión.',
    ar: 'تم تحديد كلمة مرور مؤقتة. سيتعين على الشخص تغييرها عند تسجيل دخوله التالي.',
  },
  'Réinitialisation impossible.': {
    en: 'The password could not be reset.',
    es: 'No se pudo restablecer la contraseña.',
    ar: 'تعذّرت إعادة تعيين كلمة المرور.',
  },
  'Mot de passe provisoire ({min} caractères min.)': {
    en: 'Temporary password (min. {min} characters)',
    es: 'Contraseña provisional (mín. {min} caracteres)',
    ar: 'كلمة مرور مؤقتة ({min} أحرف على الأقل)',
  },
  'Mot de passe provisoire (laisser vide pour ne pas changer)': {
    en: 'Temporary password (leave empty to keep it)',
    es: 'Contraseña provisional (dejar vacío para no cambiarla)',
    ar: 'كلمة مرور مؤقتة (اتركها فارغة لعدم التغيير)',
  },
  'La personne devra le changer à sa première connexion.': {
    en: 'The person will have to change it at their first sign-in.',
    es: 'La persona deberá cambiarla en su primer inicio de sesión.',
    ar: 'سيتعين على الشخص تغييرها عند أول تسجيل دخول.',
  },
  'La personne devra le changer à sa prochaine connexion.': {
    en: 'The person will have to change it at their next sign-in.',
    es: 'La persona deberá cambiarla en su próximo inicio de sesión.',
    ar: 'سيتعين على الشخص تغييرها عند تسجيل دخوله التالي.',
  },
  'Ce compte est identifié par son adresse e-mail : son identité et son mot de passe ne se modifient pas ici.': {
    en: 'This account is identified by its email address: its identity and password cannot be changed here.',
    es: 'Esta cuenta se identifica por su dirección de correo: su identidad y su contraseña no se modifican aquí.',
    ar: 'هذا الحساب معرَّف بعنوان بريده الإلكتروني: لا يمكن تعديل هويته وكلمة مروره هنا.',
  },
  'Création directe : identifiant libre et mot de passe provisoire. Pour une personne qui a une adresse e-mail, préférez une invitation.': {
    en: 'Direct creation: free identifier and temporary password. For a person with an email address, prefer an invitation.',
    es: 'Creación directa: identificador libre y contraseña provisional. Para una persona con dirección de correo, prefiera una invitación.',
    ar: 'إنشاء مباشر: معرّف حر وكلمة مرور مؤقتة. للشخص الذي لديه عنوان بريد إلكتروني، يُفضَّل إرسال دعوة.',
  },
  'Adresse de contact pour les notifications : elle n’identifie pas la personne.': {
    en: 'Contact address for notifications: it does not identify the person.',
    es: 'Dirección de contacto para las notificaciones: no identifica a la persona.',
    ar: 'عنوان اتصال للإشعارات: لا يُعرِّف بالشخص.',
  },
  'Un identifiant libre ne peut pas avoir la forme d’une adresse e-mail.': {
    en: 'A free identifier cannot look like an email address.',
    es: 'Un identificador libre no puede tener forma de dirección de correo.',
    ar: 'لا يجوز أن يكون المعرّف الحر بصيغة عنوان بريد إلكتروني.',
  },

  // --- Erreurs par code -------------------------------------------------------------------
  'Le dernier administrateur ne peut être ni désactivé ni rétrogradé.': {
    en: 'The last administrator can be neither deactivated nor demoted.',
    es: 'El último administrador no puede ser desactivado ni degradado.',
    ar: 'لا يمكن تعطيل المسؤول الأخير ولا خفض صلاحياته.',
  },
  'Vous ne pouvez pas effectuer cette action sur votre propre compte.': {
    en: 'You cannot perform this action on your own account.',
    es: 'No puede realizar esta acción sobre su propia cuenta.',
    ar: 'لا يمكنك تنفيذ هذا الإجراء على حسابك الخاص.',
  },
  'Seul un administrateur peut agir sur un administrateur.': {
    en: 'Only an administrator can act on an administrator.',
    es: 'Solo un administrador puede actuar sobre un administrador.',
    ar: 'لا يستطيع التصرف في حساب مسؤول إلا مسؤول.',
  },
  'L’identité de ce compte n’est pas modifiable ici.': {
    en: 'The identity of this account cannot be changed here.',
    es: 'La identidad de esta cuenta no se puede modificar aquí.',
    ar: 'لا يمكن تعديل هوية هذا الحساب هنا.',
  },
  'Un identifiant libre ne peut pas avoir la forme d’une adresse e-mail. Invitez la personne par son adresse.': {
    en: 'A free identifier cannot look like an email address. Invite the person by their address.',
    es: 'Un identificador libre no puede tener forma de dirección de correo. Invite a la persona por su dirección.',
    ar: 'لا يجوز أن يكون المعرّف الحر بصيغة عنوان بريد إلكتروني. ادعُ الشخص عبر عنوانه.',
  },
  'Cet identifiant n’est pas disponible. Choisissez-en un autre.': {
    en: 'This identifier is not available. Choose another one.',
    es: 'Este identificador no está disponible. Elija otro.',
    ar: 'هذا المعرّف غير متاح. اختر معرّفًا آخر.',
  },
  'Saisissez un mot de passe provisoire pour ce compte.': {
    en: 'Enter a temporary password for this account.',
    es: 'Introduzca una contraseña provisional para esta cuenta.',
    ar: 'أدخل كلمة مرور مؤقتة لهذا الحساب.',
  },

  // --- Invitations ------------------------------------------------------------------------
  'Invitations': { en: 'Invitations', es: 'Invitaciones', ar: 'الدعوات' },
  'Aucune invitation': { en: 'No invitations', es: 'Sin invitaciones', ar: 'لا توجد دعوات' },
  '{count} invitations': {
    en: { one: '{count} invitation', other: '{count} invitations' },
    es: { one: '{count} invitación', other: '{count} invitaciones' },
    ar: {
      zero: 'لا دعوات',
      one: 'دعوة واحدة',
      two: 'دعوتان',
      few: '{count} دعوات',
      many: '{count} دعوة',
      other: '{count} دعوة',
    },
  },
  'Chargement des invitations…': { en: 'Loading invitations…', es: 'Cargando invitaciones…', ar: 'جارٍ تحميل الدعوات…' },
  'La liste des invitations n’a pas pu être chargée': {
    en: 'The invitation list could not be loaded',
    es: 'No se pudo cargar la lista de invitaciones',
    ar: 'تعذّر تحميل قائمة الدعوات',
  },
  'Filtrer les invitations': { en: 'Filter invitations', es: 'Filtrar invitaciones', ar: 'تصفية الدعوات' },
  'Inviter une personne': { en: 'Invite a person', es: 'Invitar a una persona', ar: 'دعوة شخص' },
  'Inviter comme administrateur': { en: 'Invite as administrator', es: 'Invitar como administrador', ar: 'دعوة كمسؤول' },
  'Envoyer l’invitation': { en: 'Send the invitation', es: 'Enviar la invitación', ar: 'إرسال الدعوة' },
  'Expire le': { en: 'Expires on', es: 'Caduca el', ar: 'تنتهي في' },
  'Créée le': { en: 'Created on', es: 'Creada el', ar: 'أُنشئت في' },
  'Invitation envoyée.': { en: 'Invitation sent.', es: 'Invitación enviada.', ar: 'تم إرسال الدعوة.' },
  'Le canal e-mail est inactif : l’invitation est créée mais aucun message n’a été envoyé.': {
    en: 'The email channel is inactive: the invitation is created but no message was sent.',
    es: 'El canal de correo está inactivo: la invitación está creada pero no se envió ningún mensaje.',
    ar: 'قناة البريد الإلكتروني غير مفعّلة: تم إنشاء الدعوة لكن لم تُرسل أي رسالة.',
  },
  'Invitation impossible.': { en: 'The invitation could not be created.', es: 'No se pudo crear la invitación.', ar: 'تعذّر إنشاء الدعوة.' },
  'Renvoi impossible.': { en: 'The invitation could not be resent.', es: 'No se pudo reenviar la invitación.', ar: 'تعذّر إعادة إرسال الدعوة.' },
  'Renvoyer l’invitation à {email}': {
    en: 'Resend the invitation to {email}',
    es: 'Reenviar la invitación a {email}',
    ar: 'إعادة إرسال الدعوة إلى {email}',
  },
  'Révoquer': { en: 'Revoke', es: 'Revocar', ar: 'إلغاء' },
  'Révoquer l’invitation de « {email} » ?': {
    en: 'Revoke the invitation of “{email}”?',
    es: '¿Revocar la invitación de «{email}»?',
    ar: 'هل تريد إلغاء دعوة «{email}»؟',
  },
  'Révoquer l’invitation de {email}': {
    en: 'Revoke the invitation of {email}',
    es: 'Revocar la invitación de {email}',
    ar: 'إلغاء دعوة {email}',
  },
  'Le lien envoyé cessera de fonctionner immédiatement.': {
    en: 'The link that was sent will stop working immediately.',
    es: 'El enlace enviado dejará de funcionar de inmediato.',
    ar: 'سيتوقف الرابط المرسَل عن العمل فورًا.',
  },
  'Invitation révoquée': { en: 'Invitation revoked', es: 'Invitación revocada', ar: 'تم إلغاء الدعوة' },
  'Révocation impossible.': { en: 'The invitation could not be revoked.', es: 'No se pudo revocar la invitación.', ar: 'تعذّر إلغاء الدعوة.' },
  'La personne reçoit un lien valable 7 jours pour créer son accès ou rejoindre l’organisation.': {
    en: 'The person receives a link valid for 7 days to create their access or join the organization.',
    es: 'La persona recibe un enlace válido durante 7 días para crear su acceso o unirse a la organización.',
    ar: 'يتلقى الشخص رابطًا صالحًا لمدة 7 أيام لإنشاء حسابه أو الانضمام إلى المؤسسة.',
  },
  'La personne n’aura aucun groupe à son arrivée : affectez-lui en un depuis la liste des comptes.': {
    en: 'The person will have no group on arrival: assign one from the account list.',
    es: 'La persona no tendrá ningún grupo al llegar: asígnele uno desde la lista de cuentas.',
    ar: 'لن تكون للشخص أي مجموعة عند وصوله: عيّن له واحدة من قائمة الحسابات.',
  },
  'Cette personne est déjà membre de l’organisation.': {
    en: 'This person is already a member of the organization.',
    es: 'Esta persona ya es miembro de la organización.',
    ar: 'هذا الشخص عضو بالفعل في المؤسسة.',
  },
  'Une invitation est déjà en attente pour cette adresse. Renvoyez-la ou révoquez-la.': {
    en: 'An invitation is already pending for this address. Resend or revoke it.',
    es: 'Ya hay una invitación pendiente para esta dirección. Reenvíela o revóquela.',
    ar: 'توجد دعوة معلّقة لهذا العنوان بالفعل. أعد إرسالها أو ألغها.',
  },
  'Cette invitation n’est plus ouverte : elle a été acceptée ou révoquée.': {
    en: 'This invitation is no longer open: it was accepted or revoked.',
    es: 'Esta invitación ya no está abierta: fue aceptada o revocada.',
    ar: 'لم تعد هذه الدعوة مفتوحة: فقد قُبلت أو أُلغيت.',
  },
  'En attente': { en: 'Waiting', es: 'En espera', ar: 'قيد الانتظار' },
  'Acceptée': { en: 'Accepted', es: 'Aceptada', ar: 'مقبولة' },
  'Révoquée': { en: 'Revoked', es: 'Revocada', ar: 'ملغاة' },
  'Expirée': { en: 'Expired', es: 'Caducada', ar: 'منتهية الصلاحية' },
  'Administrateur': { en: 'Administrator', es: 'Administrador', ar: 'مسؤول' },
  'Oui': { en: 'Yes', es: 'Sí', ar: 'نعم' },
  'Non': { en: 'No', es: 'No', ar: 'لا' },
  'Ouvertes': { en: 'Open', es: 'Abiertas', ar: 'المفتوحة' },
  'Toutes': { en: 'All', es: 'Todas', ar: 'الكل' },
  'Jamais': { en: 'Never', es: 'Nunca', ar: 'أبدًا' },

  // --- Types d'imputation et notifications ------------------------------------------------
  'Type référencé par le workflow (validation DG/Direction, pour suivi, en copie). Il ne peut être ni renommé ni désactivé.': {
    en: 'Type used by the workflow (DG/Management approval, for follow-up, copy). It can be neither renamed nor deactivated.',
    es: 'Tipo usado por el flujo de trabajo (validación DG/Dirección, para seguimiento, en copia). No puede renombrarse ni desactivarse.',
    ar: 'نوع مستخدم في سير العمل (اعتماد المدير العام/الإدارة، للمتابعة، نسخة). لا يمكن إعادة تسميته ولا تعطيله.',
  },
  'Un type système ne peut pas être désactivé.': {
    en: 'A system type cannot be deactivated.',
    es: 'Un tipo del sistema no se puede desactivar.',
    ar: 'لا يمكن تعطيل نوع نظامي.',
  },
  'Un type d’imputation système ne peut être ni renommé ni désactivé.': {
    en: 'A system assignment type can be neither renamed nor deactivated.',
    es: 'Un tipo de asignación del sistema no puede renombrarse ni desactivarse.',
    ar: 'لا يمكن إعادة تسمية نوع إسناد نظامي ولا تعطيله.',
  },
  'Des traitements de workflow en retard ont été repris après la réactivation de votre organisation.': {
    en: 'Overdue workflow processing was resumed after your organization was reactivated.',
    es: 'Se reanudaron los procesos de flujo de trabajo atrasados tras la reactivación de su organización.',
    ar: 'تمت استعادة معالجات سير العمل المتأخرة بعد إعادة تفعيل مؤسستك.',
  },
} satisfies Messages;

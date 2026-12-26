import type { Messages } from '../types';

/**
 * Traductions de la zone « platform-console » (socle multi-tenant, lot G) : clé = texte français.
 * Voir ../README.md. Vocabulaire : « tenant » = organisation (comme la zone tenant-auth).
 * Les libellés génériques déjà traduits ailleurs (Annuler, Enregistrer, Fermer, Modifier, Oui, Date,
 * Type, État, Téléphone, Motif, Nom, Actif…) ne sont pas redéfinis ici : une même clé doit avoir une
 * seule traduction dans toute l'application.
 */
export default {
  // --- Coque de la console et navigation ---
  'Cette zone est réservée aux exploitants de la plateforme.': {
    en: 'This area is reserved for platform operators.',
    es: 'Esta zona está reservada a los operadores de la plataforma.',
    ar: 'هذه المنطقة مخصّصة لمشغّلي المنصة.',
  },
  'Ouvrir la console exploitant': {
    en: 'Open the operator console',
    es: 'Abrir la consola del operador',
    ar: 'فتح وحدة تحكم المشغّل',
  },
  'Ouverture de la console impossible.': {
    en: 'The console could not be opened.',
    es: 'No se pudo abrir la consola.',
    ar: 'تعذّر فتح وحدة التحكم.',
  },
  'Navigation de la console': {
    en: 'Console navigation',
    es: 'Navegación de la consola',
    ar: 'التنقل في وحدة التحكم',
  },
  Tenants: { en: 'Organizations', es: 'Organizaciones', ar: 'المؤسسات' },
  Exploitants: { en: 'Operators', es: 'Operadores', ar: 'المشغّلون' },
  'Racines de connecteurs': { en: 'Connector roots', es: 'Raíces de conectores', ar: 'جذور الموصّلات' },
  Journal: { en: 'Audit log', es: 'Registro de auditoría', ar: 'سجل التدقيق' },

  // --- Liste des tenants ---
  'Ouvrir un tenant': { en: 'Open an organization', es: 'Abrir una organización', ar: 'فتح مؤسسة' },
  'Rechercher par nom': { en: 'Search by name', es: 'Buscar por nombre', ar: 'البحث بالاسم' },
  Actifs: { en: 'Active', es: 'Activos', ar: 'النشطون' },
  Suspendus: { en: 'Suspended', es: 'Suspendidos', ar: 'المعلّقون' },
  Suspendu: { en: 'Suspended', es: 'Suspendido', ar: 'معلّق' },
  'Identifiant court': { en: 'Short identifier', es: 'Identificador corto', ar: 'المعرّف المختصر' },
  'Collaborateurs actifs': { en: 'Active users', es: 'Colaboradores activos', ar: 'المستخدمون النشطون' },
  'Jamais utilisé': { en: 'Never used', es: 'Nunca utilizada', ar: 'لم تُستخدم قط' },
  'Jamais utilisé : aucun collaborateur n’a été rattaché.': {
    en: 'Never used: no user has ever been attached.',
    es: 'Nunca utilizada: no se ha vinculado ningún colaborador.',
    ar: 'لم تُستخدم قط: لم يُربط أي مستخدم.',
  },
  'Aucun tenant ne correspond à ces critères.': {
    en: 'No organization matches these criteria.',
    es: 'Ninguna organización coincide con estos criterios.',
    ar: 'لا توجد مؤسسة تطابق هذه المعايير.',
  },
  'Aucun tenant pour le moment.': {
    en: 'No organization yet.',
    es: 'Aún no hay organizaciones.',
    ar: 'لا توجد مؤسسات حتى الآن.',
  },

  // --- Ouverture d'un tenant ---
  'Identité du tenant': { en: 'Organization identity', es: 'Identidad de la organización', ar: 'هوية المؤسسة' },
  'Minuscules, chiffres et tirets. Il ne pourra plus être modifié.': {
    en: 'Lowercase letters, digits and hyphens. It can no longer be changed afterwards.',
    es: 'Minúsculas, números y guiones. Ya no se podrá modificar.',
    ar: 'أحرف صغيرة وأرقام وشرطات. لا يمكن تعديله بعد ذلك.',
  },
  'Raison sociale': { en: 'Legal name', es: 'Razón social', ar: 'الاسم القانوني' },
  'Adresse e-mail de contact': { en: 'Contact email address', es: 'Correo electrónico de contacto', ar: 'البريد الإلكتروني للتواصل' },
  Adresse: { en: 'Address', es: 'Dirección', ar: 'العنوان' },
  Pays: { en: 'Country', es: 'País', ar: 'البلد' },
  'Pays (code à deux lettres)': {
    en: 'Country (two-letter code)',
    es: 'País (código de dos letras)',
    ar: 'البلد (رمز من حرفين)',
  },
  'Langue du tenant': { en: 'Organization language', es: 'Idioma de la organización', ar: 'لغة المؤسسة' },
  'Fuseau horaire': { en: 'Time zone', es: 'Zona horaria', ar: 'المنطقة الزمنية' },
  'Premier compte administrateur': { en: 'First administrator account', es: 'Primera cuenta de administración', ar: 'أول حساب مسؤول' },
  'Mode de création du premier compte administrateur': {
    en: 'How the first administrator account is created',
    es: 'Modo de creación de la primera cuenta de administración',
    ar: 'طريقة إنشاء أول حساب مسؤول',
  },
  'Invitation par e-mail': { en: 'Invitation by email', es: 'Invitación por correo electrónico', ar: 'دعوة عبر البريد الإلكتروني' },
  'Compte direct avec mot de passe généré': {
    en: 'Direct account with a generated password',
    es: 'Cuenta directa con contraseña generada',
    ar: 'حساب مباشر بكلمة مرور مولَّدة',
  },
  'Nom de la personne invitée': { en: 'Name of the invited person', es: 'Nombre de la persona invitada', ar: 'اسم الشخص المدعو' },
  'Adresse e-mail de la personne invitée': {
    en: 'Email address of the invited person',
    es: 'Correo electrónico de la persona invitada',
    ar: 'البريد الإلكتروني للشخص المدعو',
  },
  'Le mot de passe provisoire sera affiché une seule fois, après l’ouverture.': {
    en: 'The temporary password will be shown only once, after the organization is opened.',
    es: 'La contraseña provisional se mostrará una sola vez, después de la apertura.',
    ar: 'ستُعرض كلمة المرور المؤقتة مرة واحدة فقط، بعد الفتح.',
  },
  'Sans espace, et pas sous la forme d’une adresse e-mail.': {
    en: 'No spaces, and not in the form of an email address.',
    es: 'Sin espacios y sin forma de correo electrónico.',
    ar: 'بلا مسافات وبدون صيغة عنوان بريد إلكتروني.',
  },
  'Ouvrir le tenant': { en: 'Open the organization', es: 'Abrir la organización', ar: 'فتح المؤسسة' },
  'Ouverture du tenant impossible. Réessayez.': {
    en: 'The organization could not be opened. Please try again.',
    es: 'No se pudo abrir la organización. Inténtelo de nuevo.',
    ar: 'تعذّر فتح المؤسسة. أعد المحاولة.',
  },
  'Le tenant « {nom} » est ouvert.': {
    en: 'The organization “{nom}” is open.',
    es: 'La organización «{nom}» está abierta.',
    ar: 'تم فتح المؤسسة «{nom}».',
  },
  'Cette ouverture avait déjà été faite : aucun tenant n’a été créé en plus, et le mot de passe provisoire ne peut plus être affiché.': {
    en: 'This opening had already been done: no additional organization was created, and the temporary password can no longer be shown.',
    es: 'Esta apertura ya se había realizado: no se ha creado ninguna organización adicional y la contraseña provisional ya no se puede mostrar.',
    ar: 'تم تنفيذ هذا الفتح سابقًا: لم تُنشأ أي مؤسسة إضافية ولم يعد ممكنًا عرض كلمة المرور المؤقتة.',
  },
  'L’invitation du premier compte administrateur a été envoyée.': {
    en: 'The invitation for the first administrator account has been sent.',
    es: 'Se ha enviado la invitación de la primera cuenta de administración.',
    ar: 'تم إرسال الدعوة الخاصة بأول حساب مسؤول.',
  },
  'L’invitation est enregistrée mais le message n’a pas pu être envoyé : renvoyez-la depuis la fiche du tenant.': {
    en: 'The invitation is saved but the message could not be sent: resend it from the organization page.',
    es: 'La invitación está registrada, pero no se pudo enviar el mensaje: reenvíela desde la ficha de la organización.',
    ar: 'تم حفظ الدعوة لكن تعذّر إرسال الرسالة: أعد إرسالها من صفحة المؤسسة.',
  },
  'Le premier compte administrateur est créé.': {
    en: 'The first administrator account has been created.',
    es: 'Se ha creado la primera cuenta de administración.',
    ar: 'تم إنشاء أول حساب مسؤول.',
  },
  'Ouvrir la fiche': { en: 'Open the record', es: 'Abrir la ficha', ar: 'فتح الصفحة' },
  'Ouvrir un autre tenant': { en: 'Open another organization', es: 'Abrir otra organización', ar: 'فتح مؤسسة أخرى' },

  // --- Mot de passe provisoire (affiché une seule fois) ---
  'Mot de passe provisoire': { en: 'Temporary password', es: 'Contraseña provisional', ar: 'كلمة المرور المؤقتة' },
  'Ce mot de passe ne sera plus jamais affiché. Transmettez-le par un canal sûr.': {
    en: 'This password will never be shown again. Pass it on through a secure channel.',
    es: 'Esta contraseña no se volverá a mostrar nunca. Transmítala por un canal seguro.',
    ar: 'لن تُعرض كلمة المرور هذه مرة أخرى أبدًا. أرسلها عبر قناة آمنة.',
  },
  'Copier le mot de passe': { en: 'Copy the password', es: 'Copiar la contraseña', ar: 'نسخ كلمة المرور' },
  'Mot de passe copié.': { en: 'Password copied.', es: 'Contraseña copiada.', ar: 'تم نسخ كلمة المرور.' },
  'J’ai noté le mot de passe': {
    en: 'I have noted the password',
    es: 'He anotado la contraseña',
    ar: 'لقد دوّنت كلمة المرور',
  },

  // --- Fiche d'un tenant ---
  'À surveiller': { en: 'To watch', es: 'A vigilar', ar: 'يستدعي المتابعة' },
  'Aucun administrateur ne peut se connecter.': {
    en: 'No administrator can sign in.',
    es: 'Ningún administrador puede iniciar sesión.',
    ar: 'لا يستطيع أي مسؤول تسجيل الدخول.',
  },
  Volume: { en: 'Volume', es: 'Volumen', ar: 'الحجم الإجمالي' },
  'Réglages IA': { en: 'AI settings', es: 'Ajustes de IA', ar: 'إعدادات الذكاء الاصطناعي' },
  Suspendre: { en: 'Suspend', es: 'Suspender', ar: 'تعليق' },
  'Ce tenant est introuvable.': {
    en: 'This organization could not be found.',
    es: 'No se encuentra esta organización.',
    ar: 'تعذّر العثور على هذه المؤسسة.',
  },
  'Dernière activité': { en: 'Last activity', es: 'Última actividad', ar: 'آخر نشاط' },
  'Identité enregistrée.': { en: 'Identity saved.', es: 'Identidad guardada.', ar: 'تم حفظ الهوية.' },
  'L’identifiant court ne peut pas être modifié.': {
    en: 'The short identifier cannot be changed.',
    es: 'El identificador corto no se puede modificar.',
    ar: 'لا يمكن تعديل المعرّف المختصر.',
  },
  'Aucun changement : le tenant était déjà dans cet état.': {
    en: 'No change: the organization was already in this state.',
    es: 'Sin cambios: la organización ya estaba en este estado.',
    ar: 'لا تغيير: كانت المؤسسة في هذه الحالة أصلًا.',
  },
  'Tenant suspendu.': { en: 'Organization suspended.', es: 'Organización suspendida.', ar: 'تم تعليق المؤسسة.' },
  'Tenant réactivé.': { en: 'Organization reactivated.', es: 'Organización reactivada.', ar: 'تمت إعادة تفعيل المؤسسة.' },
  'Opération impossible. Réessayez.': {
    en: 'The operation could not be completed. Please try again.',
    es: 'No se pudo completar la operación. Inténtelo de nuevo.',
    ar: 'تعذّر إتمام العملية. أعد المحاولة.',
  },

  // --- Suspension et réactivation ---
  'Suspendre ce tenant': { en: 'Suspend this organization', es: 'Suspender esta organización', ar: 'تعليق هذه المؤسسة' },
  'Réactiver ce tenant': { en: 'Reactivate this organization', es: 'Reactivar esta organización', ar: 'إعادة تفعيل هذه المؤسسة' },
  'Suspendre l’accès': { en: 'Suspend access', es: 'Suspender el acceso', ar: 'تعليق الوصول' },
  'Réactiver l’accès': { en: 'Restore access', es: 'Restablecer el acceso', ar: 'استعادة الوصول' },
  'L’accès de tous les collaborateurs de « {nom} » sera coupé en moins d’une minute.': {
    en: 'Access for all users of “{nom}” will be cut off within a minute.',
    es: 'El acceso de todos los colaboradores de «{nom}» se cortará en menos de un minuto.',
    ar: 'سيُقطع وصول جميع مستخدمي «{nom}» خلال أقل من دقيقة.',
  },
  'L’accès des collaborateurs de « {nom} » sera rétabli.': {
    en: 'Access for the users of “{nom}” will be restored.',
    es: 'Se restablecerá el acceso de los colaboradores de «{nom}».',
    ar: 'سيُستعاد وصول مستخدمي «{nom}».',
  },
  '{n} / {max} caractères': { en: '{n} / {max} characters', es: '{n} / {max} caracteres', ar: '{n} / {max} حرفًا' },
  'Je confirme la suspension de l’accès de tous les collaborateurs.': {
    en: 'I confirm suspending access for all users.',
    es: 'Confirmo la suspensión del acceso de todos los colaboradores.',
    ar: 'أؤكد تعليق وصول جميع المستخدمين.',
  },
  'Le motif doit contenir au moins 3 caractères.': {
    en: 'The reason must contain at least 3 characters.',
    es: 'El motivo debe tener al menos 3 caracteres.',
    ar: 'يجب أن يتكوّن السبب من 3 أحرف على الأقل.',
  },
  'Le motif ne peut pas dépasser 1 000 caractères.': {
    en: 'The reason cannot exceed 1,000 characters.',
    es: 'El motivo no puede superar los 1000 caracteres.',
    ar: 'لا يمكن أن يتجاوز السبب 1000 حرف.',
  },
  Suspension: { en: 'Suspension', es: 'Suspensión', ar: 'تعليق' },
  Réactivation: { en: 'Reactivation', es: 'Reactivación', ar: 'إعادة تفعيل' },
  'Historique des suspensions': { en: 'Suspension history', es: 'Historial de suspensiones', ar: 'سجل التعليقات' },
  Action: { en: 'Action', es: 'Acción', ar: 'الإجراء' },
  'Compte n° {id}': { en: 'Account no. {id}', es: 'Cuenta n.º {id}', ar: 'الحساب رقم {id}' },
  'Aucune suspension.': { en: 'No suspension.', es: 'Ninguna suspensión.', ar: 'لا توجد تعليقات.' },
  'Notes sur les messages entrants': {
    en: 'Notes on inbound messages',
    es: 'Notas sobre los mensajes entrantes',
    ar: 'ملاحظات حول الرسائل الواردة',
  },

  // --- Administrateurs et invitations ---
  'Administrateurs et invitations': {
    en: 'Administrators and invitations',
    es: 'Administradores e invitaciones',
    ar: 'المسؤولون والدعوات',
  },
  Administrateurs: { en: 'Administrators', es: 'Administradores', ar: 'المسؤولون' },
  'Invitations en attente': { en: 'Pending invitations', es: 'Invitaciones pendientes', ar: 'الدعوات المعلّقة' },
  'Aucun administrateur.': { en: 'No administrator.', es: 'Ningún administrador.', ar: 'لا يوجد مسؤولون.' },
  'Aucune invitation en attente.': {
    en: 'No pending invitation.',
    es: 'Ninguna invitación pendiente.',
    ar: 'لا توجد دعوات معلّقة.',
  },
  'Connexion possible': { en: 'Can sign in', es: 'Puede iniciar sesión', ar: 'يمكنه تسجيل الدخول' },
  'Appartenance désactivée': { en: 'Membership disabled', es: 'Pertenencia desactivada', ar: 'العضوية معطّلة' },
  Dépannage: { en: 'Support', es: 'Asistencia', ar: 'دعم فني' },
  Renvoyer: { en: 'Resend', es: 'Reenviar', ar: 'إعادة الإرسال' },
  'Invitation renvoyée.': { en: 'Invitation resent.', es: 'Invitación reenviada.', ar: 'تمت إعادة إرسال الدعوة.' },
  'Invitation renouvelée, mais le message n’a pas pu être envoyé.': {
    en: 'The invitation was renewed, but the message could not be sent.',
    es: 'La invitación se ha renovado, pero no se pudo enviar el mensaje.',
    ar: 'تم تجديد الدعوة لكن تعذّر إرسال الرسالة.',
  },
  'Révoquer l’invitation de {email} ?': {
    en: 'Revoke the invitation for {email}?',
    es: '¿Revocar la invitación de {email}?',
    ar: 'هل تريد إلغاء دعوة {email}؟',
  },
  'Le lien envoyé cessera aussitôt de fonctionner.': {
    en: 'The link that was sent will stop working immediately.',
    es: 'El enlace enviado dejará de funcionar de inmediato.',
    ar: 'سيتوقف الرابط المرسَل عن العمل فورًا.',
  },
  'Invitation révoquée.': { en: 'Invitation revoked.', es: 'Invitación revocada.', ar: 'تم إلغاء الدعوة.' },
  'Créer un compte direct': { en: 'Create a direct account', es: 'Crear una cuenta directa', ar: 'إنشاء حساب مباشر' },
  'Créer le compte': { en: 'Create the account', es: 'Crear la cuenta', ar: 'إنشاء الحساب' },
  'Le mot de passe provisoire sera affiché une seule fois, après la création.': {
    en: 'The temporary password will be shown only once, after the account is created.',
    es: 'La contraseña provisional se mostrará una sola vez, después de la creación.',
    ar: 'ستُعرض كلمة المرور المؤقتة مرة واحدة فقط، بعد الإنشاء.',
  },
  'Création impossible. Réessayez.': {
    en: 'The account could not be created. Please try again.',
    es: 'No se pudo crear la cuenta. Inténtelo de nuevo.',
    ar: 'تعذّر الإنشاء. أعد المحاولة.',
  },
  'Inviter le premier compte administrateur': {
    en: 'Invite the first administrator account',
    es: 'Invitar a la primera cuenta de administración',
    ar: 'دعوة أول حساب مسؤول',
  },
  'Inviter un administrateur de dépannage': {
    en: 'Invite a support administrator',
    es: 'Invitar a un administrador de asistencia',
    ar: 'دعوة مسؤول دعم فني',
  },
  'Ce tenant a un administrateur qui peut se connecter : les nouvelles invitations se font depuis son espace.': {
    en: 'This organization has an administrator who can sign in: new invitations are sent from its own space.',
    es: 'Esta organización tiene un administrador que puede iniciar sesión: las nuevas invitaciones se hacen desde su propio espacio.',
    ar: 'لدى هذه المؤسسة مسؤول يستطيع تسجيل الدخول: تتم الدعوات الجديدة من مساحتها الخاصة.',
  },
  'Aucun administrateur ne peut se connecter : une invitation de dépannage est possible, avec l’accord écrit du contact du tenant. Cet accès est tracé au journal.': {
    en: 'No administrator can sign in: a support invitation is possible, with the written agreement of the organization’s contact. This access is recorded in the audit log.',
    es: 'Ningún administrador puede iniciar sesión: es posible una invitación de asistencia, con el acuerdo escrito del contacto de la organización. Este acceso queda registrado en el registro de auditoría.',
    ar: 'لا يستطيع أي مسؤول تسجيل الدخول: يمكن إرسال دعوة دعم فني بموافقة كتابية من جهة التواصل في المؤسسة. يُسجَّل هذا الوصول في سجل التدقيق.',
  },
  'L’accès de dépannage est tracé au journal. Le contact du tenant en est informé par e-mail.': {
    en: 'Support access is recorded in the audit log. The organization’s contact is informed by email.',
    es: 'El acceso de asistencia queda registrado en el registro de auditoría. El contacto de la organización es informado por correo electrónico.',
    ar: 'يُسجَّل وصول الدعم الفني في سجل التدقيق، ويُبلَّغ بذلك جهة التواصل في المؤسسة عبر البريد الإلكتروني.',
  },
  'Contact du tenant : {email}': {
    en: 'Organization contact: {email}',
    es: 'Contacto de la organización: {email}',
    ar: 'جهة التواصل في المؤسسة: {email}',
  },
  'Accord écrit du contact (référence)': {
    en: 'Contact’s written agreement (reference)',
    es: 'Acuerdo escrito del contacto (referencia)',
    ar: 'الموافقة الكتابية لجهة التواصل (المرجع)',
  },
  'Référence ou identifiant de l’accord (ticket, courriel, document). {n} / {max} caractères.': {
    en: 'Reference or identifier of the agreement (ticket, email, document). {n} / {max} characters.',
    es: 'Referencia o identificador del acuerdo (ticket, correo, documento). {n} / {max} caracteres.',
    ar: 'مرجع الموافقة أو معرّفها (تذكرة، بريد إلكتروني، وثيقة). {n} / {max} حرفًا.',
  },
  'Invitation enregistrée, mais le message n’a pas pu être envoyé : renvoyez-la.': {
    en: 'The invitation is saved, but the message could not be sent: resend it.',
    es: 'La invitación está registrada, pero no se pudo enviar el mensaje: reenvíela.',
    ar: 'تم حفظ الدعوة لكن تعذّر إرسال الرسالة: أعد إرسالها.',
  },
  'Invitation impossible. Réessayez.': {
    en: 'The invitation could not be sent. Please try again.',
    es: 'No se pudo enviar la invitación. Inténtelo de nuevo.',
    ar: 'تعذّر إرسال الدعوة. أعد المحاولة.',
  },
  'Saisissez l’adresse e-mail de la personne invitée.': {
    en: 'Enter the email address of the invited person.',
    es: 'Introduzca el correo electrónico de la persona invitada.',
    ar: 'أدخل البريد الإلكتروني للشخص المدعو.',
  },
  'Saisissez le nom de la personne invitée.': {
    en: 'Enter the name of the invited person.',
    es: 'Introduzca el nombre de la persona invitada.',
    ar: 'أدخل اسم الشخص المدعو.',
  },
  'La référence de l’accord écrit doit contenir au moins 10 caractères.': {
    en: 'The written agreement reference must contain at least 10 characters.',
    es: 'La referencia del acuerdo escrito debe tener al menos 10 caracteres.',
    ar: 'يجب أن يتكوّن مرجع الموافقة الكتابية من 10 أحرف على الأقل.',
  },
  'La référence de l’accord écrit ne peut pas dépasser 300 caractères.': {
    en: 'The written agreement reference cannot exceed 300 characters.',
    es: 'La referencia del acuerdo escrito no puede superar los 300 caracteres.',
    ar: 'لا يمكن أن يتجاوز مرجع الموافقة الكتابية 300 حرف.',
  },

  // --- Validations de formulaire ---
  'Le nom doit contenir au moins 2 caractères.': {
    en: 'The name must contain at least 2 characters.',
    es: 'El nombre debe tener al menos 2 caracteres.',
    ar: 'يجب أن يتكوّن الاسم من حرفين على الأقل.',
  },
  'Le nom ne peut pas dépasser 200 caractères.': {
    en: 'The name cannot exceed 200 characters.',
    es: 'El nombre no puede superar los 200 caracteres.',
    ar: 'لا يمكن أن يتجاوز الاسم 200 حرف.',
  },
  'Le nom ne peut pas dépasser 101 caractères.': {
    en: 'The name cannot exceed 101 characters.',
    es: 'El nombre no puede superar los 101 caracteres.',
    ar: 'لا يمكن أن يتجاوز الاسم 101 حرف.',
  },
  'Le nom de famille ne peut pas dépasser 50 caractères.': {
    en: 'The last name cannot exceed 50 characters.',
    es: 'Los apellidos no pueden superar los 50 caracteres.',
    ar: 'لا يمكن أن يتجاوز اسم العائلة 50 حرفًا.',
  },
  'Le prénom ne peut pas dépasser 50 caractères.': {
    en: 'The first name cannot exceed 50 characters.',
    es: 'El nombre de pila no puede superar los 50 caracteres.',
    ar: 'لا يمكن أن يتجاوز الاسم الأول 50 حرفًا.',
  },
  'Saisissez le nom de famille.': {
    en: 'Enter the last name.',
    es: 'Introduzca los apellidos.',
    ar: 'أدخل اسم العائلة.',
  },
  'Saisissez l’identifiant court.': {
    en: 'Enter the short identifier.',
    es: 'Introduzca el identificador corto.',
    ar: 'أدخل المعرّف المختصر.',
  },
  'Identifiant court invalide : minuscules, chiffres et tirets, sans tiret au début ni à la fin.': {
    en: 'Invalid short identifier: lowercase letters, digits and hyphens, with no hyphen at the start or end.',
    es: 'Identificador corto no válido: minúsculas, números y guiones, sin guion al principio ni al final.',
    ar: 'معرّف مختصر غير صالح: أحرف صغيرة وأرقام وشرطات، دون شرطة في البداية أو النهاية.',
  },
  'La raison sociale ne peut pas dépasser 300 caractères.': {
    en: 'The legal name cannot exceed 300 characters.',
    es: 'La razón social no puede superar los 300 caracteres.',
    ar: 'لا يمكن أن يتجاوز الاسم القانوني 300 حرف.',
  },
  'Le téléphone ne peut pas dépasser 60 caractères.': {
    en: 'The phone number cannot exceed 60 characters.',
    es: 'El teléfono no puede superar los 60 caracteres.',
    ar: 'لا يمكن أن يتجاوز رقم الهاتف 60 حرفًا.',
  },
  'L’adresse ne peut pas dépasser 500 caractères.': {
    en: 'The address cannot exceed 500 characters.',
    es: 'La dirección no puede superar los 500 caracteres.',
    ar: 'لا يمكن أن يتجاوز العنوان 500 حرف.',
  },
  'Saisissez un code pays à deux lettres (ex. GN).': {
    en: 'Enter a two-letter country code (e.g. GN).',
    es: 'Introduzca un código de país de dos letras (p. ej. GN).',
    ar: 'أدخل رمز بلد من حرفين (مثال: GN).',
  },
  'Fuseau horaire inconnu.': { en: 'Unknown time zone.', es: 'Zona horaria desconocida.', ar: 'منطقة زمنية غير معروفة.' },
  'L’identifiant doit contenir au moins 3 caractères.': {
    en: 'The identifier must contain at least 3 characters.',
    es: 'El identificador debe tener al menos 3 caracteres.',
    ar: 'يجب أن يتكوّن المعرّف من 3 أحرف على الأقل.',
  },
  'L’identifiant ne peut pas dépasser 100 caractères.': {
    en: 'The identifier cannot exceed 100 characters.',
    es: 'El identificador no puede superar los 100 caracteres.',
    ar: 'لا يمكن أن يتجاوز المعرّف 100 حرف.',
  },
  'L’identifiant ne doit ni contenir d’espace ni avoir la forme d’une adresse e-mail.': {
    en: 'The identifier must not contain spaces or look like an email address.',
    es: 'El identificador no debe contener espacios ni tener forma de correo electrónico.',
    ar: 'يجب ألا يحتوي المعرّف على مسافات ولا أن يكون بصيغة بريد إلكتروني.',
  },

  // --- Erreurs par code (ApiError.code) et noms des champs cités par les refus ---
  '{champ} : {cause}': { en: '{champ}: {cause}', es: '{champ}: {cause}', ar: '{champ}: {cause}' },
  'Clé de création': { en: 'Creation key', es: 'Clave de creación', ar: 'مفتاح الإنشاء' },
  'Identifiant du premier administrateur': {
    en: 'First administrator’s identifier',
    es: 'Identificador del primer administrador',
    ar: 'معرّف المسؤول الأول',
  },
  'Référence de l’accord écrit': { en: 'Written agreement reference', es: 'Referencia del acuerdo escrito', ar: 'مرجع الموافقة الكتابية' },
  'Un tenant porte déjà ce nom.': {
    en: 'An organization already has this name.',
    es: 'Ya existe una organización con este nombre.',
    ar: 'توجد مؤسسة بهذا الاسم بالفعل.',
  },
  'Un tenant porte déjà cet identifiant court.': {
    en: 'An organization already has this short identifier.',
    es: 'Ya existe una organización con este identificador corto.',
    ar: 'توجد مؤسسة بهذا المعرّف المختصر بالفعل.',
  },
  'Cet identifiant d’administrateur est déjà utilisé.': {
    en: 'This administrator identifier is already in use.',
    es: 'Este identificador de administrador ya está en uso.',
    ar: 'معرّف المسؤول هذا مستخدم بالفعل.',
  },
  'Cette clé de création a déjà servi pour un autre tenant. Une nouvelle clé sera utilisée à la prochaine tentative.': {
    en: 'This creation key was already used for another organization. A new key will be used on the next attempt.',
    es: 'Esta clave de creación ya se usó para otra organización. Se usará una clave nueva en el próximo intento.',
    ar: 'استُخدم مفتاح الإنشاء هذا لمؤسسة أخرى. سيُستخدم مفتاح جديد في المحاولة التالية.',
  },
  'Cette action est réservée à une session d’exploitant.': {
    en: 'This action is reserved for an operator session.',
    es: 'Esta acción está reservada a una sesión de operador.',
    ar: 'هذا الإجراء مخصّص لجلسة مشغّل.',
  },
  'Ce tenant a encore un administrateur qui peut se connecter : une invitation de dépannage n’est pas possible.': {
    en: 'This organization still has an administrator who can sign in: a support invitation is not possible.',
    es: 'Esta organización aún tiene un administrador que puede iniciar sesión: no es posible una invitación de asistencia.',
    ar: 'لا يزال لدى هذه المؤسسة مسؤول يستطيع تسجيل الدخول: لا يمكن إرسال دعوة دعم فني.',
  },
  'Ce tenant n’a pas d’adresse de contact : renseignez-la dans son identité avant une invitation de dépannage.': {
    en: 'This organization has no contact address: enter one in its identity before a support invitation.',
    es: 'Esta organización no tiene dirección de contacto: indíquela en su identidad antes de una invitación de asistencia.',
    ar: 'ليس لدى هذه المؤسسة عنوان تواصل: أدخله في هويتها قبل إرسال دعوة دعم فني.',
  },
  'La référence de l’accord écrit du contact est obligatoire.': {
    en: 'The reference of the contact’s written agreement is required.',
    es: 'La referencia del acuerdo escrito del contacto es obligatoria.',
    ar: 'مرجع الموافقة الكتابية لجهة التواصل إلزامي.',
  },
  'Ce tenant a déjà des membres : la création directe est réservée à un tenant neuf.': {
    en: 'This organization already has members: direct creation is reserved for a new organization.',
    es: 'Esta organización ya tiene miembros: la creación directa está reservada a una organización nueva.',
    ar: 'لدى هذه المؤسسة أعضاء بالفعل: الإنشاء المباشر مخصّص للمؤسسة الجديدة.',
  },
  'Le jeu de départ de ce tenant est incomplet : rôle ou groupe d’administration introuvable.': {
    en: 'This organization’s starter set is incomplete: administration role or group not found.',
    es: 'El conjunto inicial de esta organización está incompleto: no se encuentra el rol o el grupo de administración.',
    ar: 'المجموعة الأولية لهذه المؤسسة غير مكتملة: تعذّر العثور على دور أو مجموعة الإدارة.',
  },
  'Cette invitation n’est plus en attente.': {
    en: 'This invitation is no longer pending.',
    es: 'Esta invitación ya no está pendiente.',
    ar: 'لم تعد هذه الدعوة معلّقة.',
  },
  'Renvoi impossible : la personne qui a émis cette invitation n’est plus habilitée à inviter. Émettez une nouvelle invitation depuis cette fiche si elle le permet ; sinon, un administrateur de ce tenant doit la renvoyer ou la remplacer.': {
    en: 'Cannot resend: the person who issued this invitation is no longer allowed to invite. Issue a new invitation from this record if it allows it; otherwise, an administrator of this tenant must resend or replace it.',
    es: 'No se puede volver a enviar: la persona que emitió esta invitación ya no está autorizada a invitar. Emita una nueva invitación desde esta ficha si lo permite; si no, un administrador de este tenant debe volver a enviarla o sustituirla.',
    ar: 'تتعذّر إعادة الإرسال: الشخص الذي أصدر هذه الدعوة لم يعد مخوّلًا بالدعوة. أصدر دعوة جديدة من هذه البطاقة إذا كانت تسمح بذلك، وإلا فعلى مسؤول في هذا المستأجر إعادة إرسالها أو استبدالها.',
  },
  'Ce nom n’est pas disponible.': {
    en: 'This name is not available.',
    es: 'Este nombre no está disponible.',
    ar: 'هذا الاسم غير متاح.',
  },
  'Changez votre mot de passe': { en: 'Change your password', es: 'Cambie su contraseña', ar: 'غيّر كلمة المرور' },
  'Votre mot de passe doit être changé avant d’utiliser la console exploitant.': {
    en: 'Your password must be changed before you can use the operator console.',
    es: 'Debe cambiar su contraseña antes de usar la consola de operador.',
    ar: 'يجب تغيير كلمة المرور قبل استخدام وحدة تحكم المشغّل.',
  },
  'Saisissez votre mot de passe actuel.': { en: 'Enter your current password.', es: 'Introduzca su contraseña actual.', ar: 'أدخل كلمة المرور الحالية.' },
  'Le nouveau mot de passe doit comporter de {min} à {max} caractères.': {
    en: 'The new password must be {min} to {max} characters long.',
    es: 'La nueva contraseña debe tener entre {min} y {max} caracteres.',
    ar: 'يجب أن تتكون كلمة المرور الجديدة من {min} إلى {max} حرفًا.',
  },
  'Le nouveau mot de passe doit être différent de l’actuel.': {
    en: 'The new password must be different from the current one.',
    es: 'La nueva contraseña debe ser distinta de la actual.',
    ar: 'يجب أن تختلف كلمة المرور الجديدة عن الحالية.',
  },
  'La confirmation ne correspond pas.': { en: 'The confirmation does not match.', es: 'La confirmación no coincide.', ar: 'التأكيد غير مطابق.' },
  'Le mot de passe actuel est incorrect ou le nouveau mot de passe est refusé.': {
    en: 'The current password is incorrect or the new password is refused.',
    es: 'La contraseña actual es incorrecta o la nueva contraseña ha sido rechazada.',
    ar: 'كلمة المرور الحالية غير صحيحة أو أن كلمة المرور الجديدة مرفوضة.',
  },
  'Changement du mot de passe impossible.': { en: 'The password could not be changed.', es: 'No se pudo cambiar la contraseña.', ar: 'تعذّر تغيير كلمة المرور.' },
  'La copie automatique a échoué. Sélectionnez le mot de passe et copiez-le à la main.': {
    en: 'Automatic copying failed. Select the password and copy it manually.',
    es: 'La copia automática ha fallado. Seleccione la contraseña y cópiela a mano.',
    ar: 'تعذّر النسخ التلقائي. حدّد كلمة المرور وانسخها يدويًا.',
  },
  'Une invitation est déjà en attente pour cette adresse.': {
    en: 'An invitation is already pending for this address.',
    es: 'Ya hay una invitación pendiente para esta dirección.',
    ar: 'توجد دعوة قيد الانتظار لهذا العنوان بالفعل.',
  },
} satisfies Messages;

import type { Messages } from '../types';

/** Traductions de la zone « tenant-public » (socle multi-tenant, lot G) : clé = texte français. Voir ../README.md. */
export default {
  // --- Liens d'e-mail : messages d'erreur neutres (aucune cause distinguée) ---
  'Ce lien n’est plus valable. Demandez-en un nouveau à votre administrateur.': {
    en: 'This link is no longer valid. Ask your administrator for a new one.',
    es: 'Este enlace ya no es válido. Pida uno nuevo a su administrador.',
    ar: 'لم يعد هذا الرابط صالحًا. اطلب من مسؤولك رابطًا جديدًا.',
  },
  'Ce lien n’est plus valable. Demandez une nouvelle réinitialisation.': {
    en: 'This link is no longer valid. Request a new password reset.',
    es: 'Este enlace ya no es válido. Solicite un nuevo restablecimiento.',
    ar: 'لم يعد هذا الرابط صالحًا. اطلب إعادة تعيين جديدة.',
  },
  'Cette adresse n’a pas pu être confirmée. Demandez un nouveau lien depuis votre profil.': {
    en: 'This address could not be confirmed. Request a new link from your profile.',
    es: 'No se pudo confirmar esta dirección. Solicite un nuevo enlace desde su perfil.',
    ar: 'تعذّر تأكيد هذا العنوان. اطلب رابطًا جديدًا من ملفك الشخصي.',
  },
  'Vérification du lien…': {
    en: 'Checking the link…',
    es: 'Comprobando el enlace…',
    ar: 'جارٍ التحقق من الرابط…',
  },
  'Aller à la connexion': {
    en: 'Go to sign in',
    es: 'Ir al inicio de sesión',
    ar: 'الانتقال إلى تسجيل الدخول',
  },
  'Aller à l’accueil': {
    en: 'Go to home',
    es: 'Ir al inicio',
    ar: 'الانتقال إلى الصفحة الرئيسية',
  },
  'L’opération a échoué. Réessayez.': {
    en: 'The operation failed. Try again.',
    es: 'La operación ha fallado. Inténtelo de nuevo.',
    ar: 'فشلت العملية. أعد المحاولة.',
  },

  // --- Invitation ---
  Invitation: { en: 'Invitation', es: 'Invitación', ar: 'دعوة' },
  'Un compte existe déjà pour cette adresse. Connectez-vous pour accepter l’invitation.': {
    en: 'An account already exists for this address. Sign in to accept the invitation.',
    es: 'Ya existe una cuenta para esta dirección. Inicie sesión para aceptar la invitación.',
    ar: 'يوجد حساب لهذا العنوان بالفعل. سجّل الدخول لقبول الدعوة.',
  },
  'Cet identifiant est indisponible. Contactez votre administrateur de l’organisation.': {
    en: 'This username is unavailable. Contact your organization administrator.',
    es: 'Este identificador no está disponible. Póngase en contacto con el administrador de la organización.',
    ar: 'هذا المعرّف غير متاح. تواصل مع مسؤول المؤسسة.',
  },
  'Ce compte est déjà membre de cette organisation.': {
    en: 'This account is already a member of this organization.',
    es: 'Esta cuenta ya es miembro de esta organización.',
    ar: 'هذا الحساب عضو بالفعل في هذه المؤسسة.',
  },
  'Cette invitation n’est pas destinée à ce compte. Connectez-vous avec le compte de l’adresse invitée.': {
    en: 'This invitation is not meant for this account. Sign in with the account of the invited address.',
    es: 'Esta invitación no está destinada a esta cuenta. Inicie sesión con la cuenta de la dirección invitada.',
    ar: 'هذه الدعوة غير موجّهة إلى هذا الحساب. سجّل الدخول بالحساب الخاص بالعنوان المدعو.',
  },
  'Cette organisation est suspendue pour le moment.': {
    en: 'This organization is currently suspended.',
    es: 'Esta organización está suspendida por el momento.',
    ar: 'هذه المؤسسة معلّقة حاليًا.',
  },
  'Ce compte n’a accès à aucune organisation pour le moment.': {
    en: 'This account has no access to any organization at the moment.',
    es: 'Esta cuenta no tiene acceso a ninguna organización por el momento.',
    ar: 'ليس لهذا الحساب وصول إلى أي مؤسسة حاليًا.',
  },
  'Vous êtes invité à rejoindre l’organisation « {name} ».': {
    en: 'You are invited to join the organization “{name}”.',
    es: 'Le han invitado a unirse a la organización «{name}».',
    ar: 'تمت دعوتك للانضمام إلى المؤسسة «{name}».',
  },
  'Adresse invitée : {email}': {
    en: 'Invited address: {email}',
    es: 'Dirección invitada: {email}',
    ar: 'العنوان المدعو: {email}',
  },
  'Créez votre compte pour rejoindre l’organisation.': {
    en: 'Create your account to join the organization.',
    es: 'Cree su cuenta para unirse a la organización.',
    ar: 'أنشئ حسابك للانضمام إلى المؤسسة.',
  },
  'Confirmer le mot de passe': {
    en: 'Confirm the password',
    es: 'Confirmar la contraseña',
    ar: 'تأكيد كلمة المرور',
  },
  'Créer mon compte et rejoindre': {
    en: 'Create my account and join',
    es: 'Crear mi cuenta y unirme',
    ar: 'إنشاء حسابي والانضمام',
  },
  'Cette connexion ne permet pas d’accepter l’invitation. Utilisez le compte de l’adresse invitée.': {
    en: 'This sign-in cannot be used to accept the invitation. Use the account of the invited address.',
    es: 'Este inicio de sesión no permite aceptar la invitación. Use la cuenta de la dirección invitada.',
    ar: 'لا يمكن قبول الدعوة بهذا الدخول. استخدم الحساب الخاص بالعنوان المدعو.',
  },
  'Un compte existe déjà pour cette adresse. Connectez-vous avec ce compte pour rejoindre l’organisation.': {
    en: 'An account already exists for this address. Sign in with that account to join the organization.',
    es: 'Ya existe una cuenta para esta dirección. Inicie sesión con esa cuenta para unirse a la organización.',
    ar: 'يوجد حساب لهذا العنوان بالفعل. سجّل الدخول بهذا الحساب للانضمام إلى المؤسسة.',
  },
  'Se connecter et rejoindre': {
    en: 'Sign in and join',
    es: 'Iniciar sesión y unirme',
    ar: 'تسجيل الدخول والانضمام',
  },
  'Votre compte est prêt. Connectez-vous pour continuer.': {
    en: 'Your account is ready. Sign in to continue.',
    es: 'Su cuenta está lista. Inicie sesión para continuar.',
    ar: 'حسابك جاهز. سجّل الدخول للمتابعة.',
  },
  'Bienvenue ! Votre compte est créé.': {
    en: 'Welcome! Your account has been created.',
    es: '¡Bienvenido! Su cuenta ha sido creada.',
    ar: 'مرحبًا بك! تم إنشاء حسابك.',
  },
  'Votre administrateur doit vous affecter à un groupe pour que vous accédiez aux documents. Vous allez être redirigé dans quelques secondes.': {
    en: 'Your administrator must assign you to a group before you can access documents. You will be redirected in a few seconds.',
    es: 'Su administrador debe asignarle a un grupo para que pueda acceder a los documentos. Será redirigido en unos segundos.',
    ar: 'يجب على مسؤولك إضافتك إلى مجموعة حتى تتمكن من الوصول إلى المستندات. ستتم إعادة توجيهك خلال ثوانٍ.',
  },

  // --- Formulaires : champs et règles ---
  'Le prénom est obligatoire.': {
    en: 'The first name is required.',
    es: 'El nombre es obligatorio.',
    ar: 'الاسم الأول مطلوب.',
  },
  'Le prénom ne peut pas dépasser {max} caractères.': {
    en: 'The first name cannot exceed {max} characters.',
    es: 'El nombre no puede superar los {max} caracteres.',
    ar: 'لا يجوز أن يتجاوز الاسم الأول {max} حرفًا.',
  },
  'Le nom ne peut pas dépasser {max} caractères.': {
    en: 'The last name cannot exceed {max} characters.',
    es: 'El apellido no puede superar los {max} caracteres.',
    ar: 'لا يجوز أن يتجاوز اسم العائلة {max} حرفًا.',
  },
  'Le mot de passe est obligatoire.': {
    en: 'The password is required.',
    es: 'La contraseña es obligatoria.',
    ar: 'كلمة المرور مطلوبة.',
  },
  'Le mot de passe ne peut pas dépasser {max} caractères.': {
    en: 'The password cannot exceed {max} characters.',
    es: 'La contraseña no puede superar los {max} caracteres.',
    ar: 'لا يجوز أن تتجاوز كلمة المرور {max} حرفًا.',
  },
  'Le mot de passe ne doit ni commencer ni finir par un espace.': {
    en: 'The password must not start or end with a space.',
    es: 'La contraseña no debe empezar ni terminar con un espacio.',
    ar: 'يجب ألا تبدأ كلمة المرور بمسافة أو تنتهي بها.',
  },
  'Le mot de passe est refusé. Choisissez-en un autre.': {
    en: 'The password was rejected. Choose another one.',
    es: 'La contraseña ha sido rechazada. Elija otra.',
    ar: 'تم رفض كلمة المرور. اختر كلمة أخرى.',
  },

  // --- Réinitialisation du mot de passe ---
  'Votre mot de passe a été modifié.': {
    en: 'Your password has been changed.',
    es: 'Su contraseña ha sido modificada.',
    ar: 'تم تغيير كلمة المرور.',
  },
  'Enregistrer le mot de passe': {
    en: 'Save the password',
    es: 'Guardar la contraseña',
    ar: 'حفظ كلمة المرور',
  },

  // --- Confirmation d'adresse e-mail ---
  'Confirmation de l’adresse e-mail': {
    en: 'Email address confirmation',
    es: 'Confirmación de la dirección de correo',
    ar: 'تأكيد عنوان البريد الإلكتروني',
  },
  'Confirmation en cours…': {
    en: 'Confirming…',
    es: 'Confirmando…',
    ar: 'جارٍ التأكيد…',
  },
  'Votre adresse e-mail est confirmée.': {
    en: 'Your email address is confirmed.',
    es: 'Su dirección de correo está confirmada.',
    ar: 'تم تأكيد عنوان بريدك الإلكتروني.',
  },
  'Pour vous connecter, utilisez désormais cette adresse e-mail à la place de votre identifiant.': {
    en: 'From now on, sign in with this email address instead of your username.',
    es: 'A partir de ahora, inicie sesión con esta dirección de correo en lugar de su identificador.',
    ar: 'لتسجيل الدخول، استخدم من الآن عنوان البريد الإلكتروني هذا بدلاً من اسم المستخدم.',
  },

  // --- Profil : identité et preuve d'adresse ---
  Contact: { en: 'Contact', es: 'Contacto', ar: 'جهة الاتصال' },
  'Identité mise à jour.': {
    en: 'Identity updated.',
    es: 'Identidad actualizada.',
    ar: 'تم تحديث الهوية.',
  },
  'Modifier mon identité': {
    en: 'Edit my identity',
    es: 'Modificar mi identidad',
    ar: 'تعديل هويتي',
  },
  'Votre identité ne peut pas être modifiée ici. Contactez votre administrateur.': {
    en: 'Your identity cannot be changed here. Contact your administrator.',
    es: 'Su identidad no se puede modificar aquí. Póngase en contacto con su administrador.',
    ar: 'لا يمكن تعديل هويتك هنا. تواصل مع مسؤولك.',
  },
  'Le prénom et le nom doivent faire entre 1 et 50 caractères.': {
    en: 'The first and last names must be between 1 and 50 characters.',
    es: 'El nombre y el apellido deben tener entre 1 y 50 caracteres.',
    ar: 'يجب أن يتراوح طول الاسم الأول واسم العائلة بين 1 و50 حرفًا.',
  },
  'Prouver mon adresse e-mail': {
    en: 'Verify my email address',
    es: 'Verificar mi dirección de correo',
    ar: 'إثبات عنوان بريدي الإلكتروني',
  },
  'Votre identifiant n’est pas une adresse e-mail. Saisissez la vôtre : un lien de confirmation vous sera envoyé.': {
    en: 'Your username is not an email address. Enter yours: a confirmation link will be sent to you.',
    es: 'Su identificador no es una dirección de correo. Introduzca la suya: se le enviará un enlace de confirmación.',
    ar: 'معرّفك ليس عنوان بريد إلكتروني. أدخل عنوانك وسيُرسل إليك رابط تأكيد.',
  },
  'Envoyer le lien de confirmation': {
    en: 'Send the confirmation link',
    es: 'Enviar el enlace de confirmación',
    ar: 'إرسال رابط التأكيد',
  },
  'L’adresse e-mail est obligatoire.': {
    en: 'The email address is required.',
    es: 'La dirección de correo es obligatoria.',
    ar: 'عنوان البريد الإلكتروني مطلوب.',
  },
  'Si l’adresse peut être utilisée, un lien de confirmation vous a été envoyé.': {
    en: 'If the address can be used, a confirmation link has been sent to you.',
    es: 'Si la dirección se puede utilizar, se le ha enviado un enlace de confirmación.',
    ar: 'إذا كان بالإمكان استخدام العنوان، فقد أُرسل إليك رابط تأكيد.',
  },
  'Vérifiez le mot de passe actuel et l’adresse saisie, puis réessayez.': {
    en: 'Check your current password and the address entered, then try again.',
    es: 'Compruebe la contraseña actual y la dirección introducida, e inténtelo de nuevo.',
    ar: 'تحقق من كلمة المرور الحالية والعنوان المُدخل، ثم أعد المحاولة.',
  },
  'La liste des organisations n’a pas pu être chargée.': {
    en: 'The list of organizations could not be loaded.',
    es: 'No se ha podido cargar la lista de organizaciones.',
    ar: 'تعذّر تحميل قائمة المؤسسات.',
  },
} satisfies Messages;

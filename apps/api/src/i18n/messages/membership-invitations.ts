import type { Messages } from '../types';

/**
 * Zone « membership-invitations » (lot A : invitations) : voir ../README.md (clé = texte français
 * exact). « Rôle introuvable » et « L'adresse e-mail est obligatoire et doit être valide » sont déjà
 * dans les zones « courriers » et « auth » (même traduction partout).
 */
export default {
  // ---- Erreurs côté administrateur ----------------------------------------------------------
  'Seul un administrateur peut inviter un administrateur': {
    en: 'Only an administrator can invite an administrator',
    es: 'Solo un administrador puede invitar a un administrador',
    ar: 'يمكن للمسؤول وحده دعوة مسؤول',
  },
  'Seul un administrateur peut gérer une invitation d’administrateur': {
    en: 'Only an administrator can manage an administrator invitation',
    es: 'Solo un administrador puede gestionar una invitación de administrador',
    ar: 'يمكن للمسؤول وحده إدارة دعوة مسؤول',
  },
  'Seul un administrateur peut attribuer le rôle système.': {
    en: 'Only an administrator can assign the system role.',
    es: 'Solo un administrador puede asignar el rol de sistema.',
    ar: 'يمكن للمسؤول وحده إسناد دور النظام.',
  },
  'Seul un administrateur peut gérer une invitation portant le rôle système.': {
    en: 'Only an administrator can manage an invitation that carries the system role.',
    es: 'Solo un administrador puede gestionar una invitación con el rol de sistema.',
    ar: 'يمكن للمسؤول وحده إدارة دعوة تتضمن دور النظام.',
  },
  'Cette adresse est déjà membre de cette organisation': {
    en: 'This address is already a member of this organization',
    es: 'Esta dirección ya es miembro de esta organización',
    ar: 'هذا العنوان عضو بالفعل في هذه المؤسسة',
  },
  'Une invitation est déjà en attente pour cette adresse': {
    en: 'An invitation is already pending for this address',
    es: 'Ya hay una invitación pendiente para esta dirección',
    ar: 'توجد دعوة قيد الانتظار لهذا العنوان بالفعل',
  },
  'Invitation introuvable': {
    en: 'Invitation not found',
    es: 'Invitación no encontrada',
    ar: 'الدعوة غير موجودة',
  },
  'Cette invitation ne peut plus être modifiée': {
    en: 'This invitation can no longer be changed',
    es: 'Esta invitación ya no se puede modificar',
    ar: 'لم يعد بالإمكان تعديل هذه الدعوة',
  },
  "Cette invitation est gérée par l'exploitant de la plateforme": {
    en: 'This invitation is managed by the platform operator',
    es: 'Esta invitación la gestiona el operador de la plataforma',
    ar: 'هذه الدعوة يديرها مشغّل المنصة',
  },

  // ---- Erreurs côté personne invitée ----------------------------------------------------------
  "Cette invitation n'est plus valable. Demandez-en une nouvelle à votre administrateur.": {
    en: 'This invitation is no longer valid. Ask your administrator for a new one.',
    es: 'Esta invitación ya no es válida. Solicite una nueva a su administrador.',
    ar: 'لم تعد هذه الدعوة صالحة. اطلب دعوة جديدة من المسؤول.',
  },
  "Un compte existe déjà pour cette adresse. Connectez-vous pour accepter l'invitation.": {
    en: 'An account already exists for this address. Sign in to accept the invitation.',
    es: 'Ya existe una cuenta para esta dirección. Inicie sesión para aceptar la invitación.',
    ar: 'يوجد حساب لهذا العنوان بالفعل. سجّل الدخول لقبول الدعوة.',
  },
  "Cet identifiant est indisponible. Contactez votre administrateur, ou convertissez l'identifiant de votre compte en adresse e-mail.": {
    en: 'This identifier is unavailable. Contact your administrator, or convert your account identifier to an email address.',
    es: 'Este identificador no está disponible. Póngase en contacto con su administrador o convierta el identificador de su cuenta en una dirección de correo electrónico.',
    ar: 'هذا المعرّف غير متاح. تواصل مع المسؤول، أو حوّل معرّف حسابك إلى عنوان بريد إلكتروني.',
  },
  'Ce compte est déjà membre de cette organisation': {
    en: 'This account is already a member of this organization',
    es: 'Esta cuenta ya es miembro de esta organización',
    ar: 'هذا الحساب عضو بالفعل في هذه المؤسسة',
  },
  "Cette invitation n'est pas destinée à votre compte.": {
    en: 'This invitation is not intended for your account.',
    es: 'Esta invitación no está destinada a su cuenta.',
    ar: 'هذه الدعوة غير موجّهة إلى حسابك.',
  },

  // ---- E-mail d'invitation (langue par défaut du tenant) ---------------------------------------
  'Invitation à rejoindre {organisation}': {
    en: 'Invitation to join {organisation}',
    es: 'Invitación para unirse a {organisation}',
    ar: 'دعوة للانضمام إلى {organisation}',
  },
  "Vous êtes invité(e) à rejoindre l'organisation {organisation} sur DocuPro. Ce lien est valable jusqu'au {echeance} et ne peut servir qu'une seule fois.":
    {
      en: 'You are invited to join the organization {organisation} on DocuPro. This link is valid until {echeance} and can only be used once.',
      es: 'Está invitado(a) a unirse a la organización {organisation} en DocuPro. Este enlace es válido hasta el {echeance} y solo se puede usar una vez.',
      ar: 'أنت مدعو للانضمام إلى مؤسسة {organisation} على DocuPro. هذا الرابط صالح حتى {echeance} ولا يمكن استخدامه إلا مرة واحدة.',
    },
  "Accepter l'invitation": {
    en: 'Accept the invitation',
    es: 'Aceptar la invitación',
    ar: 'قبول الدعوة',
  },
  "Si vous n'attendiez pas cette invitation, ignorez simplement ce message.": {
    en: 'If you were not expecting this invitation, simply ignore this message.',
    es: 'Si no esperaba esta invitación, simplemente ignore este mensaje.',
    ar: 'إذا لم تكن تتوقع هذه الدعوة، فتجاهل هذه الرسالة ببساطة.',
  },
} satisfies Messages;

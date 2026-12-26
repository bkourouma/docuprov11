import type { Messages } from '../types';

/** Zone « spaces » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  'Espace introuvable': {
    en: 'Space not found',
    es: 'Espacio no encontrado',
    ar: 'المساحة غير موجودة',
  },
  'Droit de contribution requis sur cet espace': {
    en: 'Contribution permission required on this space',
    es: 'Se requiere permiso de contribución en este espacio',
    ar: 'يلزم امتلاك صلاحية المساهمة في هذه المساحة',
  },
  'Droit de gestion requis sur cet espace': {
    en: 'Management permission required on this space',
    es: 'Se requiere permiso de gestión en este espacio',
    ar: 'يلزم امتلاك صلاحية الإدارة في هذه المساحة',
  },
  "Seul le propriétaire peut supprimer l'espace": {
    en: 'Only the owner can delete the space',
    es: 'Solo el propietario puede eliminar el espacio',
    ar: 'يمكن للمالك وحده حذف المساحة',
  },
  "Votre compte n'a pas de groupe par défaut : impossible de créer un espace": {
    en: 'Your account has no default group: unable to create a space',
    es: 'Su cuenta no tiene un grupo predeterminado: no se puede crear un espacio',
    ar: 'ليس لحسابك مجموعة افتراضية: تعذّر إنشاء مساحة',
  },
  'Publication introuvable': {
    en: 'Publication not found',
    es: 'Publicación no encontrada',
    ar: 'المنشور غير موجود',
  },
  "L'espace est publié : dépubliez-le avant d'en changer la nature": {
    en: 'The space is published: unpublish it before changing its type',
    es: 'El espacio está publicado: anule su publicación antes de cambiar su naturaleza',
    ar: 'المساحة منشورة: ألغِ نشرها قبل تغيير طبيعتها',
  },
  'Seul le propriétaire peut rendre un espace privé': {
    en: 'Only the owner can make a space private',
    es: 'Solo el propietario puede hacer privado un espacio',
    ar: 'يمكن للمالك وحده جعل المساحة خاصة',
  },
  'Un espace privé est réservé à son propriétaire': {
    en: 'A private space is reserved for its owner',
    es: 'Un espacio privado está reservado a su propietario',
    ar: 'المساحة الخاصة مخصّصة لمالكها فقط',
  },
  'Utilisateur introuvable ou désactivé': {
    en: 'User not found or disabled',
    es: 'Usuario no encontrado o desactivado',
    ar: 'المستخدم غير موجود أو معطّل',
  },
  'Le propriétaire a déjà tous les droits sur cet espace': {
    en: 'The owner already has all permissions on this space',
    es: 'El propietario ya tiene todos los permisos sobre este espacio',
    ar: 'للمالك بالفعل جميع الصلاحيات على هذه المساحة',
  },
  'Rôle introuvable ou inactif': {
    en: 'Role not found or inactive',
    es: 'Rol no encontrado o inactivo',
    ar: 'الدور غير موجود أو غير نشط',
  },
  'Ce bénéficiaire est déjà membre de l’espace': {
    en: 'This beneficiary is already a member of the space',
    es: 'Este beneficiario ya es miembro del espacio',
    ar: 'هذا المستفيد عضو بالفعل في المساحة',
  },
  'Membre introuvable': {
    en: 'Member not found',
    es: 'Miembro no encontrado',
    ar: 'العضو غير موجود',
  },
  'Réservé au propriétaire ou au gestionnaire d’un espace partagé': {
    en: 'Reserved for the owner or manager of a shared space',
    es: 'Reservado al propietario o al gestor de un espacio compartido',
    ar: 'مخصّص لمالك المساحة المشتركة أو مديرها',
  },
  'Seuls les documents archivés (validés) peuvent être rattachés à un espace': {
    en: 'Only archived (validated) documents can be attached to a space',
    es: 'Solo los documentos archivados (validados) pueden vincularse a un espacio',
    ar: 'لا يمكن أن تُربط بمساحة إلا الوثائق المؤرشفة (المعتمدة)',
  },
  'Document introuvable': {
    en: 'Document not found',
    es: 'Documento no encontrado',
    ar: 'الوثيقة غير موجودة',
  },
  'Ce document est déjà rattaché à l’espace': {
    en: 'This document is already attached to the space',
    es: 'Este documento ya está vinculado al espacio',
    ar: 'هذه الوثيقة مرتبطة بالفعل بالمساحة',
  },
  'Ce document n’est pas rattaché à l’espace': {
    en: 'This document is not attached to the space',
    es: 'Este documento no está vinculado al espacio',
    ar: 'هذه الوثيقة غير مرتبطة بالمساحة',
  },
  'Ce slug est déjà utilisé par une autre publication': {
    en: 'This slug is already used by another publication',
    es: 'Este slug ya lo usa otra publicación',
    ar: 'هذا المعرّف النصي مستخدم بالفعل في منشور آخر',
  },
  "Un espace privé ne peut pas être publié : partagez-le d'abord (nature Partage ou Collaboration)": {
    en: 'A private space cannot be published: share it first (type Shared or Collaboration)',
    es: 'Un espacio privado no se puede publicar: compártalo primero (naturaleza Compartido o Colaboración)',
    ar: 'لا يمكن نشر مساحة خاصة: شاركها أولًا (الطبيعة: مشترك أو تعاون)',
  },
  "L'espace n'est pas publié": {
    en: 'The space is not published',
    es: 'El espacio no está publicado',
    ar: 'المساحة غير منشورة',
  },
  'Libellé obligatoire': {
    en: 'Label required',
    es: 'Etiqueta obligatoria',
    ar: 'التسمية مطلوبة',
  },
  'Aucune modification fournie': {
    en: 'No change provided',
    es: 'No se indicó ninguna modificación',
    ar: 'لم يتم تقديم أي تعديل',
  },
  'Indiquer exactement un bénéficiaire : userGroupId ou roleId': {
    en: 'Specify exactly one beneficiary: userGroupId or roleId',
    es: 'Indique exactamente un beneficiario: userGroupId o roleId',
    ar: 'حدّد مستفيدًا واحدًا بالضبط: userGroupId أو roleId',
  },
  'Slug attendu : minuscules, chiffres et tirets (ex. rapport-annuel-2026)': {
    en: 'Expected slug: lowercase letters, digits and hyphens (e.g. annual-report-2026)',
    es: 'Slug esperado: minúsculas, dígitos y guiones (p. ej. informe-anual-2026)',
    ar: 'المعرّف النصي المطلوب: أحرف صغيرة وأرقام وشرطات (مثال: rapport-annuel-2026)',
  },
  'Utilisateur #{id}': {
    en: 'User #{id}',
    es: 'Usuario #{id}',
    ar: 'المستخدم #{id}',
  },
  'Rôle #{id}': {
    en: 'Role #{id}',
    es: 'Rol #{id}',
    ar: 'الدور #{id}',
  },
} satisfies Messages;

import type { Messages } from '../types';

/** Traductions de la zone « espaces » (lot 5, à fusionner dans espaces.ts). */
export default {
  // Libellés communs (liste, détail, espace publié)
  'Espaces': { en: 'Spaces', es: 'Espacios', ar: 'المساحات' },
  'Espace': { en: 'Space', es: 'Espacio', ar: 'المساحة' },
  'Propriétaire': { en: 'Owner', es: 'Propietario', ar: 'المالك' },
  'Documents': { en: 'Documents', es: 'Documentos', ar: 'الوثائق' },
  'Membres': { en: 'Members', es: 'Miembros', ar: 'الأعضاء' },
  'Publication': { en: 'Publication', es: 'Publicación', ar: 'نشر' },
  'Description': { en: 'Description', es: 'Descripción', ar: 'الوصف' },
  'Mon droit': { en: 'My permission', es: 'Mi permiso', ar: 'صلاحيتي' },
  'Droit': { en: 'Permission', es: 'Permiso', ar: 'الصلاحية' },
  'Nouveau document': { en: 'New document', es: 'Nuevo documento', ar: 'وثيقة جديدة' },
  'Tous les types': { en: 'All types', es: 'Todos los tipos', ar: 'جميع الأنواع' },

  // Types d'espace et droits (libellés venant de @archivage/types)
  'Privé': { en: 'Private', es: 'Privado', ar: 'خاص' },
  'Partagé': { en: 'Shared', es: 'Compartido', ar: 'مشترك' },
  'Collaboration': { en: 'Collaboration', es: 'Colaboración', ar: 'تعاون' },
  'Lecture': { en: 'Read', es: 'Lectura', ar: 'قراءة' },
  'Contribution': { en: 'Contribute', es: 'Contribución', ar: 'مساهمة' },
  'Gestion': { en: 'Manage', es: 'Gestión', ar: 'إدارة' },

  // Liste des espaces
  'Nouvel espace': { en: 'New space', es: 'Nuevo espacio', ar: 'مساحة جديدة' },
  'Vous n’avez pas accès à la liste des espaces.': {
    en: 'You do not have access to the list of spaces.',
    es: 'Usted no tiene acceso a la lista de espacios.',
    ar: 'ليس لديك صلاحية الوصول إلى قائمة المساحات.',
  },
  'Les espaces n’ont pas pu être chargés': {
    en: 'Spaces could not be loaded',
    es: 'No se pudieron cargar los espacios',
    ar: 'تعذّر تحميل المساحات',
  },
  'Aucun espace': { en: 'No spaces', es: 'Ningún espacio', ar: 'لا توجد مساحات' },
  'Un espace regroupe des documents pour les partager.': {
    en: 'A space groups documents together so they can be shared.',
    es: 'Un espacio agrupa documentos para compartirlos.',
    ar: 'تجمع المساحة الوثائق لمشاركتها.',
  },
  'Rechercher un espace': { en: 'Search for a space', es: 'Buscar un espacio', ar: 'البحث عن مساحة' },
  'Filtrer par type': { en: 'Filter by type', es: 'Filtrar por tipo', ar: 'التصفية حسب النوع' },
  'Aucun espace ne correspond à ce filtre.': {
    en: 'No space matches this filter.',
    es: 'Ningún espacio coincide con este filtro.',
    ar: 'لا توجد مساحة تطابق هذا المرشّح.',
  },

  // Espace publié (page publique)
  'Espace publié': { en: 'Published space', es: 'Espacio publicado', ar: 'مساحة منشورة' },
  'Vous n’avez pas accès à cet espace publié.': {
    en: 'You do not have access to this published space.',
    es: 'Usted no tiene acceso a este espacio publicado.',
    ar: 'ليس لديك صلاحية الوصول إلى هذه المساحة المنشورة.',
  },
  'L’adresse de l’espace publié est invalide.': {
    en: 'The address of the published space is invalid.',
    es: 'La dirección del espacio publicado no es válida.',
    ar: 'عنوان المساحة المنشورة غير صالح.',
  },
  'Cet espace n’existe pas ou n’est plus publié.': {
    en: 'This space does not exist or is no longer published.',
    es: 'Este espacio no existe o ya no está publicado.',
    ar: 'هذه المساحة غير موجودة أو لم تعد منشورة.',
  },
  'Retour aux espaces': { en: 'Back to spaces', es: 'Volver a los espacios', ar: 'العودة إلى المساحات' },
  'L’espace publié n’a pas pu être chargé': {
    en: 'The published space could not be loaded',
    es: 'No se pudo cargar el espacio publicado',
    ar: 'تعذّر تحميل المساحة المنشورة',
  },
  'Publié le': { en: 'Published on', es: 'Publicado el', ar: 'تاريخ النشر' },
  'Les documents n’ont pas pu être chargés': {
    en: 'The documents could not be loaded',
    es: 'No se pudieron cargar los documentos',
    ar: 'تعذّر تحميل الوثائق',
  },
  'Aucun document visible': { en: 'No visible documents', es: 'Ningún documento visible', ar: 'لا توجد وثائق مرئية' },

  // Détail d'un espace
  'Vous n’avez pas accès à cet espace.': {
    en: 'You do not have access to this space.',
    es: 'Usted no tiene acceso a este espacio.',
    ar: 'ليس لديك صلاحية الوصول إلى هذه المساحة.',
  },
  'L’identifiant d’espace est invalide.': {
    en: 'The space identifier is invalid.',
    es: 'El identificador del espacio no es válido.',
    ar: 'معرّف المساحة غير صالح.',
  },
  'Cet espace est introuvable ou inaccessible.': {
    en: 'This space cannot be found or is inaccessible.',
    es: 'Este espacio no se encuentra o es inaccesible.',
    ar: 'هذه المساحة غير موجودة أو لا يمكن الوصول إليها.',
  },
  'L’espace n’a pas pu être chargé': {
    en: 'The space could not be loaded',
    es: 'No se pudo cargar el espacio',
    ar: 'تعذّر تحميل المساحة',
  },
  'Modifier': { en: 'Edit', es: 'Editar', ar: 'تعديل' },
  'Publier': { en: 'Publish', es: 'Publicar', ar: 'نشر' },
  'Dépublier': { en: 'Unpublish', es: 'Despublicar', ar: 'إلغاء النشر' },
  'Dépublier cet espace ?': { en: 'Unpublish this space?', es: '¿Despublicar este espacio?', ar: 'هل تريد إلغاء نشر هذه المساحة؟' },
  'Le lien {path} cessera de fonctionner.': {
    en: 'The link {path} will stop working.',
    es: 'El enlace {path} dejará de funcionar.',
    ar: 'سيتوقف الرابط {path} عن العمل.',
  },
  'Espace « {label} » dépublié': {
    en: 'Space “{label}” unpublished',
    es: 'Espacio «{label}» despublicado',
    ar: 'تم إلغاء نشر المساحة «{label}»',
  },
  'Espace « {label} » publié': {
    en: 'Space “{label}” published',
    es: 'Espacio «{label}» publicado',
    ar: 'تم نشر المساحة «{label}»',
  },
  'Espace « {label} » supprimé': {
    en: 'Space “{label}” deleted',
    es: 'Espacio «{label}» eliminado',
    ar: 'تم حذف المساحة «{label}»',
  },
  "Supprimer l'espace « {label} » ?": {
    en: 'Delete the space “{label}”?',
    es: '¿Eliminar el espacio «{label}»?',
    ar: 'هل تريد حذف المساحة «{label}»؟',
  },
  "L'espace disparaît des listes (suppression logique). Les documents rattachés ne sont pas supprimés.": {
    en: 'The space disappears from the lists (soft delete). The attached documents are not deleted.',
    es: 'El espacio desaparece de las listas (eliminación lógica). Los documentos adjuntos no se eliminan.',
    ar: 'تختفي المساحة من القوائم (حذف منطقي). لا تُحذف الوثائق المرفقة بها.',
  },
  "Espace publié sous l'adresse {url}": {
    en: 'Space published at the address {url}',
    es: 'Espacio publicado en la dirección {url}',
    ar: 'تم نشر المساحة على العنوان {url}',
  },
  '{count} documents à confidentialité ne seront pas visibles du public de la publication.': {
    en: {
      one: '{count} document with a confidentiality level will not be visible to the audience of the publication.',
      other: '{count} documents with a confidentiality level will not be visible to the audience of the publication.',
    },
    es: {
      one: '{count} documento con nivel de confidencialidad no será visible para el público de la publicación.',
      other: '{count} documentos con nivel de confidencialidad no serán visibles para el público de la publicación.',
    },
    ar: {
      zero: 'لن تكون أي وثيقة ذات مستوى سرية مرئية لجمهور المنشور.',
      one: 'لن تكون وثيقة واحدة ذات مستوى سرية مرئية لجمهور المنشور.',
      two: 'لن تكون وثيقتان ذواتا مستوى سرية مرئيتين لجمهور المنشور.',
      few: 'لن تكون {count} وثائق ذات مستوى سرية مرئية لجمهور المنشور.',
      many: 'لن تكون {count} وثيقة ذات مستوى سرية مرئية لجمهور المنشور.',
      other: 'لن تكون {count} وثيقة ذات مستوى سرية مرئية لجمهور المنشور.',
    },
  },
  'Documents ({count})': { en: 'Documents ({count})', es: 'Documentos ({count})', ar: 'الوثائق ({count})' },
  'Rattacher un document': { en: 'Attach a document', es: 'Adjuntar un documento', ar: 'إرفاق وثيقة' },
  'Aucun document': { en: 'No documents', es: 'Ningún documento', ar: 'لا توجد وثائق' },
  'Document rattaché': { en: 'Document attached', es: 'Documento adjuntado', ar: 'تم إرفاق الوثيقة' },
  'Document détaché': { en: 'Document detached', es: 'Documento desvinculado', ar: 'تم فصل الوثيقة' },
  '« {label} » détaché de l’espace. Le document n’est pas supprimé.': {
    en: '“{label}” detached from the space. The document is not deleted.',
    es: '«{label}» desvinculado del espacio. El documento no se elimina.',
    ar: 'تم فصل «{label}» عن المساحة. لم تُحذف الوثيقة.',
  },
  'Détachement impossible.': { en: 'Unable to detach.', es: 'No se puede desvincular.', ar: 'تعذّر الفصل.' },
  'Un espace privé est réservé à son propriétaire.': {
    en: 'A private space is reserved for its owner.',
    es: 'Un espacio privado está reservado a su propietario.',
    ar: 'المساحة الخاصة مخصّصة لمالكها فقط.',
  },
  'La liste des membres est réservée au propriétaire et aux membres en gestion.': {
    en: 'The list of members is reserved for the owner and for members with management rights.',
    es: 'La lista de miembros está reservada al propietario y a los miembros con permiso de gestión.',
    ar: 'قائمة الأعضاء مخصّصة للمالك والأعضاء الذين لديهم صلاحية الإدارة.',
  },

  // Publication (fenêtre et adresse)
  "Publier l'espace": { en: 'Publish the space', es: 'Publicar el espacio', ar: 'نشر المساحة' },
  "Les documents de l'espace deviennent consultables en lecture seule par le public de la publication. Ceux dont la confidentialité est posée restent invisibles.": {
    en: 'The documents in the space become viewable, read-only, by the audience of the publication. Documents with a confidentiality level remain hidden.',
    es: 'Los documentos del espacio pasan a ser consultables, en solo lectura, por el público de la publicación. Los que tienen un nivel de confidencialidad siguen siendo invisibles.',
    ar: 'تصبح وثائق المساحة قابلة للاطلاع عليها للقراءة فقط من جمهور المنشور. أما الوثائق ذات مستوى السرية فتبقى غير مرئية.',
  },
  'Adresse (facultative)': { en: 'Address (optional)', es: 'Dirección (opcional)', ar: 'العنوان (اختياري)' },
  'Laissez vide pour la générer à partir du libellé.': {
    en: 'Leave empty to generate it from the label.',
    es: 'Déjelo vacío para generarla a partir de la etiqueta.',
    ar: 'اتركه فارغًا لإنشائه انطلاقًا من التسمية.',
  },
  'mon-espace': { en: 'my-space', es: 'mi-espacio', ar: 'my-space' },
  'Publication impossible.': { en: 'Unable to publish.', es: 'No se puede publicar.', ar: 'تعذّر النشر.' },
  'Cette adresse est déjà utilisée par une autre publication. Choisissez-en une autre.': {
    en: 'This address is already used by another publication. Choose another one.',
    es: 'Esta dirección ya la utiliza otra publicación. Elija otra.',
    ar: 'هذا العنوان مستخدم بالفعل في منشور آخر. اختر عنوانًا آخر.',
  },
  'L’adresse doit compter au moins {min} caractères.': { en: 'The address must be at least {min} characters long.', es: 'La dirección debe tener al menos {min} caracteres.', ar: 'يجب ألا يقل العنوان عن {min} أحرف.' },
  'L’adresse ne peut pas dépasser {max} caractères.': { en: 'The address cannot exceed {max} characters.', es: 'La dirección no puede superar los {max} caracteres.', ar: 'يجب ألا يتجاوز العنوان {max} حرفًا.' },
  'Utilisez des minuscules, des chiffres et des tirets entre les mots (ex. rapport-annuel-2026).': { en: 'Use lowercase letters, digits and hyphens between words (e.g. annual-report-2026).', es: 'Use minúsculas, números y guiones entre las palabras (p. ej. informe-anual-2026).', ar: 'استخدم أحرفًا صغيرة وأرقامًا وشرطات بين الكلمات (مثال: rapport-annuel-2026).' },

  // Rattachement d'un document
  'Rattacher': { en: 'Attach', es: 'Adjuntar', ar: 'إرفاق' },
  'Rattachement impossible.': { en: 'Unable to attach.', es: 'No se puede adjuntar.', ar: 'تعذّر الإرفاق.' },
  'Rechercher un document par son libellé': {
    en: 'Search for a document by its label',
    es: 'Buscar un documento por su etiqueta',
    ar: 'البحث عن وثيقة بتسميتها',
  },

  // Membres
  'Bénéficiaire': { en: 'Beneficiary', es: 'Beneficiario', ar: 'المستفيد' },
  'Droit accordé': { en: 'Permission granted', es: 'Permiso concedido', ar: 'الصلاحية الممنوحة' },
  'Droit de {label}': { en: 'Permission for {label}', es: 'Permiso de {label}', ar: 'صلاحية {label}' },
  'Droit de « {label} » : {permission}': {
    en: 'Permission for “{label}”: {permission}',
    es: 'Permiso de «{label}»: {permission}',
    ar: 'صلاحية «{label}»: {permission}',
  },
  'Retirer {label}': { en: 'Remove {label}', es: 'Quitar a {label}', ar: 'إزالة {label}' },
  'Un utilisateur': { en: 'A user', es: 'Un usuario', ar: 'مستخدم' },
  'Un rôle': { en: 'A role', es: 'Un rol', ar: 'دور' },
  'Utilisateur à ajouter': { en: 'User to add', es: 'Usuario que se va a añadir', ar: 'المستخدم المراد إضافته' },
  'Rôle à ajouter': { en: 'Role to add', es: 'Rol que se va a añadir', ar: 'الدور المراد إضافته' },
  'Choisir un utilisateur': { en: 'Choose a user', es: 'Elegir un usuario', ar: 'اختيار مستخدم' },
  'Choisir un rôle': { en: 'Choose a role', es: 'Elegir un rol', ar: 'اختيار دور' },
  'La liste des utilisateurs et des rôles n’a pas pu être chargée.': {
    en: 'The list of users and roles could not be loaded.',
    es: 'No se pudo cargar la lista de usuarios y roles.',
    ar: 'تعذّر تحميل قائمة المستخدمين والأدوار.',
  },
  'Aucun membre': { en: 'No members', es: 'Ningún miembro', ar: 'لا يوجد أعضاء' },
  'Seul le propriétaire accède à l’espace.': {
    en: 'Only the owner can access the space.',
    es: 'Solo el propietario accede al espacio.',
    ar: 'المالك وحده يمكنه الوصول إلى المساحة.',
  },
  'Membre ajouté': { en: 'Member added', es: 'Miembro añadido', ar: 'تمت إضافة العضو' },
  '« {label} » ajouté à l’espace': {
    en: '“{label}” added to the space',
    es: '«{label}» añadido al espacio',
    ar: 'تمت إضافة «{label}» إلى المساحة',
  },
  '« {label} » retiré de l’espace': {
    en: '“{label}” removed from the space',
    es: '«{label}» quitado del espacio',
    ar: 'تمت إزالة «{label}» من المساحة',
  },
  'Ajout impossible.': { en: 'Unable to add.', es: 'No se puede añadir.', ar: 'تعذّرت الإضافة.' },
  'Retrait impossible.': { en: 'Unable to remove.', es: 'No se pudo retirar.', ar: 'تعذّرت الإزالة.' },
  'Quitter cet espace ?': { en: 'Leave this space?', es: '¿Salir de este espacio?', ar: 'هل تريد مغادرة هذه المساحة؟' },
  'Vous retirez votre propre accès : vous perdrez la gestion de l’espace et ne pourrez pas vous y réinscrire vous-même.': {
    en: 'You are removing your own access: you will lose management of the space and will not be able to add yourself back.',
    es: 'Va a quitar su propio acceso: perderá la gestión del espacio y no podrá volver a añadirse usted mismo.',
    ar: 'ستزيل صلاحية وصولك الخاصة: ستفقد إدارة المساحة ولن تتمكن من إعادة إضافة نفسك.',
  },
  'Quitter l’espace': { en: 'Leave the space', es: 'Salir del espacio', ar: 'مغادرة المساحة' },
  'Non publié': { en: 'Unpublished', es: 'No publicado', ar: 'غير منشور' },
  'Lecture publique': { en: 'Public read access', es: 'Lectura pública', ar: 'قراءة عامة' },
  'Nombre non communiqué': { en: 'Count not disclosed', es: 'Número no comunicado', ar: 'العدد غير معلن' },
  'Rattaché le': { en: 'Attached on', es: 'Asociado el', ar: 'تاريخ الربط' },
  'Détacher {label}': { en: 'Detach {label}', es: 'Desasociar {label}', ar: 'فصل {label}' },
  'Détacher': { en: 'Detach', es: 'Desasociar', ar: 'فصل' },
  'Espace « {label} » modifié': { en: 'Space “{label}” updated', es: 'Espacio «{label}» modificado', ar: 'تم تعديل المساحة «{label}»' },
  'Espace « {label} » créé': { en: 'Space “{label}” created', es: 'Espacio «{label}» creado', ar: 'تم إنشاء المساحة «{label}»' },
  "Modifier l'espace": { en: 'Edit space', es: 'Editar el espacio', ar: 'تعديل المساحة' },
  "Créer l'espace": { en: 'Create space', es: 'Crear el espacio', ar: 'إنشاء المساحة' },
  'Saisissez un libellé': { en: 'Enter a label', es: 'Introduzca una etiqueta', ar: 'أدخل تسمية' },
  "Type d'espace": { en: 'Space type', es: 'Tipo de espacio', ar: 'نوع المساحة' },
  "{help} La publication se fait ensuite depuis le détail de l'espace.": {
    en: '{help} Publishing is then done from the space details.',
    es: '{help} La publicación se realiza después desde el detalle del espacio.',
    ar: '{help} يتم النشر لاحقًا من تفاصيل المساحة.',
  },
} satisfies Messages;

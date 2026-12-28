import type { Messages } from '../types';

/**
 * Zone « referentials » : textes produits par l'API des référentiels (erreurs et en-têtes d'export).
 * Voir ../README.md (clé = texte français exact). « Rôle #{id} » est dans la zone « spaces ».
 */
export default {
  'Un type de document actif porte déjà ce libellé': {
    en: 'An active document type already has this label',
    es: 'Un tipo de documento activo ya tiene esta etiqueta',
    ar: 'يوجد نوع وثيقة نشط بهذه التسمية بالفعل',
  },
  'Type de document introuvable': {
    en: 'Document type not found',
    es: 'Tipo de documento no encontrado',
    ar: 'نوع الوثيقة غير موجود',
  },
  'Un niveau de confidentialité actif porte déjà ce libellé': {
    en: 'An active confidentiality level already has this label',
    es: 'Un nivel de confidencialidad activo ya tiene esta etiqueta',
    ar: 'يوجد مستوى سرية نشط بهذه التسمية بالفعل',
  },
  'Niveau de confidentialité introuvable': {
    en: 'Confidentiality level not found',
    es: 'Nivel de confidencialidad no encontrado',
    ar: 'مستوى السرية غير موجود',
  },
  'Cette extension existe déjà': {
    en: 'This extension already exists',
    es: 'Esta extensión ya existe',
    ar: 'هذا الامتداد موجود بالفعل',
  },
  'Plan de classement introuvable': {
    en: 'Classification plan not found',
    es: 'Cuadro de clasificación no encontrado',
    ar: 'خطة التصنيف غير موجودة',
  },
  'Localisation introuvable': {
    en: 'Location not found',
    es: 'Ubicación no encontrada',
    ar: 'الموقع غير موجود',
  },
  'Dossier introuvable': {
    en: 'Folder not found',
    es: 'Carpeta no encontrada',
    ar: 'المجلد غير موجود',
  },
  'Dossier parent introuvable': {
    en: 'Parent folder not found',
    es: 'Carpeta principal no encontrada',
    ar: 'المجلد الأصل غير موجود',
  },
  'Déplacement cyclique interdit': {
    en: 'Cyclic move not allowed',
    es: 'Movimiento cíclico no permitido',
    ar: 'لا يُسمح بنقل يُنشئ حلقة دائرية',
  },
  'Droit introuvable': {
    en: 'Permission not found',
    es: 'Permiso no encontrado',
    ar: 'الصلاحية غير موجودة',
  },
  'Élément parent introuvable': {
    en: 'Parent item not found',
    es: 'Elemento principal no encontrado',
    ar: 'العنصر الأصل غير موجود',
  },
  'Aucun champ à mettre à jour': {
    en: 'No field to update',
    es: 'Ningún campo que actualizar',
    ar: 'لا يوجد أي حقل للتحديث',
  },
  'Fournir exactement un bénéficiaire : roleId OU userGroupId': {
    en: 'Provide exactly one beneficiary: roleId OR userGroupId',
    es: 'Proporcione exactamente un beneficiario: roleId O userGroupId',
    ar: 'قدّم مستفيدًا واحدًا بالضبط: roleId أو userGroupId',
  },
  'Types de document': {
    en: 'Document types',
    es: 'Tipos de documento',
    ar: 'أنواع الوثائق',
  },
  'Libellé': {
    en: 'Label',
    es: 'Etiqueta',
    ar: 'التسمية',
  },
  'Plan de classement': {
    en: 'Classification plan',
    es: 'Cuadro de clasificación',
    ar: 'خطة التصنيف',
  },
  "Nom de l'élément": {
    en: 'Item name',
    es: 'Nombre del elemento',
    ar: 'اسم العنصر',
  },
  Code: {
    en: 'Code',
    es: 'Código',
    ar: 'الرمز',
  },
  Parent: {
    en: 'Parent',
    es: 'Superior',
    ar: 'الأصل',
  },
  'Géolocalisation': {
    en: 'Geolocation',
    es: 'Geolocalización',
    ar: 'تحديد الموقع الجغرافي',
  },
  Dossiers: {
    en: 'Folders',
    es: 'Carpetas',
    ar: 'المجلدات',
  },
  'Élément parent': {
    en: 'Parent item',
    es: 'Elemento principal',
    ar: 'العنصر الأصل',
  },
  // ---- Contrôles de saisie (référentiels, accès, rôles) ---------------------------------------
  'Date inexistante': { en: 'This date does not exist', es: 'Esta fecha no existe', ar: 'هذا التاريخ غير موجود' },
  'La date de fin précède la date de début': {
    en: 'The end date is earlier than the start date',
    es: 'La fecha de fin es anterior a la fecha de inicio',
    ar: 'تاريخ النهاية يسبق تاريخ البداية',
  },
  'Le niveau « Denied » ne peut pas être demandé': {
    en: 'The “Denied” level cannot be requested',
    es: 'El nivel «Denied» no se puede solicitar',
    ar: 'لا يمكن طلب المستوى «Denied»',
  },
  'Le nom du rôle est obligatoire': {
    en: 'The role name is required',
    es: 'El nombre del rol es obligatorio',
    ar: 'اسم الدور مطلوب',
  },
  'Suppression impossible : des courriers sont adressés à ce rôle. Désactivez-le plutôt.': {
    en: 'Deletion not possible: mail items are addressed to this role. Deactivate it instead.',
    es: 'No se puede eliminar: hay correspondencia dirigida a este rol. Desactívelo en su lugar.',
    ar: 'يتعذّر الحذف: توجد مراسلات موجّهة إلى هذا الدور. عطّله بدلًا من ذلك.',
  },
} satisfies Messages;

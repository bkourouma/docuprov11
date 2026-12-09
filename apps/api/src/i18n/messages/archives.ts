import type { Messages } from '../types';

/** Zone « archives » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  // ---- Communication (prêts) de documents -----------------------------------------------------
  'Bénéficiaire introuvable': {
    en: 'Beneficiary not found',
    es: 'Beneficiario no encontrado',
    ar: 'المستفيد غير موجود',
  },
  'Document(s) introuvable(s) : {ids}': {
    en: 'Document(s) not found: {ids}',
    es: 'Documento(s) no encontrado(s): {ids}',
    ar: 'وثائق غير موجودة: {ids}',
  },
  'Document(s) épuré(s), non communicable(s) : {labels}': {
    en: 'Purged document(s), cannot be released: {labels}',
    es: 'Documento(s) depurado(s), no comunicable(s): {labels}',
    ar: 'وثائق مُتلَفة لا يمكن إتاحتها: {labels}',
  },
  'Document(s) déjà communiqué(s) et non rendu(s) : {labels}': {
    en: 'Document(s) already released and not returned: {labels}',
    es: 'Documento(s) ya comunicado(s) y no devuelto(s): {labels}',
    ar: 'وثائق مُتاحة سابقًا ولم تُعَد: {labels}',
  },
  'Prêt introuvable': {
    en: 'Loan not found',
    es: 'Préstamo no encontrado',
    ar: 'الإعارة غير موجودة',
  },
  'Ce document a déjà été retourné': {
    en: 'This document has already been returned',
    es: 'Este documento ya ha sido devuelto',
    ar: 'تمت إعادة هذه الوثيقة من قبل',
  },
  "Votre compte n'a pas d'acteur : commentaire impossible": {
    en: 'Your account has no actor: cannot add a comment',
    es: 'Su cuenta no tiene actor: no se puede comentar',
    ar: 'لا يوجد فاعل مرتبط بحسابك: لا يمكن إضافة تعليق',
  },
  'La date de retour prévue doit suivre la date de début': {
    en: 'The planned return date must be after the start date',
    es: 'La fecha de devolución prevista debe ser posterior a la fecha de inicio',
    ar: 'يجب أن يكون تاريخ الإرجاع المتوقع بعد تاريخ البدء',
  },
  'Aucun document sélectionné': {
    en: 'No document selected',
    es: 'Ningún documento seleccionado',
    ar: 'لم يتم تحديد أي وثيقة',
  },
  'Sélectionnez au moins un document': {
    en: 'Select at least one document',
    es: 'Seleccione al menos un documento',
    ar: 'حدِّد وثيقة واحدة على الأقل',
  },

  // ---- Paramétrage archives -------------------------------------------------------------------
  'Mode de destruction introuvable': {
    en: 'Destruction method not found',
    es: 'Método de destrucción no encontrado',
    ar: 'طريقة الإتلاف غير موجودة',
  },
  'Un mode de destruction actif porte déjà ce libellé': {
    en: 'An active destruction method already has this label',
    es: 'Ya existe un método de destrucción activo con esta etiqueta',
    ar: 'توجد طريقة إتلاف نشطة بهذه التسمية بالفعل',
  },
  'Sort final introuvable': {
    en: 'Final disposition not found',
    es: 'Destino final no encontrado',
    ar: 'المصير النهائي غير موجود',
  },
  'Un sort final actif porte déjà ce libellé': {
    en: 'An active final disposition already has this label',
    es: 'Ya existe un destino final activo con esta etiqueta',
    ar: 'يوجد مصير نهائي نشط بهذه التسمية بالفعل',
  },
  'Motif de prêt introuvable': {
    en: 'Loan reason not found',
    es: 'Motivo de préstamo no encontrado',
    ar: 'سبب الإعارة غير موجود',
  },
  'Un motif de prêt actif porte déjà ce libellé': {
    en: 'An active loan reason already has this label',
    es: 'Ya existe un motivo de préstamo activo con esta etiqueta',
    ar: 'يوجد سبب إعارة نشط بهذه التسمية بالفعل',
  },
  'Métadonnée introuvable': {
    en: 'Metadata field not found',
    es: 'Metadato no encontrado',
    ar: 'البيان الوصفي غير موجود',
  },
  'Une métadonnée active porte déjà ce libellé': {
    en: 'An active metadata field already has this label',
    es: 'Ya existe un metadato activo con esta etiqueta',
    ar: 'يوجد بيان وصفي نشط بهذه التسمية بالفعل',
  },
  'Cette métadonnée a déjà une valeur portant ce libellé': {
    en: 'This metadata field already has a value with this label',
    es: 'Este metadato ya tiene un valor con esta etiqueta',
    ar: 'لهذا البيان الوصفي قيمة بهذه التسمية بالفعل',
  },
  'Élément de liste introuvable': {
    en: 'List item not found',
    es: 'Elemento de lista no encontrado',
    ar: 'عنصر القائمة غير موجود',
  },
  'Au moins un libellé': {
    en: 'At least one label',
    es: 'Al menos una etiqueta',
    ar: 'تسمية واحدة على الأقل',
  },
} satisfies Messages;

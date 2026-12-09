import type { Messages } from '../types';

/** Zone « governance » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  'Réservé aux administrateurs': {
    en: 'Reserved for administrators',
    es: 'Reservado a los administradores',
    ar: 'مخصص للمسؤولين',
  },
  'Proposition introuvable.': {
    en: 'Proposal not found.',
    es: 'Propuesta no encontrada.',
    ar: 'الاقتراح غير موجود.',
  },
  'Document introuvable.': {
    en: 'Document not found.',
    es: 'Documento no encontrado.',
    ar: 'الوثيقة غير موجودة.',
  },
  'Proposition de gouvernance introuvable.': {
    en: 'Governance proposal not found.',
    es: 'Propuesta de gobernanza no encontrada.',
    ar: 'اقتراح الحوكمة غير موجود.',
  },
  'Cette proposition a déjà été traitée.': {
    en: 'This proposal has already been processed.',
    es: 'Esta propuesta ya ha sido tramitada.',
    ar: 'تمت معالجة هذا الاقتراح من قبل.',
  },
  "Cette proposition vient d'être traitée par un autre utilisateur.": {
    en: 'This proposal has just been processed by another user.',
    es: 'Esta propuesta acaba de ser tramitada por otro usuario.',
    ar: 'تمت معالجة هذا الاقتراح للتو من قِبل مستخدم آخر.',
  },
  'Revue réservée à un utilisateur authentifié.': {
    en: 'Review is reserved for an authenticated user.',
    es: 'La revisión está reservada a un usuario autenticado.',
    ar: 'المراجعة مخصصة لمستخدم مسجّل الدخول.',
  },
  'Traiter une proposition de doublon exige le droit de modification sur ce document.': {
    en: 'Processing a duplicate proposal requires modification rights on this document.',
    es: 'Tramitar una propuesta de duplicado requiere el derecho de modificación sobre este documento.',
    ar: 'تتطلب معالجة اقتراح تكرار صلاحية التعديل على هذه الوثيقة.',
  },
  'Traiter une proposition de confidentialité exige le droit de modification sur ce document.': {
    en: 'Processing a confidentiality proposal requires modification rights on this document.',
    es: 'Tramitar una propuesta de confidencialidad requiere el derecho de modificación sobre este documento.',
    ar: 'تتطلب معالجة اقتراح السرية صلاحية التعديل على هذه الوثيقة.',
  },
  'Droit de consultation requis sur ce document.': {
    en: 'Viewing rights are required on this document.',
    es: 'Se requiere el derecho de consulta sobre este documento.',
    ar: 'مطلوب حق الاطلاع على هذه الوثيقة.',
  },
  'Un document ne peut pas être le doublon de lui-même.': {
    en: 'A document cannot be a duplicate of itself.',
    es: 'Un documento no puede ser un duplicado de sí mismo.',
    ar: 'لا يمكن أن تكون الوثيقة نسخة مكررة من نفسها.',
  },
  'Document original introuvable : proposition périmée.': {
    en: 'Original document not found: proposal is outdated.',
    es: 'Documento original no encontrado: propuesta obsoleta.',
    ar: 'الوثيقة الأصلية غير موجودة: الاقتراح لم يعد صالحًا.',
  },
  'Le doublon a été épuré : archivage impossible.': {
    en: 'The duplicate has been purged: archiving is not possible.',
    es: 'El duplicado ha sido depurado: no es posible archivarlo.',
    ar: 'تم إتلاف النسخة المكررة: الأرشفة غير ممكنة.',
  },
  "L'original a été épuré : le doublon est conservé.": {
    en: 'The original has been purged: the duplicate is kept.',
    es: 'El original ha sido depurado: se conserva el duplicado.',
    ar: 'تم إتلاف الأصل: يتم الاحتفاظ بالنسخة المكررة.',
  },
  "L'original est lui-même gelé : le doublon est conservé.": {
    en: 'The original is itself frozen: the duplicate is kept.',
    es: 'El original está a su vez congelado: se conserva el duplicado.',
    ar: 'الأصل نفسه مجمّد: يتم الاحتفاظ بالنسخة المكررة.',
  },
  'Le doublon a changé entre-temps : proposition périmée.': {
    en: 'The duplicate has changed in the meantime: proposal is outdated.',
    es: 'El duplicado ha cambiado entretanto: propuesta obsoleta.',
    ar: 'تغيّرت النسخة المكررة في هذه الأثناء: الاقتراح لم يعد صالحًا.',
  },
  'Le document a changé entre-temps : proposition périmée.': {
    en: 'The document has changed in the meantime: proposal is outdated.',
    es: 'El documento ha cambiado entretanto: propuesta obsoleta.',
    ar: 'تغيّرت الوثيقة في هذه الأثناء: الاقتراح لم يعد صالحًا.',
  },
  "Proposition périmée : le niveau de confidentialité proposé n'existe plus ou est désactivé.": {
    en: 'Outdated proposal: the proposed confidentiality level no longer exists or is disabled.',
    es: 'Propuesta obsoleta: el nivel de confidencialidad propuesto ya no existe o está desactivado.',
    ar: 'اقتراح لم يعد صالحًا: مستوى السرية المقترح لم يعد موجودًا أو تم تعطيله.',
  },
  'Proposition périmée : le niveau de confidentialité actuel du document est introuvable.': {
    en: 'Outdated proposal: the current confidentiality level of the document cannot be found.',
    es: 'Propuesta obsoleta: no se encuentra el nivel de confidencialidad actual del documento.',
    ar: 'اقتراح لم يعد صالحًا: تعذّر العثور على مستوى السرية الحالي للوثيقة.',
  },
  'Abaisser la confidentialité est réservé à un administrateur, ou au niveau « archivistique » habilité au niveau actuel du document.':
    {
      en: 'Lowering confidentiality is reserved for an administrator, or for the “archival” level authorized at the document’s current level.',
      es: 'Reducir la confidencialidad está reservado a un administrador, o al nivel «archivístico» habilitado para el nivel actual del documento.',
      ar: 'خفض مستوى السرية مخصص للمسؤول، أو لمستوى «الأرشفة» المخوَّل على المستوى الحالي للوثيقة.',
    },
  'abaisser la confidentialité exige une confirmation explicite.': {
    en: 'lowering confidentiality requires explicit confirmation.',
    es: 'reducir la confidencialidad requiere una confirmación explícita.',
    ar: 'خفض مستوى السرية يتطلب تأكيدًا صريحًا.',
  },
  "Trace d'application invalide : validation annulée.": {
    en: 'Invalid application trace: validation cancelled.',
    es: 'Registro de aplicación no válido: validación cancelada.',
    ar: 'سجل التطبيق غير صالح: تم إلغاء الاعتماد.',
  },
  'IA désactivée : seules les détections déterministes (empreintes, motifs de données personnelles) sont actives. Les quasi-doublons par similarité sémantique et l’avis du modèle sont indisponibles.':
    {
      en: 'AI disabled: only deterministic detections (fingerprints, personal data patterns) are active. Near-duplicates by semantic similarity and the model’s opinion are unavailable.',
      es: 'IA desactivada: solo están activas las detecciones deterministas (huellas, patrones de datos personales). Los casi duplicados por similitud semántica y la opinión del modelo no están disponibles.',
      ar: 'الذكاء الاصطناعي معطّل: الكشف القطعي فقط (البصمات وأنماط البيانات الشخصية) هو النشط. النسخ شبه المكررة حسب التشابه الدلالي ورأي النموذج غير متاحة.',
    },
} satisfies Messages;

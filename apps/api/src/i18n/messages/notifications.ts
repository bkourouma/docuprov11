import type { Messages } from '../types';

/** Zone « notifications » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  // Titre par défaut de l'e-mail quand l'appelant n'en fournit pas.
  'Notification': { en: 'Notification', es: 'Notificación', ar: 'إشعار' },

  // --- Éditeur collaboratif : mentions ----------------------------------------------------------
  '{actor} vous a mentionné dans le document « {document} »': {
    en: '{actor} mentioned you in the document “{document}”',
    es: '{actor} le ha mencionado en el documento «{document}»',
    ar: 'ذكرك {actor} في الوثيقة «{document}»',
  },

  // --- Courrier : enregistrement ---------------------------------------------------------------
  'Nouveau courrier enregistré : {titre}': {
    en: 'New mail registered: {titre}',
    es: 'Nueva correspondencia registrada: {titre}',
    ar: 'تم تسجيل مراسلة جديدة: {titre}',
  },
  'Enregistrement de courrier': {
    en: 'Mail registration',
    es: 'Registro de correspondencia',
    ar: 'تسجيل مراسلة',
  },
  'Courrier enregistré, vous êtes en copie : {titre}': {
    en: 'Mail registered, you are in copy: {titre}',
    es: 'Correspondencia registrada, usted está en copia: {titre}',
    ar: 'تم تسجيل المراسلة وأنتم في النسخة: {titre}',
  },
  'Enregistrement en copie': {
    en: 'Registration in copy',
    es: 'Registro en copia',
    ar: 'تسجيل بنسخة',
  },

  // --- Courrier : réponse envoyée / archivage ---------------------------------------------------
  'Courrier traité et archivé — réponse envoyée : {titre}': {
    en: 'Mail processed and archived — reply sent: {titre}',
    es: 'Correspondencia tramitada y archivada — respuesta enviada: {titre}',
    ar: 'تمت معالجة المراسلة وأرشفتها — تم إرسال الرد: {titre}',
  },
  'Courrier traité et archivé': {
    en: 'Mail processed and archived',
    es: 'Correspondencia tramitada y archivada',
    ar: 'تمت معالجة المراسلة وأرشفتها',
  },
  'Une réponse a été enregistrée pour ce courrier. Il est désormais traité définitivement et archivé.': {
    en: 'A reply has been recorded for this mail. It is now definitively processed and archived.',
    es: 'Se ha registrado una respuesta para esta correspondencia. Ahora está tramitada definitivamente y archivada.',
    ar: 'تم تسجيل رد على هذه المراسلة، وأصبحت معالَجة نهائيًا ومؤرشفة.',
  },
  'Réponse (Départ)': {
    en: 'Reply (Outgoing)',
    es: 'Respuesta (Salida)',
    ar: 'الرد (صادر)',
  },
  'N° de la réponse': { en: 'Reply no.', es: 'N.º de la respuesta', ar: 'رقم الرد' },
  'Rédigée par': { en: 'Drafted by', es: 'Redactada por', ar: 'حُرّر بواسطة' },
  "Date d'archivage": { en: 'Archiving date', es: 'Fecha de archivado', ar: 'تاريخ الأرشفة' },
  'Courrier archivé : {titre}': {
    en: 'Mail archived: {titre}',
    es: 'Correspondencia archivada: {titre}',
    ar: 'تمت أرشفة المراسلة: {titre}',
  },
  'Courrier archivé': {
    en: 'Mail archived',
    es: 'Correspondencia archivada',
    ar: 'تمت أرشفة المراسلة',
  },
  'Archivage définitif': {
    en: 'Final archiving',
    es: 'Archivado definitivo',
    ar: 'الأرشفة النهائية',
  },

  // --- Courrier : contrôle, décharge, réponse, validations -------------------------------------
  'Courrier à imputer : {titre}': {
    en: 'Mail to assign: {titre}',
    es: 'Correspondencia por asignar: {titre}',
    ar: 'مراسلة بانتظار الإسناد: {titre}',
  },
  'Courrier à imputer': {
    en: 'Mail to assign',
    es: 'Correspondencia por asignar',
    ar: 'مراسلة بانتظار الإسناد',
  },
  'Courrier déchargé : {titre}': {
    en: 'Mail discharged: {titre}',
    es: 'Correspondencia descargada: {titre}',
    ar: 'تم تفريغ المراسلة: {titre}',
  },
  'Réponse enregistrée : {titre}': {
    en: 'Reply recorded: {titre}',
    es: 'Respuesta registrada: {titre}',
    ar: 'تم تسجيل الرد: {titre}',
  },
  'Transfert vers Guichet Unique': {
    en: 'Transfer to the One-Stop Shop',
    es: 'Traslado a la Ventanilla Única',
    ar: 'التحويل إلى الشباك الموحد',
  },
  'Validation DG : {titre}': {
    en: 'DG approval: {titre}',
    es: 'Validación DG: {titre}',
    ar: 'اعتماد المدير العام: {titre}',
  },
  'Validation DG': { en: 'DG approval', es: 'Validación DG', ar: 'اعتماد المدير العام' },
  'Validation Direction : {titre}': {
    en: 'Management validation: {titre}',
    es: 'Validación de la Dirección: {titre}',
    ar: 'مصادقة المديرية: {titre}',
  },
  'Validation Direction': {
    en: 'Management validation',
    es: 'Validación de la Dirección',
    ar: 'مصادقة المديرية',
  },
  'Le courrier auquel vous êtes associé en tant que destinataire principal a été validé par la Direction.': {
    en: 'The mail you are associated with as main recipient has been validated by Management.',
    es: 'La correspondencia a la que está asociado como destinatario principal ha sido validada por la Dirección.',
    ar: 'تمت مصادقة المديرية على المراسلة المرتبطة بكم بصفتكم المستلم الرئيسي.',
  },
  'Le courrier auquel vous êtes associé en tant que personne en copie a été validé par la Direction.': {
    en: 'The mail you are associated with as a person in copy has been validated by Management.',
    es: 'La correspondencia a la que está asociado como persona en copia ha sido validada por la Dirección.',
    ar: 'تمت مصادقة المديرية على المراسلة المرتبطة بكم بصفتكم في النسخة.',
  },
  'Le courrier auquel vous êtes associé en tant que personne imputée a été validé par la Direction.': {
    en: 'The mail you are associated with as an assigned person has been validated by Management.',
    es: 'La correspondencia a la que está asociado como persona asignada ha sido validada por la Dirección.',
    ar: 'تمت مصادقة المديرية على المراسلة المرتبطة بكم بصفتكم مُسنَدًا إليكم.',
  },
  'Validé par': { en: 'Validated by', es: 'Validado por', ar: 'تمت المصادقة بواسطة' },
  'Date de validation': { en: 'Validation date', es: 'Fecha de validación', ar: 'تاريخ المصادقة' },
  'la Direction': { en: 'Management', es: 'la Dirección', ar: 'المديرية' },
  'le service courrier': {
    en: 'the mail department',
    es: 'el servicio de correspondencia',
    ar: 'قسم المراسلات',
  },
  'Acteur {id}': { en: 'Actor {id}', es: 'Actor {id}', ar: 'الفاعل {id}' },

  // --- Courrier : décharge ----------------------------------------------------------------------
  'Décharge intégrée : {titre}': {
    en: 'Receipt imported: {titre}',
    es: 'Acuse de recibo integrado: {titre}',
    ar: 'تم إدراج وصل الاستلام: {titre}',
  },
  'Décharge intégrée': {
    en: 'Receipt imported',
    es: 'Acuse de recibo integrado',
    ar: 'تم إدراج وصل الاستلام',
  },
  'Décharge reçue — échange clos : {titre}': {
    en: 'Receipt received — exchange closed: {titre}',
    es: 'Acuse de recibo recibido — intercambio cerrado: {titre}',
    ar: 'ورد وصل الاستلام — تم إغلاق التبادل: {titre}',
  },
  'Décharge reçue': {
    en: 'Receipt received',
    es: 'Acuse de recibo recibido',
    ar: 'ورد وصل الاستلام',
  },
  'La preuve de remise de la réponse a été intégrée : cet échange est désormais clos.': {
    en: 'The proof of delivery of the reply has been added: this exchange is now closed.',
    es: 'Se ha incorporado el comprobante de entrega de la respuesta: este intercambio queda cerrado.',
    ar: 'تم إدراج إثبات تسليم الرد، وأصبح هذا التبادل مغلقًا.',
  },
  'Décharge intégrée par': {
    en: 'Receipt imported by',
    es: 'Acuse de recibo integrado por',
    ar: 'أُدرج وصل الاستلام بواسطة',
  },
  "Date d'intégration": { en: 'Import date', es: 'Fecha de integración', ar: 'تاريخ الإدراج' },

  // --- Imputations ------------------------------------------------------------------------------
  'Courrier imputé : {titre}': {
    en: 'Mail assigned: {titre}',
    es: 'Correspondencia asignada: {titre}',
    ar: 'تم إسناد المراسلة: {titre}',
  },
  'Courrier imputé': {
    en: 'Mail assigned',
    es: 'Correspondencia asignada',
    ar: 'تم إسناد المراسلة',
  },
  "Type d'imputation": { en: 'Assignment type', es: 'Tipo de asignación', ar: 'نوع الإسناد' },
  'Imputé par': { en: 'Assigned by', es: 'Asignado por', ar: 'أُسند بواسطة' },
  'Instructions': { en: 'Instructions', es: 'Instrucciones', ar: 'التعليمات' },
  'Soumission à validation DG : {titre}': {
    en: 'Submitted for DG approval: {titre}',
    es: 'Enviado a validación DG: {titre}',
    ar: 'تم تقديم المراسلة لاعتماد المدير العام: {titre}',
  },
  'Soumission pour validation DG': {
    en: 'Submission for DG approval',
    es: 'Envío a validación DG',
    ar: 'تقديم لاعتماد المدير العام',
  },
  'Soumission à validation Direction : {titre}': {
    en: 'Submitted for Management validation: {titre}',
    es: 'Enviado a validación de la Dirección: {titre}',
    ar: 'تم تقديم المراسلة لمصادقة المديرية: {titre}',
  },
  'Soumission pour validation Direction': {
    en: 'Submission for Management validation',
    es: 'Envío a validación de la Dirección',
    ar: 'تقديم لمصادقة المديرية',
  },
  'Imputation traitée par {traiteur} : {titre}': {
    en: 'Assignment processed by {traiteur}: {titre}',
    es: 'Asignación tramitada por {traiteur}: {titre}',
    ar: 'تمت معالجة الإسناد من قِبل «{traiteur}» بخصوص: «{titre}»',
  },
  'Imputation traitée': {
    en: 'Assignment processed',
    es: 'Asignación tramitada',
    ar: 'تمت معالجة الإسناد',
  },
  'Traitée par': { en: 'Processed by', es: 'Tramitada por', ar: 'عولجت بواسطة' },
  'Date de traitement': {
    en: 'Processing date',
    es: 'Fecha de tramitación',
    ar: 'تاريخ المعالجة',
  },
} satisfies Messages;

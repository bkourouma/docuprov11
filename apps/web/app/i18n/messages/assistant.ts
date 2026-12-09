import type { Messages } from '../types';

/**
 * Traductions de la zone « assistant » (panneau de l'assistant, carte de confirmation, erreurs).
 *
 * Les clés déjà présentes dans les autres zones (Courrier, Motif, Annuler, Supprimer, Confirmer, Réessayer, Vous,
 * Expirée, Échec, Effet, Choix proposés, Document…) ne sont pas redéfinies ici.
 */
export default {
  // --- Panneau ---------------------------------------------------------------------------------
  'Assistant': { en: 'Assistant', es: 'Asistente', ar: 'المساعد' },
  'Mes échanges': { en: 'My conversations', es: 'Mis conversaciones', ar: 'محادثاتي' },
  'Nouvel échange': { en: 'New conversation', es: 'Nueva conversación', ar: 'محادثة جديدة' },
  'Renvoyer le message': { en: 'Resend the message', es: 'Reenviar el mensaje', ar: 'إعادة إرسال الرسالة' },
  'Nouvelle réponse de l’assistant.': {
    en: 'New reply from the assistant.',
    es: 'Nueva respuesta del asistente.',
    ar: 'رد جديد من المساعد.',
  },
  'Raccourci : {raccourci}. Rien n’est appliqué sans votre confirmation.': {
    en: 'Shortcut: {raccourci}. Nothing is applied without your confirmation.',
    es: 'Atajo: {raccourci}. No se aplica nada sin su confirmación.',
    ar: 'الاختصار: {raccourci}. لا يتم تطبيق أي شيء دون تأكيدك.',
  },

  // --- Liste des échanges ----------------------------------------------------------------------
  'Vos échanges': { en: 'Your conversations', es: 'Sus conversaciones', ar: 'محادثاتك' },
  'Suppression impossible. {message}': {
    en: 'Unable to delete. {message}',
    es: 'No se pudo eliminar. {message}',
    ar: 'تعذّر الحذف. {message}',
  },
  'Masquer ce message': { en: 'Dismiss this message', es: 'Ocultar este mensaje', ar: 'إخفاء هذه الرسالة' },
  'Aucun échange pour l’instant. Posez une question ou demandez une action, par exemple « impute ce courrier à la DAF sous 3 jours ».': {
    en: 'No conversations yet. Ask a question or request an action, for example “assign this mail to the DAF within 3 days”.',
    es: 'Aún no hay conversaciones. Haga una pregunta o solicite una acción, por ejemplo «asigne este correo a la DAF en un plazo de 3 días».',
    ar: 'لا توجد محادثات حتى الآن. اطرح سؤالًا أو اطلب إجراءً، مثل «أسند هذا البريد إلى DAF خلال 3 أيام».',
  },
  'Supprimer cet échange ?': {
    en: 'Delete this conversation?',
    es: '¿Eliminar esta conversación?',
    ar: 'هل تريد حذف هذه المحادثة؟',
  },
  'Il disparaîtra de votre liste. Les actions déjà appliquées ne sont pas annulées.': {
    en: 'It will disappear from your list. Actions already applied are not undone.',
    es: 'Desaparecerá de su lista. Las acciones ya aplicadas no se deshacen.',
    ar: 'ستختفي من قائمتك. ولا يتم التراجع عن الإجراءات المطبّقة بالفعل.',
  },
  'Supprimer l’échange {titre}': {
    en: 'Delete the conversation {titre}',
    es: 'Eliminar la conversación {titre}',
    ar: 'حذف المحادثة {titre}',
  },
  '{count} messages': {
    en: { one: '{count} message', other: '{count} messages' },
    es: { one: '{count} mensaje', other: '{count} mensajes' },
    ar: {
      zero: 'لا توجد رسائل',
      one: 'رسالة واحدة',
      two: 'رسالتان',
      few: '{count} رسائل',
      many: '{count} رسالة',
      other: '{count} رسالة',
    },
  },
  '{count} échanges au total': {
    en: { one: '{count} conversation in total', other: '{count} conversations in total' },
    es: { one: '{count} conversación en total', other: '{count} conversaciones en total' },
    ar: {
      zero: 'لا توجد محادثات',
      one: 'محادثة واحدة في المجموع',
      two: 'محادثتان في المجموع',
      few: '{count} محادثات في المجموع',
      many: '{count} محادثة في المجموع',
      other: '{count} محادثة في المجموع',
    },
  },
  'Échange du {date}': { en: 'Conversation of {date}', es: 'Conversación del {date}', ar: 'محادثة بتاريخ {date}' },
  'Suppression automatique programmée': {
    en: 'Automatic deletion scheduled',
    es: 'Eliminación automática programada',
    ar: 'الحذف التلقائي مجدول',
  },
  'Suppression imminente': { en: 'Deletion imminent', es: 'Eliminación inminente', ar: 'الحذف وشيك' },
  'Supprimé automatiquement dans {count} jours': {
    en: { one: 'Automatically deleted in {count} day', other: 'Automatically deleted in {count} days' },
    es: { one: 'Se eliminará automáticamente en {count} día', other: 'Se eliminará automáticamente en {count} días' },
    ar: {
      zero: 'سيُحذف تلقائيًا خلال {count} يوم',
      one: 'سيُحذف تلقائيًا خلال يوم واحد',
      two: 'سيُحذف تلقائيًا خلال يومين',
      few: 'سيُحذف تلقائيًا خلال {count} أيام',
      many: 'سيُحذف تلقائيًا خلال {count} يومًا',
      other: 'سيُحذف تلقائيًا خلال {count} يوم',
    },
  },

  // --- Fil de la conversation ------------------------------------------------------------------
  'Fil de la conversation': { en: 'Conversation thread', es: 'Hilo de la conversación', ar: 'سلسلة المحادثة' },
  'Contexte : {contexte}': { en: 'Context: {contexte}', es: 'Contexto: {contexte}', ar: 'السياق: {contexte}' },
  'courrier n° {id}': { en: 'mail no. {id}', es: 'correo n.º {id}', ar: 'البريد رقم {id}' },
  'document n° {id}': { en: 'document no. {id}', es: 'documento n.º {id}', ar: 'الوثيقة رقم {id}' },
  'espace n° {id}': { en: 'space no. {id}', es: 'espacio n.º {id}', ar: 'المساحة رقم {id}' },
  'Que souhaitez-vous faire ?': {
    en: 'What would you like to do?',
    es: '¿Qué desea hacer?',
    ar: 'ماذا تود أن تفعل؟',
  },
  'Posez une question ou demandez une action. Par exemple :': {
    en: 'Ask a question or request an action. For example:',
    es: 'Haga una pregunta o solicite una acción. Por ejemplo:',
    ar: 'اطرح سؤالًا أو اطلب إجراءً. على سبيل المثال:',
  },
  'Impute ce courrier à la DAF sous 3 jours': {
    en: 'Assign this mail to the DAF within 3 days',
    es: 'Asigne este correo a la DAF en un plazo de 3 días',
    ar: 'أسند هذا البريد إلى DAF خلال 3 أيام',
  },
  'Relance le service concerné pour ce courrier en retard': {
    en: 'Send a reminder to the relevant department about this overdue mail',
    es: 'Envíe un recordatorio al servicio correspondiente por este correo retrasado',
    ar: 'أرسل تذكيرًا إلى الإدارة المعنية بشأن هذا البريد المتأخر',
  },
  'Prépare un brouillon de réponse à ce courrier': {
    en: 'Prepare a draft reply to this mail',
    es: 'Prepare un borrador de respuesta a este correo',
    ar: 'أعدّ مسودة رد على هذا البريد',
  },
  'Envoi…': { en: 'Sending…', es: 'Enviando…', ar: 'جارٍ الإرسال…' },
  'L’assistant réfléchit…': { en: 'The assistant is thinking…', es: 'El asistente está pensando…', ar: 'المساعد يفكّر…' },

  // --- Zone de saisie --------------------------------------------------------------------------
  'Votre message à l’assistant': {
    en: 'Your message to the assistant',
    es: 'Su mensaje al asistente',
    ar: 'رسالتك إلى المساعد',
  },
  'Entrée pour envoyer, Maj+Entrée pour un saut de ligne': {
    en: 'Enter to send, Shift+Enter for a new line',
    es: 'Intro para enviar, Mayús+Intro para un salto de línea',
    ar: 'اضغط Enter للإرسال وShift+Enter لسطر جديد',
  },
  'Message trop long': { en: 'Message too long', es: 'Mensaje demasiado largo', ar: 'الرسالة طويلة جدًا' },
  'Arrêter l’attente': { en: 'Stop waiting', es: 'Dejar de esperar', ar: 'إيقاف الانتظار' },
  'Envoyer': { en: 'Send', es: 'Enviar', ar: 'إرسال' },

  // --- Erreurs et bandeau ----------------------------------------------------------------------
  'Réessayez dans {secondes} s.': {
    en: 'Try again in {secondes} s.',
    es: 'Inténtelo de nuevo en {secondes} s.',
    ar: 'أعد المحاولة بعد {secondes} ث.',
  },
  'Une erreur est survenue. Réessayez plus tard.': {
    en: 'An error occurred. Try again later.',
    es: 'Se ha producido un error. Inténtelo de nuevo más tarde.',
    ar: 'حدث خطأ. أعد المحاولة لاحقًا.',
  },
  'Accès refusé. Reconnectez-vous ou contactez votre administrateur.': {
    en: 'Access denied. Sign in again or contact your administrator.',
    es: 'Acceso denegado. Vuelva a iniciar sesión o póngase en contacto con su administrador.',
    ar: 'تم رفض الوصول. سجّل الدخول من جديد أو تواصل مع المسؤول.',
  },
  'La demande n’a pas pu être envoyée correctement. Rechargez la page et réessayez.': {
    en: 'The request could not be sent correctly. Reload the page and try again.',
    es: 'No se pudo enviar la solicitud correctamente. Recargue la página e inténtelo de nuevo.',
    ar: 'تعذّر إرسال الطلب بشكل صحيح. أعد تحميل الصفحة ثم أعد المحاولة.',
  },
  'La proposition a changé. Relisez-la, puis confirmez à nouveau si elle vous convient.': {
    en: 'The proposal has changed. Review it, then confirm again if it suits you.',
    es: 'La propuesta ha cambiado. Revísela y vuelva a confirmar si le conviene.',
    ar: 'تغيّر الاقتراح. راجعه ثم أكّده من جديد إذا كان مناسبًا لك.',
  },
  'Cette proposition n’est plus en attente : voici son état actuel.': {
    en: 'This proposal is no longer pending: here is its current state.',
    es: 'Esta propuesta ya no está pendiente: este es su estado actual.',
    ar: 'لم يعد هذا الاقتراح قيد الانتظار: هذه هي حالته الحالية.',
  },
  'Impossible de relire la proposition. Rechargez-la avant de continuer.': {
    en: 'Unable to re-read the proposal. Reload it before continuing.',
    es: 'No se pudo volver a leer la propuesta. Recárguela antes de continuar.',
    ar: 'تعذّرت إعادة قراءة الاقتراح. أعد تحميله قبل المتابعة.',
  },

  // --- Carte de confirmation -------------------------------------------------------------------
  // Clés partagées avec d'autres zones (copiées à l'identique de leur traduction : lot 5, connecteurs/espaces/gouvernance).
  'Proposée': { en: 'Proposed', es: 'Propuesta', ar: 'مقترح' },
  'Message': { en: 'Message', es: 'Mensaje', ar: 'الرسالة' },
  'Espace': { en: 'Space', es: 'Espacio', ar: 'المساحة' },
  'Taille': { en: 'Size', es: 'Tamaño', ar: 'الحجم' },
  'Action proposée': { en: 'Proposed action', es: 'Acción propuesta', ar: 'الإجراء المقترح' },
  'Confirmée': { en: 'Confirmed', es: 'Confirmada', ar: 'مؤكَّدة' },
  'Appliquée': { en: 'Applied', es: 'Aplicada', ar: 'مطبَّقة' },
  'Refusée': { en: 'Rejected', es: 'Rechazada', ar: 'مرفوضة' },
  'Refuser': { en: 'Reject', es: 'Rechazar', ar: 'رفض' },
  'Application en cours.': { en: 'Applying.', es: 'Aplicando.', ar: 'جارٍ التطبيق.' },
  'Application en cours…': { en: 'Applying…', es: 'Aplicando…', ar: 'جارٍ التطبيق…' },
  'Proposition appliquée.': { en: 'Proposal applied.', es: 'Propuesta aplicada.', ar: 'تم تطبيق الاقتراح.' },
  'Proposition refusée.': { en: 'Proposal rejected.', es: 'Propuesta rechazada.', ar: 'تم رفض الاقتراح.' },
  'Proposition expirée.': { en: 'Proposal expired.', es: 'Propuesta caducada.', ar: 'انتهت صلاحية الاقتراح.' },
  'Échec de l’application.': { en: 'Failed to apply.', es: 'Error al aplicar.', ar: 'فشل التطبيق.' },
  'Cette proposition n’a aucun effet tant que vous ne l’avez pas confirmée.': {
    en: 'This proposal has no effect until you confirm it.',
    es: 'Esta propuesta no tiene ningún efecto hasta que usted la confirme.',
    ar: 'لا يكون لهذا الاقتراح أي أثر ما لم تؤكده.',
  },
  'Valable jusqu’à {heure}': { en: 'Valid until {heure}', es: 'Válido hasta las {heure}', ar: 'صالح حتى {heure}' },
  'Refusée — aucune action n’a été appliquée.': {
    en: 'Rejected — no action was applied.',
    es: 'Rechazada: no se aplicó ninguna acción.',
    ar: 'مرفوضة — لم يتم تطبيق أي إجراء.',
  },
  'Expirée — reformulez votre demande.': {
    en: 'Expired — rephrase your request.',
    es: 'Caducada: reformule su solicitud.',
    ar: 'منتهية الصلاحية — أعد صياغة طلبك.',
  },
  'Reformulez votre demande pour obtenir une nouvelle proposition.': {
    en: 'Rephrase your request to get a new proposal.',
    es: 'Reformule su solicitud para obtener una nueva propuesta.',
    ar: 'أعد صياغة طلبك للحصول على اقتراح جديد.',
  },
  'Recharger la proposition': { en: 'Reload the proposal', es: 'Recargar la propuesta', ar: 'إعادة تحميل الاقتراح' },
  'Vous n’avez pas les droits nécessaires pour appliquer cette action.': {
    en: 'You do not have the rights required to apply this action.',
    es: 'No tiene los derechos necesarios para aplicar esta acción.',
    ar: 'ليست لديك الصلاحيات اللازمة لتطبيق هذا الإجراء.',
  },
  'L’application n’a pas pu appliquer cette action. Aucune nouvelle tentative automatique ne sera faite.': {
    en: 'The application could not apply this action. No automatic retry will be made.',
    es: 'La aplicación no pudo aplicar esta acción. No se hará ningún reintento automático.',
    ar: 'تعذّر على التطبيق تنفيذ هذا الإجراء. لن تتم أي إعادة محاولة تلقائية.',
  },

  // --- Description des actions (logique de la carte) -------------------------------------------
  'Imputation de courrier': { en: 'Mail assignment', es: 'Asignación de correo', ar: 'إسناد البريد' },
  'Relance': { en: 'Reminder', es: 'Recordatorio', ar: 'تذكير' },
  'Brouillon de réponse': { en: 'Draft reply', es: 'Borrador de respuesta', ar: 'مسودة رد' },
  'Action non reconnue': { en: 'Unrecognized action', es: 'Acción no reconocida', ar: 'إجراء غير معروف' },
  'Cette action ne peut pas être détaillée ; refusez-la si vous avez un doute.': {
    en: 'This action cannot be detailed; reject it if you are in doubt.',
    es: 'No es posible detallar esta acción; rechácela si tiene dudas.',
    ar: 'يتعذّر عرض تفاصيل هذا الإجراء؛ ارفضه إذا كانت لديك أي شكوك.',
  },
  'Groupe d’utilisateurs': { en: 'User group', es: 'Grupo de usuarios', ar: 'مجموعة المستخدمين' },
  'Type d’imputation': { en: 'Assignment type', es: 'Tipo de asignación', ar: 'نوع الإسناد' },
  'Délai': { en: 'Time limit', es: 'Plazo', ar: 'المهلة' },
  'Non précisé': { en: 'Not specified', es: 'No especificado', ar: 'غير محدد' },
  '{count} jours': {
    en: { one: '{count} day', other: '{count} days' },
    es: { one: '{count} día', other: '{count} días' },
    ar: {
      zero: '{count} يوم',
      one: 'يوم واحد',
      two: 'يومان',
      few: '{count} أيام',
      many: '{count} يومًا',
      other: '{count} يوم',
    },
  },
  'Instructions': { en: 'Instructions', es: 'Instrucciones', ar: 'التعليمات' },
  'Destinataire {numero}': { en: 'Recipient {numero}', es: 'Destinatario {numero}', ar: 'المستلم {numero}' },
  'Imputation visée': { en: 'Targeted assignment', es: 'Asignación afectada', ar: 'الإسناد المعني' },
  'Destinataire (groupe)': { en: 'Recipient (group)', es: 'Destinatario (grupo)', ar: 'المستلم (مجموعة)' },
  'Escalade vers (groupe)': { en: 'Escalate to (group)', es: 'Escalar a (grupo)', ar: 'التصعيد إلى (مجموعة)' },
  'Notification interne : aucun e-mail n’est envoyé.': {
    en: 'Internal notification: no email is sent.',
    es: 'Notificación interna: no se envía ningún correo electrónico.',
    ar: 'إشعار داخلي: لا يتم إرسال أي بريد إلكتروني.',
  },
  'Intitulé': { en: 'Title', es: 'Título', ar: 'العنوان' },
  'Contenu du brouillon': { en: 'Draft content', es: 'Contenido del borrador', ar: 'محتوى المسودة' },
  '({count} caractères)': {
    en: { one: '({count} character)', other: '({count} characters)' },
    es: { one: '({count} carácter)', other: '({count} caracteres)' },
    ar: {
      zero: '({count} حرف)',
      one: '(حرف واحد)',
      two: '(حرفان)',
      few: '({count} أحرف)',
      many: '({count} حرفًا)',
      other: '({count} حرف)',
    },
  },
  'Un document brouillon sera créé.': {
    en: 'A draft document will be created.',
    es: 'Se creará un documento borrador.',
    ar: 'سيتم إنشاء وثيقة مسودة.',
  },
  'Cette action écrit dans l’application et ne peut pas être annulée automatiquement.': {
    en: 'This action writes to the application and cannot be undone automatically.',
    es: 'Esta acción escribe en la aplicación y no se puede deshacer automáticamente.',
    ar: 'يُجري هذا الإجراء تعديلات في التطبيق ولا يمكن التراجع عنه تلقائيًا.',
  },
  'Plusieurs actions seront appliquées en une seule confirmation ({nombre}).': {
    en: 'Several actions will be applied with a single confirmation ({nombre}).',
    es: 'Se aplicarán varias acciones con una sola confirmación ({nombre}).',
    ar: 'سيتم تطبيق عدة إجراءات بتأكيد واحد ({nombre}).',
  },
  'Cette proposition expire dans moins d’une minute.': {
    en: 'This proposal expires in less than a minute.',
    es: 'Esta propuesta caduca en menos de un minuto.',
    ar: 'تنتهي صلاحية هذا الاقتراح خلال أقل من دقيقة.',
  },
  'Imputations créées': { en: 'Assignments created', es: 'Asignaciones creadas', ar: 'الإسنادات المنشأة' },
  'Notifications créées': { en: 'Notifications created', es: 'Notificaciones creadas', ar: 'الإشعارات المنشأة' },
  'n° {id}': { en: 'no. {id}', es: 'n.º {id}', ar: 'رقم {id}' },

  // --- Compte à rebours ------------------------------------------------------------------------
  '{secondes} s': { en: '{secondes} s', es: '{secondes} s', ar: '{secondes} ث' },
  '{minutes} min': { en: '{minutes} min', es: '{minutes} min', ar: '{minutes} د' },
  '{minutes} min {secondes} s': {
    en: '{minutes} min {secondes} s',
    es: '{minutes} min {secondes} s',
    ar: '{minutes} د {secondes} ث',
  },
} satisfies Messages;

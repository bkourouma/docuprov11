import type { Messages } from '../types';

/**
 * Zone « assistant » : messages d'erreur d'une réponse HTTP de /assistant/** (statiques, traduits par le filtre
 * d'exceptions de l'assistant). Voir ../README.md (clé = texte français exact, apostrophes comprises).
 *
 * Les textes persistés ou relus par le code (réponses stockées, résumés d'action liés à un hash, messages d'échec
 * d'effet enregistrés dans la proposition) et les prompts ne sont volontairement PAS traduits.
 */
export default {
  'Requête invalide.': {
    en: 'Invalid request.',
    es: 'Solicitud no válida.',
    ar: 'طلب غير صالح.',
  },
  'Échange introuvable.': {
    en: 'Conversation not found.',
    es: 'Conversación no encontrada.',
    ar: 'المحادثة غير موجودة.',
  },
  'Proposition introuvable.': {
    en: 'Proposal not found.',
    es: 'Propuesta no encontrada.',
    ar: 'الاقتراح غير موجود.',
  },
  'Trop de messages en peu de temps : patientez quelques instants.': {
    en: 'Too many messages in a short time: please wait a few moments.',
    es: 'Demasiados mensajes en poco tiempo: espere unos instantes.',
    ar: 'رسائل كثيرة جدًا في وقت قصير: يُرجى الانتظار لحظات.',
  },
  'Trop de confirmations en peu de temps : réessayez dans une minute.': {
    en: 'Too many confirmations in a short time: try again in a minute.',
    es: 'Demasiadas confirmaciones en poco tiempo: inténtelo de nuevo dentro de un minuto.',
    ar: 'تأكيدات كثيرة جدًا في وقت قصير: أعد المحاولة بعد دقيقة.',
  },
  'L’assistant n’a pas pu répondre : réessayez dans un instant.': {
    en: 'The assistant could not reply: try again in a moment.',
    es: 'El asistente no pudo responder: inténtelo de nuevo en un instante.',
    ar: 'تعذّر على المساعد الرد: أعد المحاولة بعد قليل.',
  },
  'L’assistant n’a pas pu préparer la proposition : réessayez dans un instant.': {
    en: 'The assistant could not prepare the proposal: try again in a moment.',
    es: 'El asistente no pudo preparar la propuesta: inténtelo de nuevo en un instante.',
    ar: 'تعذّر على المساعد إعداد الاقتراح: أعد المحاولة بعد قليل.',
  },
  'L’assistant n’a pas pu enregistrer la proposition : réessayez dans un instant.': {
    en: 'The assistant could not save the proposal: try again in a moment.',
    es: 'El asistente no pudo guardar la propuesta: inténtelo de nuevo en un instante.',
    ar: 'تعذّر على المساعد حفظ الاقتراح: أعد المحاولة بعد قليل.',
  },
  'L’échange est en cours de traitement : réessayez dans un instant.': {
    en: 'The conversation is being processed: try again in a moment.',
    es: 'La conversación se está procesando: inténtelo de nuevo en un instante.',
    ar: 'المحادثة قيد المعالجة: أعد المحاولة بعد قليل.',
  },
  'L’assistant est momentanément indisponible.': {
    en: 'The assistant is temporarily unavailable.',
    es: 'El asistente no está disponible momentáneamente.',
    ar: 'المساعد غير متاح مؤقتًا.',
  },
  'L’assistant est indisponible : l’IA est désactivée.': {
    en: 'The assistant is unavailable: AI is disabled.',
    es: 'El asistente no está disponible: la IA está desactivada.',
    ar: 'المساعد غير متاح: الذكاء الاصطناعي معطّل.',
  },
  'L’assistant est indisponible : le masquage des données, obligatoire pour l’IA en nuage, n’est pas assuré. Aucune donnée n’a été envoyée.': {
    en: 'The assistant is unavailable: data masking, required for cloud AI, is not in place. No data was sent.',
    es: 'El asistente no está disponible: el enmascaramiento de datos, obligatorio para la IA en la nube, no está garantizado. No se ha enviado ningún dato.',
    ar: 'المساعد غير متاح: إخفاء البيانات، وهو إلزامي للذكاء الاصطناعي السحابي، غير مضمون. لم تُرسَل أي بيانات.',
  },
  'Votre plafond d’utilisation de l’assistant pour aujourd’hui est atteint.': {
    en: 'You have reached your daily usage limit for the assistant.',
    es: 'Ha alcanzado su límite de uso del asistente para hoy.',
    ar: 'بلغتَ الحد الأقصى لاستخدام المساعد اليوم.',
  },
  'Le budget global de l’assistant est atteint.': {
    en: 'The assistant’s overall budget has been reached.',
    es: 'Se ha alcanzado el presupuesto global del asistente.',
    ar: 'تم بلوغ الميزانية الإجمالية للمساعد.',
  },
  'Identité refusée : accès à l’assistant impossible.': {
    en: 'Identity refused: access to the assistant is not possible.',
    es: 'Identidad rechazada: no es posible acceder al asistente.',
    ar: 'تم رفض الهوية: لا يمكن الوصول إلى المساعد.',
  },
  'Identité refusée : cette proposition a été préparée pour un autre de vos profils.': {
    en: 'Identity refused: this proposal was prepared for another of your profiles.',
    es: 'Identidad rechazada: esta propuesta se preparó para otro de sus perfiles.',
    ar: 'تم رفض الهوية: أُعدّ هذا الاقتراح لملف آخر من ملفاتك.',
  },
  "Cette proposition n'est plus en attente de confirmation.": {
    en: 'This proposal is no longer awaiting confirmation.',
    es: 'Esta propuesta ya no está pendiente de confirmación.',
    ar: 'لم يعد هذا الاقتراح بانتظار التأكيد.',
  },
  'Cette proposition a expiré : reformulez la demande.': {
    en: 'This proposal has expired: rephrase your request.',
    es: 'Esta propuesta ha caducado: reformule la solicitud.',
    ar: 'انتهت صلاحية هذا الاقتراح: أعد صياغة الطلب.',
  },
  'Le contenu de la proposition a changé depuis son affichage : relisez-la puis confirmez à nouveau.': {
    en: 'The proposal content has changed since it was displayed: review it, then confirm again.',
    es: 'El contenido de la propuesta ha cambiado desde que se mostró: revísela y vuelva a confirmar.',
    ar: 'تغيّر محتوى الاقتراح منذ عرضه: راجعه ثم أكّده من جديد.',
  },
  "Le contenu de la proposition n'est plus valide : relisez-la, puis refusez-la ou reformulez la demande.": {
    en: 'The proposal content is no longer valid: review it, then reject it or rephrase your request.',
    es: 'El contenido de la propuesta ya no es válido: revísela y luego rechácela o reformule la solicitud.',
    ar: 'لم يعد محتوى الاقتراح صالحًا: راجعه ثم ارفضه أو أعد صياغة الطلب.',
  },
  "Cette proposition vient d'être traitée par une autre confirmation : relisez-la pour voir son état.": {
    en: 'This proposal has just been handled by another confirmation: review it to see its state.',
    es: 'Esta propuesta acaba de ser tratada por otra confirmación: revísela para ver su estado.',
    ar: 'عولج هذا الاقتراح للتو بتأكيد آخر: راجعه لمعرفة حالته.',
  },
  "Cette proposition vient d'être modifiée par une autre opération : relisez-la pour voir son état.": {
    en: 'This proposal has just been modified by another operation: review it to see its state.',
    es: 'Esta propuesta acaba de ser modificada por otra operación: revísela para ver su estado.',
    ar: 'عُدّل هذا الاقتراح للتو بعملية أخرى: راجعه لمعرفة حالته.',
  },
  "L'action n'a pas pu être appliquée (erreur technique) : rien n'a été enregistré.": {
    en: 'The action could not be applied (technical error): nothing was saved.',
    es: 'No se pudo aplicar la acción (error técnico): no se guardó nada.',
    ar: 'تعذّر تطبيق الإجراء (خطأ تقني): لم يُحفظ أي شيء.',
  },
  "Résultat incertain : la connexion s'est interrompue pendant la validation. Vérifiez l'état de la proposition avant toute nouvelle demande.": {
    en: 'Uncertain result: the connection was interrupted during validation. Check the state of the proposal before making any new request.',
    es: 'Resultado incierto: la conexión se interrumpió durante la validación. Compruebe el estado de la propuesta antes de realizar una nueva solicitud.',
    ar: 'نتيجة غير مؤكدة: انقطع الاتصال أثناء التحقق. تحقّق من حالة الاقتراح قبل تقديم أي طلب جديد.',
  },
  "L'état de la proposition a changé pendant l'exécution (traitement concurrent) : rien n'a été enregistré.": {
    en: 'The proposal state changed during execution (concurrent processing): nothing was saved.',
    es: 'El estado de la propuesta cambió durante la ejecución (tratamiento simultáneo): no se guardó nada.',
    ar: 'تغيّرت حالة الاقتراح أثناء التنفيذ (معالجة متزامنة): لم يُحفظ أي شيء.',
  },
  "Aucune action à appliquer : rien n'a été enregistré.": {
    en: 'No action to apply: nothing was saved.',
    es: 'Ninguna acción que aplicar: no se guardó nada.',
    ar: 'لا يوجد أي إجراء لتطبيقه: لم يُحفظ أي شيء.',
  },
  "Action non autorisée pour l'assistant : aucune action n'a été appliquée.": {
    en: 'Action not allowed for the assistant: no action was applied.',
    es: 'Acción no permitida para el asistente: no se aplicó ninguna acción.',
    ar: 'إجراء غير مسموح به للمساعد: لم يُطبَّق أي إجراء.',
  },
  'Le service d’IA est momentanément indisponible. Réessayez plus tard.': {
    en: 'The AI service is temporarily unavailable. Please try again later.',
    es: 'El servicio de IA no está disponible temporalmente. Inténtelo de nuevo más tarde.',
    ar: 'خدمة الذكاء الاصطناعي غير متاحة مؤقتًا. يُرجى المحاولة لاحقًا.',
  },
  'Trop de requêtes : limite de {limit} par minute atteinte. Réessayez dans {seconds} s.': {
    en: 'Too many requests: limit of {limit} per minute reached. Try again in {seconds} s.',
    es: 'Demasiadas solicitudes: se alcanzó el límite de {limit} por minuto. Inténtelo de nuevo en {seconds} s.',
    ar: 'طلبات كثيرة جدًا: تم بلوغ الحد المسموح به في الدقيقة وهو {limit}. أعد المحاولة بعد {seconds} ثانية.',
  },
  'L’IA est désactivée : voici les résultats de la recherche plein texte. La recherche sémantique et les réponses aux questions sont indisponibles.': {
    en: 'AI is disabled: here are the full-text search results. Semantic search and question answering are unavailable.',
    es: 'La IA está desactivada: estos son los resultados de la búsqueda de texto completo. La búsqueda semántica y las respuestas a preguntas no están disponibles.',
    ar: 'الذكاء الاصطناعي معطّل: هذه نتائج البحث في النص الكامل. البحث الدلالي والإجابة عن الأسئلة غير متاحَين.',
  },
  'Je ne sais pas : les documents auxquels vous avez accès ne contiennent pas assez d’éléments pour répondre à cette question.': {
    en: 'I don’t know: the documents you have access to do not contain enough information to answer this question.',
    es: 'No lo sé: los documentos a los que tiene acceso no contienen suficientes elementos para responder a esta pregunta.',
    ar: 'لا أعرف: الوثائق التي يمكنك الاطلاع عليها لا تحتوي على عناصر كافية للإجابة عن هذا السؤال.',
  },
} satisfies Messages;

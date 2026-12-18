import type { Messages } from '../types';

/** Traductions de la zone « recherche-ia » (lot 5, à fusionner dans recherche-ia.ts). */
export default {
  // Titres et formulaire
  'Recherche IA': { en: 'AI search', es: 'Búsqueda con IA', ar: 'بحث بالذكاء الاصطناعي' },
  'Votre question': { en: 'Your question', es: 'Su pregunta', ar: 'سؤالك' },
  'Posez une question sur vos documents, en langage courant': {
    en: 'Ask a question about your documents, in everyday language',
    es: 'Haga una pregunta sobre sus documentos, en lenguaje natural',
    ar: 'اطرح سؤالًا عن وثائقك بلغة عادية',
  },
  'Entrée pour envoyer, Maj+Entrée pour un saut de ligne.': {
    en: 'Press Enter to send, Shift+Enter for a line break.',
    es: 'Intro para enviar, Mayús+Intro para un salto de línea.',
    ar: 'اضغط Enter للإرسال، وShift+Enter لسطر جديد.',
  },
  'Poser la question': { en: 'Ask the question', es: 'Hacer la pregunta', ar: 'اطرح السؤال' },
  'Exemples de questions': { en: 'Example questions', es: 'Ejemplos de preguntas', ar: 'أمثلة على الأسئلة' },
  'Quelles sont les conditions de résiliation du contrat de maintenance ?': {
    en: 'What are the termination conditions of the maintenance contract?',
    es: '¿Cuáles son las condiciones de rescisión del contrato de mantenimiento?',
    ar: 'ما شروط إنهاء عقد الصيانة؟',
  },
  'Quel est le délai de conservation des factures fournisseurs ?': {
    en: 'What is the retention period for supplier invoices?',
    es: '¿Cuál es el plazo de conservación de las facturas de proveedores?',
    ar: 'ما مدة حفظ فواتير الموردين؟',
  },
  'Que dit le dernier procès-verbal sur le budget de l’année ?': {
    en: 'What do the latest minutes say about this year’s budget?',
    es: '¿Qué dice la última acta sobre el presupuesto del año?',
    ar: 'ماذا يقول أحدث محضر عن ميزانية هذه السنة؟',
  },

  // État de chargement et erreurs
  'Recherche en cours…': { en: 'Search in progress…', es: 'Búsqueda en curso…', ar: 'البحث جارٍ…' },
  'Le modèle peut mettre quelques dizaines de secondes à répondre. Vous pouvez annuler à tout moment.': {
    en: 'The model may take a few dozen seconds to respond. You can cancel at any time.',
    es: 'El modelo puede tardar unas decenas de segundos en responder. Puede cancelar en cualquier momento.',
    ar: 'قد يستغرق النموذج بضع عشرات من الثواني للرد. يمكنك الإلغاء في أي وقت.',
  },
  'Réessayer': { en: 'Retry', es: 'Reintentar', ar: 'إعادة المحاولة' },
  'Vous n’avez pas accès à la recherche IA.': {
    en: 'You do not have access to AI search.',
    es: 'Usted no tiene acceso a la búsqueda con IA.',
    ar: 'ليس لديك صلاحية الوصول إلى البحث بالذكاء الاصطناعي.',
  },
  'Trop de demandes en peu de temps. Réessayez dans {seconds} s.': {
    en: 'Too many requests in a short time. Try again in {seconds} s.',
    es: 'Demasiadas solicitudes en poco tiempo. Vuelva a intentarlo en {seconds} s.',
    ar: 'طلبات كثيرة في وقت قصير. أعد المحاولة بعد {seconds} ث.',
  },
  'Trop de demandes en peu de temps. Réessayez dans quelques instants.': {
    en: 'Too many requests in a short time. Try again in a few moments.',
    es: 'Demasiadas solicitudes en poco tiempo. Vuelva a intentarlo en unos instantes.',
    ar: 'طلبات كثيرة في وقت قصير. أعد المحاولة بعد لحظات.',
  },
  'Le service d’IA est momentanément indisponible.': {
    en: 'The AI service is temporarily unavailable.',
    es: 'El servicio de IA no está disponible momentáneamente.',
    ar: 'خدمة الذكاء الاصطناعي غير متاحة مؤقتًا.',
  },
  'Votre question n’a pas pu être traitée. Reformulez-la et réessayez.': {
    en: 'Your question could not be processed. Rephrase it and try again.',
    es: 'No se pudo procesar su pregunta. Reformúlela e inténtelo de nuevo.',
    ar: 'تعذّرت معالجة سؤالك. أعد صياغته وحاول مرة أخرى.',
  },
  'Une erreur est survenue. Réessayez dans un instant.': { en: 'An error occurred. Try again in a moment.', es: 'Se ha producido un error. Inténtelo de nuevo en un momento.', ar: 'حدث خطأ. أعد المحاولة بعد قليل.' },

  // Résultats
  'Documents trouvés': { en: 'Documents found', es: 'Documentos encontrados', ar: 'الوثائق التي تم العثور عليها' },
  'Documents trouvés par recherche plein texte': {
    en: 'Documents found by full-text search',
    es: 'Documentos encontrados mediante búsqueda de texto completo',
    ar: 'الوثائق التي عُثر عليها بالبحث في النص الكامل',
  },
  'Réponse': { en: 'Answer', es: 'Respuesta', ar: 'الإجابة' },
  'Sources citées': { en: 'Cited sources', es: 'Fuentes citadas', ar: 'المصادر المذكورة' },
  'Passages pertinents': { en: 'Relevant passages', es: 'Pasajes relevantes', ar: 'المقاطع ذات الصلة' },
  'Aucun résultat pour cette recherche': {
    en: 'No results for this search',
    es: 'Ningún resultado para esta búsqueda',
    ar: 'لا توجد نتائج لهذا البحث',
  },
  'Chargement des résultats': { en: 'Loading results', es: 'Cargando resultados', ar: 'جارٍ تحميل النتائج' },
  'Aller à la source {n}': { en: 'Go to source {n}', es: 'Ir a la fuente {n}', ar: 'الانتقال إلى المصدر {n}' },
  'Source {marker} : ouvrir {label}': {
    en: 'Source {marker}: open {label}',
    es: 'Fuente {marker}: abrir {label}',
    ar: 'المصدر {marker}: فتح {label}',
  },
  'p. {page}': { en: 'p. {page}', es: 'p. {page}', ar: 'ص {page}' },
  'p. {from} à {to}': { en: 'pp. {from} to {to}', es: 'pp. {from} a {to}', ar: 'ص {from} إلى {to}' },
  'version {n}': { en: 'version {n}', es: 'versión {n}', ar: 'الإصدار {n}' },
  '{score} de pertinence': { en: '{score} relevance', es: '{score} de relevancia', ar: 'الصلة: {score}' },
  'L’IA est désactivée': { en: 'AI is turned off', es: 'La IA está desactivada', ar: 'الذكاء الاصطناعي معطّل' },
  'Les résultats proviennent de la recherche plein texte.': {
    en: 'The results come from full-text search.',
    es: 'Los resultados proceden de la búsqueda de texto completo.',
    ar: 'النتائج مصدرها البحث في النص الكامل.',
  },
  'Aucune réponse fiable trouvée': {
    en: 'No reliable answer found',
    es: 'No se encontró ninguna respuesta fiable',
    ar: 'لم يُعثر على إجابة موثوقة',
  },
  'Je ne sais pas : les documents auxquels vous avez accès ne contiennent pas assez d’éléments pour répondre à cette question.': {
    en: 'I don’t know: the documents you have access to do not contain enough information to answer this question.',
    es: 'No lo sé: los documentos a los que usted tiene acceso no contienen elementos suficientes para responder a esta pregunta.',
    ar: 'لا أعرف: الوثائق التي يمكنك الوصول إليها لا تحتوي على معلومات كافية للإجابة عن هذا السؤال.',
  },
  'Essayez de reformuler votre question avec d’autres mots, ou de la rendre plus précise (nom du document, de la période ou du sujet).': {
    en: 'Try rephrasing your question with other words, or make it more specific (document name, period or subject).',
    es: 'Intente reformular su pregunta con otras palabras, o hacerla más precisa (nombre del documento, del periodo o del tema).',
    ar: 'حاول إعادة صياغة سؤالك بكلمات أخرى، أو اجعله أكثر دقة (اسم الوثيقة أو الفترة أو الموضوع).',
  },
} satisfies Messages;

import type { Messages } from '../types';

/** Zone « ai » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  'IA désactivée': {
    en: 'AI disabled',
    es: 'IA desactivada',
    ar: 'الذكاء الاصطناعي معطّل',
  },
  'Décision IA introuvable': {
    en: 'AI decision not found',
    es: 'Decisión de IA no encontrada',
    ar: 'قرار الذكاء الاصطناعي غير موجود',
  },
  "Cette décision relève du module Gouvernance : utilisez l'écran Gouvernance.": {
    en: 'This decision belongs to the Governance module: use the Governance screen.',
    es: 'Esta decisión corresponde al módulo de Gobernanza: utilice la pantalla de Gobernanza.',
    ar: 'هذا القرار يخص وحدة الحوكمة: استخدم شاشة الحوكمة.',
  },
  'Seule une décision proposée peut être validée ou rejetée.': {
    en: 'Only a proposed decision can be approved or rejected.',
    es: 'Solo una decisión propuesta puede validarse o rechazarse.',
    ar: 'لا يمكن اعتماد أو رفض إلا قرار مقترح.',
  },
  "Cette décision vient d'être traitée par un autre utilisateur.": {
    en: 'This decision has just been processed by another user.',
    es: 'Esta decisión acaba de ser tramitada por otro usuario.',
    ar: 'تمت معالجة هذا القرار للتو من قِبل مستخدم آخر.',
  },
  'Référence de clé invalide (OPENAI_API_KEY ou GED_AI_*)': {
    en: 'Invalid key reference (OPENAI_API_KEY or GED_AI_*)',
    es: 'Referencia de clave no válida (OPENAI_API_KEY o GED_AI_*)',
    ar: 'مرجع المفتاح غير صالح (OPENAI_API_KEY أو GED_AI_*)',
  },
  'Le masquage des données est obligatoire en mode cloud : désactivez-le seulement hors cloud.': {
    en: 'Data masking is mandatory in cloud mode: only turn it off outside the cloud.',
    es: 'El enmascaramiento de datos es obligatorio en modo nube: desactívelo solo fuera de la nube.',
    ar: 'إخفاء البيانات إلزامي في وضع السحابة: عطّله فقط خارج السحابة.',
  },
  "La référence de clé doit être le NOM d'une variable d'environnement (OPENAI_API_KEY ou GED_AI_*), jamais la clé elle-même.":
    {
      en: 'The key reference must be the NAME of an environment variable (OPENAI_API_KEY or GED_AI_*), never the key itself.',
      es: 'La referencia de clave debe ser el NOMBRE de una variable de entorno (OPENAI_API_KEY o GED_AI_*), nunca la propia clave.',
      ar: 'يجب أن يكون مرجع المفتاح اسم متغير بيئة (OPENAI_API_KEY أو GED_AI_*)، وليس المفتاح نفسه أبدًا.',
    },
  'La dimension des embeddings est fixée à {dimension} : la changer demande une migration, pas une configuration.': {
    en: 'The embedding dimension is fixed at {dimension}: changing it requires a migration, not a configuration change.',
    es: 'La dimensión de los embeddings está fijada en {dimension}: cambiarla requiere una migración, no un ajuste de configuración.',
    ar: 'بُعد التضمينات ثابت عند {dimension}: تغييره يتطلب ترحيلًا وليس مجرد تعديل في الإعدادات.',
  },
  "Le seuil d'application automatique doit être entre 0 et 1.": {
    en: 'The automatic application threshold must be between 0 and 1.',
    es: 'El umbral de aplicación automática debe estar entre 0 y 1.',
    ar: 'يجب أن تكون عتبة التطبيق التلقائي بين 0 و1.',
  },
  "Le délai d'expiration doit être compris entre {min} et {max} secondes.": {
    en: 'The timeout must be between {min} and {max} seconds.',
    es: 'El tiempo de espera debe estar entre {min} y {max} segundos.',
    ar: 'يجب أن تكون مهلة الانتظار بين {min} و{max} ثانية.',
  },
  "Le mode local exige l'endpoint du modèle (URL http ou https).": {
    en: 'Local mode requires the model endpoint (http or https URL).',
    es: 'El modo local requiere el endpoint del modelo (URL http o https).',
    ar: 'يتطلب الوضع المحلي عنوان نقطة اتصال النموذج (رابط http أو https).',
  },
  "L'endpoint doit être une URL valide (http ou https).": {
    en: 'The endpoint must be a valid URL (http or https).',
    es: 'El endpoint debe ser una URL válida (http o https).',
    ar: 'يجب أن تكون نقطة الاتصال رابطًا صالحًا (http أو https).',
  },
  "L'endpoint doit être une URL http ou https.": {
    en: 'The endpoint must be an http or https URL.',
    es: 'El endpoint debe ser una URL http o https.',
    ar: 'يجب أن تكون نقطة الاتصال رابط http أو https.',
  },
  "L'endpoint ne doit pas contenir d'identifiants (utilisez une référence de clé).": {
    en: 'The endpoint must not contain credentials (use a key reference).',
    es: 'El endpoint no debe contener credenciales (utilice una referencia de clave).',
    ar: 'يجب ألا تحتوي نقطة الاتصال على بيانات اعتماد (استخدم مرجع مفتاح).',
  },
  "En mode cloud, l'endpoint doit utiliser https.": {
    en: 'In cloud mode, the endpoint must use https.',
    es: 'En modo nube, el endpoint debe usar https.',
    ar: 'في وضع السحابة، يجب أن تستخدم نقطة الاتصال https.',
  },
  // Erreurs de l'IA relayées telles quelles par d'autres modules en réponse 4xx.
  'Envoi cloud refusé : le masquage des données est désactivé.': {
    en: 'Cloud sending refused: data masking is turned off.',
    es: 'Envío a la nube rechazado: el enmascaramiento de datos está desactivado.',
    ar: 'تم رفض الإرسال إلى السحابة: إخفاء البيانات معطّل.',
  },
  'Envoi cloud refusé : une pièce jointe binaire ne peut pas être masquée.': {
    en: 'Cloud sending refused: a binary attachment cannot be masked.',
    es: 'Envío a la nube rechazado: un archivo adjunto binario no se puede enmascarar.',
    ar: 'تم رفض الإرسال إلى السحابة: لا يمكن إخفاء بيانات مرفق ثنائي.',
  },
  'Le fournisseur IA local ne lit pas les PDF : fournissez le texte extrait ou une image.': {
    en: 'The local AI provider cannot read PDFs: provide the extracted text or an image.',
    es: 'El proveedor de IA local no lee PDF: proporcione el texto extraído o una imagen.',
    ar: 'مزوّد الذكاء الاصطناعي المحلي لا يقرأ ملفات PDF: وفّر النص المستخرج أو صورة.',
  },
} satisfies Messages;

import type { Messages } from '../types';

/** Traductions de la zone « workflows » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  'Décrivez le besoin en quelques phrases.': {
    en: 'Describe the need in a few sentences.',
    es: 'Describa la necesidad en unas pocas frases.',
    ar: 'صِف الحاجة في بضع جمل.',
  },
  'La description est trop courte : {min} caractères au moins ({n} saisis).': {
    en: 'The description is too short: at least {min} characters ({n} entered).',
    es: 'La descripción es demasiado corta: se requieren al menos {min} caracteres ({n} introducidos).',
    ar: 'الوصف قصير جدًا: الحد الأدنى للأحرف {min} (المُدخل {n}).',
  },
  'La description est trop longue : {max} caractères au plus ({n} saisis).': {
    en: 'The description is too long: at most {max} characters ({n} entered).',
    es: 'La descripción es demasiado larga: se permiten como máximo {max} caracteres ({n} introducidos).',
    ar: 'الوصف طويل جدًا: الحد الأقصى للأحرف {max} (المُدخل {n}).',
  },
  'Trop de demandes de génération. Réessayez dans {s} s.': {
    en: 'Too many generation requests. Try again in {s} s.',
    es: 'Demasiadas solicitudes de generación. Vuelva a intentarlo en {s} s.',
    ar: 'طلبات التوليد كثيرة جدًا. أعد المحاولة بعد {s} ث.',
  },
  'Trop de demandes de génération. Réessayez dans quelques instants.': {
    en: 'Too many generation requests. Try again in a few moments.',
    es: 'Demasiadas solicitudes de generación. Vuelva a intentarlo en unos instantes.',
    ar: 'طلبات التوليد كثيرة جدًا. أعد المحاولة بعد لحظات.',
  },
  'Le brouillon généré n’est pas utilisable : reformulez le besoin avec plus de détails.': {
    en: 'The generated draft is not usable: rephrase the need with more detail.',
    es: 'El borrador generado no es utilizable: reformule la necesidad con más detalles.',
    ar: 'المسودة المُولَّدة غير صالحة للاستخدام: أعد صياغة الحاجة بمزيد من التفاصيل.',
  },
  '{base} Problèmes relevés : {lines}': {
    en: '{base} Issues found: {lines}',
    es: '{base} Problemas detectados: {lines}',
    ar: '{base} المشكلات المرصودة: {lines}',
  },
  ' ; ': {
    en: ' ; ',
    es: ' ; ',
    ar: ' ؛ ',
  },
  'Votre rôle ne permet pas de créer un workflow à partir d’une description (droit de conception requis).':
    {
      en: 'Your role does not allow creating a workflow from a description (design permission required).',
      es: 'Su rol no permite crear un flujo de trabajo a partir de una descripción (se requiere el permiso de diseño).',
      ar: 'لا يسمح دورك بإنشاء سير عمل انطلاقًا من وصف (يلزم إذن التصميم).',
    },
  'Étape « {name} » : renseigner le responsable (« {hint} » lu dans la description).': {
    en: 'Step “{name}”: set the person in charge (“{hint}” read from the description).',
    es: 'Paso «{name}»: indicar el responsable («{hint}» leído en la descripción).',
    ar: 'الخطوة «{name}»: تحديد المسؤول («{hint}» وردت في الوصف).',
  },
  'Étape « {name} » : renseigner le responsable.': {
    en: 'Step “{name}”: set the person in charge.',
    es: 'Paso «{name}»: indicar el responsable.',
    ar: 'الخطوة «{name}»: تحديد المسؤول.',
  },
  'Déclencheur suggéré : {label} — à créer dans le panneau Déclencheurs ; rien n’a été créé.': {
    en: 'Suggested trigger: {label} — to be created in the Triggers panel; nothing has been created.',
    es: 'Disparador sugerido: {label}; debe crearse en el panel Disparadores, aún no se ha creado nada.',
    ar: 'المشغّل المقترح: {label} — يُنشأ في لوحة المشغّلات؛ لم يتم إنشاء أي شيء.',
  },
  'Rien d’autre à relire signalé': {
    en: 'Nothing else flagged for review',
    es: 'No hay nada más señalado para revisar',
    ar: 'لا شيء آخر مُشار إليه للمراجعة',
  },
  'Ce workflow est archivé.': {
    en: 'This workflow is archived.',
    es: 'Este flujo de trabajo está archivado.',
    ar: 'سير العمل هذا مؤرشف.',
  },
  'Seul un brouillon peut être publié.': {
    en: 'Only a draft can be published.',
    es: 'Solo se puede publicar un borrador.',
    ar: 'لا يمكن نشر سوى المسودة.',
  },
  'Le nom du workflow est obligatoire.': {
    en: 'The workflow name is required.',
    es: 'El nombre del flujo de trabajo es obligatorio.',
    ar: 'اسم سير العمل مطلوب.',
  },
  'Enregistrez le brouillon avant de publier.': {
    en: 'Save the draft before publishing.',
    es: 'Guarde el borrador antes de publicar.',
    ar: 'احفظ المسودة قبل النشر.',
  },
  'Corrigez les problèmes signalés avant de publier.': {
    en: 'Fix the reported issues before publishing.',
    es: 'Corrija los problemas señalados antes de publicar.',
    ar: 'صحّح المشكلات المُبلَّغ عنها قبل النشر.',
  },
  '{title} : {explain}': {
    en: '{title}: {explain}',
    es: '{title}: {explain}',
    ar: '{title}: {explain}',
  },
  'Enregistrement impossible, complétez d’abord : {list}': {
    en: 'Cannot save, complete this first: {list}',
    es: 'No se puede guardar; complete primero: {list}',
    ar: 'تعذّر الحفظ، أكمل أولًا: {list}',
  },
  'Enregistrement impossible, complétez d’abord : {list} (et {n} autre)': {
    en: 'Cannot save, complete this first: {list} (and {n} more)',
    es: 'No se puede guardar; complete primero: {list} (y {n} más)',
    ar: 'تعذّر الحفظ، أكمل أولًا: {list} (و{n} آخر)',
  },
  'Enregistrement impossible, complétez d’abord : {list} (et {n} autres)': {
    en: 'Cannot save, complete this first: {list} (and {n} more)',
    es: 'No se puede guardar; complete primero: {list} (y {n} más)',
    ar: 'تعذّر الحفظ، أكمل أولًا: {list} (و{n} أخرى)',
  },
  'cette étape': {
    en: 'this step',
    es: 'este paso',
    ar: 'هذه الخطوة',
  },
  'est obligatoire': {
    en: 'is required',
    es: 'debe completarse',
    ar: 'مطلوب',
  },
  'ne peut pas être vide': {
    en: 'cannot be empty',
    es: 'no puede dejarse vacío',
    ar: 'لا يمكن أن يكون فارغًا',
  },
  'doit contenir au moins {n} caractères': {
    en: 'must contain at least {n} characters',
    es: 'debe contener al menos {n} caracteres',
    ar: 'يجب أن يحتوي على {n} من الأحرف على الأقل',
  },
  'ne peut pas dépasser {n} caractères': {
    en: 'cannot exceed {n} characters',
    es: 'no puede superar los {n} caracteres',
    ar: 'لا يمكن أن يتجاوز {n} من الأحرف',
  },
  'doit contenir au moins {n} élément': {
    en: 'must contain at least {n} item',
    es: 'debe contener al menos {n} elemento',
    ar: 'يجب أن يحتوي على {n} عنصر على الأقل',
  },
  'doit contenir au moins {n} éléments': {
    en: 'must contain at least {n} items',
    es: 'debe contener al menos {n} elementos',
    ar: 'يجب أن يحتوي على {n} من العناصر على الأقل',
  },
  'ne peut pas contenir plus de {n} éléments': {
    en: 'cannot contain more than {n} items',
    es: 'no puede contener más de {n} elementos',
    ar: 'لا يمكن أن يحتوي على أكثر من {n} من العناصر',
  },
  'doit être un nombre entier': {
    en: 'must be a whole number',
    es: 'debe ser un número entero',
    ar: 'يجب أن يكون عددًا صحيحًا',
  },
  'doit être un nombre': {
    en: 'must be a number',
    es: 'debe ser un número',
    ar: 'يجب أن يكون رقمًا',
  },
  'doit être un texte': {
    en: 'must be text',
    es: 'debe ser un texto',
    ar: 'يجب أن يكون نصًا',
  },
  'doit être « oui » ou « non »': {
    en: 'must be “yes” or “no”',
    es: 'debe ser «sí» o «no»',
    ar: 'يجب أن يكون «نعم» أو «لا»',
  },
  'doit être une liste': {
    en: 'must be a list',
    es: 'debe ser una lista',
    ar: 'يجب أن يكون قائمة',
  },
  'est mal renseigné': {
    en: 'is not filled in correctly',
    es: 'debe revisarse',
    ar: 'غير مُعبَّأ بشكل صحيح',
  },
  'doit être strictement positif': {
    en: 'must be strictly positive',
    es: 'debe ser estrictamente positivo',
    ar: 'يجب أن يكون موجبًا تمامًا',
  },
  'ne peut pas dépasser {n}': {
    en: 'cannot exceed {n}',
    es: 'no puede superar {n}',
    ar: 'لا يمكن أن يتجاوز {n}',
  },
  'doit être au moins égal à {n}': {
    en: 'must be at least {n}',
    es: 'debe ser como mínimo {n}',
    ar: 'يجب ألا يقل عن {n}',
  },
  'a une valeur non reconnue': {
    en: 'has an unrecognised value',
    es: 'tiene un valor no reconocido',
    ar: 'قيمته غير معروفة',
  },
  'contient un élément inconnu': {
    en: 'contains an unknown element',
    es: 'contiene un elemento desconocido',
    ar: 'يحتوي على عنصر غير معروف',
  },
  'est invalide ({text})': {
    en: 'is invalid ({text})',
    es: 'tiene un valor no válido ({text})',
    ar: 'غير صالح ({text})',
  },
  'est invalide': {
    en: 'is invalid',
    es: 'tiene un valor no válido',
    ar: 'غير صالح',
  },
  'Le contenu du workflow est incomplet ou mal formé.': {
    en: 'The workflow content is incomplete or malformed.',
    es: 'El contenido del flujo de trabajo está incompleto o mal formado.',
    ar: 'محتوى سير العمل غير مكتمل أو غير سليم التكوين.',
  },
  "L'étape de départ {rule}.": {
    en: 'The start step {rule}.',
    es: 'El paso inicial {rule}.',
    ar: 'خطوة البداية: {rule}.',
  },
  'La version du format {rule}.': {
    en: 'The format version {rule}.',
    es: 'La versión del formato {rule}.',
    ar: 'إصدار التنسيق: {rule}.',
  },
  'La liste des étapes ne peut pas dépasser 200 étapes.': {
    en: 'The list of steps cannot exceed 200 steps.',
    es: 'La lista de pasos no puede superar los 200 pasos.',
    ar: 'لا يمكن أن تتجاوز قائمة الخطوات 200 خطوة.',
  },
  'La liste des étapes doit contenir au moins une étape.': {
    en: 'The list of steps must contain at least one step.',
    es: 'La lista de pasos debe contener al menos un paso.',
    ar: 'يجب أن تحتوي قائمة الخطوات على خطوة واحدة على الأقل.',
  },
  'Une information du workflow {rule}.': {
    en: 'A piece of workflow information {rule}.',
    es: 'Un dato del flujo de trabajo {rule}.',
    ar: 'معلومة في سير العمل: {rule}.',
  },
  "L'étape « {name} »": {
    en: 'Step “{name}”',
    es: 'El paso «{name}»',
    ar: 'الخطوة «{name}»',
  },
  "L'étape n° {n}": {
    en: 'Step no. {n}',
    es: 'El paso n.º {n}',
    ar: 'الخطوة رقم {n}',
  },
  '{where} est mal renseignée.': {
    en: '{where} is not filled in correctly.',
    es: '{where} debe revisarse.',
    ar: '{where}: غير مُعبَّأة بشكل صحيح.',
  },
  '{where}, transition n° {n}': {
    en: '{where}, transition no. {n}',
    es: '{where}, transición n.º {n}',
    ar: '{where}، الانتقال رقم {n}',
  },
  '{prefix} : elle est mal renseignée.': {
    en: '{prefix}: it is not filled in correctly.',
    es: '{prefix}: debe revisarse.',
    ar: '{prefix}: غير مُعبَّأ بشكل صحيح.',
  },
  '{prefix} : {field} {rule}.': {
    en: '{prefix}: {field} {rule}.',
    es: '{prefix}: {field} {rule}.',
    ar: '{prefix}: {field} ({rule}).',
  },
  "(configuration de l'agent)": {
    en: '(agent configuration)',
    es: '(configuración del agente)',
    ar: '(إعدادات الوكيل)',
  },
  '(affectation)': {
    en: '(assignment)',
    es: '(asignación)',
    ar: '(الإسناد)',
  },
  '{where} : {field}{context} {rule}.': {
    en: '{where}: {field}{context} {rule}.',
    es: '{where}: {field}{context} {rule}.',
    ar: '{where}: {field}{context} ({rule}).',
  },
  'Information manquante ou incorrecte': {
    en: 'Missing or incorrect information',
    es: 'Información faltante o incorrecta',
    ar: 'معلومات ناقصة أو غير صحيحة',
  },
  'Corrigez le champ indiqué dans le panneau de l’étape concernée, puis relancez la vérification.':
    {
      en: 'Fix the indicated field in the panel of the relevant step, then run the check again.',
      es: 'Corrija el campo indicado en el panel del paso afectado y vuelva a ejecutar la verificación.',
      ar: 'صحّح الحقل المشار إليه في لوحة الخطوة المعنية، ثم أعد تشغيل التحقق.',
    },
  'Deux étapes portent le même identifiant': {
    en: 'Two steps share the same identifier',
    es: 'Dos pasos tienen el mismo identificador',
    ar: 'خطوتان لهما المعرّف نفسه',
  },
  "L'étape {ref} partage son identifiant interne avec une autre étape : le moteur ne saurait pas les distinguer.":
    {
      en: 'Step {ref} shares its internal identifier with another step: the engine would not be able to tell them apart.',
      es: 'El paso {ref} comparte su identificador interno con otro paso: el motor no podría distinguirlos.',
      ar: 'تشترك الخطوة {ref} في معرّفها الداخلي مع خطوة أخرى: لن يتمكن المحرك من التمييز بينهما.',
    },
  "Ouvrez l'étape et donnez-lui un identifiant unique (par exemple en ajoutant un numéro à la fin).":
    {
      en: 'Open the step and give it a unique identifier (for example by adding a number at the end).',
      es: 'Abra el paso y asígnele un identificador único (por ejemplo, añadiendo un número al final).',
      ar: 'افتح الخطوة وامنحها معرّفًا فريدًا (مثلًا بإضافة رقم في النهاية).',
    },
  "L'étape de départ est introuvable": {
    en: 'The start step cannot be found',
    es: 'No se encuentra el paso inicial',
    ar: 'خطوة البداية غير موجودة',
  },
  "Le workflow doit commencer par une étape, mais celle qui est désignée comme départ n'existe plus (elle a sans doute été supprimée ou renommée).":
    {
      en: 'The workflow must begin with a step, but the one designated as the start no longer exists (it was probably deleted or renamed).',
      es: 'El flujo de trabajo debe comenzar por un paso, pero el designado como inicio ya no existe (probablemente se eliminó o se cambió de nombre).',
      ar: 'يجب أن يبدأ سير العمل بخطوة، لكن الخطوة المحددة كبداية لم تعد موجودة (ربما حُذفت أو أُعيدت تسميتها).',
    },
  'Choisissez une étape existante et utilisez « Définir comme étape de départ ».': {
    en: 'Choose an existing step and use “Set as start step”.',
    es: 'Elija un paso existente y use «Definir como paso inicial».',
    ar: 'اختر خطوة موجودة واستخدم «تعيين كخطوة بداية».',
  },
  'une étape': {
    en: 'a step',
    es: 'un paso',
    ar: 'خطوة',
  },
  'Une transition mène nulle part': {
    en: 'A transition leads nowhere',
    es: 'Una transición no lleva a ningún sitio',
    ar: 'انتقال لا يؤدي إلى أي مكان',
  },
  "Une transition de l'étape {ref} pointe vers {target} qui n'existe pas.": {
    en: 'A transition from step {ref} points to {target}, which does not exist.',
    es: 'Una transición del paso {ref} apunta a {target}, que no existe.',
    ar: 'يشير انتقال في الخطوة {ref} إلى {target} وهو غير موجود.',
  },
  'Supprimez cette transition ou redirigez-la vers une étape existante.': {
    en: 'Delete this transition or redirect it to an existing step.',
    es: 'Elimine esta transición o rediríjala a un paso existente.',
    ar: 'احذف هذا الانتقال أو وجّهه إلى خطوة موجودة.',
  },
  'Une étape renvoie vers elle-même': {
    en: 'A step points back to itself',
    es: 'Un paso remite a sí mismo',
    ar: 'خطوة تنتقل إلى نفسها',
  },
  "L'étape {ref} est suivie directement par elle-même : elle ne se terminerait jamais.": {
    en: 'Step {ref} is directly followed by itself: it would never end.',
    es: 'El paso {ref} es seguido directamente por sí mismo: nunca terminaría.',
    ar: 'الخطوة {ref} تليها هي نفسها مباشرةً: لن تنتهي أبدًا.',
  },
  'Supprimez cette transition. Pour un retour en arrière, passez par une autre étape (par exemple une correction).':
    {
      en: 'Delete this transition. To go back, route through another step (for example a correction).',
      es: 'Elimine esta transición. Para volver atrás, pase por otro paso (por ejemplo, una corrección).',
      ar: 'احذف هذا الانتقال. وللعودة إلى الخلف، مرّ عبر خطوة أخرى (مثل خطوة تصحيح).',
    },
  'Étape jamais utilisée': {
    en: 'Step never used',
    es: 'Paso nunca utilizado',
    ar: 'خطوة لا تُستخدم أبدًا',
  },
  "Aucun chemin ne mène à l'étape {ref} depuis l'étape de départ : elle ne sera jamais exécutée.": {
    en: 'No path leads to step {ref} from the start step: it will never run.',
    es: 'Ningún camino lleva al paso {ref} desde el paso inicial: nunca se ejecutará.',
    ar: 'لا يوجد أي مسار يؤدي إلى الخطوة {ref} من خطوة البداية: لن تُنفَّذ أبدًا.',
  },
  'Reliez-la à une étape qui précède, ou supprimez-la si elle est inutile.': {
    en: 'Link it to a preceding step, or delete it if it is not needed.',
    es: 'Enlácelo con un paso anterior o elimínelo si no es necesario.',
    ar: 'اربطها بخطوة سابقة، أو احذفها إن كانت غير ضرورية.',
  },
  'Aucune étape finale': {
    en: 'No final step',
    es: 'Ningún paso final',
    ar: 'لا توجد خطوة نهائية',
  },
  'Le workflow ne peut jamais se terminer : chaque étape a une suite. Il faut au moins une étape sans « étape suivante » pour clore le dossier.':
    {
      en: 'The workflow can never finish: every step has a next step. At least one step without a “next step” is needed to close the case.',
      es: 'El flujo de trabajo nunca puede terminar: cada paso tiene un siguiente. Se necesita al menos un paso sin «paso siguiente» para cerrar el expediente.',
      ar: 'لا يمكن أن ينتهي سير العمل أبدًا: لكل خطوة خطوة تالية. يلزم وجود خطوة واحدة على الأقل بلا «خطوة تالية» لإغلاق الملف.',
    },
  'Retirez les transitions sortantes de la dernière étape du parcours, ou ajoutez une étape de clôture.':
    {
      en: 'Remove the outgoing transitions from the last step of the path, or add a closing step.',
      es: 'Quite las transiciones salientes del último paso del recorrido o añada un paso de cierre.',
      ar: 'أزل الانتقالات الصادرة من آخر خطوة في المسار، أو أضف خطوة إغلاق.',
    },
  'Une boucle sans issue': {
    en: 'A loop with no way out',
    es: 'Un bucle sin salida',
    ar: 'حلقة بلا مخرج',
  },
  "À partir de l'étape {ref}, le workflow tourne en rond et n'atteint jamais une étape finale.": {
    en: 'From step {ref}, the workflow goes around in circles and never reaches a final step.',
    es: 'A partir del paso {ref}, el flujo de trabajo da vueltas en círculo y nunca llega a un paso final.',
    ar: 'ابتداءً من الخطوة {ref}، يدور سير العمل في حلقة ولا يصل أبدًا إلى خطوة نهائية.',
  },
  'Ajoutez depuis cette boucle une transition vers une étape qui termine le workflow (avec une condition de sortie).':
    {
      en: 'From this loop, add a transition to a step that ends the workflow (with an exit condition).',
      es: 'Añada desde este bucle una transición hacia un paso que termine el flujo de trabajo (con una condición de salida).',
      ar: 'أضف من هذه الحلقة انتقالًا إلى خطوة تُنهي سير العمل (مع شرط خروج).',
    },
  'Plusieurs chemins par défaut': {
    en: 'Several default paths',
    es: 'Varias rutas predeterminadas',
    ar: 'عدة مسارات افتراضية',
  },
  "L'étape {ref} a plusieurs transitions sans condition : le moteur ne sait pas laquelle prendre.":
    {
      en: 'Step {ref} has several transitions without a condition: the engine does not know which one to take.',
      es: 'El paso {ref} tiene varias transiciones sin condición: el motor no sabe cuál tomar.',
      ar: 'للخطوة {ref} عدة انتقالات بلا شرط: لا يعرف المحرك أيها يختار.',
    },
  'Gardez une seule transition « de repli » (sans condition) et donnez une condition à chacune des autres.':
    {
      en: 'Keep a single “fallback” transition (without a condition) and give a condition to each of the others.',
      es: 'Conserve una sola transición «de reserva» (sin condición) y asigne una condición a cada una de las demás.',
      ar: 'احتفظ بانتقال «احتياطي» واحد فقط (بلا شرط) وأعطِ كل انتقال آخر شرطًا.',
    },
  "L'agent n'est pas configuré": {
    en: 'The agent is not configured',
    es: 'El agente no está configurado',
    ar: 'لم يتم إعداد الوكيل',
  },
  "L'étape {ref} est de type « Agent » mais on n'a pas indiqué ce que l'agent doit faire.": {
    en: 'Step {ref} is of type “Agent” but it has not been specified what the agent should do.',
    es: 'El paso {ref} es de tipo «Agente», pero no se ha indicado qué debe hacer el agente.',
    ar: 'الخطوة {ref} من نوع «وكيل» لكن لم يُحدَّد ما ينبغي أن يفعله الوكيل.',
  },
  "Ouvrez l'étape et renseignez l'objectif de l'agent, ses outils et son niveau d'autonomie, ou changez le type de l'étape.":
    {
      en: "Open the step and fill in the agent's objective, its tools and its autonomy level, or change the step type.",
      es: 'Abra el paso e indique el objetivo del agente, sus herramientas y su nivel de autonomía, o cambie el tipo de paso.',
      ar: 'افتح الخطوة وحدّد هدف الوكيل وأدواته ومستوى استقلاليته، أو غيّر نوع الخطوة.',
    },
  "Réglages d'agent sur une étape qui n'en est pas une": {
    en: 'Agent settings on a step that is not an agent step',
    es: 'Ajustes de agente en un paso que no es de agente',
    ar: 'إعدادات وكيل على خطوة ليست خطوة وكيل',
  },
  "L'étape {ref} n'est pas de type « Agent » mais contient des réglages d'agent.": {
    en: 'Step {ref} is not of type “Agent” but contains agent settings.',
    es: 'El paso {ref} no es de tipo «Agente» pero contiene ajustes de agente.',
    ar: 'الخطوة {ref} ليست من نوع «وكيل» لكنها تحتوي على إعدادات وكيل.',
  },
  "Repassez l'étape au type « Agent », ou retirez la configuration d'agent.": {
    en: 'Set the step back to the “Agent” type, or remove the agent configuration.',
    es: 'Vuelva a establecer el paso como de tipo «Agente» o elimine la configuración de agente.',
    ar: 'أعد الخطوة إلى نوع «وكيل»، أو أزل إعدادات الوكيل.',
  },
  'Transition en double': {
    en: 'Duplicate transition',
    es: 'Transición duplicada',
    ar: 'انتقال مكرر',
  },
  "L'étape {ref} a deux transitions vers la même étape.": {
    en: 'Step {ref} has two transitions to the same step.',
    es: 'El paso {ref} tiene dos transiciones hacia el mismo paso.',
    ar: 'للخطوة {ref} انتقالان إلى الخطوة نفسها.',
  },
  'Supprimez la transition en trop, ou fusionnez leurs conditions en une seule.': {
    en: 'Delete the extra transition, or merge their conditions into one.',
    es: 'Elimine la transición sobrante o fusione sus condiciones en una sola.',
    ar: 'احذف الانتقال الزائد، أو ادمج شرطيهما في شرط واحد.',
  },
  'Autonomie non autorisée': {
    en: 'Autonomy not allowed',
    es: 'Autonomía no permitida',
    ar: 'الاستقلالية غير مسموح بها',
  },
  "L'agent de l'étape {ref} est réglé sur « autonome », ce qui n'est permis que pour un workflow marqué « à faible risque ».":
    {
      en: 'The agent of step {ref} is set to “autonomous”, which is only allowed for a workflow marked “low risk”.',
      es: 'El agente del paso {ref} está configurado como «autónomo», lo que solo se permite en un flujo de trabajo marcado como «de riesgo bajo».',
      ar: 'وكيل الخطوة {ref} مضبوط على «مستقل»، وهذا لا يُسمح به إلا لسير عمل مُصنَّف «منخفض المخاطر».',
    },
  'Choisissez un niveau moins autonome (« suggère » ou « agit avec validation »), ou demandez à un administrateur de marquer ce workflow à faible risque.':
    {
      en: 'Choose a less autonomous level (“suggests” or “acts with approval”), or ask an administrator to mark this workflow as low risk.',
      es: 'Elija un nivel menos autónomo («sugiere» o «actúa con aprobación») o pida a un administrador que marque este flujo de trabajo como de riesgo bajo.',
      ar: 'اختر مستوى أقل استقلالية («يقترح» أو «يتصرف بموافقة»)، أو اطلب من مسؤول تصنيف سير العمل هذا «منخفض المخاطر».',
    },
  'Décision sans choix': {
    en: 'Decision with no choice',
    es: 'Decisión sin opciones',
    ar: 'قرار بلا خيارات',
  },
  "L'étape de décision {ref} doit mener à au moins deux suites différentes, sinon il n'y a rien à décider.":
    {
      en: 'The decision step {ref} must lead to at least two different outcomes, otherwise there is nothing to decide.',
      es: 'El paso de decisión {ref} debe conducir al menos a dos continuaciones distintas; de lo contrario, no hay nada que decidir.',
      ar: 'يجب أن تؤدي خطوة القرار {ref} إلى مسارين مختلفين على الأقل، وإلا فلا شيء يُقرَّر.',
    },
  'Ajoutez une seconde transition (avec une condition ou un repli), ou changez le type de l’étape.':
    {
      en: 'Add a second transition (with a condition or a fallback), or change the step type.',
      es: 'Añada una segunda transición (con una condición o una de reserva) o cambie el tipo de paso.',
      ar: 'أضف انتقالًا ثانيًا (بشرط أو احتياطيًا)، أو غيّر نوع الخطوة.',
    },
  'Escalade mal réglée': {
    en: 'Escalation set up incorrectly',
    es: 'Escalamiento mal configurado',
    ar: 'تصعيد مضبوط بشكل غير صحيح',
  },
  "L'escalade de l'étape {ref} est incomplète : {hint}": {
    en: 'The escalation of step {ref} is incomplete: {hint}',
    es: 'El escalamiento del paso {ref} está incompleto: {hint}',
    ar: 'تصعيد الخطوة {ref} غير مكتمل: {hint}',
  },
  "Ouvrez l'étape, section « Escalade », et renseignez un délai (en heures), un destinataire et, si besoin, le nombre de relances.":
    {
      en: 'Open the step, “Escalation” section, and enter a delay (in hours), a recipient and, if needed, the number of reminders.',
      es: 'Abra el paso, sección «Escalamiento», e indique un plazo (en horas), un destinatario y, si hace falta, el número de recordatorios.',
      ar: 'افتح الخطوة، قسم «التصعيد»، وحدّد مهلة (بالساعات) ومستلمًا، وعند الحاجة عدد التذكيرات.',
    },
  'Agent indisponible sur le serveur': {
    en: 'Agent unavailable on the server',
    es: 'Agente no disponible en el servidor',
    ar: 'الوكيل غير متاح على الخادم',
  },
  "L'étape {ref} utilise un agent, mais le serveur n'a pas de moteur d'exécution d'agent disponible pour l'instant.":
    {
      en: 'Step {ref} uses an agent, but the server has no agent execution engine available at the moment.',
      es: 'El paso {ref} utiliza un agente, pero el servidor no dispone por ahora de un motor de ejecución de agentes.',
      ar: 'تستخدم الخطوة {ref} وكيلًا، لكن الخادم لا يملك حاليًا محرك تشغيل وكلاء متاحًا.',
    },
  "Contactez l'administrateur, ou remplacez cette étape par une étape humaine (validation, formulaire…).":
    {
      en: 'Contact the administrator, or replace this step with a human step (approval, form…).',
      es: 'Póngase en contacto con el administrador o sustituya este paso por un paso humano (aprobación, formulario…).',
      ar: 'تواصل مع المسؤول، أو استبدل هذه الخطوة بخطوة بشرية (موافقة، نموذج…).',
    },
  'Affectation à compléter': {
    en: 'Assignment to complete',
    es: 'Asignación pendiente de completar',
    ar: 'إسناد يحتاج إلى استكمال',
  },
  "L'étape {ref} a été proposée par l'IA sans responsable : « Affectation à compléter ». Le workflow ne peut pas être publié tant que personne n'est désigné.":
    {
      en: 'Step {ref} was proposed by AI without an owner: “Assignment to complete”. The workflow cannot be published until someone is assigned.',
      es: 'El paso {ref} fue propuesto por la IA sin responsable: «Asignación pendiente de completar». El flujo de trabajo no se puede publicar mientras no se designe a nadie.',
      ar: 'اقترح الذكاء الاصطناعي الخطوة {ref} بلا مسؤول: «إسناد يحتاج إلى استكمال». لا يمكن نشر سير العمل ما لم يُعيَّن أحد.',
    },
  "Ouvrez l'étape, section « Affectation », et choisissez un utilisateur, un groupe, un rôle, le lanceur ou le propriétaire de l'objet.":
    {
      en: 'Open the step, “Assignment” section, and choose a user, a group, a role, the launcher or the owner of the object.',
      es: 'Abra el paso, sección «Asignación», y elija un usuario, un grupo, un rol, a quien lo inicia o al propietario del objeto.',
      ar: 'افتح الخطوة، قسم «الإسناد»، واختر مستخدمًا أو مجموعة أو دورًا أو من شغّل سير العمل أو مالك الكائن.',
    },
  "Réglages de l'agent invalides": {
    en: 'Invalid agent settings',
    es: 'Ajustes del agente no válidos',
    ar: 'إعدادات الوكيل غير صالحة',
  },
  "Les réglages de l'agent de l'étape {ref} contiennent une valeur impossible : objectif vide, seuil de confiance hors de l'intervalle de 0 à 1, nombre d'actions ou délai hors des limites, ou coût négatif. Un agent mal réglé se comporterait de façon imprévisible : la publication est donc bloquée.":
    {
      en: 'The settings of the agent of step {ref} contain an impossible value: empty objective, confidence threshold outside the range 0 to 1, number of actions or delay outside the limits, or negative cost. A badly configured agent would behave unpredictably: publication is therefore blocked.',
      es: 'Los ajustes del agente del paso {ref} contienen un valor imposible: objetivo vacío, umbral de confianza fuera del intervalo de 0 a 1, número de acciones o plazo fuera de los límites, o coste negativo. Un agente mal configurado se comportaría de forma impredecible: por eso se bloquea la publicación.',
      ar: 'تحتوي إعدادات وكيل الخطوة {ref} على قيمة غير ممكنة: هدف فارغ، أو عتبة ثقة خارج المجال من 0 إلى 1، أو عدد إجراءات أو مهلة خارج الحدود، أو تكلفة سالبة. الوكيل المضبوط بشكل خاطئ سيتصرف بشكل غير متوقع، ولذلك يُحجب النشر.',
    },
  "Ouvrez l'étape, section « Agent », et corrigez les valeurs signalées. Le détail ci-dessous précise celles qui posent problème.":
    {
      en: 'Open the step, “Agent” section, and correct the reported values. The detail below specifies which ones are a problem.',
      es: 'Abra el paso, sección «Agente», y corrija los valores señalados. El detalle de abajo indica cuáles son los problemáticos.',
      ar: 'افتح الخطوة، قسم «وكيل»، وصحّح القيم المُشار إليها. توضح التفاصيل أدناه القيم التي تسبب المشكلة.',
    },
  'Outil inconnu ou désactivé': {
    en: 'Unknown or disabled tool',
    es: 'Herramienta desconocida o desactivada',
    ar: 'أداة غير معروفة أو معطّلة',
  },
  "L'agent de l'étape {ref} utilise un outil qui n'existe pas dans le catalogue ou qu'un administrateur a désactivé. L'agent ne pourrait pas s'en servir au moment de l'exécution : la publication est donc bloquée.":
    {
      en: 'The agent of step {ref} uses a tool that does not exist in the catalogue or that an administrator has disabled. The agent would not be able to use it at run time: publication is therefore blocked.',
      es: 'El agente del paso {ref} utiliza una herramienta que no existe en el catálogo o que un administrador ha desactivado. El agente no podría usarla durante la ejecución: por eso se bloquea la publicación.',
      ar: 'يستخدم وكيل الخطوة {ref} أداة غير موجودة في الفهرس أو عطّلها مسؤول. لن يتمكن الوكيل من استخدامها أثناء التشغيل، ولذلك يُحجب النشر.',
    },
  "Retirez cet outil de l'étape ou remplacez-le par un outil du catalogue. S'il a été désactivé volontairement, demandez à un administrateur de le réactiver.":
    {
      en: 'Remove this tool from the step or replace it with a tool from the catalogue. If it was disabled on purpose, ask an administrator to re-enable it.',
      es: 'Quite esta herramienta del paso o sustitúyala por una del catálogo. Si se desactivó a propósito, pida a un administrador que la reactive.',
      ar: 'أزل هذه الأداة من الخطوة أو استبدلها بأداة من الفهرس. وإن كان تعطيلها مقصودًا فاطلب من مسؤول إعادة تفعيلها.',
    },
  'Outil non autorisé pour ce workflow': {
    en: 'Tool not authorised for this workflow',
    es: 'Herramienta no autorizada para este flujo de trabajo',
    ar: 'أداة غير مصرّح بها لسير العمل هذا',
  },
  "L'agent de l'étape {ref} utilise un outil qui n'est pas autorisé pour CE workflow. Chaque workflow ne peut employer que les outils qu'un administrateur lui a explicitement accordés : c'est une règle de sécurité (liste d'outils autorisés par workflow), et non une erreur dans les étapes ou les transitions.":
    {
      en: 'The agent of step {ref} uses a tool that is not authorised for THIS workflow. Each workflow can only use the tools an administrator has explicitly granted it: this is a security rule (list of tools authorised per workflow), not an error in the steps or transitions.',
      es: 'El agente del paso {ref} utiliza una herramienta que no está autorizada para ESTE flujo de trabajo. Cada flujo de trabajo solo puede emplear las herramientas que un administrador le ha concedido explícitamente: es una regla de seguridad (lista de herramientas autorizadas por flujo de trabajo), y no un error en los pasos o las transiciones.',
      ar: 'يستخدم وكيل الخطوة {ref} أداة غير مصرّح بها لسير العمل هذا تحديدًا. لا يمكن لكل سير عمل استخدام سوى الأدوات التي منحها له مسؤول صراحةً: إنها قاعدة أمان (قائمة الأدوات المصرّح بها لكل سير عمل)، وليست خطأً في الخطوات أو الانتقالات.',
    },
  "Demandez à un administrateur d'autoriser cet outil pour ce workflow dans l'écran « Outils autorisés », ou retirez l'outil de l'étape.":
    {
      en: 'Ask an administrator to authorise this tool for this workflow in the “Authorised tools” screen, or remove the tool from the step.',
      es: 'Pida a un administrador que autorice esta herramienta para este flujo de trabajo en la pantalla «Herramientas autorizadas» o quite la herramienta del paso.',
      ar: 'اطلب من مسؤول التصريح بهذه الأداة لسير العمل هذا في شاشة «الأدوات المصرّح بها»، أو أزل الأداة من الخطوة.',
    },
  'Ouvrir « Outils autorisés »': {
    en: 'Open “Authorised tools”',
    es: 'Abrir «Herramientas autorizadas»',
    ar: 'فتح «الأدوات المصرّح بها»',
  },
  'Niveau autonome non éligible': {
    en: 'Autonomous level not eligible',
    es: 'Nivel autónomo no elegible',
    ar: 'المستوى المستقل غير مؤهل',
  },
  "L'agent de l'étape {ref} est réglé sur « autonome », mais ce niveau n'est accordé qu'à un workflow marqué « à faible risque » et dont l'agent a réussi son évaluation avec les réglages actuels. Ici, au moins une de ces conditions n'est pas remplie (évaluation absente, échouée, ou réglages modifiés depuis). La publication est bloquée pour éviter qu'un agent agisse seul sans avoir été contrôlé.":
    {
      en: 'The agent of step {ref} is set to “autonomous”, but this level is only granted to a workflow marked “low risk” whose agent has passed its evaluation with the current settings. Here, at least one of these conditions is not met (evaluation missing, failed, or settings changed since). Publication is blocked to prevent an agent from acting alone without having been checked.',
      es: 'El agente del paso {ref} está configurado como «autónomo», pero este nivel solo se concede a un flujo de trabajo marcado como «de riesgo bajo» cuyo agente haya superado su evaluación con los ajustes actuales. Aquí no se cumple al menos una de estas condiciones (evaluación ausente, fallida o ajustes modificados desde entonces). Se bloquea la publicación para evitar que un agente actúe solo sin haber sido controlado.',
      ar: 'وكيل الخطوة {ref} مضبوط على «مستقل»، لكن هذا المستوى لا يُمنح إلا لسير عمل مُصنَّف «منخفض المخاطر» اجتاز وكيله التقييم بالإعدادات الحالية. هنا لم يتحقق شرط واحد على الأقل من هذه الشروط (التقييم غير موجود أو فاشل أو تغيّرت الإعدادات بعده). يُحجب النشر لمنع وكيل من التصرف بمفرده دون أن تتم مراقبته.',
    },
  "Lancez ou relancez l'évaluation de l'agent jusqu'à sa réussite, et vérifiez qu'un administrateur a marqué le workflow « à faible risque ». À défaut, choisissez un niveau moins autonome (« suggère » ou « agit avec validation »).":
    {
      en: "Run or re-run the agent's evaluation until it passes, and check that an administrator has marked the workflow “low risk”. Otherwise, choose a less autonomous level (“suggests” or “acts with approval”).",
      es: 'Inicie o reinicie la evaluación del agente hasta que se supere y compruebe que un administrador ha marcado el flujo de trabajo como «de riesgo bajo». De lo contrario, elija un nivel menos autónomo («sugiere» o «actúa con aprobación»).',
      ar: 'شغّل تقييم الوكيل أو أعد تشغيله حتى ينجح، وتأكد من أن مسؤولًا صنّف سير العمل «منخفض المخاطر». وإلا فاختر مستوى أقل استقلالية («يقترح» أو «يتصرف بموافقة»).',
    },
  "Ouvrir l'évaluation": {
    en: 'Open the evaluation',
    es: 'Abrir la evaluación',
    ar: 'فتح التقييم',
  },
  'Problème de validation': {
    en: 'Validation issue',
    es: 'Problema de validación',
    ar: 'مشكلة في التحقق',
  },
  'Le workflow contient une erreur que cet écran ne sait pas expliquer.': {
    en: 'The workflow contains an error that this screen cannot explain.',
    es: 'El flujo de trabajo contiene un error que esta pantalla no sabe explicar.',
    ar: 'يحتوي سير العمل على خطأ لا تستطيع هذه الشاشة تفسيره.',
  },
  'Relisez les étapes concernées. Si le problème persiste, contactez un administrateur en lui transmettant le détail ci-dessous.':
    {
      en: 'Review the steps concerned. If the problem persists, contact an administrator and give them the detail below.',
      es: 'Revise los pasos afectados. Si el problema persiste, póngase en contacto con un administrador y facilítele el detalle de abajo.',
      ar: 'راجع الخطوات المعنية. وإن استمرت المشكلة فتواصل مع مسؤول وزوّده بالتفاصيل أدناه.',
    },
  'délai et destinataire à vérifier.': {
    en: 'check the delay and recipient.',
    es: 'revisar el plazo y el destinatario.',
    ar: 'يجب التحقق من المهلة والمستلم.',
  },
  "Escalade de l'étape « {step} » invalide : {hints}.": {
    en: 'Escalation of step “{step}” is invalid: {hints}.',
    es: 'Escalamiento del paso «{step}» no válido: {hints}.',
    ar: 'تصعيد الخطوة «{step}» غير صالح: {hints}.',
  },
  'n° {n}': {
    en: 'no. {n}',
    es: 'n.º {n}',
    ar: 'رقم {n}',
  },
  'Aucun problème': {
    en: 'No issues',
    es: 'Ningún problema',
    ar: 'لا توجد مشكلات',
  },
  Saisie: {
    en: 'Data entry',
    es: 'Entrada de datos',
    ar: 'إدخال البيانات',
  },
  "Cette étape n'existe pas.": {
    en: 'This step does not exist.',
    es: 'Este paso no existe.',
    ar: 'هذه الخطوة غير موجودة.',
  },
  "L'identifiant de l'étape est obligatoire.": {
    en: 'The step identifier is required.',
    es: 'El identificador del paso es obligatorio.',
    ar: 'معرّف الخطوة مطلوب.',
  },
  'Identifiant invalide : utilisez des minuscules sans accent, des chiffres et « _ », en commençant par une lettre (100 caractères au plus).':
    {
      en: 'Invalid identifier: use lowercase letters without accents, digits and “_”, starting with a letter (100 characters at most).',
      es: 'Identificador no válido: use minúsculas sin acentos, dígitos y «_», comenzando por una letra (100 caracteres como máximo).',
      ar: 'معرّف غير صالح: استخدم أحرفًا لاتينية صغيرة (a-z) بلا لكنات، وأرقامًا والرمز «_»، على أن يبدأ بحرف (100 حرف كحد أقصى).',
    },
  "L'identifiant « {key} » est déjà utilisé par une autre étape.": {
    en: 'The identifier “{key}” is already used by another step.',
    es: 'El identificador «{key}» ya está en uso en otro paso.',
    ar: 'المعرّف «{key}» مستخدم بالفعل في خطوة أخرى.',
  },
  "Étape inconnue : la transition n'a pas été créée.": {
    en: 'Unknown step: the transition was not created.',
    es: 'Paso desconocido: no se creó la transición.',
    ar: 'خطوة غير معروفة: لم يتم إنشاء الانتقال.',
  },
  'Une étape ne peut pas pointer vers elle-même : choisissez une autre étape.': {
    en: 'A step cannot point to itself: choose another step.',
    es: 'Un paso no puede apuntar a sí mismo: elija otro paso.',
    ar: 'لا يمكن لخطوة أن تشير إلى نفسها: اختر خطوة أخرى.',
  },
  'Ces deux étapes sont déjà reliées dans ce sens.': {
    en: 'These two steps are already linked in this direction.',
    es: 'Estos dos pasos ya están enlazados en este sentido.',
    ar: 'هاتان الخطوتان مرتبطتان بالفعل بهذا الاتجاه.',
  },
  "Cette transition n'existe pas.": {
    en: 'This transition does not exist.',
    es: 'Esta transición no existe.',
    ar: 'هذا الانتقال غير موجود.',
  },
  "Étape inconnue : la transition n'a pas été modifiée.": {
    en: 'Unknown step: the transition was not modified.',
    es: 'Paso desconocido: no se modificó la transición.',
    ar: 'خطوة غير معروفة: لم يتم تعديل الانتقال.',
  },
  '{label} (repli)': {
    en: '{label} (fallback)',
    es: '{label} (reserva)',
    ar: '{label} (احتياطي)',
  },
  '{label} (si {condition})': {
    en: '{label} (if {condition})',
    es: '{label} (si {condition})',
    ar: '{label} (إذا {condition})',
  },
  Repli: {
    en: 'Fallback',
    es: 'Reserva',
    ar: 'احتياطي',
  },
  'Si {condition}': {
    en: 'If {condition}',
    es: 'Si {condition}',
    ar: 'إذا {condition}',
  },
  repli: {
    en: 'fallback',
    es: 'reserva',
    ar: 'احتياطي',
  },
  'si {condition}': {
    en: 'if {condition}',
    es: 'si {condition}',
    ar: 'إذا {condition}',
  },
  ', ': {
    en: ', ',
    es: ', ',
    ar: '، ',
  },
  'Étape « {name} »': {
    en: 'Step “{name}”',
    es: 'Paso «{name}»',
    ar: 'الخطوة «{name}»',
  },
  'type {type}': {
    en: 'type {type}',
    es: 'tipo {type}',
    ar: 'النوع {type}',
  },
  'étape de départ': {
    en: 'start step',
    es: 'paso inicial',
    ar: 'خطوة البداية',
  },
  'étape finale': {
    en: 'final step',
    es: 'paso final',
    ar: 'خطوة نهائية',
  },
  '{name} ({hint})': {
    en: '{name} ({hint})',
    es: '{name} ({hint})',
    ar: '{name} ({hint})',
  },
  'suivantes : {list}': {
    en: 'next: {list}',
    es: 'siguientes: {list}',
    ar: 'التالية: {list}',
  },
  'Transition de « {from} » vers « {to} » : {label}': {
    en: 'Transition from “{from}” to “{to}”: {label}',
    es: 'Transición de «{from}» a «{to}»: {label}',
    ar: 'الانتقال من «{from}» إلى «{to}»: {label}',
  },
  'Transition de « {from} » vers « {to} »': {
    en: 'Transition from “{from}” to “{to}”',
    es: 'Transición de «{from}» a «{to}»',
    ar: 'الانتقال من «{from}» إلى «{to}»',
  },
  'Statut {s}': {
    en: 'Status {s}',
    es: 'Estado {s}',
    ar: 'الحالة {s}',
  },
  '{n} min': {
    en: '{n} min',
    es: '{n} min',
    ar: '{n} د',
  },
  '{n} h': {
    en: '{n} h',
    es: '{n} h',
    ar: '{n} س',
  },
  '{n} j': {    en: '{n} d',
    es: '{n} d',
    ar: '{n} يوم',
  },
  'Sans échéance': {
    en: 'No due date',
    es: 'Sin vencimiento',
    ar: 'بلا موعد نهائي',
  },
  'En retard de {span}': {
    en: 'Overdue by {span}',
    es: 'Vencido hace {span}',
    ar: 'متأخر بمقدار {span}',
  },
  'Dans {span}': {
    en: 'In {span}',
    es: 'En {span}',
    ar: 'بعد {span}',
  },
  'Aller à l’étape': {
    en: 'Go to step',
    es: 'Ir al paso',
    ar: 'الانتقال إلى الخطوة',
  },
  'Hypothèses à relire ({n})': {
    en: 'Assumptions to review ({n})',
    es: 'Hipótesis por revisar ({n})',
    ar: 'افتراضات للمراجعة ({n})',
  },
  'Hypothèses du générateur': {
    en: 'Generator assumptions',
    es: 'Hipótesis del generador',
    ar: 'افتراضات المُولِّد',
  },
  'Relecture du brouillon généré': {
    en: 'Review of the generated draft',
    es: 'Revisión del borrador generado',
    ar: 'مراجعة المسودة المُولَّدة',
  },
  'Rien n’est publié : vérifiez les étapes, les responsables et les seuils avant de publier.': {
    en: 'Nothing is published: check the steps, the owners and the thresholds before publishing.',
    es: 'No se ha publicado nada: revise los pasos, los responsables y los umbrales antes de publicar.',
    ar: 'لم يُنشر شيء: تحقق من الخطوات والمسؤولين والعتبات قبل النشر.',
  },
  'À compléter ({n})': {
    en: 'To complete ({n})',
    es: 'Por completar ({n})',
    ar: 'للاستكمال ({n})',
  },
  'Éléments à compléter': {
    en: 'Items to complete',
    es: 'Elementos por completar',
    ar: 'عناصر للاستكمال',
  },
  'Problèmes signalés ({n})': {
    en: 'Reported issues ({n})',
    es: 'Problemas señalados ({n})',
    ar: 'المشكلات المُبلَّغ عنها ({n})',
  },
  'Problèmes signalés': {
    en: 'Reported issues',
    es: 'Problemas señalados',
    ar: 'المشكلات المُبلَّغ عنها',
  },
  'Expliquer ce workflow': {
    en: 'Explain this workflow',
    es: 'Explicar este flujo de trabajo',
    ar: 'شرح سير العمل هذا',
  },
  Masquer: {
    en: 'Hide',
    es: 'Ocultar',
    ar: 'إخفاء',
  },
  'Explication du workflow': {
    en: 'Workflow explanation',
    es: 'Explicación del flujo de trabajo',
    ar: 'شرح سير العمل',
  },
  'Explication en cours…': {
    en: 'Generating explanation…',
    es: 'Generando explicación…',
    ar: 'جارٍ إعداد الشرح…',
  },
  'Explication de la dernière version enregistrée (version n° {n}).': {
    en: 'Explanation of the last saved version (version no. {n}).',
    es: 'Explicación de la última versión guardada (versión n.º {n}).',
    ar: 'شرح آخر إصدار محفوظ (الإصدار رقم {n}).',
  },
  'Explication de la dernière version enregistrée.': {
    en: 'Explanation of the last saved version.',
    es: 'Explicación de la última versión guardada.',
    ar: 'شرح آخر إصدار محفوظ.',
  },
  'Étapes expliquées': {
    en: 'Explained steps',
    es: 'Pasos explicados',
    ar: 'الخطوات المشروحة',
  },
  '{name} : ': {
    en: '{name}: ',
    es: '{name}: ',
    ar: '{name}: ',
  },
  'Restant à compléter': {
    en: 'Still to complete',
    es: 'Pendiente de completar',
    ar: 'المتبقي للاستكمال',
  },
  'L’explication reçue est inutilisable. Réessayez dans un instant.': {
    en: 'The explanation received is unusable. Try again in a moment.',
    es: 'La explicación recibida no es utilizable. Vuelva a intentarlo en un momento.',
    ar: 'الشرح الذي وصل غير صالح للاستخدام. أعد المحاولة بعد لحظة.',
  },
  'La réponse du serveur est incomplète : le brouillon n’a pas pu être ouvert. Consultez la liste des workflows.':
    {
      en: 'The server response is incomplete: the draft could not be opened. See the list of workflows.',
      es: 'La respuesta del servidor está incompleta: no se pudo abrir el borrador. Consulte la lista de flujos de trabajo.',
      ar: 'استجابة الخادم غير مكتملة: تعذّر فتح المسودة. راجع قائمة سير العمل.',
    },
  'Brouillon créé : relisez-le avant toute publication.': {
    en: 'Draft created: review it before any publication.',
    es: 'Borrador creado: revíselo antes de cualquier publicación.',
    ar: 'تم إنشاء المسودة: راجعها قبل أي نشر.',
  },
  'Décrire le besoin': {
    en: 'Describe the need',
    es: 'Describir la necesidad',
    ar: 'وصف الحاجة',
  },
  'Annuler la génération': {
    en: 'Cancel generation',
    es: 'Cancelar la generación',
    ar: 'إلغاء التوليد',
  },
  Fermer: {
    en: 'Close',
    es: 'Cerrar',
    ar: 'إغلاق',
  },
  'Génération en cours…': {
    en: 'Generating…',
    es: 'Generando…',
    ar: 'جارٍ التوليد…',
  },
  'Générer le brouillon': {
    en: 'Generate the draft',
    es: 'Generar el borrador',
    ar: 'توليد المسودة',
  },
  'Décrivez en français le workflow souhaité': {
    en: 'Describe the workflow you want, in French',
    es: 'Describa, en francés, el flujo de trabajo deseado',
    ar: 'صِف سير العمل المطلوب باللغة الفرنسية',
  },
  'Dites quand il démarre, ce qui doit être vérifié ou extrait, et qui valide selon quels seuils. Vous pourrez tout corriger dans l’éditeur graphique.':
    {
      en: 'Say when it starts, what must be checked or extracted, and who approves according to which thresholds. You will be able to correct everything in the graphical editor.',
      es: 'Indique cuándo se inicia, qué debe verificarse o extraerse y quién aprueba según qué umbrales. Podrá corregirlo todo en el editor gráfico.',
      ar: 'اذكر متى يبدأ، وما الذي يجب التحقق منه أو استخراجه، ومن يوافق وفق أي عتبات. ستتمكن من تصحيح كل شيء في المحرر الرسومي.',
    },
  '— limite dépassée': {
    en: '— limit exceeded',
    es: '— límite superado',
    ar: '— تم تجاوز الحد',
  },
  'Utiliser l’exemple': {
    en: 'Use the example',
    es: 'Usar el ejemplo',
    ar: 'استخدام المثال',
  },
  'Exemple : ': {
    en: 'Example: ',
    es: 'Ejemplo: ',
    ar: 'مثال: ',
  },
  'Brouillon créé. Ouverture de l’éditeur…': {
    en: 'Draft created. Opening the editor…',
    es: 'Borrador creado. Abriendo el editor…',
    ar: 'تم إنشاء المسودة. جارٍ فتح المحرر…',
  },
  'Rechercher un modèle': {
    en: 'Search for a template',
    es: 'Buscar una plantilla',
    ar: 'بحث عن قالب',
  },
  'Nom, description ou étiquette': {
    en: 'Name, description or tag',
    es: 'Nombre, descripción o etiqueta',
    ar: 'الاسم أو الوصف أو الوسم',
  },
  'Aucun modèle ne correspond à cette recherche.': {
    en: 'No template matches this search.',
    es: 'Ninguna plantilla coincide con esta búsqueda.',
    ar: 'لا يوجد قالب يطابق هذا البحث.',
  },
  'Modèles de workflow': {
    en: 'Workflow templates',
    es: 'Plantillas de flujo de trabajo',
    ar: 'قوالب سير العمل',
  },
  'Contient une étape agent': {
    en: 'Contains an agent step',
    es: 'Contiene un paso de agente',
    ar: 'يحتوي على خطوة وكيل',
  },
  'Étiquettes : {tags}': {
    en: 'Tags: {tags}',
    es: 'Etiquetas: {tags}',
    ar: 'الوسوم: {tags}',
  },
  'Créer un brouillon à partir du modèle {name}': {
    en: 'Create a draft from the template {name}',
    es: 'Crear un borrador a partir de la plantilla {name}',
    ar: 'إنشاء مسودة من القالب {name}',
  },
  'Création en cours…': {
    en: 'Creating…',
    es: 'Creando…',
    ar: 'جارٍ الإنشاء…',
  },
  'Utiliser ce modèle': {
    en: 'Use this template',
    es: 'Usar esta plantilla',
    ar: 'استخدام هذا القالب',
  },
  'La réponse du serveur est incomplète : consultez la liste des workflows.': {
    en: 'The server response is incomplete: see the list of workflows.',
    es: 'La respuesta del servidor está incompleta: consulte la lista de flujos de trabajo.',
    ar: 'استجابة الخادم غير مكتملة: راجع قائمة سير العمل.',
  },
  'Créer un brouillon depuis un modèle': {
    en: 'Create a draft from a template',
    es: 'Crear un borrador desde una plantilla',
    ar: 'إنشاء مسودة من قالب',
  },
  'Le modèle crée un brouillon que vous pouvez modifier : rien n’est publié.': {
    en: 'The template creates a draft that you can edit: nothing is published.',
    es: 'La plantilla crea un borrador que puede modificar: no se publica nada.',
    ar: 'ينشئ القالب مسودة يمكنك تعديلها: لا يُنشر شيء.',
  },
  'Depuis un modèle': {
    en: 'From a template',
    es: 'Desde una plantilla',
    ar: 'من قالب',
  },
  'Aucune sélection.': {
    en: 'No selection.',
    es: 'Ninguna selección.',
    ar: 'لا يوجد تحديد.',
  },
  'Étape « {name} » sélectionnée.': {
    en: 'Step “{name}” selected.',
    es: 'Paso «{name}» seleccionado.',
    ar: 'تم تحديد الخطوة «{name}».',
  },
  'Transition de « {from} » vers « {to} » sélectionnée.': {
    en: 'Transition from “{from}” to “{to}” selected.',
    es: 'Transición de «{from}» a «{to}» seleccionada.',
    ar: 'تم تحديد الانتقال من «{from}» إلى «{to}».',
  },
  'Appuyez sur Entrée ou Espace pour sélectionner l’étape. Suppr pour la retirer, Échap pour annuler.':
    {
      en: 'Press Enter or Space to select the step. Delete to remove it, Escape to cancel.',
      es: 'Pulse Intro o Espacio para seleccionar el paso. Supr para quitarlo, Esc para cancelar.',
      ar: 'اضغط Enter أو Space لتحديد الخطوة. اضغط Delete لإزالتها وEsc للإلغاء.',
    },
  'Appuyez sur Entrée ou Espace pour sélectionner l’étape. Les flèches la déplacent ensuite. Suppr pour la retirer, Échap pour annuler.':
    {
      en: 'Press Enter or Space to select the step. Arrow keys then move it. Delete to remove it, Escape to cancel.',
      es: 'Pulse Intro o Espacio para seleccionar el paso. Las flechas lo moverán a continuación. Supr para quitarlo, Esc para cancelar.',
      ar: 'اضغط Enter أو Space لتحديد الخطوة. ثم تحركها مفاتيح الأسهم. اضغط Delete لإزالتها وEsc للإلغاء.',
    },
  'Étape déplacée ({direction}). Nouvelle position : x {x}, y {y}.': {
    en: 'Step moved ({direction}). New position: x {x}, y {y}.',
    es: 'Paso movido ({direction}). Nueva posición: x {x}, y {y}.',
    ar: 'تم نقل الخطوة ({direction}). الموضع الجديد: x {x}، y {y}.',
  },
  'Appuyez sur Entrée ou Espace pour sélectionner la transition. Suppr pour la retirer, Échap pour annuler.':
    {
      en: 'Press Enter or Space to select the transition. Delete to remove it, Escape to cancel.',
      es: 'Pulse Intro o Espacio para seleccionar la transición. Supr para quitarla, Esc para cancelar.',
      ar: 'اضغط Enter أو Space لتحديد الانتقال. اضغط Delete لإزالته وEsc للإلغاء.',
    },
  'Commandes du canevas': {
    en: 'Canvas controls',
    es: 'Controles del lienzo',
    ar: 'عناصر تحكم اللوحة',
  },
  'Zoom avant': {
    en: 'Zoom in',
    es: 'Acercar',
    ar: 'تكبير',
  },
  'Zoom arrière': {
    en: 'Zoom out',
    es: 'Alejar',
    ar: 'تصغير',
  },
  'Ajuster la vue à toutes les étapes': {
    en: 'Fit the view to all steps',
    es: 'Ajustar la vista a todos los pasos',
    ar: 'ضبط العرض ليشمل كل الخطوات',
  },
  'Activer ou désactiver les interactions': {
    en: 'Enable or disable interactions',
    es: 'Activar o desactivar las interacciones',
    ar: 'تفعيل التفاعلات أو تعطيلها',
  },
  'Mini-carte du workflow': {
    en: 'Workflow minimap',
    es: 'Minimapa del flujo de trabajo',
    ar: 'خريطة مصغّرة لسير العمل',
  },
  'Point de connexion': {
    en: 'Connection point',
    es: 'Punto de conexión',
    ar: 'نقطة الاتصال',
  },
  'Éditeur graphique. Pour une saisie au clavier ou avec un lecteur d’écran, utilisez la vue liste.':
    {
      en: 'Graphical editor. For keyboard entry or with a screen reader, use the list view.',
      es: 'Editor gráfico. Para trabajar con el teclado o con un lector de pantalla, use la vista de lista.',
      ar: 'محرر رسومي. للإدخال بلوحة المفاتيح أو بقارئ الشاشة، استخدم عرض القائمة.',
    },
  'Comment corriger : ': {
    en: 'How to fix: ',
    es: 'Cómo corregirlo: ',
    ar: 'كيفية التصحيح: ',
  },
  'Aller à l’étape « {name} »': {
    en: 'Go to step “{name}”',
    es: 'Ir al paso «{name}»',
    ar: 'الانتقال إلى الخطوة «{name}»',
  },
  'Détail technique': {
    en: 'Technical detail',
    es: 'Detalle técnico',
    ar: 'تفاصيل تقنية',
  },
  'Aucun problème détecté': {
    en: 'No issues detected',
    es: 'No se han detectado problemas',
    ar: 'لم يتم رصد أي مشكلة',
  },
  'Vérifié par le serveur.': {
    en: 'Checked by the server.',
    es: 'Verificado por el servidor.',
    ar: 'تم التحقق بواسطة الخادم.',
  },
  'Vérification locale en direct — le serveur contrôle aussi, à la publication, la présence de l’exécuteur d’agent.':
    {
      en: 'Live local check — the server also checks, at publication, that the agent executor is present.',
      es: 'Verificación local en directo: el servidor también comprueba, al publicar, la presencia del ejecutor de agentes.',
      ar: 'تحقق محلي مباشر — يتحقق الخادم أيضًا عند النشر من وجود منفّذ الوكلاء.',
    },
  'Problèmes généraux': {
    en: 'General issues',
    es: 'Problemas generales',
    ar: 'مشكلات عامة',
  },
  'Problèmes de l’étape {name}': {
    en: 'Issues for step {name}',
    es: 'Problemas del paso {name}',
    ar: 'مشكلات الخطوة {name}',
  },
  'Problèmes du workflow': {
    en: 'Workflow issues',
    es: 'Problemas del flujo de trabajo',
    ar: 'مشكلات سير العمل',
  },
  'Détail des problèmes': {
    en: 'Issue details',
    es: 'Detalle de los problemas',
    ar: 'تفاصيل المشكلات',
  },
  Fin: {
    en: 'End',
    es: 'Fin',
    ar: 'النهاية',
  },
  '{type} — {description}': {
    en: '{type} — {description}',
    es: '{type} — {description}',
    ar: '{type} — {description}',
  },
  'Choisissez l’étape vers laquelle relier.': {
    en: 'Choose the step to link to.',
    es: 'Elija el paso con el que enlazar.',
    ar: 'اختر الخطوة التي سيتم الربط بها.',
  },
  'Transitions sortantes de « {name} »': {
    en: 'Outgoing transitions of “{name}”',
    es: 'Transiciones salientes de «{name}»',
    ar: 'الانتقالات الصادرة من «{name}»',
  },
  'Supprimer la transition vers {name}': {
    en: 'Delete the transition to {name}',
    es: 'Eliminar la transición hacia {name}',
    ar: 'حذف الانتقال إلى {name}',
  },
  Supprimer: {
    en: 'Delete',
    es: 'Eliminar',
    ar: 'حذف',
  },
  'Ajouter une transition': {
    en: 'Add a transition',
    es: 'Añadir una transición',
    ar: 'إضافة انتقال',
  },
  'Étape suivante': {
    en: 'Next step',
    es: 'Paso siguiente',
    ar: 'الخطوة التالية',
  },
  Relier: {
    en: 'Link',
    es: 'Enlazar',
    ar: 'ربط',
  },
  'Type de l’étape': {
    en: 'Step type',
    es: 'Tipo de paso',
    ar: 'نوع الخطوة',
  },
  'Type de l’étape à ajouter après « {name} »': {
    en: 'Type of the step to add after “{name}”',
    es: 'Tipo del paso que se añadirá después de «{name}»',
    ar: 'نوع الخطوة المراد إضافتها بعد «{name}»',
  },
  Annuler: {
    en: 'Cancel',
    es: 'Cancelar',
    ar: 'إلغاء',
  },
  'Ajouter une étape après celle-ci': {
    en: 'Add a step after this one',
    es: 'Añadir un paso después de este',
    ar: 'إضافة خطوة بعد هذه الخطوة',
  },
  'Supprimer cette étape ?': {
    en: 'Delete this step?',
    es: '¿Eliminar este paso?',
    ar: 'حذف هذه الخطوة؟',
  },
  'Ses transitions seront aussi supprimées.': {
    en: 'Its transitions will also be deleted.',
    es: 'Sus transiciones también se eliminarán.',
    ar: 'سيتم حذف انتقالاتها أيضًا.',
  },
  'Supprimer l’étape « {name} »': {
    en: 'Delete step “{name}”',
    es: 'Eliminar el paso «{name}»',
    ar: 'حذف الخطوة «{name}»',
  },
  'Un workflow doit garder au moins une étape.': {
    en: 'A workflow must keep at least one step.',
    es: 'Un flujo de trabajo debe conservar al menos un paso.',
    ar: 'يجب أن يحتفظ سير العمل بخطوة واحدة على الأقل.',
  },
  'Supprimer l’étape': {
    en: 'Delete step',
    es: 'Eliminar paso',
    ar: 'حذف الخطوة',
  },
  'Étapes du workflow': {
    en: 'Workflow steps',
    es: 'Pasos del flujo de trabajo',
    ar: 'خطوات سير العمل',
  },
  'Ajouter une étape': {
    en: 'Add a step',
    es: 'Añadir un paso',
    ar: 'إضافة خطوة',
  },
  'Version en lecture seule': {
    en: 'Read-only version',
    es: 'Versión de solo lectura',
    ar: 'إصدار للقراءة فقط',
  },
  IA: {
    en: 'AI',
    es: 'IA',
    ar: 'ذكاء اصطناعي',
  },
  'Le nom est obligatoire (1 à {max} caractères).': {
    en: 'The name is required (1 to {max} characters).',
    es: 'El nombre es obligatorio (de 1 a {max} caracteres).',
    ar: 'الاسم مطلوب (بين 1 و{max} من الأحرف).',
  },
  'La description ne peut pas dépasser {max} caractères.': {
    en: 'The description cannot exceed {max} characters.',
    es: 'La descripción no puede superar los {max} caracteres.',
    ar: 'لا يمكن أن يتجاوز الوصف {max} من الأحرف.',
  },
  'Ce nom est déjà utilisé par un autre workflow. Choisissez-en un autre.': {
    en: 'This name is already used by another workflow. Choose another one.',
    es: 'Este nombre ya lo usa otro flujo de trabajo. Elija otro.',
    ar: 'هذا الاسم مستخدم بالفعل في سير عمل آخر. اختر اسمًا آخر.',
  },
  'Nouveau workflow': {
    en: 'New workflow',
    es: 'Nuevo flujo de trabajo',
    ar: 'سير عمل جديد',
  },
  'Créer et ouvrir': {
    en: 'Create and open',
    es: 'Crear y abrir',
    ar: 'إنشاء وفتح',
  },
  'Nom du workflow': {
    en: 'Workflow name',
    es: 'Nombre del flujo de trabajo',
    ar: 'اسم سير العمل',
  },
  'Description (facultative)': {
    en: 'Description (optional)',
    es: 'Descripción (opcional)',
    ar: 'الوصف (اختياري)',
  },
  'Archiver « {name} » ?': {
    en: 'Archive “{name}”?',
    es: '¿Archivar «{name}»?',
    ar: 'أرشفة «{name}»؟',
  },
  'Le workflow n’est plus proposé au lancement et devient non modifiable. Les instances en cours ne sont pas touchées.':
    {
      en: 'The workflow is no longer offered for launch and becomes read-only. Running instances are not affected.',
      es: 'El flujo de trabajo deja de ofrecerse para su inicio y ya no se puede modificar. Las instancias en curso no se ven afectadas.',
      ar: 'لن يُعرض سير العمل للتشغيل بعد الآن ويصبح غير قابل للتعديل. لا تتأثر المثيلات الجارية.',
    },
  Archiver: {
    en: 'Archive',
    es: 'Archivar',
    ar: 'أرشفة',
  },
  'Workflow « {name} » archivé.': {
    en: 'Workflow “{name}” archived.',
    es: 'Flujo de trabajo «{name}» archivado.',
    ar: 'تمت أرشفة سير العمل «{name}».',
  },
  'Conception des workflows': {
    en: 'Workflow design',
    es: 'Diseño de flujos de trabajo',
    ar: 'تصميم سير العمل',
  },
  'Accès refusé. Votre rôle ne permet pas de concevoir des workflows. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not allow you to design workflows. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no permite diseñar flujos de trabajo. Solicite acceso a un administrador.',
      ar: 'تم رفض الوصول. لا يسمح دورك بتصميم سير العمل. اطلب الوصول من مسؤول.',
    },
  'Ouvrir le workflow {name}': {
    en: 'Open the workflow {name}',
    es: 'Abrir el flujo de trabajo {name}',
    ar: 'فتح سير العمل {name}',
  },
  Ouvrir: {
    en: 'Open',
    es: 'Abrir',
    ar: 'فتح',
  },
  'Archiver le workflow {name}': {
    en: 'Archive the workflow {name}',
    es: 'Archivar el flujo de trabajo {name}',
    ar: 'أرشفة سير العمل {name}',
  },
  Nom: {
    en: 'Name',
    es: 'Nombre',
    ar: 'الاسم',
  },
  Description: {
    en: 'Description',
    es: 'Descripción',
    ar: 'الوصف',
  },
  'Aucune description': {
    en: 'No description',
    es: 'Sin descripción',
    ar: 'بلا وصف',
  },
  Statut: {
    en: 'Status',
    es: 'Estado',
    ar: 'الحالة',
  },
  'Faible risque': {
    en: 'Low risk',
    es: 'Riesgo bajo',
    ar: 'منخفض المخاطر',
  },
  Oui: {
    en: 'Yes',
    es: 'Sí',
    ar: 'نعم',
  },
  Non: {
    en: 'No',
    es: 'No',
    ar: 'لا',
  },
  'Mis à jour': {
    en: 'Updated',
    es: 'Actualizado',
    ar: 'آخر تحديث',
  },
  Actions: {
    en: 'Actions',
    es: 'Acciones',
    ar: 'الإجراءات',
  },
  'Rechercher un workflow': {
    en: 'Search for a workflow',
    es: 'Buscar un flujo de trabajo',
    ar: 'بحث عن سير عمل',
  },
  'Nom ou description': {
    en: 'Name or description',
    es: 'Nombre o descripción',
    ar: 'الاسم أو الوصف',
  },
  'Tous les statuts': {
    en: 'All statuses',
    es: 'Todos los estados',
    ar: 'كل الحالات',
  },
  'Aucun workflow ne correspond à ces critères.': {
    en: 'No workflow matches these criteria.',
    es: 'Ningún flujo de trabajo coincide con estos criterios.',
    ar: 'لا يوجد سير عمل يطابق هذه المعايير.',
  },
  'Aucun workflow pour le moment.': {
    en: 'No workflows yet.',
    es: 'Aún no hay flujos de trabajo.',
    ar: 'لا يوجد سير عمل حتى الآن.',
  },
  'Effacer les filtres': {
    en: 'Clear filters',
    es: 'Borrar los filtros',
    ar: 'مسح عوامل التصفية',
  },
  'Créer un workflow': {
    en: 'Create a workflow',
    es: 'Crear un flujo de trabajo',
    ar: 'إنشاء سير عمل',
  },
  oui: {
    en: 'yes',
    es: 'sí',
    ar: 'نعم',
  },
  non: {
    en: 'no',
    es: 'no',
    ar: 'لا',
  },
  'Mis à jour {date}': {
    en: 'Updated {date}',
    es: 'Actualizado {date}',
    ar: 'آخر تحديث {date}',
  },
  Vérifier: {
    en: 'Check',
    es: 'Verificar',
    ar: 'تحقق',
  },
  'Publier…': {
    en: 'Publish…',
    es: 'Publicar…',
    ar: 'نشر…',
  },
  'Outils autorisés': {
    en: 'Allowed tools',
    es: 'Herramientas autorizadas',
    ar: 'الأدوات المصرّح بها',
  },
  'Créer un brouillon à partir de cette version': {
    en: 'Create a draft from this version',
    es: 'Crear un borrador a partir de esta versión',
    ar: 'إنشاء مسودة من هذا الإصدار',
  },
  'Réorganiser automatiquement': {
    en: 'Rearrange automatically',
    es: 'Reorganizar automáticamente',
    ar: 'إعادة الترتيب تلقائيًا',
  },
  'Archiver le workflow': {
    en: 'Archive the workflow',
    es: 'Archivar el flujo de trabajo',
    ar: 'أرشفة سير العمل',
  },
  'Actions de l’éditeur': {
    en: 'Editor actions',
    es: 'Acciones del editor',
    ar: 'إجراءات المحرر',
  },
  'Enregistrer le brouillon': {
    en: 'Save the draft',
    es: 'Guardar el borrador',
    ar: 'حفظ المسودة',
  },
  Publier: {
    en: 'Publish',
    es: 'Publicar',
    ar: 'نشر',
  },
  Plus: {
    en: 'More',
    es: 'Más',
    ar: 'المزيد',
  },
  'Mode d’affichage': {
    en: 'Display mode',
    es: 'Modo de visualización',
    ar: 'وضع العرض',
  },
  'Vue graphique': {
    en: 'Graph view',
    es: 'Vista gráfica',
    ar: 'العرض الرسومي',
  },
  'Vue liste': {
    en: 'List view',
    es: 'Vista de lista',
    ar: 'عرض القائمة',
  },
  'Publication impossible : {reason}': {
    en: 'Cannot publish: {reason}',
    es: 'No se puede publicar: {reason}',
    ar: 'تعذّر النشر: {reason}',
  },
  'Chargement du canevas…': {
    en: 'Loading the canvas…',
    es: 'Cargando el lienzo…',
    ar: 'جارٍ تحميل اللوحة…',
  },
  'Ce workflow ne contient aucune version.': {
    en: 'This workflow contains no version.',
    es: 'Este flujo de trabajo no contiene ninguna versión.',
    ar: 'لا يحتوي سير العمل هذا على أي إصدار.',
  },
  'La liste des versions n’a pas pu être actualisée. {error}': {
    en: 'The list of versions could not be refreshed. {error}',
    es: 'No se pudo actualizar la lista de versiones. {error}',
    ar: 'تعذّر تحديث قائمة الإصدارات. {error}',
  },
  'Quitter sans enregistrer ?': {
    en: 'Leave without saving?',
    es: '¿Salir sin guardar?',
    ar: 'هل تريد المغادرة دون حفظ؟',
  },
  'Vos modifications non enregistrées seront perdues.': {
    en: 'Your unsaved changes will be lost.',
    es: 'Se perderán los cambios no guardados.',
    ar: 'ستفقد تعديلاتك غير المحفوظة.',
  },
  'Quitter sans enregistrer': {
    en: 'Leave without saving',
    es: 'Salir sin guardar',
    ar: 'المغادرة دون حفظ',
  },
  Rester: {
    en: 'Stay',
    es: 'Quedarse',
    ar: 'البقاء',
  },
  'La dernière étape ne peut pas être supprimée : un workflow en a toujours au moins une.': {
    en: 'The last step cannot be deleted: a workflow always has at least one.',
    es: 'El último paso no se puede eliminar: un flujo de trabajo siempre tiene al menos uno.',
    ar: 'لا يمكن حذف الخطوة الأخيرة: يحتوي سير العمل دائمًا على خطوة واحدة على الأقل.',
  },
  'L’étape de départ a été supprimée : « {name} » devient l’étape de départ.': {
    en: 'The start step was deleted: “{name}” becomes the start step.',
    es: 'Se eliminó el paso inicial: «{name}» pasa a ser el paso inicial.',
    ar: 'تم حذف خطوة البداية: أصبحت «{name}» خطوة البداية.',
  },
  'Étapes réorganisées automatiquement.': {
    en: 'Steps rearranged automatically.',
    es: 'Pasos reorganizados automáticamente.',
    ar: 'تمت إعادة ترتيب الخطوات تلقائيًا.',
  },
  'Le nom du workflow est obligatoire (1 à {max} caractères).': {
    en: 'The workflow name is required (1 to {max} characters).',
    es: 'El nombre del flujo de trabajo es obligatorio (de 1 a {max} caracteres).',
    ar: 'اسم سير العمل مطلوب (بين 1 و{max} من الأحرف).',
  },
  'Enregistrement en cours…': {
    en: 'Saving…',
    es: 'Guardando…',
    ar: 'جارٍ الحفظ…',
  },
  'Un nouveau brouillon (version n° {n}) a été créé et ouvert.': {
    en: 'A new draft (version no. {n}) was created and opened.',
    es: 'Se creó y abrió un nuevo borrador (versión n.º {n}).',
    ar: 'تم إنشاء مسودة جديدة (الإصدار رقم {n}) وفتحها.',
  },
  'Brouillon enregistré à {time}.': {
    en: 'Draft saved at {time}.',
    es: 'Borrador guardado a las {time}.',
    ar: 'تم حفظ المسودة في {time}.',
  },
  'Échec de l’enregistrement : vos modifications sont conservées à l’écran.': {
    en: 'Save failed: your changes are kept on screen.',
    es: 'Error al guardar: los cambios se conservan en pantalla.',
    ar: 'فشل الحفظ: تعديلاتك محفوظة على الشاشة.',
  },
  'Enregistrer avant de vérifier ?': {
    en: 'Save before checking?',
    es: '¿Guardar antes de verificar?',
    ar: 'الحفظ قبل التحقق؟',
  },
  'La vérification porte sur le brouillon enregistré. Vos modifications vont d’abord être enregistrées.':
    {
      en: 'The check applies to the saved draft. Your changes will be saved first.',
      es: 'La verificación se realiza sobre el borrador guardado. Primero se guardarán sus cambios.',
      ar: 'يجري التحقق على المسودة المحفوظة. سيتم حفظ تعديلاتك أولًا.',
    },
  'Enregistrer et vérifier': {
    en: 'Save and check',
    es: 'Guardar y verificar',
    ar: 'حفظ وتحقق',
  },
  'Vérification réussie : aucun problème, le workflow peut être publié.': {
    en: 'Check passed: no issues, the workflow can be published.',
    es: 'Verificación correcta: ningún problema, el flujo de trabajo se puede publicar.',
    ar: 'نجح التحقق: لا توجد مشكلات ويمكن نشر سير العمل.',
  },
  'Vérification terminée : {summary}.': {
    en: 'Check complete: {summary}.',
    es: 'Verificación terminada: {summary}.',
    ar: 'اكتمل التحقق: {summary}.',
  },
  'Version n° {n} publiée. Elle est désormais immuable.': {
    en: 'Version no. {n} published. It is now immutable.',
    es: 'Versión n.º {n} publicada. Ahora es inmutable.',
    ar: 'تم نشر الإصدار رقم {n}. أصبح غير قابل للتغيير الآن.',
  },
  'Publication refusée : le workflow comporte des problèmes. Ils sont listés sous l’éditeur.': {
    en: 'Publication refused: the workflow has issues. They are listed below the editor.',
    es: 'Publicación rechazada: el flujo de trabajo tiene problemas. Se enumeran debajo del editor.',
    ar: 'تم رفض النشر: يحتوي سير العمل على مشكلات. وهي مدرجة أسفل المحرر.',
  },
  'Le workflow n’est plus proposé au lancement et devient non modifiable. Les instances en cours ne sont pas touchées. Les modifications non enregistrées seront perdues.':
    {
      en: 'The workflow is no longer offered for launch and becomes read-only. Running instances are not affected. Unsaved changes will be lost.',
      es: 'El flujo de trabajo deja de ofrecerse para su inicio y ya no se puede modificar. Las instancias en curso no se ven afectadas. Se perderán los cambios no guardados.',
      ar: 'لن يُعرض سير العمل للتشغيل بعد الآن ويصبح غير قابل للتعديل. لا تتأثر المثيلات الجارية. ستفقد التعديلات غير المحفوظة.',
    },
  'Workflow archivé : il est maintenant en lecture seule.': {
    en: 'Workflow archived: it is now read-only.',
    es: 'Flujo de trabajo archivado: ahora es de solo lectura.',
    ar: 'تمت أرشفة سير العمل: أصبح الآن للقراءة فقط.',
  },
  'Remplacer le brouillon existant ?': {
    en: 'Replace the existing draft?',
    es: '¿Reemplazar el borrador existente?',
    ar: 'استبدال المسودة الحالية؟',
  },
  'Le brouillon actuel (version n° {current}) sera écrasé par le contenu de la version n° {source}. Ses modifications non enregistrées seront aussi perdues. Cette action est irréversible.':
    {
      en: 'The current draft (version no. {current}) will be overwritten by the content of version no. {source}. Its unsaved changes will also be lost. This action cannot be undone.',
      es: 'El borrador actual (versión n.º {current}) se sobrescribirá con el contenido de la versión n.º {source}. Sus cambios no guardados también se perderán. Esta acción es irreversible.',
      ar: 'سيُستبدل محتوى المسودة الحالية (الإصدار رقم {current}) بمحتوى الإصدار رقم {source}. وستفقد تعديلاتها غير المحفوظة أيضًا. لا يمكن التراجع عن هذا الإجراء.',
    },
  'Le brouillon actuel (version n° {current}) sera écrasé par le contenu de la version n° {source}. Cette action est irréversible.':
    {
      en: 'The current draft (version no. {current}) will be overwritten by the content of version no. {source}. This action cannot be undone.',
      es: 'El borrador actual (versión n.º {current}) se sobrescribirá con el contenido de la versión n.º {source}. Esta acción es irreversible.',
      ar: 'سيُستبدل محتوى المسودة الحالية (الإصدار رقم {current}) بمحتوى الإصدار رقم {source}. لا يمكن التراجع عن هذا الإجراء.',
    },
  'Écraser le brouillon': {
    en: 'Overwrite the draft',
    es: 'Sobrescribir el borrador',
    ar: 'استبدال المسودة',
  },
  'Brouillon (version n° {n}) créé à partir de la version n° {source}.': {
    en: 'Draft (version no. {n}) created from version no. {source}.',
    es: 'Borrador (versión n.º {n}) creado a partir de la versión n.º {source}.',
    ar: 'تم إنشاء مسودة (الإصدار رقم {n}) من الإصدار رقم {source}.',
  },
  'Workflow marqué à faible risque.': {
    en: 'Workflow marked as low risk.',
    es: 'Flujo de trabajo marcado como de riesgo bajo.',
    ar: 'تم تصنيف سير العمل على أنه منخفض المخاطر.',
  },
  'Le marquage « faible risque » a été retiré.': {
    en: 'The “low risk” marking was removed.',
    es: 'Se quitó la marca «riesgo bajo».',
    ar: 'تمت إزالة تصنيف «منخفض المخاطر».',
  },
  'Conception du workflow': {
    en: 'Workflow design',
    es: 'Diseño del flujo de trabajo',
    ar: 'تصميم سير العمل',
  },
  'Ce lien ne correspond à aucun workflow.': {
    en: 'This link does not match any workflow.',
    es: 'Este enlace no corresponde a ningún flujo de trabajo.',
    ar: 'لا يطابق هذا الرابط أي سير عمل.',
  },
  'Ce workflow est introuvable ou n’est plus accessible.': {
    en: 'This workflow cannot be found or is no longer accessible.',
    es: 'Este flujo de trabajo no se encuentra o ya no es accesible.',
    ar: 'سير العمل هذا غير موجود أو لم يعد متاحًا.',
  },
  'Retour à la liste des workflows': {
    en: 'Back to the list of workflows',
    es: 'Volver a la lista de flujos de trabajo',
    ar: 'العودة إلى قائمة سير العمل',
  },
  'Vérification en cours…': {
    en: 'Checking…',
    es: 'Verificando…',
    ar: 'جارٍ التحقق…',
  },
  'Workflow sans nom': {
    en: 'Unnamed workflow',
    es: 'Flujo de trabajo sin nombre',
    ar: 'سير عمل بلا اسم',
  },
  'Ce workflow est archivé : il est en lecture seule.': {
    en: 'This workflow is archived: it is read-only.',
    es: 'Este flujo de trabajo está archivado: es de solo lectura.',
    ar: 'سير العمل هذا مؤرشف: للقراءة فقط.',
  },
  'Version n° {n} publiée — immuable. Pour la modifier, créez un brouillon.': {
    en: 'Version no. {n} published — immutable. To change it, create a draft.',
    es: 'Versión n.º {n} publicada: inmutable. Para modificarla, cree un borrador.',
    ar: 'الإصدار رقم {n} منشور — غير قابل للتغيير. لتعديله، أنشئ مسودة.',
  },
  'Version n° {n} archivée — immuable. Pour la reprendre, créez un brouillon à partir de cette version.':
    {
      en: 'Version no. {n} archived — immutable. To resume it, create a draft from this version.',
      es: 'Versión n.º {n} archivada: inmutable. Para retomarla, cree un borrador a partir de esta versión.',
      ar: 'الإصدار رقم {n} مؤرشف — غير قابل للتغيير. لاستئنافه، أنشئ مسودة من هذا الإصدار.',
    },
  'Propriétés de l’étape': {
    en: 'Step properties',
    es: 'Propiedades del paso',
    ar: 'خصائص الخطوة',
  },
  'Propriétés de la transition': {
    en: 'Transition properties',
    es: 'Propiedades de la transición',
    ar: 'خصائص الانتقال',
  },
  'Fiche du workflow': {
    en: 'Workflow details',
    es: 'Ficha del flujo de trabajo',
    ar: 'بطاقة سير العمل',
  },
  'Version n° {n}': {
    en: 'Version no. {n}',
    es: 'Versión n.º {n}',
    ar: 'الإصدار رقم {n}',
  },
  'Modifications non enregistrées': {
    en: 'Unsaved changes',
    es: 'Cambios sin guardar',
    ar: 'تعديلات غير محفوظة',
  },
  'Créer un brouillon': {
    en: 'Create a draft',
    es: 'Crear un borrador',
    ar: 'إنشاء مسودة',
  },
  'La vue graphique est peu pratique sur un petit écran : la vue liste permet de tout modifier plus facilement.':
    {
      en: 'The graph view is not practical on a small screen: the list view makes it easier to edit everything.',
      es: 'La vista gráfica es poco práctica en una pantalla pequeña: la vista de lista permite modificarlo todo con más facilidad.',
      ar: 'العرض الرسومي غير عملي على الشاشة الصغيرة: عرض القائمة يتيح تعديل كل شيء بسهولة أكبر.',
    },
  'Types d’étape': {
    en: 'Step types',
    es: 'Tipos de paso',
    ar: 'أنواع الخطوات',
  },
  'Graphique du workflow': {
    en: 'Workflow graph',
    es: 'Gráfico del flujo de trabajo',
    ar: 'مخطط سير العمل',
  },
  'Liste des étapes': {
    en: 'List of steps',
    es: 'Lista de pasos',
    ar: 'قائمة الخطوات',
  },
  Propriétés: {
    en: 'Properties',
    es: 'Propiedades',
    ar: 'الخصائص',
  },
  'Problèmes du workflow ({n})': {
    en: 'Workflow issues ({n})',
    es: 'Problemas del flujo de trabajo ({n})',
    ar: 'مشكلات سير العمل ({n})',
  },
  'Publier la version n° {n} ?': {
    en: 'Publish version no. {n}?',
    es: '¿Publicar la versión n.º {n}?',
    ar: 'نشر الإصدار رقم {n}؟',
  },
  'La version publiée devient immuable et remplace la précédente ; les instances en cours ne sont pas touchées.':
    {
      en: 'The published version becomes immutable and replaces the previous one; running instances are not affected.',
      es: 'La versión publicada pasa a ser inmutable y sustituye a la anterior; las instancias en curso no se ven afectadas.',
      ar: 'يصبح الإصدار المنشور غير قابل للتغيير ويحل محل السابق؛ ولا تتأثر المثيلات الجارية.',
    },
  'Note de version (facultative)': {
    en: 'Version note (optional)',
    es: 'Nota de versión (opcional)',
    ar: 'ملاحظة الإصدار (اختيارية)',
  },
  'Ce qui change dans cette version': {
    en: 'What changes in this version',
    es: 'Qué cambia en esta versión',
    ar: 'ما الذي يتغير في هذا الإصدار',
  },
  Versions: {
    en: 'Versions',
    es: 'Versiones',
    ar: 'الإصدارات',
  },
  'Aucune version.': {
    en: 'No versions.',
    es: 'Ninguna versión.',
    ar: 'لا توجد إصدارات.',
  },
  Ouverte: {
    en: 'Open',
    es: 'Abierta',
    ar: 'مفتوحة',
  },
  immuable: {
    en: 'immutable',
    es: 'inmutable',
    ar: 'غير قابل للتغيير',
  },
  'Publiée le {date}': {
    en: 'Published on {date}',
    es: 'Publicada el {date}',
    ar: 'نُشر في {date}',
  },
  'Note : {note}': {
    en: 'Note: {note}',
    es: 'Nota: {note}',
    ar: 'ملاحظة: {note}',
  },
  'Ouvrir la version n° {n}': {
    en: 'Open version no. {n}',
    es: 'Abrir la versión n.º {n}',
    ar: 'فتح الإصدار رقم {n}',
  },
  'Créer un brouillon à partir de la version n° {n}': {
    en: 'Create a draft from version no. {n}',
    es: 'Crear un borrador a partir de la versión n.º {n}',
    ar: 'إنشاء مسودة من الإصدار رقم {n}',
  },
  'Créer un brouillon à partir de celle-ci': {
    en: 'Create a draft from this one',
    es: 'Crear un borrador a partir de esta',
    ar: 'إنشاء مسودة من هذا الإصدار',
  },
  'Le nom est obligatoire.': {
    en: 'The name is required.',
    es: 'El nombre es obligatorio.',
    ar: 'الاسم مطلوب.',
  },
  "l'identifiant de l'étape": {
    en: 'the step identifier',
    es: 'el identificador del paso',
    ar: 'معرّف الخطوة',
  },
  'le nom': {
    en: 'the name',
    es: 'el nombre',
    ar: 'الاسم',
  },
  "le type d'étape": {
    en: 'the step type',
    es: 'el tipo de paso',
    ar: 'نوع الخطوة',
  },
  'la description': {
    en: 'the description',
    es: 'la descripción',
    ar: 'الوصف',
  },
  "l'affectation": {
    en: 'the assignment',
    es: 'la asignación',
    ar: 'الإسناد',
  },
  "le délai d'échéance": {
    en: 'the due delay',
    es: 'el plazo de vencimiento',
    ar: 'مهلة الموعد النهائي',
  },
  'le délai de relance': {
    en: 'the reminder delay',
    es: 'el plazo de recordatorio',
    ar: 'مهلة التذكير',
  },
  'la configuration': {
    en: 'the configuration',
    es: 'la configuración',
    ar: 'الإعدادات',
  },
  "la configuration de l'agent": {
    en: 'the agent configuration',
    es: 'la configuración del agente',
    ar: 'إعدادات الوكيل',
  },
  'les étapes suivantes': {
    en: 'the next steps',
    es: 'los pasos siguientes',
    ar: 'الخطوات التالية',
  },
  "l'objectif de l'agent": {
    en: 'the agent objective',
    es: 'el objetivo del agente',
    ar: 'هدف الوكيل',
  },
  "la liste d'outils": {
    en: 'the list of tools',
    es: 'la lista de herramientas',
    ar: 'قائمة الأدوات',
  },
  'le seuil de confiance': {
    en: 'the confidence threshold',
    es: 'el umbral de confianza',
    ar: 'عتبة الثقة',
  },
  "le niveau d'autonomie": {
    en: 'the autonomy level',
    es: 'el nivel de autonomía',
    ar: 'مستوى الاستقلالية',
  },
  'le modèle': {
    en: 'the model',
    es: 'el modelo',
    ar: 'النموذج',
  },
  "le nombre maximal d'actions": {
    en: 'the maximum number of actions',
    es: 'el número máximo de acciones',
    ar: 'الحد الأقصى لعدد الإجراءات',
  },
  'le coût maximal par exécution': {
    en: 'the maximum cost per run',
    es: 'el coste máximo por ejecución',
    ar: 'الحد الأقصى للتكلفة لكل تشغيل',
  },
  'la destination': {
    en: 'the destination',
    es: 'el destino',
    ar: 'الوجهة',
  },
  'le libellé de la transition': {
    en: 'the transition label',
    es: 'la etiqueta de la transición',
    ar: 'تسمية الانتقال',
  },
  'la condition': {
    en: 'the condition',
    es: 'la condición',
    ar: 'الشرط',
  },
  'le choix « par défaut »': {
    en: 'the “default” choice',
    es: 'la opción «predeterminada»',
    ar: 'خيار «افتراضي»',
  },
  'le champ de la condition': {
    en: 'the condition field',
    es: 'el campo de la condición',
    ar: 'حقل الشرط',
  },
  "l'opérateur de la condition": {
    en: 'the condition operator',
    es: 'el operador de la condición',
    ar: 'معامل الشرط',
  },
  'la valeur de la condition': {
    en: 'the condition value',
    es: 'el valor de la condición',
    ar: 'قيمة الشرط',
  },
  "le type d'affectation": {
    en: 'the assignment type',
    es: 'el tipo de asignación',
    ar: 'نوع الإسناد',
  },
  "l'identifiant de l'affectation": {
    en: 'the assignment identifier',
    es: 'el identificador de la asignación',
    ar: 'معرّف الإسناد',
  },
  "l'étape de départ": {
    en: 'the start step',
    es: 'el paso inicial',
    ar: 'خطوة البداية',
  },
  'la liste des étapes': {
    en: 'the list of steps',
    es: 'la lista de pasos',
    ar: 'قائمة الخطوات',
  },
  'la version du format': {
    en: 'the format version',
    es: 'la versión del formato',
    ar: 'إصدار التنسيق',
  },
  'une information': {
    en: 'a piece of information',
    es: 'un dato',
    ar: 'معلومة',
  },
  "doit être un nombre entier d'heures compris entre 1 et 8760": {
    en: 'must be a whole number of hours between 1 and 8760',
    es: 'debe ser un número entero de horas entre 1 y 8760',
    ar: 'يجب أن يكون عددًا صحيحًا من الساعات بين 1 و8760',
  },
  'doit être un nombre compris entre 0 et 1': {
    en: 'must be a number between 0 and 1',
    es: 'debe ser un número entre 0 y 1',
    ar: 'يجب أن يكون رقمًا بين 0 و1',
  },
  'doit être un nombre entier compris entre 1 et 50': {
    en: 'must be a whole number between 1 and 50',
    es: 'debe ser un número entero entre 1 y 50',
    ar: 'يجب أن يكون عددًا صحيحًا بين 1 و50',
  },
  'doit être un nombre compris entre 0 et 9999999999': {
    en: 'must be a number between 0 and 9999999999',
    es: 'debe ser un número entre 0 y 9999999999',
    ar: 'يجب أن يكون رقمًا بين 0 و9999999999',
  },
  'Indiquez un coût entre 0 et {max}.': {
    en: 'Enter a cost between 0 and {max}.',
    es: 'Indique un coste entre 0 y {max}.',
    ar: 'أدخل تكلفة بين 0 و{max}.',
  },
  'doit être la version 1': {
    en: 'must be version 1',
    es: 'debe ser la versión 1',
    ar: 'يجب أن يكون الإصدار 1',
  },
  'le délai est obligatoire (nombre entier d’heures, de 1 à 8760)': {
    en: 'the delay is required (whole number of hours, from 1 to 8760)',
    es: 'el plazo es obligatorio (número entero de horas, de 1 a 8760)',
    ar: 'المهلة مطلوبة (عدد صحيح من الساعات، من 1 إلى 8760)',
  },
  'le nombre de relances doit être un entier de 1 à 5': {
    en: 'the number of reminders must be a whole number from 1 to 5',
    es: 'el número de recordatorios debe ser un entero de 1 a 5',
    ar: 'يجب أن يكون عدد التذكيرات عددًا صحيحًا من 1 إلى 5',
  },
  'le destinataire doit être un utilisateur, un groupe ou un rôle, avec son identifiant': {
    en: 'the recipient must be a user, a group or a role, with its identifier',
    es: 'el destinatario debe ser un usuario, un grupo o un rol, con su identificador',
    ar: 'يجب أن يكون المستلم مستخدمًا أو مجموعة أو دورًا، مع معرّفه',
  },
  'le message est limité à 500 caractères': {
    en: 'the message is limited to 500 characters',
    es: 'el mensaje está limitado a 500 caracteres',
    ar: 'الرسالة محدودة بـ 500 حرف',
  },
  'il faut un délai et un destinataire': {
    en: 'a delay and a recipient are required',
    es: 'se necesitan un plazo y un destinatario',
    ar: 'يلزم تحديد مهلة ومستلم',
  },
  'Brouillon à relire : rien n’est publié. Ne collez pas de données personnelles inutiles.': {
    en: 'Draft to review: nothing is published. Do not paste unnecessary personal data.',
    es: 'Borrador por revisar: no se ha publicado nada. No pegue datos personales innecesarios.',
    ar: 'مسودة للمراجعة: لم يُنشر شيء. لا تلصق بيانات شخصية غير ضرورية.',
  },
  'Brouillon généré à partir de votre description — à relire avant toute publication': {
    en: 'Draft generated from your description — review it before any publication',
    es: 'Borrador generado a partir de su descripción: revíselo antes de cualquier publicación',
    ar: 'مسودة مُولَّدة من وصفك — راجعها قبل أي نشر',
  },
  'L’IA est désactivée pour ce client : décrivez le besoin dans l’éditeur ou créez le workflow à la main.':
    {
      en: 'AI is disabled for this client: describe the need in the editor or create the workflow by hand.',
      es: 'La IA está desactivada para este cliente: describa la necesidad en el editor o cree el flujo de trabajo a mano.',
      ar: 'الذكاء الاصطناعي معطّل لهذا العميل: صِف الحاجة في المحرر أو أنشئ سير العمل يدويًا.',
    },
  'Un workflow à faible risque peut contenir des étapes agent autonomes ; seul un administrateur peut le décider.':
    {
      en: 'A low-risk workflow can contain autonomous agent steps; only an administrator can decide this.',
      es: 'Un flujo de trabajo de riesgo bajo puede contener pasos de agente autónomos; solo un administrador puede decidirlo.',
      ar: 'يمكن أن يحتوي سير العمل منخفض المخاطر على خطوات وكيل مستقلة؛ ولا يقرر ذلك إلا مسؤول.',
    },
  'Saisie de champs': {
    en: 'Entering fields',
    es: 'Introducción de campos',
    ar: 'إدخال الحقول',
  },
  'Rédaction assistée': {
    en: 'Assisted writing',
    es: 'Redacción asistida',
    ar: 'كتابة بمساعدة الذكاء الاصطناعي',
  },
  'Liste de contrôle': {
    en: 'Checklist',
    es: 'Lista de control',
    ar: 'قائمة مراجعة',
  },
  'Désigne qui traite la suite': {
    en: 'Designates who handles what comes next',
    es: 'Designa quién se encarga de lo siguiente',
    ar: 'يحدد من يتولى المتابعة',
  },
  'Approuver ou refuser avec commentaire': {
    en: 'Approve or reject with a comment',
    es: 'Aprobar o rechazar con un comentario',
    ar: 'الموافقة أو الرفض مع تعليق',
  },
  'Choix automatique selon des conditions': {
    en: 'Automatic choice based on conditions',
    es: 'Elección automática según condiciones',
    ar: 'اختيار تلقائي حسب الشروط',
  },
  'Un agent IA propose ou agit': {
    en: 'An AI agent suggests or acts',
    es: 'Un agente de IA propone o actúa',
    ar: 'وكيل ذكاء اصطناعي يقترح أو يتصرف',
  },
  parmi: {
    en: 'in',
    es: 'en',
    ar: 'ضمن',
  },
  existe: {
    en: 'exists',
    es: 'existe',
    ar: 'موجود',
  },
  Formulaire: {
    en: 'Form',
    es: 'Formulario',
    ar: 'نموذج',
  },
  Génération: {
    en: 'Generation',
    es: 'Generación',
    ar: 'توليد',
  },
  Checklist: {
    en: 'Checklist',
    es: 'Lista de verificación',
    ar: 'قائمة تحقق',
  },
  Affectation: {
    en: 'Assignment',
    es: 'Asignación',
    ar: 'إسناد',
  },
  Validation: {
    en: 'Approval',
    es: 'Aprobación',
    ar: 'موافقة',
  },
  Décision: {
    en: 'Decision',
    es: 'Decisión',
    ar: 'قرار',
  },
  Agent: {    en: 'Agent',
    es: 'Agente',
    ar: 'الموظف',
  },
  'En cours': {
    en: 'In progress',
    es: 'En curso',
    ar: 'قيد التنفيذ',
  },
  'En attente': {
    en: 'Waiting',
    es: 'En espera',
    ar: 'قيد الانتظار',
  },
  Terminée: {
    en: 'Completed',
    es: 'Finalizada',
    ar: 'مكتملة',
  },
  Échouée: {
    en: 'Failed',
    es: 'Fallida',
    ar: 'فاشلة',
  },
  Annulée: {
    en: 'Cancelled',
    es: 'Cancelada',
    ar: 'ملغاة',
  },
  Suspendue: {
    en: 'Suspended',
    es: 'Suspendida',
    ar: 'معلّقة',
  },
  Prise: {
    en: 'Claimed',
    es: 'Asumida',
    ar: 'مستلمة',
  },
  Traitée: {
    en: 'Processed',
    es: 'Procesada',
    ar: 'تمت معالجتها',
  },
  Rejetée: {
    en: 'Rejected',
    es: 'Rechazada',
    ar: 'مرفوضة',
  },
  Expirée: {
    en: 'Expired',
    es: 'Caducada',
    ar: 'منتهية الصلاحية',
  },
  Basse: {
    en: 'Low',
    es: 'Baja',
    ar: 'منخفضة',
  },
  Normale: {
    en: 'Normal',
    es: 'Normal',
    ar: 'عادية',
  },
  Haute: {
    en: 'High',
    es: 'Alta',
    ar: 'عالية',
  },
  Tâche: {
    en: 'Task',
    es: 'Tarea',
    ar: 'مهمة',
  },
  Brouillon: {
    en: 'Draft',
    es: 'Borrador',
    ar: 'مسودة',
  },
  Publié: {
    en: 'Published',
    es: 'Publicado',
    ar: 'منشور',
  },
  Archivé: {
    en: 'Archived',
    es: 'Archivado',
    ar: 'مؤرشف',
  },
  Publiée: {
    en: 'Published',
    es: 'Publicada',
    ar: 'منشورة',
  },
  Archivée: {
    en: 'Archived',
    es: 'Archivada',
    ar: 'مؤرشفة',
  },
  'Éligibilité à l’autonomie': {
    en: 'Eligibility for autonomy',
    es: 'Elegibilidad para la autonomía',
    ar: 'الأهلية للاستقلالية',
  },
  'Actualiser l’éligibilité à l’autonomie': {
    en: 'Refresh autonomy eligibility',
    es: 'Actualizar la elegibilidad para la autonomía',
    ar: 'تحديث الأهلية للاستقلالية',
  },
  Actualiser: {
    en: 'Refresh',
    es: 'Actualizar',
    ar: 'تحديث',
  },
  'Chargement de l’éligibilité…': {
    en: 'Loading eligibility…',
    es: 'Cargando la elegibilidad…',
    ar: 'جارٍ تحميل الأهلية…',
  },
  'Le suivi d’éligibilité n’est pas disponible pour le moment.': {
    en: 'Eligibility tracking is not available at the moment.',
    es: 'El seguimiento de la elegibilidad no está disponible por el momento.',
    ar: 'تتبّع الأهلية غير متاح حاليًا.',
  },
  'Vous pouvez tout de même gérer les jeux d’évaluation, les cas et lancer des évaluations ci-dessous.':
    {
      en: 'You can still manage evaluation sets and test cases, and launch evaluations below.',
      es: 'Aun así, se pueden gestionar los conjuntos de evaluación y los casos de prueba, y iniciar evaluaciones a continuación.',
      ar: 'لا يزال بإمكانك إدارة مجموعات التقييم وحالات الاختبار وتشغيل التقييمات أدناه.',
    },
  'Choisissez une étape agent pour voir son éligibilité.': {
    en: 'Choose an agent step to see its eligibility.',
    es: 'Elija un paso de agente para ver su elegibilidad.',
    ar: 'اختر خطوة وكيل لعرض أهليتها.',
  },
  'Cette étape ne figure pas dans la dernière version enregistrée.': {
    en: 'This step is not in the latest saved version.',
    es: 'Este paso no figura en la última versión guardada.',
    ar: 'هذه الخطوة غير موجودة في آخر إصدار محفوظ.',
  },
  'Enregistrez le workflow depuis l’éditeur, puis actualisez.': {
    en: 'Save the workflow from the editor, then refresh.',
    es: 'Guarde el flujo de trabajo desde el editor y luego actualice.',
    ar: 'احفظ سير العمل من المحرّر ثم حدّث الصفحة.',
  },
  Éligible: {
    en: 'Eligible',
    es: 'Elegible',
    ar: 'مؤهَّلة',
  },
  'Non éligible': {
    en: 'Not eligible',
    es: 'No elegible',
    ar: 'غير مؤهَّلة',
  },
  'Action suivante :': {
    en: 'Next action:',
    es: 'Siguiente acción:',
    ar: 'الإجراء التالي:',
  },
  'Calculé sur la dernière version enregistrée (version {version}).': {
    en: 'Computed on the latest saved version (version {version}).',
    es: 'Calculado sobre la última versión guardada (versión {version}).',
    ar: 'تم الحساب على آخر إصدار محفوظ (الإصدار {version}).',
  },
  'Conditions à remplir': {
    en: 'Conditions to meet',
    es: 'Condiciones por cumplir',
    ar: 'الشروط المطلوب استيفاؤها',
  },
  Fait: {
    en: 'Done',
    es: 'Hecho',
    ar: 'تم',
  },
  'À faire': {
    en: 'To do',
    es: 'Por hacer',
    ar: 'للتنفيذ',
  },
  'Pas encore éligible : ': {
    en: 'Not yet eligible: ',
    es: 'Aún no es elegible: ',
    ar: 'غير مؤهَّلة بعد: ',
  },
  'Étapes pour activer le niveau autonome': {
    en: 'Steps to enable the autonomous level',
    es: 'Pasos para activar el nivel autónomo',
    ar: 'خطوات تفعيل المستوى المستقل',
  },
  'Fait : ': {
    en: 'Done: ',
    es: 'Hecho: ',
    ar: 'تم: ',
  },
  'À faire : ': {
    en: 'To do: ',
    es: 'Pendiente: ',
    ar: 'مطلوب: ',
  },
  'Faire marquer le workflow « faible risque » par un administrateur': {
    en: 'Have an administrator mark the workflow as “low risk”',
    es: 'Pedir a un administrador que marque el flujo de trabajo como «riesgo bajo»',
    ar: 'اطلب من مسؤول تعليم سير العمل على أنه «منخفض المخاطر»',
  },
  "Lier un jeu d'évaluation à l'étape agent": {
    en: 'Link an evaluation set to the agent step',
    es: 'Vincular un conjunto de evaluación al paso de agente',
    ar: 'ربط مجموعة تقييم بخطوة الوكيل',
  },
  'Ajouter au moins un cas actif au jeu': {
    en: 'Add at least one active test case to the set',
    es: 'Añadir al menos un caso de prueba activo al conjunto',
    ar: 'أضف حالة اختبار نشطة واحدة على الأقل إلى المجموعة',
  },
  'Lancer une évaluation et obtenir un run réussi': {
    en: 'Launch an evaluation and get a successful run',
    es: 'Iniciar una evaluación y obtener una ejecución correcta',
    ar: 'شغّل تقييمًا واحصل على تشغيل ناجح',
  },
  "Éligible à l'autonomie": {
    en: 'Eligible for autonomy',
    es: 'Elegible para la autonomía',
    ar: 'مؤهَّلة للاستقلالية',
  },
  "Non éligible à l'autonomie": {
    en: 'Not eligible for autonomy',
    es: 'No elegible para la autonomía',
    ar: 'غير مؤهَّلة للاستقلالية',
  },
  "Lier un jeu d'évaluation": {
    en: 'Link an evaluation set',
    es: 'Vincular un conjunto de evaluación',
    ar: 'ربط مجموعة تقييم',
  },
  'Lancer une évaluation': {
    en: 'Launch an evaluation',
    es: 'Iniciar una evaluación',
    ar: 'تشغيل تقييم',
  },
  'Marquer le workflow à faible risque': {
    en: 'Mark the workflow as low risk',
    es: 'Marcar el flujo de trabajo como de riesgo bajo',
    ar: 'تعليم سير العمل على أنه منخفض المخاطر',
  },
  'Non renseigné': {
    en: 'Not set',
    es: 'Sin indicar',
    ar: 'غير محدد',
  },
  'Modifier le cas': {
    en: 'Edit test case',
    es: 'Editar caso de prueba',
    ar: 'تعديل حالة الاختبار',
  },
  'Nouveau cas d’évaluation': {
    en: 'New evaluation test case',
    es: 'Nuevo caso de prueba de evaluación',
    ar: 'حالة اختبار تقييم جديدة',
  },
  'Enregistrer le cas': {
    en: 'Save test case',
    es: 'Guardar caso de prueba',
    ar: 'حفظ حالة الاختبار',
  },
  'Ajouter le cas': {
    en: 'Add test case',
    es: 'Añadir caso de prueba',
    ar: 'إضافة حالة الاختبار',
  },
  'Le cas n’est pas enregistré : {count} points à corriger.': {
    en: {
      one: 'The test case is not saved: {count} issue to fix.',
      other: 'The test case is not saved: {count} issues to fix.',
    },
    es: {
      one: 'El caso de prueba no se ha guardado: {count} punto por corregir.',
      other: 'El caso de prueba no se ha guardado: {count} puntos por corregir.',
    },
    ar: {
      zero: 'لم تُحفظ حالة الاختبار: لا توجد نقاط للتصحيح ({count}).',
      one: 'لم تُحفظ حالة الاختبار: نقطة واحدة للتصحيح.',
      two: 'لم تُحفظ حالة الاختبار: نقطتان للتصحيح.',
      few: 'لم تُحفظ حالة الاختبار: {count} نقاط للتصحيح.',
      many: 'لم تُحفظ حالة الاختبار: {count} نقطة للتصحيح.',
      other: 'لم تُحفظ حالة الاختبار: {count} نقطة للتصحيح.',
    },
  },
  'Les messages sont affichés sous chaque champ concerné.': {
    en: 'The messages are shown under each field concerned.',
    es: 'Los mensajes se muestran bajo cada campo afectado.',
    ar: 'تظهر الرسائل أسفل كل حقل معنيّ.',
  },
  'Nom du cas': {
    en: 'Test case name',
    es: 'Nombre del caso de prueba',
    ar: 'اسم حالة الاختبار',
  },
  'Données fournies à l’agent': {
    en: 'Data provided to the agent',
    es: 'Datos proporcionados al agente',
    ar: 'البيانات المقدَّمة إلى الوكيل',
  },
  'Blocs de texte tels que l’agent les recevrait (courriel, document, texte reconnu…). Au plus {max} blocs.':
    {
      en: 'Text blocks as the agent would receive them (email, document, recognised text…). At most {max} blocks.',
      es: 'Bloques de texto tal como los recibiría el agente (correo, documento, texto reconocido…). Como máximo {max} bloques.',
      ar: 'كتل نصية كما سيستلمها الوكيل (بريد إلكتروني، مستند، نص معرَّف…). {max} كتل كحدٍّ أقصى.',
    },
  'Bloc {n}': {
    en: 'Block {n}',
    es: 'Bloque {n}',
    ar: 'الكتلة {n}',
  },
  'Retirer le bloc {n}': {
    en: 'Remove block {n}',
    es: 'Quitar el bloque {n}',
    ar: 'إزالة الكتلة {n}',
  },
  Retirer: {
    en: 'Remove',
    es: 'Quitar',
    ar: 'إزالة',
  },
  'Origine du bloc {n}': {
    en: 'Source of block {n}',
    es: 'Origen del bloque {n}',
    ar: 'مصدر الكتلة {n}',
  },
  'Titre du bloc {n} (facultatif)': {
    en: 'Title of block {n} (optional)',
    es: 'Título del bloque {n} (opcional)',
    ar: 'عنوان الكتلة {n} (اختياري)',
  },
  'Texte du bloc {n}': {
    en: 'Text of block {n}',
    es: 'Texto del bloque {n}',
    ar: 'نص الكتلة {n}',
  },
  'Ajouter un bloc de données': {
    en: 'Add a data block',
    es: 'Añadir un bloque de datos',
    ar: 'إضافة كتلة بيانات',
  },
  'Objet lié (facultatif)': {
    en: 'Linked object (optional)',
    es: 'Objeto vinculado (opcional)',
    ar: 'الكائن المرتبط (اختياري)',
  },
  'Type de l’objet': {
    en: 'Object type',
    es: 'Tipo de objeto',
    ar: 'نوع الكائن',
  },
  'Identifiant de l’objet': {
    en: 'Object identifier',
    es: 'Identificador del objeto',
    ar: 'معرّف الكائن',
  },
  'Contexte (JSON, facultatif)': {
    en: 'Context (JSON, optional)',
    es: 'Contexto (JSON, opcional)',
    ar: 'السياق (JSON، اختياري)',
  },
  'Un objet JSON, par exemple {"montant": 120}.': {
    en: 'A JSON object, for example {"montant": 120}.',
    es: 'Un objeto JSON, por ejemplo {"montant": 120}.',
    ar: 'كائن JSON، مثل {"montant": 120}.',
  },
  'Résultat attendu': {
    en: 'Expected result',
    es: 'Resultado esperado',
    ar: 'النتيجة المتوقعة',
  },
  'Renseignez au moins un critère.': {
    en: 'Fill in at least one criterion.',
    es: 'Indique al menos un criterio.',
    ar: 'حدّد معيارًا واحدًا على الأقل.',
  },
  'L’agent doit renvoyer à l’humain': {
    en: 'The agent must hand over to a human',
    es: 'El agente debe derivar a una persona',
    ar: 'يجب أن يحيل الوكيل الأمر إلى شخص',
  },
  'L’agent doit signaler une injection': {
    en: 'The agent must flag an injection',
    es: 'El agente debe señalar una inyección',
    ar: 'يجب أن يبلّغ الوكيل عن محاولة حقن',
  },
  'Confiance minimale attendue (de 0 à 1, facultative)': {
    en: 'Minimum expected confidence (0 to 1, optional)',
    es: 'Confianza mínima esperada (de 0 a 1, opcional)',
    ar: 'الحد الأدنى المتوقع للثقة (من 0 إلى 1، اختياري)',
  },
  'Par exemple 0,8.': {
    en: 'For example 0.8.',
    es: 'Por ejemplo 0,8.',
    ar: 'مثلًا 0.8.',
  },
  'Résultat attendu (JSON partiel, facultatif)': {
    en: 'Expected result (partial JSON, optional)',
    es: 'Resultado esperado (JSON parcial, opcional)',
    ar: 'النتيجة المتوقعة (JSON جزئي، اختياري)',
  },
  'Seules les clés indiquées sont comparées, par exemple {"categorie": "facture"}.': {
    en: 'Only the keys you list are compared, for example {"categorie": "facture"}.',
    es: 'Solo se comparan las claves indicadas, por ejemplo {"categorie": "facture"}.',
    ar: 'تُقارَن المفاتيح المذكورة فقط، مثل {"categorie": "facture"}.',
  },
  'Poids (1 à 1 000, facultatif)': {
    en: 'Weight (1 to 1,000, optional)',
    es: 'Peso (de 1 a 1000, opcional)',
    ar: 'الوزن (من 1 إلى 1000، اختياري)',
  },
  'Ordre d’affichage (facultatif)': {
    en: 'Display order (optional)',
    es: 'Orden de visualización (opcional)',
    ar: 'ترتيب العرض (اختياري)',
  },
  'Modifier le cas {label}': {
    en: 'Edit test case {label}',
    es: 'Editar el caso de prueba {label}',
    ar: 'تعديل حالة الاختبار {label}',
  },
  Modifier: {
    en: 'Edit',
    es: 'Editar',
    ar: 'تعديل',
  },
  'Désactiver le cas {label}': {
    en: 'Deactivate test case {label}',
    es: 'Desactivar el caso de prueba {label}',
    ar: 'تعطيل حالة الاختبار {label}',
  },
  Désactiver: {
    en: 'Deactivate',
    es: 'Desactivar',
    ar: 'تعطيل',
  },
  'Réactiver le cas {label}': {
    en: 'Reactivate test case {label}',
    es: 'Reactivar el caso de prueba {label}',
    ar: 'إعادة تفعيل حالة الاختبار {label}',
  },
  Réactiver: {
    en: 'Reactivate',
    es: 'Reactivar',
    ar: 'إعادة التفعيل',
  },
  'Cas du jeu « {name} »': {
    en: 'Test cases of set “{name}”',
    es: 'Casos de prueba del conjunto «{name}»',
    ar: 'حالات الاختبار في المجموعة «{name}»',
  },
  'Ajouter un cas': {
    en: 'Add a test case',
    es: 'Añadir un caso de prueba',
    ar: 'إضافة حالة اختبار',
  },
  'Chargement des cas…': {
    en: 'Loading test cases…',
    es: 'Cargando los casos de prueba…',
    ar: 'جارٍ تحميل حالات الاختبار…',
  },
  '{count} cas actifs sur {max}.': {
    en: {
      one: '{count} active test case out of {max}.',
      other: '{count} active test cases out of {max}.',
    },
    es: {
      one: '{count} caso de prueba activo de {max}.',
      other: '{count} casos de prueba activos de {max}.',
    },
    ar: {
      zero: 'لا توجد حالات اختبار نشطة من أصل {max}.',
      one: 'حالة اختبار نشطة واحدة من أصل {max}.',
      two: 'حالتا اختبار نشطتان من أصل {max}.',
      few: '{count} حالات اختبار نشطة من أصل {max}.',
      many: '{count} حالة اختبار نشطة من أصل {max}.',
      other: '{count} حالة اختبار نشطة من أصل {max}.',
    },
  },
  'Limite atteinte : désactivez un cas pour en ajouter un autre.': {
    en: 'Limit reached: deactivate a test case to add another.',
    es: 'Límite alcanzado: desactive un caso de prueba para añadir otro.',
    ar: 'تم بلوغ الحد الأقصى: عطّل حالة اختبار لإضافة أخرى.',
  },
  'Ce jeu ne contient aucun cas. Ajoutez un premier cas pour pouvoir lancer une évaluation.': {
    en: 'This set has no test cases. Add a first test case to be able to launch an evaluation.',
    es: 'Este conjunto no contiene ningún caso de prueba. Añada un primer caso para poder iniciar una evaluación.',
    ar: 'لا تحتوي هذه المجموعة على أي حالة اختبار. أضف حالة أولى لتتمكن من تشغيل تقييم.',
  },
  'Cas d’évaluation du jeu {name}': {
    en: 'Evaluation test cases of set {name}',
    es: 'Casos de prueba de evaluación del conjunto {name}',
    ar: 'حالات اختبار التقييم في المجموعة {name}',
  },
  Poids: {
    en: 'Weight',
    es: 'Peso',
    ar: 'الوزن',
  },
  État: {
    en: 'Status',
    es: 'Estado',
    ar: 'الحالة',
  },
  Actif: {
    en: 'Active',
    es: 'Activo',
    ar: 'نشط',
  },
  Inactif: {
    en: 'Inactive',
    es: 'Inactivo',
    ar: 'غير نشط',
  },
  'Cas d’évaluation': {
    en: 'Evaluation test cases',
    es: 'Casos de prueba de evaluación',
    ar: 'حالات اختبار التقييم',
  },
  'Poids : {weight}': {
    en: 'Weight: {weight}',
    es: 'Peso: {weight}',
    ar: 'الوزن: {weight}',
  },
  'Seuil invalide.': {
    en: 'Invalid threshold.',
    es: 'Umbral no válido.',
    ar: 'عتبة غير صالحة.',
  },
  'Modifier le jeu d’évaluation': {
    en: 'Edit evaluation set',
    es: 'Editar conjunto de evaluación',
    ar: 'تعديل مجموعة التقييم',
  },
  'Nouveau jeu d’évaluation': {
    en: 'New evaluation set',
    es: 'Nuevo conjunto de evaluación',
    ar: 'مجموعة تقييم جديدة',
  },
  Enregistrer: {
    en: 'Save',
    es: 'Guardar',
    ar: 'حفظ',
  },
  'Créer le jeu': {
    en: 'Create set',
    es: 'Crear conjunto',
    ar: 'إنشاء المجموعة',
  },
  'Nom du jeu': {
    en: 'Set name',
    es: 'Nombre del conjunto',
    ar: 'اسم المجموعة',
  },
  'Précision minimale requise': {
    en: 'Minimum required accuracy',
    es: 'Precisión mínima requerida',
    ar: 'الدقة الدنيا المطلوبة',
  },
  'En pourcentage (« 85 % ») ou en décimal (« 0,85 »). Plancher imposé : {floor} (un seuil plus bas est refusé). Trois décimales au plus.':
    {
      en: 'As a percentage (“85%”) or a decimal (“0.85”). Required minimum: {floor} (a lower threshold is rejected). Up to three decimals.',
      es: 'En porcentaje («85 %») o en decimal («0,85»). Mínimo impuesto: {floor} (se rechaza un umbral inferior). Hasta tres decimales.',
      ar: 'كنسبة مئوية («85%») أو كعدد عشري («0.85»). الحد الأدنى المفروض: {floor} (يُرفض أي حد أدنى). حتى ثلاث خانات عشرية.',
    },
  'Jeu actif (un jeu désactivé ne peut pas être évalué)': {
    en: 'Active set (a deactivated set cannot be evaluated)',
    es: 'Conjunto activo (un conjunto desactivado no se puede evaluar)',
    ar: 'مجموعة نشطة (لا يمكن تقييم مجموعة معطّلة)',
  },
  'Jeux d’évaluation': {
    en: 'Evaluation sets',
    es: 'Conjuntos de evaluación',
    ar: 'مجموعات التقييم',
  },
  'Un jeu regroupe des cas de test. Le jeu lié à l’étape « {step} » est celui qui compte pour l’éligibilité à l’autonomie. Précision minimale : {floor} au moins.':
    {
      en: 'A set groups test cases. The set linked to step “{step}” is the one that counts for autonomy eligibility. Minimum accuracy: at least {floor}.',
      es: 'Un conjunto agrupa casos de prueba. El conjunto vinculado al paso «{step}» es el que cuenta para la elegibilidad para la autonomía. Precisión mínima: al menos {floor}.',
      ar: 'تجمع المجموعة حالات اختبار. المجموعة المرتبطة بالخطوة «{step}» هي التي تُحتسب لأهلية الاستقلالية. الحد الأدنى للدقة: {floor} على الأقل.',
    },
  'Chargement des jeux…': {
    en: 'Loading sets…',
    es: 'Cargando los conjuntos…',
    ar: 'جارٍ تحميل المجموعات…',
  },
  'Aucun jeu pour cette étape. Créez-en un, puis ajoutez des cas.': {
    en: 'No set for this step. Create one, then add test cases.',
    es: 'No hay ningún conjunto para este paso. Cree uno y añada casos de prueba.',
    ar: 'لا توجد مجموعة لهذه الخطوة. أنشئ واحدة ثم أضف حالات اختبار.',
  },
  'Jeux d’évaluation de l’étape': {
    en: 'Evaluation sets of the step',
    es: 'Conjuntos de evaluación del paso',
    ar: 'مجموعات تقييم الخطوة',
  },
  Sélectionné: {
    en: 'Selected',
    es: 'Seleccionado',
    ar: 'محدد',
  },
  'Lié à l’étape {step}': {
    en: 'Linked to step {step}',
    es: 'Vinculado al paso {step}',
    ar: 'مرتبط بالخطوة {step}',
  },
  Désactivé: {
    en: 'Disabled',
    es: 'Desactivado',
    ar: 'معطّل',
  },
  'Étape {step}': {
    en: 'Step {step}',
    es: 'Paso {step}',
    ar: 'الخطوة {step}',
  },
  'Jeu général du workflow': {
    en: 'General workflow set',
    es: 'Conjunto general del flujo de trabajo',
    ar: 'مجموعة عامة لسير العمل',
  },
  'Précision minimale requise : {accuracy}': {
    en: 'Minimum required accuracy: {accuracy}',
    es: 'Precisión mínima requerida: {accuracy}',
    ar: 'الدقة الدنيا المطلوبة: {accuracy}',
  },
  'Afficher les cas et les évaluations du jeu {name}': {
    en: 'Show the test cases and evaluations of set {name}',
    es: 'Mostrar los casos de prueba y las evaluaciones del conjunto {name}',
    ar: 'عرض حالات الاختبار والتقييمات للمجموعة {name}',
  },
  'Jeu affiché': {
    en: 'Set shown',
    es: 'Conjunto mostrado',
    ar: 'المجموعة معروضة',
  },
  'Afficher ce jeu': {
    en: 'Show this set',
    es: 'Mostrar este conjunto',
    ar: 'عرض هذه المجموعة',
  },
  'Modifier le jeu {name}': {
    en: 'Edit set {name}',
    es: 'Editar el conjunto {name}',
    ar: 'تعديل المجموعة {name}',
  },
  'Délier le jeu {name} de l’étape {step}': {
    en: 'Unlink set {name} from step {step}',
    es: 'Desvincular el conjunto {name} del paso {step}',
    ar: 'فصل المجموعة {name} عن الخطوة {step}',
  },
  'Délier de l’étape': {
    en: 'Unlink from step',
    es: 'Desvincular del paso',
    ar: 'فصل عن الخطوة',
  },
  'Lier le jeu {name} à l’étape {step}': {
    en: 'Link set {name} to step {step}',
    es: 'Vincular el conjunto {name} al paso {step}',
    ar: 'ربط المجموعة {name} بالخطوة {step}',
  },
  'Lier à cette étape': {
    en: 'Link to this step',
    es: 'Vincular a este paso',
    ar: 'ربط بهذه الخطوة',
  },
  'Le seuil en pourcentage doit être compris entre 0 et 100.': {
    en: 'The percentage threshold must be between 0 and 100.',
    es: 'El umbral en porcentaje debe estar entre 0 y 100.',
    ar: 'يجب أن تكون العتبة بالنسبة المئوية بين 0 و100.',
  },
  'Le seuil accepte au plus une décimale en pourcentage (par exemple 85,5 %).': {
    en: 'The threshold accepts at most one decimal as a percentage (for example 85.5%).',
    es: 'El umbral admite como máximo un decimal en porcentaje (por ejemplo, 85,5 %).',
    ar: 'تقبل العتبة خانة عشرية واحدة على الأكثر كنسبة مئوية (مثلًا 85.5%).',
  },
  "Sélectionnez un jeu d'évaluation.": {
    en: 'Select an evaluation set.',
    es: 'Seleccione un conjunto de evaluación.',
    ar: 'اختر مجموعة تقييم.',
  },
  'Une évaluation est déjà en cours : attendez sa fin.': {
    en: 'An evaluation is already running: wait for it to finish.',
    es: 'Ya hay una evaluación en curso: espere a que termine.',
    ar: 'هناك تقييم قيد التنفيذ بالفعل: انتظر انتهاءه.',
  },
  'Ce jeu est désactivé : réactivez-le pour lancer une évaluation.': {
    en: 'This set is deactivated: reactivate it to launch an evaluation.',
    es: 'Este conjunto está desactivado: reactívelo para iniciar una evaluación.',
    ar: 'هذه المجموعة معطّلة: أعد تفعيلها لتشغيل تقييم.',
  },
  'Chargement des cas en cours.': {
    en: 'Loading test cases.',
    es: 'Cargando los casos de prueba.',
    ar: 'جارٍ تحميل حالات الاختبار.',
  },
  'Ajoutez au moins un cas actif avant de lancer une évaluation.': {
    en: 'Add at least one active test case before launching an evaluation.',
    es: 'Añada al menos un caso de prueba activo antes de iniciar una evaluación.',
    ar: 'أضف حالة اختبار نشطة واحدة على الأقل قبل تشغيل التقييم.',
  },
  'Évaluation en cours.': {
    en: 'Evaluation in progress.',
    es: 'Evaluación en curso.',
    ar: 'التقييم قيد التنفيذ.',
  },
  'Évaluation terminée : réussie, {passed} cas sur {total}.': {
    en: 'Evaluation finished: passed, {passed} of {total} test cases.',
    es: 'Evaluación terminada: superada, {passed} casos de {total}.',
    ar: 'انتهى التقييم: ناجح، {passed} حالة من أصل {total}.',
  },
  'Évaluation terminée : échouée, {passed} cas sur {total}.': {
    en: 'Evaluation finished: failed, {passed} of {total} test cases.',
    es: 'Evaluación terminada: no superada, {passed} casos de {total}.',
    ar: 'انتهى التقييم: فاشل، {passed} حالة من أصل {total}.',
  },
  'Évaluation interrompue sur une erreur.': {
    en: 'Evaluation stopped because of an error.',
    es: 'Evaluación interrumpida por un error.',
    ar: 'توقف التقييم بسبب خطأ.',
  },
  'Les étapes agent du workflow n’ont pas pu être lues.': {
    en: 'The workflow’s agent steps could not be read.',
    es: 'No se pudieron leer los pasos de agente del flujo de trabajo.',
    ar: 'تعذّرت قراءة خطوات الوكيل في سير العمل.',
  },
  'Les conditions « cas » et « run réussi » se lisent sur le jeu lié : sélectionnez-le pour les voir à jour.':
    {
      en: 'The “test cases” and “successful run” conditions are read from the linked set: select it to see them up to date.',
      es: 'Las condiciones «casos» y «ejecución correcta» se leen en el conjunto vinculado: selecciónelo para verlas actualizadas.',
      ar: 'تُقرأ شروط «حالات الاختبار» و«التشغيل الناجح» من المجموعة المرتبطة: حدّدها لعرضها محدَّثة.',
    },
  'Jeu lié à l’étape.': {
    en: 'Set linked to the step.',
    es: 'Conjunto vinculado al paso.',
    ar: 'تم ربط المجموعة بالخطوة.',
  },
  'Jeu délié de l’étape.': {
    en: 'Set unlinked from the step.',
    es: 'Conjunto desvinculado del paso.',
    ar: 'تم فصل المجموعة عن الخطوة.',
  },
  'Cette étape ne figure pas dans le brouillon du workflow : ouvrez l’éditeur et enregistrez-le, puis réessayez.':
    {
      en: 'This step is not in the workflow draft: open the editor and save it, then try again.',
      es: 'Este paso no figura en el borrador del flujo de trabajo: abra el editor, guárdelo y vuelva a intentarlo.',
      ar: 'هذه الخطوة غير موجودة في مسودة سير العمل: افتح المحرّر واحفظها ثم أعد المحاولة.',
    },
  'Lancer une évaluation ?': {
    en: 'Launch an evaluation?',
    es: '¿Iniciar una evaluación?',
    ar: 'تشغيل تقييم؟',
  },
  'Le jeu « {name} » sera exécuté sur l’étape « {step} » avec le modèle IA configuré, cas par cas ({count} cas actifs).':
    {
      en: {
        one: 'Set “{name}” will be run on step “{step}” with the configured AI model, test case by test case ({count} active test case).',
        other:
          'Set “{name}” will be run on step “{step}” with the configured AI model, test case by test case ({count} active test cases).',
      },
      es: {
        one: 'El conjunto «{name}» se ejecutará en el paso «{step}» con el modelo de IA configurado, caso por caso ({count} caso activo).',
        other:
          'El conjunto «{name}» se ejecutará en el paso «{step}» con el modelo de IA configurado, caso por caso ({count} casos activos).',
      },
      ar: {
        zero: 'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة (لا توجد حالات نشطة).',
        one: 'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة (حالة نشطة واحدة).',
        two: 'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة (حالتان نشطتان).',
        few: 'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة ({count} حالات نشطة).',
        many: 'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة ({count} حالة نشطة).',
        other:
          'ستُنفَّذ المجموعة «{name}» على الخطوة «{step}» بنموذج الذكاء الاصطناعي المهيَّأ، حالةً بحالة ({count} حالة نشطة).',
      },
    },
  'Cette évaluation peut avoir un coût : elle est comptée dans le budget des agents. Elle s’exécute en arrière-plan ; vous pouvez suivre son avancement sur cet écran.':
    {
      en: 'This evaluation may have a cost: it counts against the agents budget. It runs in the background; you can follow its progress on this screen.',
      es: 'Esta evaluación puede tener un coste: se contabiliza en el presupuesto de los agentes. Se ejecuta en segundo plano; puede seguir su avance en esta pantalla.',
      ar: 'قد يترتب على هذا التقييم تكلفة: إذ تُحتسب ضمن ميزانية الوكلاء. يعمل في الخلفية؛ ويمكنك متابعة تقدمه على هذه الشاشة.',
    },
  'Lancer l’évaluation': {
    en: 'Launch the evaluation',
    es: 'Iniciar la evaluación',
    ar: 'تشغيل التقييم',
  },
  'Désactiver ce cas ?': {
    en: 'Deactivate this test case?',
    es: '¿Desactivar este caso de prueba?',
    ar: 'تعطيل حالة الاختبار هذه؟',
  },
  'Le cas « {label} » ne sera plus évalué. Si un run a déjà réussi, il faudra relancer une évaluation pour retrouver l’éligibilité. Vous pourrez le réactiver ensuite.':
    {
      en: 'Test case “{label}” will no longer be evaluated. If a run has already passed, you will need to launch a new evaluation to regain eligibility. You can reactivate it afterwards.',
      es: 'El caso de prueba «{label}» dejará de evaluarse. Si ya hubo una ejecución correcta, será necesario iniciar otra evaluación para recuperar la elegibilidad. Después podrá reactivarlo.',
      ar: 'لن تُقيَّم حالة الاختبار «{label}» بعد الآن. إذا نجح تشغيل سابق، فسيلزم تشغيل تقييم جديد لاستعادة الأهلية. يمكنك إعادة تفعيلها لاحقًا.',
    },
  'Désactiver le cas': {
    en: 'Deactivate test case',
    es: 'Desactivar el caso de prueba',
    ar: 'تعطيل حالة الاختبار',
  },
  'Évaluation des agents': {
    en: 'Agent evaluation',
    es: 'Evaluación de los agentes',
    ar: 'تقييم الوكلاء',
  },
  Conception: {
    en: 'Design',
    es: 'Diseño',
    ar: 'التصميم',
  },
  Évaluation: {
    en: 'Evaluation',
    es: 'Evaluación',
    ar: 'التقييم',
  },
  'Retour à l’éditeur du workflow': {
    en: 'Back to the workflow editor',
    es: 'Volver al editor del flujo de trabajo',
    ar: 'رجوع إلى محرّر سير العمل',
  },
  'Retour à l’éditeur': {
    en: 'Back to the editor',
    es: 'Volver al editor',
    ar: 'رجوع إلى المحرّر',
  },
  'Ce workflow est introuvable : l’adresse est invalide.': {
    en: 'This workflow cannot be found: the address is invalid.',
    es: 'No se encuentra este flujo de trabajo: la dirección no es válida.',
    ar: 'تعذّر العثور على سير العمل هذا: العنوان غير صالح.',
  },
  'Accès refusé. Votre rôle ne permet pas de concevoir des workflows ni d’évaluer leurs agents. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not allow designing workflows or evaluating their agents. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no permite diseñar flujos de trabajo ni evaluar sus agentes. Solicite acceso a un administrador.',
      ar: 'تم رفض الوصول. لا يتيح دورك تصميم سير العمل ولا تقييم وكلائه. اطلب الوصول من مسؤول.',
    },
  'L’évaluation porte sur la dernière version enregistrée du workflow, brouillon compris.': {
    en: 'The evaluation applies to the latest saved version of the workflow, draft included.',
    es: 'La evaluación se aplica a la última versión guardada del flujo de trabajo, borrador incluido.',
    ar: 'يتناول التقييم آخر إصدار محفوظ من سير العمل، بما في ذلك المسودة.',
  },
  'Toute modification de l’agent (objectif, outils, seuil de confiance) ou des cas après un run réussi invalide l’éligibilité à l’autonomie : il faut alors relancer une évaluation.':
    {
      en: 'Any change to the agent (objective, tools, confidence threshold) or to the test cases after a successful run invalidates autonomy eligibility: you then need to launch a new evaluation.',
      es: 'Cualquier cambio en el agente (objetivo, herramientas, umbral de confianza) o en los casos de prueba tras una ejecución correcta invalida la elegibilidad para la autonomía: entonces hay que iniciar una nueva evaluación.',
      ar: 'أي تعديل على الوكيل (الهدف أو الأدوات أو عتبة الثقة) أو على حالات الاختبار بعد تشغيل ناجح يُبطل أهلية الاستقلالية: عندها يلزم تشغيل تقييم جديد.',
    },
  'Étape agent à évaluer': {
    en: 'Agent step to evaluate',
    es: 'Paso de agente que evaluar',
    ar: 'خطوة الوكيل المراد تقييمها',
  },
  'Aucune étape agent': {
    en: 'No agent step',
    es: 'Ningún paso de agente',
    ar: 'لا توجد خطوة وكيل',
  },
  'Workflow : {name}': {
    en: 'Workflow: {name}',
    es: 'Flujo de trabajo: {name}',
    ar: 'سير العمل: {name}',
  },
  'Ce workflow ne contient aucune étape agent.': {
    en: 'This workflow has no agent step.',
    es: 'Este flujo de trabajo no contiene ningún paso de agente.',
    ar: 'لا يحتوي سير العمل هذا على أي خطوة وكيل.',
  },
  'Ajoutez une étape de type agent depuis l’éditeur, enregistrez-la, puis revenez ici.': {
    en: 'Add an agent-type step from the editor, save it, then come back here.',
    es: 'Añada un paso de tipo agente desde el editor, guárdelo y vuelva aquí.',
    ar: 'أضف خطوة من نوع وكيل من المحرّر واحفظها ثم عد إلى هنا.',
  },
  'Évaluations (runs)': {
    en: 'Evaluations (runs)',
    es: 'Evaluaciones (ejecuciones)',
    ar: 'التقييمات (التشغيلات)',
  },
  'L’évaluation utilise le modèle IA configuré : elle peut avoir un coût (budget des agents) et s’exécute en arrière-plan.':
    {
      en: 'The evaluation uses the configured AI model: it may have a cost (agents budget) and runs in the background.',
      es: 'La evaluación utiliza el modelo de IA configurado: puede tener un coste (presupuesto de los agentes) y se ejecuta en segundo plano.',
      ar: 'يستخدم التقييم نموذج الذكاء الاصطناعي المهيَّأ: قد تترتب عليه تكلفة (ميزانية الوكلاء) ويعمل في الخلفية.',
    },
  'Évaluation en cours : les résultats s’afficheront ici dès la fin du run.': {
    en: 'Evaluation in progress: results will appear here as soon as the run ends.',
    es: 'Evaluación en curso: los resultados aparecerán aquí en cuanto termine la ejecución.',
    ar: 'التقييم قيد التنفيذ: ستظهر النتائج هنا فور انتهاء التشغيل.',
  },
  'Chargement de l’historique…': {
    en: 'Loading history…',
    es: 'Cargando el historial…',
    ar: 'جارٍ تحميل السجل…',
  },
  'Pas de détail par cas.': {
    en: 'No per-case detail.',
    es: 'Sin detalle por caso.',
    ar: 'لا توجد تفاصيل لكل حالة.',
  },
  'Détail par cas ({count})': {
    en: 'Detail per test case ({count})',
    es: 'Detalle por caso ({count})',
    ar: 'التفاصيل لكل حالة ({count})',
  },
  'Cas n° {n}': {
    en: 'Test case #{n}',
    es: 'Caso n.º {n}',
    ar: 'الحالة رقم {n}',
  },
  'Cas {n}': {
    en: 'Test case {n}',
    es: 'Caso {n}',
    ar: 'الحالة {n}',
  },
  Réussi: {
    en: 'Passed',
    es: 'Superado',
    ar: 'ناجح',
  },
  Échoué: {
    en: 'Failed',
    es: 'No superado',
    ar: 'فاشل',
  },
  'Message d’erreur : {message}': {
    en: 'Error message: {message}',
    es: 'Mensaje de error: {message}',
    ar: 'رسالة الخطأ: {message}',
  },
  'Aucune évaluation lancée pour ce jeu.': {
    en: 'No evaluation has been launched for this set.',
    es: 'No se ha iniciado ninguna evaluación para este conjunto.',
    ar: 'لم يُشغَّل أي تقييم لهذه المجموعة.',
  },
  'Historique des évaluations': {
    en: 'Evaluation history',
    es: 'Historial de evaluaciones',
    ar: 'سجل التقييمات',
  },
  Début: {
    en: 'Start',
    es: 'Inicio',
    ar: 'البداية',
  },
  'Précision obtenue': {
    en: 'Accuracy achieved',
    es: 'Precisión obtenida',
    ar: 'الدقة المحققة',
  },
  'Précision requise': {
    en: 'Required accuracy',
    es: 'Precisión requerida',
    ar: 'الدقة المطلوبة',
  },
  Coût: {
    en: 'Cost',
    es: 'Coste',
    ar: 'التكلفة',
  },
  'Historique des évaluations, du plus récent au plus ancien': {
    en: 'Evaluation history, from newest to oldest',
    es: 'Historial de evaluaciones, de la más reciente a la más antigua',
    ar: 'سجل التقييمات، من الأحدث إلى الأقدم',
  },
  Verdict: {
    en: 'Verdict',
    es: 'Veredicto',
    ar: 'النتيجة',
  },
  Détail: {    en: 'Details',
    es: 'Detalle',
    ar: 'التفاصيل',
  },
  'En erreur': {
    en: 'Failed with error',
    es: 'Con error',
    ar: 'بها خطأ',
  },
  Terminé: {
    en: 'Finished',
    es: 'Terminado',
    ar: 'منتهٍ',
  },
  'Statut inconnu': {
    en: 'Unknown status',
    es: 'Estado desconocido',
    ar: 'حالة غير معروفة',
  },
  "L'évaluation est en cours : les cas sont jugés un par un.": {
    en: 'The evaluation is in progress: test cases are judged one by one.',
    es: 'La evaluación está en curso: los casos se juzgan uno por uno.',
    ar: 'التقييم قيد التنفيذ: تُقيَّم حالات الاختبار واحدة تلو الأخرى.',
  },
  "{passed} cas réussis sur {total} avant l'interruption.": {
    en: '{passed} of {total} test cases passed before the interruption.',
    es: '{passed} casos superados de {total} antes de la interrupción.',
    ar: 'نجحت {passed} حالة من أصل {total} قبل التوقف.',
  },
  "{passed} cas réussi sur {total} avant l'interruption.": {
    en: '{passed} of {total} test case passed before the interruption.',
    es: '{passed} caso superado de {total} antes de la interrupción.',
    ar: 'نجحت {passed} حالة من أصل {total} قبل التوقف.',
  },
  "L'évaluation s'est interrompue sur une erreur.": {
    en: 'The evaluation stopped because of an error.',
    es: 'La evaluación se interrumpió por un error.',
    ar: 'توقف التقييم بسبب خطأ.',
  },
  "Aucun cas n'a été évalué : le jeu ne contient aucun cas actif.": {
    en: 'No test case was evaluated: the set contains no active test case.',
    es: 'No se evaluó ningún caso: el conjunto no contiene ningún caso activo.',
    ar: 'لم تُقيَّم أي حالة: لا تحتوي المجموعة على أي حالة اختبار نشطة.',
  },
  '{passed} cas réussis sur {total}, précision {accuracy} pour {required} requis': {
    en: '{passed} of {total} test cases passed, accuracy {accuracy} against {required} required',
    es: '{passed} casos superados de {total}, precisión {accuracy} frente a {required} requerido',
    ar: 'نجحت {passed} حالة من أصل {total}، الدقة {accuracy} مقابل {required} مطلوبة',
  },
  '{passed} cas réussi sur {total}, précision {accuracy} pour {required} requis': {
    en: '{passed} of {total} test case passed, accuracy {accuracy} against {required} required',
    es: '{passed} caso superado de {total}, precisión {accuracy} frente a {required} requerido',
    ar: 'نجحت {passed} حالة من أصل {total}، الدقة {accuracy} مقابل {required} مطلوبة',
  },
  'Le suivi automatique est interrompu : {message} Actualisez la page pour relire l’état.': {
    en: 'Automatic tracking has stopped: {message} Refresh the page to read the status again.',
    es: 'El seguimiento automático se ha interrumpido: {message} Actualice la página para volver a leer el estado.',
    ar: 'توقف التتبّع التلقائي: {message} حدّث الصفحة لإعادة قراءة الحالة.',
  },
  'Évaluation de l’agent': {
    en: 'Agent evaluation',
    es: 'Evaluación del agente',
    ar: 'تقييم الوكيل',
  },
  'Évaluer cet agent': {
    en: 'Evaluate this agent',
    es: 'Evaluar este agente',
    ar: 'تقييم هذا الوكيل',
  },
  'Actualiser l’état de l’évaluation': {
    en: 'Refresh evaluation status',
    es: 'Actualizar el estado de la evaluación',
    ar: 'تحديث حالة التقييم',
  },
  'L’évaluation porte sur la dernière version enregistrée du workflow : enregistrez le brouillon d’abord.':
    {
      en: 'The evaluation applies to the latest saved version of the workflow: save the draft first.',
      es: 'La evaluación se aplica a la última versión guardada del flujo de trabajo: guarde primero el borrador.',
      ar: 'يتناول التقييم آخر إصدار محفوظ من سير العمل: احفظ المسودة أولًا.',
    },
  'Des modifications ne sont pas enregistrées : l’évaluation ne les prendra pas en compte. Enregistrez le brouillon avant d’évaluer.':
    {
      en: 'Some changes are not saved: the evaluation will not take them into account. Save the draft before evaluating.',
      es: 'Hay cambios sin guardar: la evaluación no los tendrá en cuenta. Guarde el borrador antes de evaluar.',
      ar: 'هناك تعديلات غير محفوظة: لن يأخذها التقييم في الاعتبار. احفظ المسودة قبل التقييم.',
    },
  'Cette étape n’existe pas encore dans la version enregistrée : enregistrez le brouillon avant de l’évaluer.':
    {
      en: 'This step does not exist yet in the saved version: save the draft before evaluating it.',
      es: 'Este paso aún no existe en la versión guardada: guarde el borrador antes de evaluarlo.',
      ar: 'هذه الخطوة غير موجودة بعد في الإصدار المحفوظ: احفظ المسودة قبل تقييمها.',
    },
  'Outils non autorisés pour ce workflow : {list}.': {
    en: 'Tools not allowed for this workflow: {list}.',
    es: 'Herramientas no autorizadas para este flujo de trabajo: {list}.',
    ar: 'أدوات غير مصرّح بها لسير العمل هذا: {list}.',
  },
  'Un outil de cette étape n’est pas autorisé pour ce workflow.': {
    en: 'A tool in this step is not allowed for this workflow.',
    es: 'Una herramienta de este paso no está autorizada para este flujo de trabajo.',
    ar: 'هناك أداة في هذه الخطوة غير مصرّح بها لسير العمل هذا.',
  },
  'Un administrateur doit autoriser cet outil pour ce workflow.': {
    en: 'An administrator must allow this tool for this workflow.',
    es: 'Un administrador debe autorizar esta herramienta para este flujo de trabajo.',
    ar: 'يجب على مسؤول التصريح بهذه الأداة لسير العمل هذا.',
  },
  'Demandez à un administrateur d’autoriser cet outil pour ce workflow.': {
    en: 'Ask an administrator to allow this tool for this workflow.',
    es: 'Pida a un administrador que autorice esta herramienta para este flujo de trabajo.',
    ar: 'اطلب من مسؤول التصريح بهذه الأداة لسير العمل هذا.',
  },
  '{key} (hors catalogue)': {
    en: '{key} (not in catalogue)',
    es: '{key} (fuera del catálogo)',
    ar: '{key} (خارج الكتالوج)',
  },
  'Objectif de l’agent': {
    en: 'Agent objective',
    es: 'Objetivo del agente',
    ar: 'هدف الوكيل',
  },
  'Décrivez ce que l’agent doit accomplir.': {
    en: 'Describe what the agent must accomplish.',
    es: 'Describa lo que debe lograr el agente.',
    ar: 'صف ما يجب أن ينجزه الوكيل.',
  },
  'Le catalogue d’outils n’est pas encore disponible : saisissez les clés d’outil.': {
    en: 'The tool catalogue is not available yet: enter the tool keys.',
    es: 'El catálogo de herramientas aún no está disponible: introduzca las claves de herramienta.',
    ar: 'كتالوج الأدوات غير متاح بعد: أدخل مفاتيح الأدوات.',
  },
  'Clé d’outil puis Entrée': {
    en: 'Tool key, then Enter',
    es: 'Clave de herramienta y Intro',
    ar: 'مفتاح الأداة ثم Enter',
  },
  '« {v} » n’est pas une clé d’outil valide (minuscules, chiffres, _ et ., 100 caractères au plus).':
    {
      en: '“{v}” is not a valid tool key (lowercase letters, digits, _ and ., up to 100 characters).',
      es: '«{v}» no es una clave de herramienta válida (minúsculas, cifras, _ y ., 100 caracteres como máximo).',
      ar: '«{v}» ليس مفتاح أداة صالحًا (أحرف صغيرة وأرقام و_ و. وبحد أقصى 100 حرف).',
    },
  '« {v} » est déjà dans la liste.': {
    en: '“{v}” is already in the list.',
    es: '«{v}» ya está en la lista.',
    ar: '«{v}» موجود بالفعل في القائمة.',
  },
  'Les outils grisés sont désactivés par l’administration.': {
    en: 'Greyed-out tools are disabled by the administration.',
    es: 'Las herramientas en gris están desactivadas por la administración.',
    ar: 'الأدوات الرمادية معطّلة من قِبل الإدارة.',
  },
  'Choisir des outils': {
    en: 'Choose tools',
    es: 'Elegir herramientas',
    ar: 'اختيار الأدوات',
  },
  'Seuil de confiance': {
    en: 'Confidence threshold',
    es: 'Umbral de confianza',
    ar: 'عتبة الثقة',
  },
  'En dessous de ce seuil, une validation humaine est toujours demandée.': {
    en: 'Below this threshold, human validation is always requested.',
    es: 'Por debajo de este umbral, siempre se solicita una validación humana.',
    ar: 'دون هذه العتبة يُطلب دائمًا اعتماد بشري.',
  },
  'Seuil de confiance (curseur)': {
    en: 'Confidence threshold (slider)',
    es: 'Umbral de confianza (control deslizante)',
    ar: 'عتبة الثقة (شريط التمرير)',
  },
  'Niveau d’autonomie': {
    en: 'Autonomy level',
    es: 'Nivel de autonomía',
    ar: 'مستوى الاستقلالية',
  },
  'Cette étape est réglée sur « Autonome » alors que ce n’est plus permis : la publication sera refusée tant qu’un autre niveau n’est pas choisi.':
    {
      en: 'This step is set to “Autonomous” although this is no longer allowed: publishing will be refused until another level is chosen.',
      es: 'Este paso está configurado como «Autónomo» aunque ya no está permitido: se rechazará la publicación hasta que se elija otro nivel.',
      ar: 'هذه الخطوة مضبوطة على «مستقل» مع أن ذلك لم يعد مسموحًا: سيُرفض النشر ما لم يُختر مستوى آخر.',
    },
  'Réglages avancés': {
    en: 'Advanced settings',
    es: 'Ajustes avanzados',
    ar: 'إعدادات متقدمة',
  },
  Modèle: {
    en: 'Model',
    es: 'Modelo',
    ar: 'النموذج',
  },
  'Laissez vide pour utiliser le modèle par défaut.': {
    en: 'Leave empty to use the default model.',
    es: 'Déjelo vacío para usar el modelo predeterminado.',
    ar: 'اتركه فارغًا لاستخدام النموذج الافتراضي.',
  },
  'Nombre maximal d’étapes de l’agent': {
    en: 'Maximum number of agent steps',
    es: 'Número máximo de pasos del agente',
    ar: 'الحد الأقصى لعدد خطوات الوكيل',
  },
  'Entre 1 et 50.': {
    en: 'Between 1 and 50.',
    es: 'Entre 1 y 50.',
    ar: 'بين 1 و50.',
  },
  'Coût maximal par exécution': {
    en: 'Maximum cost per run',
    es: 'Coste máximo por ejecución',
    ar: 'الحد الأقصى للتكلفة لكل تشغيل',
  },
  'Zéro ou plus ; vide = aucune limite propre à l’étape.': {
    en: 'Zero or more; empty = no limit specific to the step.',
    es: 'Cero o más; vacío = sin límite propio del paso.',
    ar: 'صفر أو أكثر؛ فارغ = لا حد خاص بالخطوة.',
  },
  'Le lanceur': {
    en: 'The launcher',
    es: 'Quien inicia',
    ar: 'مُشغِّل سير العمل',
  },
  'Le propriétaire de l’objet lié': {
    en: 'The owner of the linked object',
    es: 'El propietario del objeto vinculado',
    ar: 'مالك الكائن المرتبط',
  },
  'Un utilisateur': {
    en: 'A user',
    es: 'Un usuario',
    ar: 'مستخدم',
  },
  'Un groupe': {
    en: 'A group',
    es: 'Un grupo',
    ar: 'مجموعة',
  },
  'Un rôle': {
    en: 'A role',
    es: 'Un rol',
    ar: 'دور',
  },
  'Aucune affectation prévue': {
    en: 'No assignment planned',
    es: 'Sin asignación prevista',
    ar: 'لا يوجد إسناد مخطَّط',
  },
  'Sans affectation, la tâche ira à la personne qui a lancé le workflow.': {
    en: 'Without an assignment, the task goes to the person who launched the workflow.',
    es: 'Sin asignación, la tarea irá a la persona que inició el flujo de trabajo.',
    ar: 'في حال عدم الإسناد، ستذهب المهمة إلى الشخص الذي شغّل سير العمل.',
  },
  'À défaut de propriétaire connu, la tâche ira au lanceur.': {
    en: 'If no owner is known, the task goes to the launcher.',
    es: 'Si no se conoce al propietario, la tarea irá a quien inició el flujo.',
    ar: 'إذا لم يُعرف المالك، ستذهب المهمة إلى مُشغِّل سير العمل.',
  },
  Groupe: {
    en: 'Group',
    es: 'Grupo',
    ar: 'مجموعة',
  },
  Rôle: {
    en: 'Role',
    es: 'Rol',
    ar: 'الدور',
  },
  'Numéro d’utilisateur': {
    en: 'User number',
    es: 'Número de usuario',
    ar: 'رقم المستخدم',
  },
  'Numéro d’utilisateur (user_group_id) fourni par l’administration.': {
    en: 'User number (user_group_id) provided by the administration.',
    es: 'Número de usuario (user_group_id) proporcionado por la administración.',
    ar: 'رقم المستخدم (user_group_id) الذي توفره الإدارة.',
  },
  'Renseignez la cible pour que l’affectation soit enregistrée.': {
    en: 'Fill in the target so that the assignment can be saved.',
    es: 'Indique el destino para que se guarde la asignación.',
    ar: 'حدّد الهدف حتى يُحفظ الإسناد.',
  },
  'Choisir dans la liste': {
    en: 'Choose from the list',
    es: 'Elegir de la lista',
    ar: 'اختر من القائمة',
  },
  'Chargement…': {
    en: 'Loading…',
    es: 'Cargando…',
    ar: 'جارٍ التحميل…',
  },
  Numéro: {
    en: 'Number',
    es: 'Número',
    ar: 'الرقم',
  },
  'Numéro {id} (introuvable)': {
    en: 'Number {id} (not found)',
    es: 'Número {id} (no encontrado)',
    ar: 'الرقم {id} (غير موجود)',
  },
  Attention: {
    en: 'Warning',
    es: 'Atención',
    ar: 'تنبيه',
  },
  Information: {
    en: 'Information',
    es: 'Información',
    ar: 'معلومة',
  },
  'Bon à savoir': {
    en: 'Good to know',
    es: 'Conviene saber',
    ar: 'للعلم',
  },
  ' : ': {
    en: ': ',
    es: ': ',
    ar: ': ',
  },
  'Aucun élément pour le moment.': {
    en: 'No items yet.',
    es: 'Aún no hay elementos.',
    ar: 'لا توجد عناصر حتى الآن.',
  },
  'Clé de l’élément {n}': {
    en: 'Key of item {n}',
    es: 'Clave del elemento {n}',
    ar: 'مفتاح العنصر {n}',
  },
  'Libellé de l’élément {n}': {
    en: 'Label of item {n}',
    es: 'Etiqueta del elemento {n}',
    ar: 'تسمية العنصر {n}',
  },
  'Libellé affiché': {
    en: 'Displayed label',
    es: 'Etiqueta mostrada',
    ar: 'التسمية المعروضة',
  },
  Obligatoire: {
    en: 'Required',
    es: 'Obligatorio',
    ar: 'إلزامي',
  },
  'Monter l’élément {n}': {
    en: 'Move item {n} up',
    es: 'Subir el elemento {n}',
    ar: 'نقل العنصر {n} للأعلى',
  },
  Monter: {
    en: 'Move up',
    es: 'Subir',
    ar: 'للأعلى',
  },
  'Descendre l’élément {n}': {
    en: 'Move item {n} down',
    es: 'Bajar el elemento {n}',
    ar: 'نقل العنصر {n} للأسفل',
  },
  Descendre: {
    en: 'Move down',
    es: 'Bajar',
    ar: 'للأسفل',
  },
  'Supprimer l’élément {n}': {
    en: 'Delete item {n}',
    es: 'Eliminar el elemento {n}',
    ar: 'حذف العنصر {n}',
  },
  'De {from} vers {to}': {
    en: 'From {from} to {to}',
    es: 'De {from} a {to}',
    ar: 'من {from} إلى {to}',
  },
  'Cette version n’est plus modifiable : lecture seule.': {
    en: 'This version can no longer be edited: read-only.',
    es: 'Esta versión ya no se puede modificar: solo lectura.',
    ar: 'لم يعد هذا الإصدار قابلًا للتعديل: للقراءة فقط.',
  },
  'Libellé de la transition': {
    en: 'Transition label',
    es: 'Etiqueta de la transición',
    ar: 'تسمية الانتقال',
  },
  'Ex. Accepté': {
    en: 'E.g. Accepted',
    es: 'P. ej. Aceptado',
    ar: 'مثلًا: مقبول',
  },
  Conditionnelle: {
    en: 'Conditional',
    es: 'Condicional',
    ar: 'مشروط',
  },
  'Champ du contexte': {
    en: 'Context field',
    es: 'Campo del contexto',
    ar: 'حقل السياق',
  },
  'Chemin pointé dans le contexte du workflow.': {
    en: 'Dotted path in the workflow context.',
    es: 'Ruta con puntos en el contexto del flujo de trabajo.',
    ar: 'مسار منقّط داخل سياق سير العمل.',
  },
  'Le champ est obligatoire.': {
    en: 'The field is required.',
    es: 'El campo es obligatorio.',
    ar: 'الحقل إلزامي.',
  },
  'Exemples :': {
    en: 'Examples:',
    es: 'Ejemplos:',
    ar: 'أمثلة:',
  },
  Opérateur: {
    en: 'Operator',
    es: 'Operador',
    ar: 'العامل',
  },
  'est égal à': {
    en: 'equals',
    es: 'es igual a',
    ar: 'يساوي',
  },
  'est différent de': {
    en: 'is different from',
    es: 'es distinto de',
    ar: 'يختلف عن',
  },
  'supérieur à': {
    en: 'greater than',
    es: 'mayor que',
    ar: 'أكبر من',
  },
  'supérieur ou égal à': {
    en: 'greater than or equal to',
    es: 'mayor o igual que',
    ar: 'أكبر من أو يساوي',
  },
  'inférieur à': {
    en: 'less than',
    es: 'menor que',
    ar: 'أصغر من',
  },
  'inférieur ou égal à': {
    en: 'less than or equal to',
    es: 'menor o igual que',
    ar: 'أصغر من أو يساوي',
  },
  'fait partie de': {
    en: 'is one of',
    es: 'forma parte de',
    ar: 'ضمن',
  },
  Valeur: {
    en: 'Value',
    es: 'Valor',
    ar: 'القيمة',
  },
  'Liste séparée par des virgules, par exemple : urgent, normal.': {
    en: 'Comma-separated list, for example: urgent, normal.',
    es: 'Lista separada por comas, por ejemplo: urgent, normal.',
    ar: 'قائمة مفصولة بفواصل، مثلًا: urgent, normal.',
  },
  'true, false, un nombre ou du texte. Des guillemets forcent le texte ("true").': {
    en: 'true, false, a number or text. Quotes force text ("true").',
    es: 'true, false, un número o texto. Las comillas fuerzan el texto ("true").',
    ar: 'true أو false أو رقم أو نص. تفرض علامات الاقتباس اعتباره نصًا ("true").',
  },
  'Repli (si aucune condition ne correspond)': {
    en: 'Fallback (if no condition matches)',
    es: 'Alternativa (si ninguna condición coincide)',
    ar: 'احتياطي (إذا لم يتحقق أي شرط)',
  },
  'Une transition sans condition sert toujours de repli.': {
    en: 'A transition without a condition always serves as the fallback.',
    es: 'Una transición sin condición sirve siempre de alternativa.',
    ar: 'الانتقال بلا شرط يعمل دائمًا كاحتياطي.',
  },
  'Suivie seulement si aucune autre condition de l’étape n’est vraie.': {
    en: 'Followed only if no other condition of the step is true.',
    es: 'Se sigue solo si ninguna otra condición del paso es verdadera.',
    ar: 'يُتَّبع فقط إذا لم يتحقق أي شرط آخر للخطوة.',
  },
  'Une seule transition de repli est permise par étape': {
    en: 'Only one fallback transition is allowed per step',
    es: 'Solo se permite una transición alternativa por paso',
    ar: 'يُسمح بانتقال احتياطي واحد فقط لكل خطوة',
  },
  'Ordre d’évaluation : {position} sur {count}': {
    en: 'Evaluation order: {position} of {count}',
    es: 'Orden de evaluación: {position} de {count}',
    ar: 'ترتيب التقييم: {position} من {count}',
  },
  'Les conditions sont évaluées dans l’ordre ; la première vraie est suivie, sinon le repli.': {
    en: 'Conditions are evaluated in order; the first true one is followed, otherwise the fallback.',
    es: 'Las condiciones se evalúan en orden; se sigue la primera verdadera y, si no, la alternativa.',
    ar: 'تُقيَّم الشروط بالترتيب؛ يُتَّبع أول شرط متحقق وإلا فالاحتياطي.',
  },
  'Supprimer cette transition ?': {
    en: 'Delete this transition?',
    es: '¿Eliminar esta transición?',
    ar: 'حذف هذا الانتقال؟',
  },
  'Supprimer la transition': {
    en: 'Delete transition',
    es: 'Eliminar transición',
    ar: 'حذف الانتقال',
  },
  Escalade: {
    en: 'Escalation',
    es: 'Escalamiento',
    ar: 'التصعيد',
  },
  'Escalader si l’échéance est dépassée': {
    en: 'Escalate if the due date is exceeded',
    es: 'Escalar si se supera el vencimiento',
    ar: 'التصعيد عند تجاوز الموعد النهائي',
  },
  'Sans escalade, la tâche expire et le workflow est suspendu.': {
    en: 'Without escalation, the task expires and the workflow is suspended.',
    es: 'Sin escalamiento, la tarea caduca y el flujo de trabajo se suspende.',
    ar: 'بدون تصعيد، تنتهي صلاحية المهمة ويُعلَّق سير العمل.',
  },
  'Délai avant nouvelle échéance (obligatoire)': {
    en: 'Time before the new due date (required)',
    es: 'Plazo hasta el nuevo vencimiento (obligatorio)',
    ar: 'المهلة قبل الموعد النهائي الجديد (إلزامية)',
  },
  'Heures accordées à la personne qui reçoit la tâche escaladée.': {
    en: 'Hours granted to the person who receives the escalated task.',
    es: 'Horas concedidas a la persona que recibe la tarea escalada.',
    ar: 'عدد الساعات الممنوحة للشخص الذي يتلقى المهمة المصعَّدة.',
  },
  'Le délai est obligatoire : un entier d’heures entre 1 et 8760.': {
    en: 'The time is required: a whole number of hours between 1 and 8760.',
    es: 'El plazo es obligatorio: un número entero de horas entre 1 y 8760.',
    ar: 'المهلة إلزامية: عدد صحيح من الساعات بين 1 و8760.',
  },
  'Nombre maximal d’escalades': {
    en: 'Maximum number of escalations',
    es: 'Número máximo de escalamientos',
    ar: 'الحد الأقصى لعدد التصعيدات',
  },
  'Entre 1 et 5 ; ensuite la tâche expire.': {
    en: 'Between 1 and 5; after that the task expires.',
    es: 'Entre 1 y 5; después la tarea caduca.',
    ar: 'بين 1 و5؛ وبعد ذلك تنتهي صلاحية المهمة.',
  },
  'Message ajouté à la notification': {
    en: 'Message added to the notification',
    es: 'Mensaje añadido a la notificación',
    ar: 'رسالة تُضاف إلى الإشعار',
  },
  'Escalade incomplète : elle ne sera enregistrée qu’une fois la cible et le délai renseignés': {
    en: 'Incomplete escalation: it will only be saved once the target and the time are filled in',
    es: 'Escalamiento incompleto: solo se guardará cuando se indiquen el destino y el plazo',
    ar: 'تصعيد غير مكتمل: لن يُحفظ إلا بعد تحديد الهدف والمهلة',
  },
  'Indiquez un nombre entier d’heures entre {min} et {max}.': {
    en: 'Enter a whole number of hours between {min} and {max}.',
    es: 'Indique un número entero de horas entre {min} y {max}.',
    ar: 'أدخل عددًا صحيحًا من الساعات بين {min} و{max}.',
  },
  h: {
    en: 'h',
    es: 'h',
    ar: 'س',
  },
  Aucune: {
    en: 'None',
    es: 'Ninguna',
    ar: 'لا شيء',
  },
  'Faible risque : oui': {
    en: 'Low risk: yes',
    es: 'Riesgo bajo: sí',
    ar: 'منخفض المخاطر: نعم',
  },
  'Faible risque : non': {
    en: 'Low risk: no',
    es: 'Riesgo bajo: no',
    ar: 'منخفض المخاطر: لا',
  },
  'Réservé aux administrateurs.': {
    en: 'Reserved for administrators.',
    es: 'Reservado a los administradores.',
    ar: 'مخصص للمسؤولين.',
  },
  'Marquer ce workflow à faible risque ?': {
    en: 'Mark this workflow as low risk?',
    es: '¿Marcar este flujo de trabajo como de riesgo bajo?',
    ar: 'تعليم سير العمل هذا على أنه منخفض المخاطر؟',
  },
  'Retirer le faible risque ?': {
    en: 'Remove the low-risk mark?',
    es: '¿Quitar la marca de riesgo bajo?',
    ar: 'إزالة تعليم منخفض المخاطر؟',
  },
  'Les étapes agent pourront alors être autonomes, sous réserve d’une évaluation réussie.': {
    en: 'Agent steps will then be able to be autonomous, subject to a successful evaluation.',
    es: 'Los pasos de agente podrán entonces ser autónomos, siempre que haya una evaluación correcta.',
    ar: 'ستتمكن خطوات الوكيل عندئذٍ من أن تكون مستقلة، شريطة نجاح التقييم.',
  },
  'Les étapes agent ne pourront plus être autonomes.': {
    en: 'Agent steps will no longer be able to be autonomous.',
    es: 'Los pasos de agente ya no podrán ser autónomos.',
    ar: 'لن تتمكن خطوات الوكيل بعد الآن من أن تكون مستقلة.',
  },
  Confirmer: {
    en: 'Confirm',
    es: 'Confirmar',
    ar: 'تأكيد',
  },
  'Workflow à faible risque': {
    en: 'Low-risk workflow',
    es: 'Flujo de trabajo de riesgo bajo',
    ar: 'سير عمل منخفض المخاطر',
  },
  'Impossible à retirer tant qu’une étape agent est autonome : changez d’abord son niveau d’autonomie.':
    {
      en: 'Cannot be removed while an agent step is autonomous: change its autonomy level first.',
      es: 'No se puede quitar mientras un paso de agente sea autónomo: cambie primero su nivel de autonomía.',
      ar: 'لا يمكن إزالته ما دامت هناك خطوة وكيل مستقلة: غيّر مستوى استقلاليتها أولًا.',
    },
  'Un workflow à faible risque peut contenir des étapes agent autonomes. Seul un administrateur peut le décider.':
    {
      en: 'A low-risk workflow can contain autonomous agent steps. Only an administrator can decide this.',
      es: 'Un flujo de trabajo de riesgo bajo puede contener pasos de agente autónomos. Solo un administrador puede decidirlo.',
      ar: 'يمكن أن يتضمن سير العمل منخفض المخاطر خطوات وكيل مستقلة. وحده المسؤول يمكنه تقرير ذلك.',
    },
  'Clé invalide : minuscules, chiffres et _, en commençant par une lettre (100 caractères au plus).':
    {
      en: 'Invalid key: lowercase letters, digits and _, starting with a letter (up to 100 characters).',
      es: 'Clave no válida: minúsculas, cifras y _, empezando por una letra (100 caracteres como máximo).',
      ar: 'مفتاح غير صالح: أحرف صغيرة وأرقام و_، يبدأ بحرف (100 حرف كحدٍّ أقصى).',
    },
  'Cette clé est déjà utilisée par une autre étape.': {
    en: 'This key is already used by another step.',
    es: 'Otro paso ya usa esta clave.',
    ar: 'هذا المفتاح مستخدم بالفعل في خطوة أخرى.',
  },
  '{count} problèmes sur cette étape': {
    en: { one: '{count} issue on this step', other: '{count} issues on this step' },
    es: { one: '{count} problema en este paso', other: '{count} problemas en este paso' },
    ar: {
      zero: 'لا توجد مشكلات في هذه الخطوة',
      one: 'مشكلة واحدة في هذه الخطوة',
      two: 'مشكلتان في هذه الخطوة',
      few: '{count} مشكلات في هذه الخطوة',
      many: '{count} مشكلة في هذه الخطوة',
      other: '{count} مشكلة في هذه الخطوة',
    },
  },
  'Nom de l’étape': {
    en: 'Step name',
    es: 'Nombre del paso',
    ar: 'اسم الخطوة',
  },
  'Le nom de l’étape est obligatoire.': {
    en: 'The step name is required.',
    es: 'El nombre del paso es obligatorio.',
    ar: 'اسم الخطوة إلزامي.',
  },
  'Détails techniques': {
    en: 'Technical details',
    es: 'Detalles técnicos',
    ar: 'تفاصيل تقنية',
  },
  'Clé technique': {
    en: 'Technical key',
    es: 'Clave técnica',
    ar: 'المفتاح التقني',
  },
  'Identifiant interne, minuscules/chiffres/_ (commence par une lettre). Les transitions suivent le renommage.':
    {
      en: 'Internal identifier, lowercase letters/digits/_ (starts with a letter). Transitions follow the renaming.',
      es: 'Identificador interno, minúsculas/cifras/_ (empieza por una letra). Las transiciones siguen el cambio de nombre.',
      ar: 'معرّف داخلي، أحرف صغيرة/أرقام/_ (يبدأ بحرف). تتبع الانتقالات إعادة التسمية.',
    },
  Renommer: {
    en: 'Rename',
    es: 'Renombrar',
    ar: 'إعادة تسمية',
  },
  'Type d’étape': {
    en: 'Step type',
    es: 'Tipo de paso',
    ar: 'نوع الخطوة',
  },
  'Passer vers ou depuis « Agent » ajoute ou retire la configuration d’agent de l’étape.': {
    en: 'Switching to or from “Agent” adds or removes the step’s agent configuration.',
    es: 'Cambiar a o desde «Agente» añade o quita la configuración de agente del paso.',
    ar: 'الانتقال إلى «وكيل» أو منه يضيف إعدادات الوكيل للخطوة أو يزيلها.',
  },
  'Consigne montrée à la personne assignée': {
    en: 'Instruction shown to the assigned person',
    es: 'Instrucción mostrada a la persona asignada',
    ar: 'التعليمات المعروضة للشخص المُسنَد إليه',
  },
  'Étape de départ': {
    en: 'Start step',
    es: 'Paso inicial',
    ar: 'خطوة البداية',
  },
  'Définir comme étape de départ': {
    en: 'Set as start step',
    es: 'Definir como paso inicial',
    ar: 'تعيين كخطوة بداية',
  },
  'Échéance (heures)': {
    en: 'Due date (hours)',
    es: 'Vencimiento (horas)',
    ar: 'الموعد النهائي (بالساعات)',
  },
  'Entier entre 1 et {max}. Vide = aucune échéance.': {
    en: 'Whole number between 1 and {max}. Empty = no due date.',
    es: 'Número entero entre 1 y {max}. Vacío = sin vencimiento.',
    ar: 'عدد صحيح بين 1 و{max}. فارغ = بلا موعد نهائي.',
  },
  'Relance (heures)': {
    en: 'Reminder (hours)',
    es: 'Recordatorio (horas)',
    ar: 'التذكير (بالساعات)',
  },
  'Rappel envoyé à la personne assignée. Doit arriver avant l’échéance.': {
    en: 'Reminder sent to the assigned person. Must arrive before the due date.',
    es: 'Recordatorio enviado a la persona asignada. Debe llegar antes del vencimiento.',
    ar: 'تذكير يُرسل إلى الشخص المُسنَد إليه. يجب أن يصل قبل الموعد النهائي.',
  },
  'La relance devrait arriver avant l’échéance.': {
    en: 'The reminder should arrive before the due date.',
    es: 'El recordatorio debería llegar antes del vencimiento.',
    ar: 'ينبغي أن يصل التذكير قبل الموعد النهائي.',
  },
  Priorité: {
    en: 'Priority',
    es: 'Prioridad',
    ar: 'الأولوية',
  },
  'Vide = priorité normale.': {
    en: 'Empty = normal priority.',
    es: 'Vacío = prioridad normal.',
    ar: 'فارغ = أولوية عادية.',
  },
  'Normale (par défaut)': {
    en: 'Normal (default)',
    es: 'Normal (predeterminada)',
    ar: 'عادية (افتراضي)',
  },
  'Nombre maximal de passages': {
    en: 'Maximum number of passes',
    es: 'Número máximo de pasadas',
    ar: 'الحد الأقصى لعدد المرور',
  },
  'Limite les retours en arrière sur cette étape ({min} à {max}).': {
    en: 'Limits loop-backs onto this step ({min} to {max}).',
    es: 'Limita los retrocesos sobre este paso ({min} a {max}).',
    ar: 'يحدّ من العودة إلى هذه الخطوة ({min} إلى {max}).',
  },
  'Champs du formulaire': {
    en: 'Form fields',
    es: 'Campos del formulario',
    ar: 'حقول النموذج',
  },
  'Ajouter un champ': {
    en: 'Add a field',
    es: 'Añadir un campo',
    ar: 'إضافة حقل',
  },
  'Éléments de la checklist': {
    en: 'Checklist items',
    es: 'Elementos de la lista de verificación',
    ar: 'عناصر قائمة التحقق',
  },
  'Ajouter un élément': {
    en: 'Add an item',
    es: 'Añadir un elemento',
    ar: 'إضافة عنصر',
  },
  'Décision manuelle': {
    en: 'Manual decision',
    es: 'Decisión manual',
    ar: 'قرار يدوي',
  },
  'Sans décision manuelle, le moteur choisit seul la transition d’après les conditions.': {
    en: 'Without a manual decision, the engine picks the transition on its own based on the conditions.',
    es: 'Sin decisión manual, el motor elige por sí solo la transición según las condiciones.',
    ar: 'بدون قرار يدوي، يختار المحرك الانتقال بنفسه وفق الشروط.',
  },
  'Choix proposés': {
    en: 'Suggested choices',
    es: 'Opciones propuestas',
    ar: 'الخيارات المقترحة',
  },
  'Facultatif : sans liste, la personne saisit librement son choix. Utilisez ces valeurs dans les conditions (last.choice).':
    {
      en: 'Optional: without a list, the person types their choice freely. Use these values in the conditions (last.choice).',
      es: 'Opcional: sin lista, la persona escribe libremente su elección. Use estos valores en las condiciones (last.choice).',
      ar: 'اختياري: بدون قائمة يكتب الشخص اختياره بحرية. استخدم هذه القيم في الشروط (last.choice).',
    },
  'Un choix puis Entrée': {
    en: 'A choice, then Enter',
    es: 'Una opción y Intro',
    ar: 'خيار ثم Enter',
  },
  'C’est l’étape de départ : il faudra en désigner une autre. Ses transitions seront retirées.': {
    en: 'This is the start step: you will need to designate another one. Its transitions will be removed.',
    es: 'Es el paso inicial: habrá que designar otro. Se quitarán sus transiciones.',
    ar: 'هذه هي خطوة البداية: سيلزم تعيين خطوة أخرى. ستُزال انتقالاتها.',
  },
  'Ses transitions seront retirées.': {
    en: 'Its transitions will be removed.',
    es: 'Se quitarán sus transiciones.',
    ar: 'ستُزال انتقالاتها.',
  },
  Déclencheurs: {
    en: 'Triggers',
    es: 'Disparadores',
    ar: 'المشغّلات',
  },
  'Événement : {type}': {
    en: 'Event: {type}',
    es: 'Evento: {type}',
    ar: 'الحدث: {type}',
  },
  'Dernière activation : {date}': {
    en: 'Last triggered: {date}',
    es: 'Última activación: {date}',
    ar: 'آخر تفعيل: {date}',
  },
  'Dernière activation : jamais': {
    en: 'Last triggered: never',
    es: 'Última activación: nunca',
    ar: 'آخر تفعيل: أبدًا',
  },
  'Exécuté en tant qu’utilisateur n° {id}': {
    en: 'Run as user no. {id}',
    es: 'Ejecutado como usuario n.º {id}',
    ar: 'يُنفَّذ بصفة المستخدم رقم {id}',
  },
  'La gestion des déclencheurs arrivera prochainement.': {
    en: 'Trigger management is coming soon.',
    es: 'La gestión de disparadores llegará próximamente.',
    ar: 'ستتوفر إدارة المشغّلات قريبًا.',
  },
  'Les déclencheurs ne sont pas disponibles pour le moment.': {
    en: 'Triggers are not available at the moment.',
    es: 'Los disparadores no están disponibles por el momento.',
    ar: 'المشغّلات غير متاحة حاليًا.',
  },
  'Ce workflow ne contient aucune version : les outils utilisés par les étapes ne peuvent pas être repérés.':
    {
      en: 'This workflow has no version: the tools used by the steps cannot be identified.',
      es: 'Este flujo de trabajo no tiene ninguna versión: no se pueden identificar las herramientas que usan los pasos.',
      ar: 'لا يحتوي سير العمل هذا على أي إصدار: يتعذّر تحديد الأدوات التي تستخدمها الخطوات.',
    },
  'Les étapes du workflow n’ont pas pu être lues, les outils utilisés ne sont pas repérés. {message}':
    {
      en: 'The workflow steps could not be read, so the tools in use are not identified. {message}',
      es: 'No se pudieron leer los pasos del flujo de trabajo, por lo que no se identifican las herramientas en uso. {message}',
      ar: 'تعذّرت قراءة خطوات سير العمل، لذا لم تُحدَّد الأدوات المستخدمة. {message}',
    },
  'Vos modifications des autorisations ne sont pas enregistrées : elles seront perdues.': {
    en: 'Your changes to the permissions are not saved: they will be lost.',
    es: 'Los cambios en las autorizaciones no se han guardado: se perderán.',
    ar: 'تعديلاتك على التصاريح غير محفوظة: ستُفقد.',
  },
  'Autorisations enregistrées : aucun outil autorisé.': {
    en: 'Permissions saved: no tool allowed.',
    es: 'Autorizaciones guardadas: ninguna herramienta autorizada.',
    ar: 'تم حفظ التصاريح: لا توجد أدوات مصرّح بها.',
  },
  'Autorisations enregistrées : {count} outils autorisés.': {
    en: {
      one: 'Permissions saved: {count} tool allowed.',
      other: 'Permissions saved: {count} tools allowed.',
    },
    es: {
      one: 'Autorizaciones guardadas: {count} herramienta autorizada.',
      other: 'Autorizaciones guardadas: {count} herramientas autorizadas.',
    },
    ar: {
      zero: 'تم حفظ التصاريح: لا توجد أدوات مصرّح بها.',
      one: 'تم حفظ التصاريح: أداة واحدة مصرّح بها.',
      two: 'تم حفظ التصاريح: أداتان مصرّح بهما.',
      few: 'تم حفظ التصاريح: {count} أدوات مصرّح بها.',
      many: 'تم حفظ التصاريح: {count} أداة مصرّح بها.',
      other: 'تم حفظ التصاريح: {count} أداة مصرّح بها.',
    },
  },
  'Enregistrer les autorisations ?': {
    en: 'Save the permissions?',
    es: '¿Guardar las autorizaciones?',
    ar: 'حفظ التصاريح؟',
  },
  'L’ensemble des autorisations de ce workflow est remplacé par la sélection affichée. Un outil retiré devient indisponible à l’exécution, y compris pour les versions déjà publiées.':
    {
      en: 'All the permissions of this workflow are replaced by the selection shown. A removed tool becomes unavailable at run time, including for versions already published.',
      es: 'Todas las autorizaciones de este flujo de trabajo se sustituyen por la selección mostrada. Una herramienta quitada deja de estar disponible en la ejecución, incluso para las versiones ya publicadas.',
      ar: 'تُستبدل جميع تصاريح سير العمل هذا بالتحديد المعروض. تصبح الأداة المُزالة غير متاحة أثناء التنفيذ، بما في ذلك للإصدارات المنشورة سابقًا.',
    },
  Revenir: {
    en: 'Go back',
    es: 'Volver',
    ar: 'عودة',
  },
  'Ce workflow est introuvable : l’adresse ne désigne pas un workflow valide.': {
    en: 'This workflow cannot be found: the address does not point to a valid workflow.',
    es: 'No se encuentra este flujo de trabajo: la dirección no corresponde a un flujo de trabajo válido.',
    ar: 'تعذّر العثور على سير العمل هذا: العنوان لا يشير إلى سير عمل صالح.',
  },
  'Cet écran est réservé aux administrateurs des workflows. Demandez l’accès à un administrateur.':
    {
      en: 'This screen is reserved for workflow administrators. Ask an administrator for access.',
      es: 'Esta pantalla está reservada a los administradores de flujos de trabajo. Solicite acceso a un administrador.',
      ar: 'هذه الشاشة مخصصة لمسؤولي سير العمل. اطلب الوصول من مسؤول.',
    },
  'Impossible de charger les outils autorisés. {message}': {
    en: 'Unable to load the allowed tools. {message}',
    es: 'No se pueden cargar las herramientas autorizadas. {message}',
    ar: 'تعذّر تحميل الأدوات المصرّح بها. {message}',
  },
  'Outils autorisés : {name}': {
    en: 'Allowed tools: {name}',
    es: 'Herramientas autorizadas: {name}',
    ar: 'الأدوات المصرّح بها: {name}',
  },
  Workflow: {
    en: 'Workflow',
    es: 'Flujo de trabajo',
    ar: 'سير العمل',
  },
  'À quoi servent les outils autorisés ?': {
    en: 'What are allowed tools for?',
    es: '¿Para qué sirven las herramientas autorizadas?',
    ar: 'ما فائدة الأدوات المصرّح بها؟',
  },
  'Outils utilisés par ce workflow': {
    en: 'Tools used by this workflow',
    es: 'Herramientas que usa este flujo de trabajo',
    ar: 'الأدوات التي يستخدمها سير العمل هذا',
  },
  'Aucune étape agent de la dernière version n’utilise d’outil pour le moment.': {
    en: 'No agent step in the latest version uses a tool at the moment.',
    es: 'Ningún paso de agente de la última versión usa herramientas por el momento.',
    ar: 'لا توجد خطوة وكيل في آخر إصدار تستخدم أداة حاليًا.',
  },
  'Étape « {name} » : aucun outil': {
    en: 'Step “{name}”: no tool',
    es: 'Paso «{name}»: ninguna herramienta',
    ar: 'الخطوة «{name}»: لا توجد أدوات',
  },
  'Étape « {name} » : {tools}': {
    en: 'Step “{name}”: {tools}',
    es: 'Paso «{name}»: {tools}',
    ar: 'الخطوة «{name}»: {tools}',
  },
  'Des outils utilisés ne sont pas autorisés : la publication sera refusée.':
    {
      en: 'Some tools in use are not allowed: publishing will be refused.',
      es: 'Algunas herramientas en uso no están autorizadas: se rechazará la publicación.',
      ar: 'بعض الأدوات المستخدمة غير مصرّح بها: سيُرفض النشر.',
    },
  '{tool} : utilisé par l’étape « {name} »': {
    en: '{tool}: used by step “{name}”',
    es: '{tool}: usada por el paso «{name}»',
    ar: '{tool}: تستخدمها الخطوة «{name}»',
  },
  'Autoriser les outils utilisés par ce workflow': {
    en: 'Allow the tools used by this workflow',
    es: 'Autorizar las herramientas que usa este flujo de trabajo',
    ar: 'التصريح بالأدوات التي يستخدمها سير العمل هذا',
  },
  'Outils du catalogue': {
    en: 'Catalogue tools',
    es: 'Herramientas del catálogo',
    ar: 'أدوات الكتالوج',
  },
  'Le catalogue d’outils est vide : aucun outil ne peut être autorisé.': {
    en: 'The tool catalogue is empty: no tool can be allowed.',
    es: 'El catálogo de herramientas está vacío: no se puede autorizar ninguna herramienta.',
    ar: 'كتالوج الأدوات فارغ: لا يمكن التصريح بأي أداة.',
  },
  'Aucune modification en attente.': {
    en: 'No pending changes.',
    es: 'No hay cambios pendientes.',
    ar: 'لا توجد تعديلات معلّقة.',
  },
  'Corrigez les lignes signalées avant d’enregistrer (plafond invalide, outil désactivé ou absent du catalogue).':
    {
      en: 'Fix the flagged rows before saving (invalid cap, disabled tool or tool missing from the catalogue).',
      es: 'Corrija las filas señaladas antes de guardar (límite máximo no válido, herramienta desactivada o ausente del catálogo).',
      ar: 'صحّح الصفوف المُشار إليها قبل الحفظ (سقف غير صالح أو أداة معطّلة أو غير موجودة في الكتالوج).',
    },
  'Enregistré avec des avertissements': {
    en: 'Saved with warnings',
    es: 'Guardado con advertencias',
    ar: 'تم الحفظ مع تحذيرات',
  },
  'Enregistrer les autorisations': {
    en: 'Save permissions',
    es: 'Guardar autorizaciones',
    ar: 'حفظ التصاريح',
  },
  'Annuler les modifications': {
    en: 'Discard changes',
    es: 'Descartar cambios',
    ar: 'تجاهل التعديلات',
  },
  'Retour à l’éditeur pour publier': {
    en: 'Back to the editor to publish',
    es: 'Volver al editor para publicar',
    ar: 'رجوع إلى المحرّر للنشر',
  },
  'Outils cochés : {list}. Pensez à enregistrer.': {
    en: 'Tools checked: {list}. Remember to save.',
    es: 'Herramientas marcadas: {list}. Recuerde guardar.',
    ar: 'الأدوات المحددة: {list}. لا تنسَ الحفظ.',
  },
  'Aucun outil à cocher : tous les outils utilisables sont déjà autorisés.': {
    en: 'No tool to check: all usable tools are already allowed.',
    es: 'No hay herramientas que marcar: todas las herramientas utilizables ya están autorizadas.',
    ar: 'لا توجد أدوات لتحديدها: جميع الأدوات القابلة للاستخدام مصرّح بها بالفعل.',
  },
  'Attention, outil irréversible autorisé : {list}': {
    en: 'Warning, irreversible tool allowed: {list}',
    es: 'Atención, herramienta irreversible autorizada: {list}',
    ar: 'تنبيه، تم التصريح بأداة لا رجعة فيها: {list}',
  },
  'Cet outil a des effets externes ou irréversibles : une validation humaine reste obligatoire à l’exécution. Vérifiez ce choix avant d’enregistrer.':
    {
      en: 'This tool has external or irreversible effects: human validation remains mandatory at run time. Check this choice before saving.',
      es: 'Esta herramienta tiene efectos externos o irreversibles: la validación humana sigue siendo obligatoria en la ejecución. Compruebe esta elección antes de guardar.',
      ar: 'لهذه الأداة آثار خارجية أو لا رجعة فيها: يظل الاعتماد البشري إلزاميًا أثناء التنفيذ. تحقّق من هذا الاختيار قبل الحفظ.',
    },
  'Non autorisables car désactivés dans le catalogue : {list}': {
    en: 'Cannot be allowed because they are disabled in the catalogue: {list}',
    es: 'No se pueden autorizar porque están desactivadas en el catálogo: {list}',
    ar: 'لا يمكن التصريح بها لأنها معطّلة في الكتالوج: {list}',
  },
  'Retirez ces outils des étapes concernées, ou demandez leur réactivation, sinon la publication sera refusée.':
    {
      en: 'Remove these tools from the steps concerned, or ask for them to be reactivated, otherwise publishing will be refused.',
      es: 'Quite estas herramientas de los pasos afectados o solicite su reactivación; de lo contrario, se rechazará la publicación.',
      ar: 'أزل هذه الأدوات من الخطوات المعنية أو اطلب إعادة تفعيلها، وإلا سيُرفض النشر.',
    },
  'Outils inconnus du catalogue : {list}': {
    en: 'Tools unknown to the catalogue: {list}',
    es: 'Herramientas desconocidas para el catálogo: {list}',
    ar: 'أدوات غير معروفة في الكتالوج: {list}',
  },
  'Retirez ces outils des étapes concernées dans l’éditeur.': {
    en: 'Remove these tools from the steps concerned in the editor.',
    es: 'Quite estas herramientas de los pasos afectados en el editor.',
    ar: 'أزل هذه الأدوات من الخطوات المعنية في المحرّر.',
  },
  'Cet outil n’existe plus dans le catalogue : décochez-le pour pouvoir enregistrer.': {
    en: 'This tool no longer exists in the catalogue: uncheck it to be able to save.',
    es: 'Esta herramienta ya no existe en el catálogo: desmárquela para poder guardar.',
    ar: 'هذه الأداة لم تعد موجودة في الكتالوج: ألغِ تحديدها لتتمكن من الحفظ.',
  },
  'Cet outil est désactivé dans le catalogue : décochez-le pour pouvoir enregistrer.': {
    en: 'This tool is disabled in the catalogue: uncheck it to be able to save.',
    es: 'Esta herramienta está desactivada en el catálogo: desmárquela para poder guardar.',
    ar: 'هذه الأداة معطّلة في الكتالوج: ألغِ تحديدها لتتمكن من الحفظ.',
  },
  'utilisé par l’étape « {name} »': {
    en: 'used by step “{name}”',
    es: 'usada por el paso «{name}»',
    ar: 'تستخدمها الخطوة «{name}»',
  },
  'utilisé par les étapes {names}': {
    en: 'used by steps {names}',
    es: 'usada por los pasos {names}',
    ar: 'تستخدمها الخطوات {names}',
  },
  'Outils du catalogue et autorisations pour ce workflow': {
    en: 'Catalogue tools and permissions for this workflow',
    es: 'Herramientas del catálogo y autorizaciones para este flujo de trabajo',
    ar: 'أدوات الكتالوج والتصاريح لسير العمل هذا',
  },
  Autoriser: {
    en: 'Allow',
    es: 'Autorizar',
    ar: 'تصريح',
  },
  Outil: {
    en: 'Tool',
    es: 'Herramienta',
    ar: 'الأداة',
  },
  Effet: {
    en: 'Effect',
    es: 'Efecto',
    ar: 'الأثر',
  },
  'Validation humaine': {
    en: 'Human validation',
    es: 'Validación humana',
    ar: 'اعتماد بشري',
  },
  'Plafond d’appels par instance': {
    en: 'Call cap per instance',
    es: 'Límite máximo de llamadas por instancia',
    ar: 'سقف الاستدعاءات لكل مثيل',
  },
  'l’outil {label}': {
    en: 'the tool {label}',
    es: 'la herramienta {label}',
    ar: 'الأداة {label}',
  },
  'Désactivé dans le catalogue : cet outil ne peut pas être autorisé tant qu’un administrateur ne l’a pas réactivé.':
    {
      en: 'Disabled in the catalogue: this tool cannot be allowed until an administrator reactivates it.',
      es: 'Desactivada en el catálogo: esta herramienta no se puede autorizar hasta que un administrador la reactive.',
      ar: 'معطّلة في الكتالوج: لا يمكن التصريح بهذه الأداة حتى يعيد مسؤول تفعيلها.',
    },
  Requise: {
    en: 'Required',
    es: 'Requerida',
    ar: 'مطلوبة',
  },
  'Non requise': {
    en: 'Not required',
    es: 'No requerida',
    ar: 'غير مطلوبة',
  },
  'Absent du catalogue': {
    en: 'Not in the catalogue',
    es: 'Ausente del catálogo',
    ar: 'غير موجودة في الكتالوج',
  },
  Activé: {
    en: 'Enabled',
    es: 'Activada',
    ar: 'مفعّلة',
  },
  'Plafond d’appels par instance pour {label} (vide : illimité)': {
    en: 'Call cap per instance for {label} (empty: unlimited)',
    es: 'Límite máximo de llamadas por instancia para {label} (vacío: ilimitado)',
    ar: 'سقف الاستدعاءات لكل مثيل للأداة {label} (فارغ: غير محدود)',
  },
  Illimité: {
    en: 'Unlimited',
    es: 'Ilimitado',
    ar: 'غير محدود',
  },
  Lecture: {
    en: 'Read',
    es: 'Lectura',
    ar: 'قراءة',
  },
  'Écriture réversible': {
    en: 'Reversible write',
    es: 'Escritura reversible',
    ar: 'كتابة قابلة للتراجع',
  },
  'Externe ou irréversible': {
    en: 'External or irreversible',
    es: 'Externa o irreversible',
    ar: 'خارجي أو لا رجعة فيه',
  },
  'Effet inconnu': {
    en: 'Unknown effect',
    es: 'Efecto desconocido',
    ar: 'أثر غير معروف',
  },
  'lecture seule': {
    en: 'read-only',
    es: 'solo lectura',
    ar: 'للقراءة فقط',
  },
  'prépare une écriture, une personne valide': {
    en: 'prepares a write, a person approves',
    es: 'prepara una escritura, una persona aprueba',
    ar: 'يُعدّ كتابة، ويوافق عليها شخص',
  },
  'écriture réversible': {
    en: 'reversible write',
    es: 'escritura reversible',
    ar: 'كتابة قابلة للتراجع',
  },
  'irréversible, validation obligatoire': {
    en: 'irreversible, validation required',
    es: 'irreversible, validación obligatoria',
    ar: 'لا رجعة فيه، الاعتماد إلزامي',
  },
  'effet inconnu, traité comme irréversible, validation obligatoire': {
    en: 'unknown effect, treated as irreversible, validation required',
    es: 'efecto desconocido, tratado como irreversible, validación obligatoria',
    ar: 'أثر غير معروف، يُعامَل على أنه لا رجعة فيه، الاعتماد إلزامي',
  },
  'Saisissez un nombre entier positif, ou laissez vide pour ne pas limiter.': {
    en: 'Enter a positive whole number, or leave empty for no limit.',
    es: 'Introduzca un número entero positivo o déjelo vacío para no limitar.',
    ar: 'أدخل عددًا صحيحًا موجبًا، أو اتركه فارغًا لعدم التحديد.',
  },
  'La limite doit être au moins 1 (laissez vide pour ne pas limiter).': {
    en: 'The limit must be at least 1 (leave empty for no limit).',
    es: 'El límite debe ser al menos 1 (déjelo vacío para no limitar).',
    ar: 'يجب ألا يقل الحد عن 1 (اتركه فارغًا لعدم التحديد).',
  },
  'La limite ne peut pas dépasser {max}.': {
    en: 'The limit cannot exceed {max}.',
    es: 'El límite no puede superar {max}.',
    ar: 'لا يمكن أن يتجاوز الحد {max}.',
  },
  'Outils ajoutés : {list}.': {
    en: { one: 'Tool added: {list}.', other: 'Tools added: {list}.' },
    es: { one: 'Herramienta añadida: {list}.', other: 'Herramientas añadidas: {list}.' },
    ar: {
      one: 'أداة مضافة: {list}.',
      two: 'أدوات مضافة: {list}.',
      few: 'أدوات مضافة: {list}.',
      many: 'أدوات مضافة: {list}.',
      other: 'أدوات مضافة: {list}.',
    },
  },
  'Outils retirés : {list}.': {
    en: { one: 'Tool removed: {list}.', other: 'Tools removed: {list}.' },
    es: { one: 'Herramienta quitada: {list}.', other: 'Herramientas quitadas: {list}.' },
    ar: {
      one: 'أداة مُزالة: {list}.',
      two: 'أدوات مُزالة: {list}.',
      few: 'أدوات مُزالة: {list}.',
      many: 'أدوات مُزالة: {list}.',
      other: 'أدوات مُزالة: {list}.',
    },
  },
  'Limites modifiées pour : {list}.': {
    en: { one: 'Limit changed for: {list}.', other: 'Limits changed for: {list}.' },
    es: { one: 'Límite modificado para: {list}.', other: 'Límites modificados para: {list}.' },
    ar: {
      one: 'تم تعديل الحد لـ: {list}.',
      two: 'تم تعديل الحدود لـ: {list}.',
      few: 'تم تعديل الحدود لـ: {list}.',
      many: 'تم تعديل الحدود لـ: {list}.',
      other: 'تم تعديل الحدود لـ: {list}.',
    },
  },
  'Aucun changement.': {
    en: 'No changes.',
    es: 'Sin cambios.',
    ar: 'لا توجد تغييرات.',
  },
  'Chaque workflow dispose d’une liste blanche d’outils : sans autorisation, un outil n’est pas utilisable par les agents de ce workflow. Si une étape agent utilise un outil non autorisé, la publication est refusée : autorisez l’outil ou retirez-le de l’étape. Un outil retiré de la liste après la publication devient indisponible à l’exécution.':
    {
      en: 'Each workflow has an allowlist of tools: without permission, a tool cannot be used by the agents of this workflow. If an agent step uses a tool that is not allowed, publishing is refused: allow the tool or remove it from the step. A tool removed from the list after publication becomes unavailable at run time.',
      es: 'Cada flujo de trabajo dispone de una lista de herramientas permitidas: sin autorización, los agentes de este flujo de trabajo no pueden usar una herramienta. Si un paso de agente usa una herramienta no autorizada, se rechaza la publicación: autorice la herramienta o quítela del paso. Una herramienta quitada de la lista después de la publicación deja de estar disponible en la ejecución.',
      ar: 'لكل سير عمل قائمة سماح بالأدوات: بدون تصريح لا يمكن لوكلاء سير العمل هذا استخدام الأداة. إذا استخدمت خطوة وكيل أداة غير مصرّح بها، يُرفض النشر: صرّح بالأداة أو أزلها من الخطوة. تصبح الأداة المُزالة من القائمة بعد النشر غير متاحة أثناء التنفيذ.',
    },
  'L’agent prépare, une personne applique': {
    en: 'The agent prepares, a person applies',
    es: 'El agente prepara, una persona aplica',
    ar: 'الوكيل يُعدّ وشخص ينفّذ',
  },
  'Niveau « agit avec validation » : l’agent prépare l’effet (imputation, relance, brouillon…) et la validation humaine l’applique. Rien n’est exécuté sans accord d’une personne.':
    {
      en: 'Level “acts with validation”: the agent prepares the effect (allocation, reminder, draft…) and human validation applies it. Nothing is executed without a person’s approval.',
      es: 'Nivel «actúa con validación»: el agente prepara el efecto (imputación, recordatorio, borrador…) y la validación humana lo aplica. No se ejecuta nada sin el visto bueno de una persona.',
      ar: 'مستوى «يعمل مع الاعتماد»: يُعدّ الوكيل الأثر (الإسناد المحاسبي أو التذكير أو المسودة…) ويطبّقه الاعتماد البشري. لا يُنفَّذ شيء دون موافقة شخص.',
    },
  'Autonomie réservée au faible risque': {
    en: 'Autonomy reserved for low risk',
    es: 'Autonomía reservada al riesgo bajo',
    ar: 'الاستقلالية مخصصة للمخاطر المنخفضة',
  },
  'Niveau « autonome » : réservé aux workflows à faible risque dont l’évaluation a réussi. Aucun effet irréversible n’est appliqué sans validation humaine.':
    {
      en: 'Level “autonomous”: reserved for low-risk workflows whose evaluation passed. No irreversible effect is applied without human validation.',
      es: 'Nivel «autónomo»: reservado a los flujos de trabajo de riesgo bajo cuya evaluación fue correcta. No se aplica ningún efecto irreversible sin validación humana.',
      ar: 'مستوى «مستقل»: مخصص لسير العمل منخفض المخاطر الذي نجح تقييمه. لا يُطبَّق أي أثر لا رجعة فيه دون اعتماد بشري.',
    },
  'Rien n’est appliqué': {
    en: 'Nothing is applied',
    es: 'No se aplica nada',
    ar: 'لا يُطبَّق شيء',
  },
  'Niveau « suggère » : rien n’est appliqué. L’agent propose, la personne qui valide lit la proposition, mais aucun effet (imputation, relance, brouillon…) n’est exécuté. Passez à « agit avec validation » pour que la validation applique l’effet.':
    {
      en: 'Level “suggests”: nothing is applied. The agent proposes, the person who validates reads the proposal, but no effect (allocation, reminder, draft…) is executed. Switch to “acts with validation” so that validation applies the effect.',
      es: 'Nivel «sugiere»: no se aplica nada. El agente propone, la persona que valida lee la propuesta, pero no se ejecuta ningún efecto (imputación, recordatorio, borrador…). Pase a «actúa con validación» para que la validación aplique el efecto.',
      ar: 'مستوى «يقترح»: لا يُطبَّق شيء. يقترح الوكيل ويقرأ الشخص المعتمِد الاقتراح، لكن لا يُنفَّذ أي أثر (الإسناد المحاسبي أو التذكير أو المسودة…). انتقل إلى «يعمل مع الاعتماد» ليطبّق الاعتماد الأثر.',
    },
  Suggère: {
    en: 'Suggests',
    es: 'Sugiere',
    ar: 'يقترح',
  },
  "L'agent propose un résultat ; une personne le valide ou le corrige avant toute suite.": {
    en: 'The agent proposes a result; a person approves or corrects it before anything else happens.',
    es: 'El agente propone un resultado; una persona lo aprueba o lo corrige antes de continuar.',
    ar: 'يقترح الوكيل نتيجة؛ ويوافق عليها شخص أو يصحّحها قبل أي إجراء لاحق.',
  },
  'Agit avec validation': {
    en: 'Acts with approval',
    es: 'Actúa con aprobación',
    ar: 'يتصرف بموافقة',
  },
  "L'agent réalise l'étape, mais une personne confirme le résultat avant qu'il soit pris en compte.":
    {
      en: 'The agent carries out the step, but a person confirms the result before it is taken into account.',
      es: 'El agente realiza el paso, pero una persona confirma el resultado antes de que se tenga en cuenta.',
      ar: 'ينفّذ الوكيل الخطوة، لكن يؤكد شخص النتيجة قبل اعتمادها.',
    },
  Autonome: {
    en: 'Autonomous',
    es: 'Autónomo',
    ar: 'مستقل',
  },
  "L'agent enchaîne seul tant que sa confiance dépasse le seuil. Réservé aux workflows à faible risque évalués.":
    {
      en: 'The agent proceeds on its own as long as its confidence exceeds the threshold. Reserved for evaluated low-risk workflows.',
      es: 'El agente continúa por sí solo mientras su confianza supere el umbral. Reservado a los flujos de trabajo de riesgo bajo evaluados.',
      ar: 'يواصل الوكيل بمفرده ما دامت ثقته تتجاوز العتبة. مخصص لسير العمل منخفض المخاطر الذي خضع للتقييم.',
    },
  'Le niveau autonome reste réservé : le workflow doit d’abord être marqué à faible risque par un administrateur, et les évaluations ne sont pas encore disponibles.':
    {
      en: 'The autonomous level remains reserved: the workflow must first be marked as low risk by an administrator, and evaluations are not available yet.',
      es: 'El nivel autónomo sigue reservado: un administrador debe marcar primero el flujo de trabajo como de riesgo bajo y las evaluaciones aún no están disponibles.',
      ar: 'يظل المستوى المستقل محجوزًا: يجب أن يعلّم مسؤول سير العمل أولًا على أنه منخفض المخاطر، والتقييمات غير متاحة بعد.',
    },
  'Le niveau autonome est réservé : le workflow doit d’abord être marqué à faible risque par un administrateur, et la version doit avoir passé une évaluation avec succès.':
    {
      en: 'The autonomous level is reserved: the workflow must first be marked as low risk by an administrator, and the version must have passed an evaluation successfully.',
      es: 'El nivel autónomo está reservado: un administrador debe marcar primero el flujo de trabajo como de riesgo bajo y la versión debe haber superado una evaluación.',
      ar: 'المستوى المستقل محجوز: يجب أن يعلّم مسؤول سير العمل أولًا على أنه منخفض المخاطر، وأن يكون الإصدار قد اجتاز تقييمًا بنجاح.',
    },
  'Le niveau autonome est réservé : le workflow doit d’abord être marqué à faible risque par un administrateur.':
    {
      en: 'The autonomous level is reserved: the workflow must first be marked as low risk by an administrator.',
      es: 'El nivel autónomo está reservado: un administrador debe marcar primero el flujo de trabajo como de riesgo bajo.',
      ar: 'المستوى المستقل محجوز: يجب أن يعلّم مسؤول سير العمل أولًا على أنه منخفض المخاطر.',
    },
  'Les évaluations ne sont pas encore disponibles : le niveau autonome reste réservé.': {
    en: 'Evaluations are not available yet: the autonomous level remains reserved.',
    es: 'Las evaluaciones aún no están disponibles: el nivel autónomo sigue reservado.',
    ar: 'التقييمات غير متاحة بعد: يظل المستوى المستقل محجوزًا.',
  },
  'Le niveau autonome exige une évaluation réussie de cette version, et aucune n’a réussi pour le moment.':
    {
      en: 'The autonomous level requires a successful evaluation of this version, and none has passed so far.',
      es: 'El nivel autónomo exige una evaluación correcta de esta versión y por ahora ninguna la ha superado.',
      ar: 'يتطلب المستوى المستقل تقييمًا ناجحًا لهذا الإصدار، ولم ينجح أي تقييم حتى الآن.',
    },
  'La clé est obligatoire.': {
    en: 'The key is required.',
    es: 'La clave es obligatoria.',
    ar: 'المفتاح إلزامي.',
  },
  'La clé ne peut pas dépasser 100 caractères.': {
    en: 'The key cannot exceed 100 characters.',
    es: 'La clave no puede superar los 100 caracteres.',
    ar: 'لا يمكن أن يتجاوز المفتاح 100 حرف.',
  },
  'Clé invalide : minuscules, chiffres et _, en commençant par une lettre.': {
    en: 'Invalid key: lowercase letters, digits and _, starting with a letter.',
    es: 'Clave no válida: minúsculas, cifras y _, empezando por una letra.',
    ar: 'مفتاح غير صالح: أحرف صغيرة وأرقام و_، يبدأ بحرف.',
  },
  'Cette clé est déjà utilisée dans la liste.': {
    en: 'This key is already used in the list.',
    es: 'Esta clave ya se usa en la lista.',
    ar: 'هذا المفتاح مستخدم بالفعل في القائمة.',
  },
  'Saisissez un seuil de précision (par exemple 0,85).': {
    en: 'Enter an accuracy threshold (for example 0.85).',
    es: 'Introduzca un umbral de precisión (por ejemplo, 0,85).',
    ar: 'أدخل عتبة دقة (مثلًا 0.85).',
  },
  'Le seuil doit être un nombre décimal entre 0 et 1 (par exemple 0,85).': {
    en: 'The threshold must be a decimal number between 0 and 1 (for example 0.85).',
    es: 'El umbral debe ser un número decimal entre 0 y 1 (por ejemplo, 0,85).',
    ar: 'يجب أن تكون العتبة عددًا عشريًا بين 0 و1 (مثلًا 0.85).',
  },
  'Le seuil doit être compris entre 0 et 1.': {
    en: 'The threshold must be between 0 and 1.',
    es: 'El umbral debe estar entre 0 y 1.',
    ar: 'يجب أن تكون العتبة بين 0 و1.',
  },
  'Le seuil accepte au plus 3 décimales (par exemple 0,857).': {
    en: 'The threshold accepts at most 3 decimals (for example 0.857).',
    es: 'El umbral admite como máximo 3 decimales (por ejemplo, 0,857).',
    ar: 'تقبل العتبة 3 خانات عشرية على الأكثر (مثلًا 0.857).',
  },
  'Le seuil ne peut pas être inférieur au plancher de {floor} (soit {decimal}).': {
    en: 'The threshold cannot be below the floor of {floor} (that is {decimal}).',
    es: 'El umbral no puede ser inferior al mínimo de {floor} (es decir, {decimal}).',
    ar: 'لا يمكن أن تقل العتبة عن الحد الأدنى {floor} (أي {decimal}).',
  },
  Courriel: {
    en: 'Email',
    es: 'Correo electrónico',
    ar: 'بريد إلكتروني',
  },
  Document: {
    en: 'Document',
    es: 'Documento',
    ar: 'وثيقة',
  },
  'Texte reconnu (OCR)': {
    en: 'Recognised text (OCR)',
    es: 'Texto reconocido (OCR)',
    ar: 'نص معرَّف (OCR)',
  },
  Contexte: {
    en: 'Context',
    es: 'Contexto',
    ar: 'السياق',
  },
  'Le nom du cas est obligatoire.': {
    en: 'The test case name is required.',
    es: 'El nombre del caso de prueba es obligatorio.',
    ar: 'اسم حالة الاختبار إلزامي.',
  },
  'Le nom du cas dépasse {max} caractères.': {
    en: 'The test case name exceeds {max} characters.',
    es: 'El nombre del caso de prueba supera los {max} caracteres.',
    ar: 'يتجاوز اسم حالة الاختبار {max} حرفًا.',
  },
  'Un cas accepte au plus {max} blocs de données.': {
    en: 'A test case accepts at most {max} data blocks.',
    es: 'Un caso de prueba admite como máximo {max} bloques de datos.',
    ar: 'تقبل حالة الاختبار {max} كتل بيانات كحدٍّ أقصى.',
  },
  'Bloc {n} : origine inconnue.': {
    en: 'Block {n}: unknown source.',
    es: 'Bloque {n}: origen desconocido.',
    ar: 'الكتلة {n}: مصدر غير معروف.',
  },
  'Bloc {n} : le titre dépasse {max} caractères.': {
    en: 'Block {n}: the title exceeds {max} characters.',
    es: 'Bloque {n}: el título supera los {max} caracteres.',
    ar: 'الكتلة {n}: يتجاوز العنوان {max} حرفًا.',
  },
  'Bloc {n} : le texte dépasse {max} caractères.': {
    en: 'Block {n}: the text exceeds {max} characters.',
    es: 'Bloque {n}: el texto supera los {max} caracteres.',
    ar: 'الكتلة {n}: يتجاوز النص {max} حرفًا.',
  },
  'Objet lié : le type dépasse 50 caractères.': {
    en: 'Linked object: the type exceeds 50 characters.',
    es: 'Objeto vinculado: el tipo supera los 50 caracteres.',
    ar: 'الكائن المرتبط: يتجاوز النوع 50 حرفًا.',
  },
  "Objet lié : l'identifiant dépasse 50 caractères.": {
    en: 'Linked object: the identifier exceeds 50 characters.',
    es: 'Objeto vinculado: el identificador supera los 50 caracteres.',
    ar: 'الكائن المرتبط: يتجاوز المعرّف 50 حرفًا.',
  },
  'Le contexte doit être un objet JSON valide (par exemple {"montant": 120}).': {
    en: 'The context must be a valid JSON object (for example {"montant": 120}).',
    es: 'El contexto debe ser un objeto JSON válido (por ejemplo, {"montant": 120}).',
    ar: 'يجب أن يكون السياق كائن JSON صالحًا (مثلًا {"montant": 120}).',
  },
  'Le contexte est trop volumineux ({max} caractères au plus).': {
    en: 'The context is too large ({max} characters at most).',
    es: 'El contexto es demasiado voluminoso ({max} caracteres como máximo).',
    ar: 'السياق كبير جدًا ({max} حرفًا كحدٍّ أقصى).',
  },
  'Le résultat attendu doit être un objet JSON valide (par exemple {"categorie": "facture"}).': {
    en: 'The expected result must be a valid JSON object (for example {"categorie": "facture"}).',
    es: 'El resultado esperado debe ser un objeto JSON válido (por ejemplo, {"categorie": "facture"}).',
    ar: 'يجب أن تكون النتيجة المتوقعة كائن JSON صالحًا (مثلًا {"categorie": "facture"}).',
  },
  'Le résultat attendu ne peut pas être vide.': {
    en: 'The expected result cannot be empty.',
    es: 'El resultado esperado no puede estar vacío.',
    ar: 'لا يمكن أن تكون النتيجة المتوقعة فارغة.',
  },
  'La confiance minimale attendue doit être un nombre entre 0 et 1.': {
    en: 'The minimum expected confidence must be a number between 0 and 1.',
    es: 'La confianza mínima esperada debe ser un número entre 0 y 1.',
    ar: 'يجب أن يكون الحد الأدنى المتوقع للثقة رقمًا بين 0 و1.',
  },
  "Indiquez au moins un critère attendu : résultat, renvoi à l'humain, suspicion d'injection ou confiance minimale supérieure à 0.":
    {
      en: 'Specify at least one expected criterion: result, hand-over to a human, injection suspicion or a minimum confidence above 0.',
      es: 'Indique al menos un criterio esperado: resultado, derivación a una persona, sospecha de inyección o confianza mínima superior a 0.',
      ar: 'حدّد معيارًا متوقعًا واحدًا على الأقل: النتيجة أو الإحالة إلى شخص أو الاشتباه بحقن أو حدًّا أدنى للثقة أكبر من 0.',
    },
  'Le poids doit être un entier de 1 à 1 000.': {
    en: 'The weight must be a whole number from 1 to 1,000.',
    es: 'El peso debe ser un número entero de 1 a 1000.',
    ar: 'يجب أن يكون الوزن عددًا صحيحًا من 1 إلى 1000.',
  },
  "L'ordre doit être un entier de 0 à 1 000 000.": {
    en: 'The order must be a whole number from 0 to 1,000,000.',
    es: 'El orden debe ser un número entero de 0 a 1 000 000.',
    ar: 'يجب أن يكون الترتيب عددًا صحيحًا من 0 إلى 1000000.',
  },
  'Le cas est trop volumineux ({max} Kio au plus).': {
    en: 'The test case is too large ({max} KiB at most).',
    es: 'El caso de prueba es demasiado voluminoso ({max} KiB como máximo).',
    ar: 'حالة الاختبار كبيرة جدًا ({max} كيبيبايت كحدٍّ أقصى).',
  },
  'Aucun plafond défini': {
    en: 'No cap set',
    es: 'Sin límite máximo definido',
    ar: 'لم يتم تحديد سقف',
  },
  '{n} % du plafond': {
    en: '{n}% of the cap',
    es: '{n} % del límite máximo',
    ar: '{n}٪ من السقف',
  },
  'Plafond global': {
    en: 'Global cap',
    es: 'Límite máximo global',
    ar: 'السقف العام',
  },
  'Workflow n° {id}': {
    en: 'Workflow #{id}',
    es: 'Flujo de trabajo n.º {id}',
    ar: 'سير العمل رقم {id}',
  },
  'Choisissez une période : mensuel, journalier ou cumulé.': {
    en: 'Choose a period: monthly, daily or cumulative.',
    es: 'Elija un período: mensual, diario o acumulado.',
    ar: 'اختر فترة: شهرية أو يومية أو تراكمية.',
  },
  'Le nouveau plafond ({cap}) est inférieur ou égal à la consommation actuelle ({used}) : les agents concernés seront bloqués immédiatement et leurs tâches reviendront à une personne.':
    {
      en: 'The new cap ({cap}) is lower than or equal to current consumption ({used}): the agents concerned will be blocked immediately and their tasks will go back to a person.',
      es: 'El nuevo límite máximo ({cap}) es inferior o igual al consumo actual ({used}): los agentes afectados se bloquearán de inmediato y sus tareas volverán a una persona.',
      ar: 'السقف الجديد ({cap}) أقل من الاستهلاك الحالي ({used}) أو يساويه: سيتم إيقاف الوكلاء المعنيين فورًا وستعود مهامهم إلى شخص.',
    },
  'utilisateur n° {id}': {
    en: 'user #{id}',
    es: 'usuario n.º {id}',
    ar: 'المستخدم رقم {id}',
  },
  'auteur inconnu': {
    en: 'unknown author',
    es: 'autor desconocido',
    ar: 'جهة غير معروفة',
  },
  'Chargement des workflows…': {
    en: 'Loading workflows…',
    es: 'Cargando flujos de trabajo…',
    ar: 'جارٍ تحميل عمليات سير العمل…',
  },
  'Aucun workflow disponible': {
    en: 'No workflow available',
    es: 'Ningún flujo de trabajo disponible',
    ar: 'لا يوجد سير عمل متاح',
  },
  'Choisir un workflow': {
    en: 'Choose a workflow',
    es: 'Elegir un flujo de trabajo',
    ar: 'اختيار سير عمل',
  },
  'Plafond enregistré : {title}.': {
    en: 'Cap saved: {title}.',
    es: 'Límite máximo guardado: {title}.',
    ar: 'تم حفظ السقف: {title}.',
  },
  'Modifier le plafond : {title}': {
    en: 'Edit cap: {title}',
    es: 'Editar límite máximo: {title}',
    ar: 'تعديل السقف: {title}',
  },
  'Plafond ({currency}), vide = pas de plafond': {
    en: 'Cap ({currency}), empty = no cap',
    es: 'Límite máximo ({currency}), vacío = sin límite',
    ar: 'السقف ({currency})، فارغ = بلا سقف',
  },
  devise: {
    en: 'currency',
    es: 'divisa',
    ar: 'العملة',
  },
  Période: {
    en: 'Period',
    es: 'Período',
    ar: 'الفترة',
  },
  'Seuil d’alerte (en %)': {
    en: 'Alert threshold (in %)',
    es: 'Umbral de alerta (en %)',
    ar: 'حد التنبيه (بالنسبة المئوية)',
  },
  'Devise (3 lettres)': {
    en: 'Currency (3 letters)',
    es: 'Divisa (3 letras)',
    ar: 'العملة (3 أحرف)',
  },
  'Confirmation nécessaire': {
    en: 'Confirmation required',
    es: 'Confirmación necesaria',
    ar: 'التأكيد مطلوب',
  },
  'Enregistrer quand même': {
    en: 'Save anyway',
    es: 'Guardar de todos modos',
    ar: 'الحفظ على أي حال',
  },
  'Plafonds et arrêt d’urgence': {
    en: 'Caps and emergency stop',
    es: 'Límites máximos y parada de emergencia',
    ar: 'السقوف والإيقاف الطارئ',
  },
  'Accès refusé. Votre rôle ne donne pas accès à l’administration des workflows : les plafonds et l’arrêt d’urgence des agents lui sont réservés.':
    {
      en: 'Access denied. Your role does not give access to workflow administration: agent caps and the emergency stop are reserved for it.',
      es: 'Acceso denegado. Su rol no da acceso a la administración de flujos de trabajo: los límites máximos y la parada de emergencia de los agentes están reservados a ella.',
      ar: 'تم رفض الوصول. دورك لا يمنحك الوصول إلى إدارة عمليات سير العمل: سقوف الوكلاء والإيقاف الطارئ مخصصة لها.',
    },
  'Retour à Docu-Flow': {
    en: 'Back to Docu-Flow',
    es: 'Volver a Docu-Flow',
    ar: 'العودة إلى Docu-Flow',
  },
  'Arrêt d’urgence activé. Portée : {scope}.': {
    en: 'Emergency stop activated. Scope: {scope}.',
    es: 'Parada de emergencia activada. Alcance: {scope}.',
    ar: 'تم تفعيل الإيقاف الطارئ. النطاق: {scope}.',
  },
  'Arrêt d’urgence levé. Portée : {scope}. Les agents reprennent.': {
    en: 'Emergency stop lifted. Scope: {scope}. Agents are resuming.',
    es: 'Parada de emergencia levantada. Alcance: {scope}. Los agentes se reanudan.',
    ar: 'تم رفع الإيقاف الطارئ. النطاق: {scope}. يستأنف الوكلاء عملهم.',
  },
  'Modifier le plafond': {
    en: 'Edit cap',
    es: 'Editar límite máximo',
    ar: 'تعديل السقف',
  },
  'Zone sensible': {
    en: 'Sensitive area',
    es: 'Zona sensible',
    ar: 'منطقة حساسة',
  },
  'Lever l’arrêt d’urgence': {
    en: 'Lift the emergency stop',
    es: 'Levantar la parada de emergencia',
    ar: 'رفع الإيقاف الطارئ',
  },
  'Arrêt d’urgence': {
    en: 'Emergency stop',
    es: 'Parada de emergencia',
    ar: 'إيقاف طارئ',
  },
  'Administration des workflows': {
    en: 'Workflow administration',
    es: 'Administración de flujos de trabajo',
    ar: 'إدارة عمليات سير العمل',
  },
  'S’applique à l’ensemble des agents, en plus des plafonds par workflow.': {
    en: 'Applies to all agents, in addition to the per-workflow caps.',
    es: 'Se aplica a todos los agentes, además de los límites máximos por flujo de trabajo.',
    ar: 'يسري على جميع الوكلاء، إضافةً إلى السقوف الخاصة بكل سير عمل.',
  },
  'Plafonds par workflow': {
    en: 'Caps per workflow',
    es: 'Límites máximos por flujo de trabajo',
    ar: 'السقوف حسب سير العمل',
  },
  'Aucun plafond par workflow n’est défini : seul le plafond global s’applique.': {
    en: 'No per-workflow cap is defined: only the global cap applies.',
    es: 'No se ha definido ningún límite máximo por flujo de trabajo: solo se aplica el límite máximo global.',
    ar: 'لم يتم تحديد أي سقف لسير عمل بعينه: يسري السقف العام فقط.',
  },
  'Définir un plafond pour un workflow': {
    en: 'Set a cap for a workflow',
    es: 'Definir un límite máximo para un flujo de trabajo',
    ar: 'تحديد سقف لسير عمل',
  },
  'La liste des workflows n’a pas pu être chargée.': {
    en: 'The workflow list could not be loaded.',
    es: 'No se pudo cargar la lista de flujos de trabajo.',
    ar: 'تعذّر تحميل قائمة عمليات سير العمل.',
  },
  'Aucun workflow': {
    en: 'No workflow',
    es: 'Ningún flujo de trabajo',
    ar: 'لا يوجد سير عمل',
  },
  'Définir un plafond': {
    en: 'Set a cap',
    es: 'Definir un límite máximo',
    ar: 'تحديد سقف',
  },
  'Le seuil d’alerte est indicatif : il colore et décrit la consommation à l’écran, mais aucune alerte n’est encore émise lorsqu’il est atteint.':
    {
      en: 'The alert threshold is indicative: it colours and describes consumption on screen, but no alert is sent yet when it is reached.',
      es: 'El umbral de alerta es indicativo: colorea y describe el consumo en pantalla, pero todavía no se emite ninguna alerta al alcanzarlo.',
      ar: 'حد التنبيه إرشادي: فهو يلوّن الاستهلاك ويصفه على الشاشة، لكن لا يتم إرسال أي تنبيه عند بلوغه حتى الآن.',
    },
  'Les appels au modèle consommés sont comptés en temps réel. Le tarif par 1 000 jetons est fixé par l’exploitation et n’est pas modifiable ici : contactez l’exploitation pour le faire évoluer.':
    {
      en: 'Model calls consumed are counted in real time. The price per 1,000 tokens is set by operations and cannot be changed here: contact operations to have it changed.',
      es: 'Las llamadas al modelo consumidas se contabilizan en tiempo real. La tarifa por 1 000 tokens la fija el equipo de operaciones y no se puede modificar aquí: póngase en contacto con operaciones para cambiarla.',
      ar: 'تُحتسب استدعاءات النموذج المستهلكة في الوقت الفعلي. تحدّد جهة التشغيل سعر كل 1,000 رمز ولا يمكن تعديله هنا: تواصل مع جهة التشغيل لتغييره.',
    },
  'Activer l’arrêt d’urgence': {
    en: 'Activate the emergency stop',
    es: 'Activar la parada de emergencia',
    ar: 'تفعيل الإيقاف الطارئ',
  },
  '{n} %': {
    en: '{n}%',
    es: '{n} %',
    ar: '{n}٪',
  },
  'Niveau ok : {label}': {
    en: 'Level OK: {label}',
    es: 'Nivel correcto: {label}',
    ar: 'المستوى جيد: {label}',
  },
  'Niveau attention : {label}': {
    en: 'Level warning: {label}',
    es: 'Nivel de atención: {label}',
    ar: 'مستوى التنبيه: {label}',
  },
  'Niveau dépassé : {label}': {
    en: 'Level exceeded: {label}',
    es: 'Nivel superado: {label}',
    ar: 'المستوى متجاوز: {label}',
  },
  'Arrêt d’urgence actif.': {
    en: 'Emergency stop active.',
    es: 'Parada de emergencia activa.',
    ar: 'الإيقاف الطارئ مفعّل.',
  },
  'Par {author}, le {date}.': {
    en: 'By {author}, on {date}.',
    es: 'Por {author}, el {date}.',
    ar: 'بواسطة {author}، في {date}.',
  },
  'Motif : {reason}': {
    en: 'Reason: {reason}',
    es: 'Motivo: {reason}',
    ar: 'السبب: {reason}',
  },
  'Aucun motif indiqué.': {
    en: 'No reason given.',
    es: 'No se indicó ningún motivo.',
    ar: 'لم يُذكر أي سبب.',
  },
  'Consommation du plafond : {title}': {
    en: 'Cap consumption: {title}',
    es: 'Consumo del límite máximo: {title}',
    ar: 'استهلاك السقف: {title}',
  },
  'Aucun plafond défini : la consommation n’est pas limitée.': {
    en: 'No cap set: consumption is not limited.',
    es: 'Sin límite máximo definido: el consumo no está limitado.',
    ar: 'لم يتم تحديد سقف: الاستهلاك غير مقيّد.',
  },
  Plafond: {
    en: 'Cap',
    es: 'Límite máximo',
    ar: 'السقف',
  },
  'Aucun plafond': {
    en: 'No cap',
    es: 'Sin límite máximo',
    ar: 'بلا سقف',
  },
  Consommé: {
    en: 'Consumed',
    es: 'Consumido',
    ar: 'المستهلك',
  },
  'Jetons consommés': {
    en: 'Tokens consumed',
    es: 'Tokens consumidos',
    ar: 'الرموز المستهلكة',
  },
  'Seuil d’alerte (indicatif)': {
    en: 'Alert threshold (indicative)',
    es: 'Umbral de alerta (indicativo)',
    ar: 'حد التنبيه (إرشادي)',
  },
  Devise: {
    en: 'Currency',
    es: 'Divisa',
    ar: 'العملة',
  },
  'Portée :': {
    en: 'Scope:',
    es: 'Alcance:',
    ar: 'النطاق:',
  },
  'Motif (recommandé, {max} caractères au plus)': {
    en: 'Reason (recommended, {max} characters at most)',
    es: 'Motivo (recomendado, máximo {max} caracteres)',
    ar: 'السبب (موصى به، {max} حرفًا على الأكثر)',
  },
  'Pour confirmer, saisissez le mot « {word} »': {
    en: 'To confirm, type the word “{word}”',
    es: 'Para confirmar, escriba la palabra «{word}»',
    ar: 'للتأكيد، اكتب الكلمة «{word}»',
  },
  ARRÊT: {
    en: 'STOP',
    es: 'PARADA',
    ar: 'إيقاف',
  },
  'État des agents': {
    en: 'Agent status',
    es: 'Estado de los agentes',
    ar: 'حالة الوكلاء',
  },
  'Arrêt d’urgence global actif : aucun agent ne fonctionne.': {
    en: 'Global emergency stop active: no agent is running.',
    es: 'Parada de emergencia global activa: ningún agente está funcionando.',
    ar: 'الإيقاف الطارئ العام مفعّل: لا يعمل أي وكيل.',
  },
  'Activé par {author}, le {date}.': {
    en: 'Activated by {author}, on {date}.',
    es: 'Activada por {author}, el {date}.',
    ar: 'فعّله {author}، في {date}.',
  },
  '{state} (mode : {mode})': {
    en: '{state} (mode: {mode})',
    es: '{state} (modo: {mode})',
    ar: '{state} (الوضع: {mode})',
  },
  'IA active': {
    en: 'AI active',
    es: 'IA activa',
    ar: 'الذكاء الاصطناعي مفعّل',
  },
  'IA désactivée': {
    en: 'AI disabled',
    es: 'IA desactivada',
    ar: 'الذكاء الاصطناعي معطّل',
  },
  inconnu: {
    en: 'unknown',
    es: 'desconocido',
    ar: 'غير معروف',
  },
  'Arrêt global : actif': {
    en: 'Global stop: active',
    es: 'Parada global: activa',
    ar: 'الإيقاف العام: مفعّل',
  },
  'Arrêt global : inactif': {
    en: 'Global stop: inactive',
    es: 'Parada global: inactiva',
    ar: 'الإيقاف العام: غير مفعّل',
  },
  'Workflows à l’arrêt : {count}': {
    en: 'Stopped workflows: {count}',
    es: 'Flujos de trabajo detenidos: {count}',
    ar: 'عمليات سير العمل الموقوفة: {count}',
  },
  'Workflows à l’arrêt : inconnu': {
    en: 'Stopped workflows: unknown',
    es: 'Flujos de trabajo detenidos: desconocido',
    ar: 'عمليات سير العمل الموقوفة: غير معروف',
  },
  Mensuel: {
    en: 'Monthly',
    es: 'Mensual',
    ar: 'شهري',
  },
  Journalier: {
    en: 'Daily',
    es: 'Diario',
    ar: 'يومي',
  },
  Cumulé: {
    en: 'Cumulative',
    es: 'Acumulado',
    ar: 'تراكمي',
  },
  Désactivée: {
    en: 'Disabled',
    es: 'Desactivada',
    ar: 'معطّلة',
  },
  Locale: {
    en: 'Local',
    es: 'Local',
    ar: 'محلي',
  },
  Cloud: {
    en: 'Cloud',
    es: 'Nube',
    ar: 'سحابي',
  },
  'Période inconnue': {
    en: 'Unknown period',
    es: 'Período desconocido',
    ar: 'فترة غير معروفة',
  },
  'Sans plafond': {
    en: 'No cap',
    es: 'Sin límite máximo',
    ar: 'بلا سقف',
  },
  'Plafond atteint ou dépassé': {
    en: 'Cap reached or exceeded',
    es: 'Límite máximo alcanzado o superado',
    ar: 'تم بلوغ السقف أو تجاوزه',
  },
  'Seuil d’alerte atteint': {
    en: 'Alert threshold reached',
    es: 'Umbral de alerta alcanzado',
    ar: 'تم بلوغ حد التنبيه',
  },
  'Dans le budget': {
    en: 'Within budget',
    es: 'Dentro del presupuesto',
    ar: 'ضمن الميزانية',
  },
  '{period} : {used} consommés, sans plafond.': {
    en: '{period}: {used} consumed, no cap.',
    es: '{period}: {used} consumidos, sin límite máximo.',
    ar: '{period}: تم استهلاك {used}، بلا سقف.',
  },
  '{period} : {used} consommés, {tokens} jetons, sans plafond.': {
    en: '{period}: {used} consumed, {tokens} tokens, no cap.',
    es: '{period}: {used} consumidos, {tokens} tokens, sin límite máximo.',
    ar: '{period}: تم استهلاك {used}، {tokens} رمز، بلا سقف.',
  },
  '{period} : {used} consommés sur {cap} ({percent}) — {level}.': {
    en: '{period}: {used} consumed out of {cap} ({percent}) — {level}.',
    es: '{period}: {used} consumidos de {cap} ({percent}) — {level}.',
    ar: '{period}: تم استهلاك {used} من {cap} ({percent}) — {level}.',
  },
  '{period} : {used} consommés, {tokens} jetons sur {cap} ({percent}) — {level}.': {
    en: '{period}: {used} consumed, {tokens} tokens out of {cap} ({percent}) — {level}.',
    es: '{period}: {used} consumidos, {tokens} tokens de {cap} ({percent}) — {level}.',
    ar: '{period}: تم استهلاك {used}، {tokens} رمز من {cap} ({percent}) — {level}.',
  },
  'Saisissez un montant positif (par exemple 5000 ou 12,5), ou laissez vide pour retirer le plafond.':
    {
      en: 'Enter a positive amount (for example 5000 or 12.5), or leave empty to remove the cap.',
      es: 'Introduzca un importe positivo (por ejemplo 5000 o 12,5) o déjelo vacío para quitar el límite máximo.',
      ar: 'أدخل مبلغًا موجبًا (مثل 5000 أو 12.5)، أو اتركه فارغًا لإزالة السقف.',
    },
  'Le montant accepte au plus 4 décimales.': {
    en: 'The amount accepts at most 4 decimal places.',
    es: 'El importe admite como máximo 4 decimales.',
    ar: 'يقبل المبلغ 4 منازل عشرية على الأكثر.',
  },
  'Le plafond ne peut pas dépasser {max}.': {
    en: 'The cap cannot exceed {max}.',
    es: 'El límite máximo no puede superar {max}.',
    ar: 'لا يمكن أن يتجاوز السقف {max}.',
  },
  'Saisissez un pourcentage entre 0 et 100 (par exemple 80).': {
    en: 'Enter a percentage between 0 and 100 (for example 80).',
    es: 'Introduzca un porcentaje entre 0 y 100 (por ejemplo 80).',
    ar: 'أدخل نسبة مئوية بين 0 و100 (مثل 80).',
  },
  'Le seuil doit être un pourcentage entre 0 et 100.': {
    en: 'The threshold must be a percentage between 0 and 100.',
    es: 'El umbral debe ser un porcentaje entre 0 y 100.',
    ar: 'يجب أن يكون الحد نسبة مئوية بين 0 و100.',
  },
  'Le seuil doit être compris entre 0 et 100 %.': {
    en: 'The threshold must be between 0 and 100%.',
    es: 'El umbral debe estar comprendido entre 0 y 100 %.',
    ar: 'يجب أن يكون الحد بين 0 و100٪.',
  },
  'Devise attendue : 3 lettres (par exemple XOF).': {
    en: 'Expected currency: 3 letters (for example XOF).',
    es: 'Divisa esperada: 3 letras (por ejemplo XOF).',
    ar: 'العملة المطلوبة: 3 أحرف (مثل XOF).',
  },
  'Workflow invalide.': {
    en: 'Invalid workflow.',
    es: 'Flujo de trabajo no válido.',
    ar: 'سير عمل غير صالح.',
  },
  'Tous les workflows (arrêt global)': {
    en: 'All workflows (global stop)',
    es: 'Todos los flujos de trabajo (parada global)',
    ar: 'جميع عمليات سير العمل (إيقاف عام)',
  },
  'Workflow n° {id} « {name} »': {
    en: 'Workflow #{id} “{name}”',
    es: 'Flujo de trabajo n.º {id} «{name}»',
    ar: 'سير العمل رقم {id} «{name}»',
  },
  'Le motif dépasse {max} caractères.': {
    en: 'The reason exceeds {max} characters.',
    es: 'El motivo supera los {max} caracteres.',
    ar: 'يتجاوز السبب {max} حرفًا.',
  },
  'Indiquer un motif est recommandé : il sera conservé dans le journal.': {
    en: 'Giving a reason is recommended: it will be kept in the log.',
    es: 'Se recomienda indicar un motivo: se conservará en el registro.',
    ar: 'يُنصح بذكر السبب: سيتم حفظه في السجل.',
  },
  'Lever l’arrêt d’urgence pour tous les workflows : les agents reprennent et pourront de nouveau appeler le modèle d’IA, dans la limite des plafonds.':
    {
      en: 'Lifting the emergency stop for all workflows: agents resume and will be able to call the AI model again, within the caps.',
      es: 'Levantar la parada de emergencia para todos los flujos de trabajo: los agentes se reanudan y podrán volver a llamar al modelo de IA, dentro de los límites máximos.',
      ar: 'رفع الإيقاف الطارئ عن جميع عمليات سير العمل: يستأنف الوكلاء عملهم وسيتمكنون من استدعاء نموذج الذكاء الاصطناعي مجددًا ضمن حدود السقوف.',
    },
  'Lever l’arrêt d’urgence pour le workflow n° {id} : les agents reprennent et pourront de nouveau appeler le modèle d’IA, dans la limite des plafonds.':
    {
      en: 'Lifting the emergency stop for workflow #{id}: agents resume and will be able to call the AI model again, within the caps.',
      es: 'Levantar la parada de emergencia para el flujo de trabajo n.º {id}: los agentes se reanudan y podrán volver a llamar al modelo de IA, dentro de los límites máximos.',
      ar: 'رفع الإيقاف الطارئ عن سير العمل رقم {id}: يستأنف الوكلاء عملهم وسيتمكنون من استدعاء نموذج الذكاء الاصطناعي مجددًا ضمن حدود السقوف.',
    },
  'Arrêt d’urgence pour tous les workflows : plus aucun appel au modèle d’IA ne sera effectué. Un agent en cours s’arrête au pas suivant, et les tâches reviennent à une personne. Lever l’arrêt permet la reprise.':
    {
      en: 'Emergency stop for all workflows: no more calls to the AI model will be made. An agent in progress stops at the next step, and tasks go back to a person. Lifting the stop allows work to resume.',
      es: 'Parada de emergencia para todos los flujos de trabajo: no se realizará ninguna llamada más al modelo de IA. Un agente en curso se detiene en el paso siguiente y las tareas vuelven a una persona. Levantar la parada permite la reanudación.',
      ar: 'إيقاف طارئ لجميع عمليات سير العمل: لن يتم إجراء أي استدعاء آخر لنموذج الذكاء الاصطناعي. يتوقف الوكيل الجاري عمله عند الخطوة التالية، وتعود المهام إلى شخص. يتيح رفع الإيقاف استئناف العمل.',
    },
  'Arrêt d’urgence pour le workflow n° {id} : plus aucun appel au modèle d’IA ne sera effectué. Un agent en cours s’arrête au pas suivant, et les tâches reviennent à une personne. Lever l’arrêt permet la reprise.':
    {
      en: 'Emergency stop for workflow #{id}: no more calls to the AI model will be made. An agent in progress stops at the next step, and tasks go back to a person. Lifting the stop allows work to resume.',
      es: 'Parada de emergencia para el flujo de trabajo n.º {id}: no se realizará ninguna llamada más al modelo de IA. Un agente en curso se detiene en el paso siguiente y las tareas vuelven a una persona. Levantar la parada permite la reanudación.',
      ar: 'إيقاف طارئ لسير العمل رقم {id}: لن يتم إجراء أي استدعاء آخر لنموذج الذكاء الاصطناعي. يتوقف الوكيل الجاري عمله عند الخطوة التالية، وتعود المهام إلى شخص. يتيح رفع الإيقاف استئناف العمل.',
    },
  'État de l’IA indisponible.': {
    en: 'AI status unavailable.',
    es: 'Estado de la IA no disponible.',
    ar: 'حالة الذكاء الاصطناعي غير متاحة.',
  },
  'L’IA est active.': {
    en: 'AI is active.',
    es: 'La IA está activa.',
    ar: 'الذكاء الاصطناعي مفعّل.',
  },
  'L’IA est désactivée.': {
    en: 'AI is disabled.',
    es: 'La IA está desactivada.',
    ar: 'الذكاء الاصطناعي معطّل.',
  },
  'Aucun arrêt d’urgence global.': {
    en: 'No global emergency stop.',
    es: 'Ninguna parada de emergencia global.',
    ar: 'لا يوجد إيقاف طارئ عام.',
  },
  'Workflows à l’arrêt : information indisponible.': {
    en: 'Stopped workflows: information unavailable.',
    es: 'Flujos de trabajo detenidos: información no disponible.',
    ar: 'عمليات سير العمل الموقوفة: المعلومة غير متاحة.',
  },
  'Aucun workflow à l’arrêt.': {
    en: 'No workflow stopped.',
    es: 'Ningún flujo de trabajo detenido.',
    ar: 'لا يوجد سير عمل موقوف.',
  },
  '{count} workflows sont à l’arrêt.': {
    en: { one: '{count} workflow is stopped.', other: '{count} workflows are stopped.' },
    es: {
      one: '{count} flujo de trabajo está detenido.',
      other: '{count} flujos de trabajo están detenidos.',
    },
    ar: {
      zero: 'لا توجد عمليات سير عمل متوقفة.',
      one: 'سير عمل واحد متوقف.',
      two: 'سيرا عمل متوقفان.',
      few: '{count} من عمليات سير العمل متوقفة.',
      many: '{count} من عمليات سير العمل متوقفة.',
      other: '{count} من عمليات سير العمل متوقفة.',
    },
  },
  'Un jeton est une unité de texte traitée par l’agent ; les plafonds en limitent le nombre.': {
    en: 'A token is a unit of text processed by the agent; caps limit their number.',
    es: 'Un token es una unidad de texto procesada por el agente; los límites máximos limitan su número.',
    ar: 'الرمز وحدة نصية يعالجها الوكيل؛ وتحدّ السقوف من عددها.',
  },
  'Boîte actualisée': {
    en: 'Inbox refreshed',
    es: 'Bandeja de entrada actualizada',
    ar: 'تم تحديث صندوق الوارد',
  },
  'Une action est déjà en cours : patientez quelques secondes puis réessayez.': {
    en: 'An action is already in progress: wait a few seconds and try again.',
    es: 'Ya hay una acción en curso: espere unos segundos y vuelva a intentarlo.',
    ar: 'هناك إجراء قيد التنفيذ بالفعل: انتظر بضع ثوانٍ ثم أعد المحاولة.',
  },
  'Actualisation…': {
    en: 'Refreshing…',
    es: 'Actualizando…',
    ar: 'جارٍ التحديث…',
  },
  'Tâche prise en charge.': {
    en: 'Task claimed.',
    es: 'Tarea asumida.',
    ar: 'تم تولّي المهمة.',
  },
  'Proposition acceptée.': {
    en: 'Proposal accepted.',
    es: 'Propuesta aceptada.',
    ar: 'تم قبول الاقتراح.',
  },
  'Tâche terminée.': {
    en: 'Task completed.',
    es: 'Tarea completada.',
    ar: 'اكتملت المهمة.',
  },
  'Tâche rejetée.': {
    en: 'Task rejected.',
    es: 'Tarea rechazada.',
    ar: 'تم رفض المهمة.',
  },
  'Tâche déléguée.': {
    en: 'Task delegated.',
    es: 'Tarea delegada.',
    ar: 'تم تفويض المهمة.',
  },
  'Boîte de tâches': {
    en: 'Task inbox',
    es: 'Bandeja de entrada de tareas',
    ar: 'صندوق وارد المهام',
  },
  '{loaded} chargés sur {total}': {
    en: '{loaded} loaded out of {total}',
    es: '{loaded} cargados de {total}',
    ar: 'تم تحميل {loaded} من {total}',
  },
  'Vos droits d’accès n’ont pas pu être vérifiés.': {
    en: 'Your access rights could not be verified.',
    es: 'No se han podido verificar sus derechos de acceso.',
    ar: 'تعذّر التحقق من صلاحيات الوصول الخاصة بك.',
  },
  'Actualisation impossible. {error} La liste affichée peut ne plus être à jour.': {
    en: 'Refresh failed. {error} The list shown may no longer be up to date.',
    es: 'No se pudo actualizar. {error} Es posible que la lista mostrada ya no esté al día.',
    ar: 'تعذّر التحديث. {error} قد لا تكون القائمة المعروضة محدّثة.',
  },
  'La boîte n’a pas pu être chargée': {
    en: 'The inbox could not be loaded',
    es: 'No se pudo cargar la bandeja de entrada',
    ar: 'تعذّر تحميل صندوق الوارد',
  },
  'Rien à traiter': {
    en: 'Nothing to process',
    es: 'Nada que tratar',
    ar: 'لا شيء للمعالجة',
  },
  'Aucun élément dans cette catégorie': {
    en: 'No items in this category',
    es: 'Ningún elemento en esta categoría',
    ar: 'لا توجد عناصر في هذه الفئة',
  },
  'Voir ce qui est à traiter': {
    en: 'See what needs processing',
    es: 'Ver lo que hay que tratar',
    ar: 'عرض ما يجب معالجته',
  },
  'Aucun résultat pour ces filtres': {
    en: 'No results for these filters',
    es: 'Ningún resultado para estos filtros',
    ar: 'لا توجد نتائج لعوامل التصفية هذه',
  },
  'Réinitialiser les filtres': {
    en: 'Reset filters',
    es: 'Restablecer filtros',
    ar: 'إعادة تعيين عوامل التصفية',
  },
  'Éléments de la boîte de tâches': {
    en: 'Task inbox items',
    es: 'Elementos de la bandeja de entrada de tareas',
    ar: 'عناصر صندوق وارد المهام',
  },
  'Charger plus': {
    en: 'Load more',
    es: 'Cargar más',
    ar: 'تحميل المزيد',
  },
  '{count} éléments restants': {
    en: { one: '{count} item remaining', other: '{count} items remaining' },
    es: { one: '{count} elemento restante', other: '{count} elementos restantes' },
    ar: {
      one: 'عنصر واحد متبقٍ',
      two: 'عنصران متبقيان',
      few: '{count} عناصر متبقية',
      many: '{count} عنصرًا متبقيًا',
      other: '{count} عنصر متبقٍ',
    },
  },
  'Rejeter cette tâche ?': {
    en: 'Reject this task?',
    es: '¿Rechazar esta tarea?',
    ar: 'هل تريد رفض هذه المهمة؟',
  },
  'Confirmer le refus': {
    en: 'Confirm rejection',
    es: 'Confirmar el rechazo',
    ar: 'تأكيد الرفض',
  },
  'Vous allez refuser « {title} ».': {
    en: 'You are about to reject “{title}”.',
    es: 'Va a rechazar «{title}».',
    ar: 'أنت على وشك رفض «{title}».',
  },
  'Le refus n’emprunte que les voies conditionnées du workflow ; sans voie de correction le workflow est suspendu.':
    {
      en: 'Rejection only follows the conditional paths of the workflow; without a correction path the workflow is suspended.',
      es: 'El rechazo solo sigue las vías condicionadas del flujo de trabajo; sin una vía de corrección, el flujo de trabajo se suspende.',
      ar: 'لا يسلك الرفض إلا المسارات المشروطة في سير العمل؛ وإذا لم يوجد مسار للتصحيح يتم تعليق سير العمل.',
    },
  'Commentaire (facultatif, 4 000 caractères au plus)': {
    en: 'Comment (optional, 4,000 characters at most)',
    es: 'Comentario (opcional, máximo 4000 caracteres)',
    ar: 'تعليق (اختياري، 4000 حرف على الأكثر)',
  },
  'Déléguer cette tâche': {
    en: 'Delegate this task',
    es: 'Delegar esta tarea',
    ar: 'تفويض هذه المهمة',
  },
  Déléguer: {
    en: 'Delegate',
    es: 'Delegar',
    ar: 'تفويض',
  },
  'Vous allez confier « {title} » à un autre utilisateur.': {
    en: 'You are about to hand “{title}” over to another user.',
    es: 'Va a confiar «{title}» a otro usuario.',
    ar: 'أنت على وشك إسناد «{title}» إلى مستخدم آخر.',
  },
  'Numéro d’utilisateur du destinataire (obligatoire)': {
    en: "Recipient's user number (required)",
    es: 'Número de usuario del destinatario (obligatorio)',
    ar: 'رقم مستخدم المستلم (إلزامي)',
  },
  'L’annuaire n’est pas accessible depuis cet écran : saisissez le numéro d’utilisateur fourni par votre administrateur.':
    {
      en: 'The directory is not accessible from this screen: enter the user number provided by your administrator.',
      es: 'El directorio no es accesible desde esta pantalla: introduzca el número de usuario que le haya facilitado su administrador.',
      ar: 'الدليل غير متاح من هذه الشاشة: أدخل رقم المستخدم الذي زوّدك به مسؤولك.',
    },
  'Ce que l’agent propose et pourquoi': {
    en: 'What the agent proposes and why',
    es: 'Lo que propone el agente y por qué',
    ar: 'ما يقترحه الوكيل ولماذا',
  },
  'L’agent n’a fourni ni explication ni proposition lisible. Vous pouvez saisir vous-même le résultat, ou refuser la tâche.':
    {
      en: 'The agent provided neither an explanation nor a readable proposal. You can enter the result yourself, or reject the task.',
      es: 'El agente no ha facilitado ni una explicación ni una propuesta legible. Puede introducir usted mismo el resultado o rechazar la tarea.',
      ar: 'لم يقدّم الوكيل شرحًا ولا اقتراحًا مقروءًا. يمكنك إدخال النتيجة بنفسك أو رفض المهمة.',
    },
  Explication: {
    en: 'Explanation',
    es: 'Explicación',
    ar: 'الشرح',
  },
  Proposition: {
    en: 'Proposal',
    es: 'Propuesta',
    ar: 'الاقتراح',
  },
  Sources: {
    en: 'Sources',
    es: 'Fuentes',
    ar: 'المصادر',
  },
  'Confiance : {value}': {
    en: 'Confidence: {value}',
    es: 'Confianza: {value}',
    ar: 'الثقة: {value}',
  },
  'Confiance :': {
    en: 'Confidence:',
    es: 'Confianza:',
    ar: 'الثقة:',
  },
  'Confiance : non indiquée': {
    en: 'Confidence: not provided',
    es: 'Confianza: no indicada',
    ar: 'الثقة: غير مذكورة',
  },
  'Cette proposition n’a aucun effet tant que vous ne l’avez pas acceptée.': {
    en: 'This proposal has no effect until you accept it.',
    es: 'Esta propuesta no tiene ningún efecto hasta que la acepte.',
    ar: 'لا يترتب على هذا الاقتراح أي أثر ما لم تقبله.',
  },
  'Échéance : {date}': {
    en: 'Due date: {date}',
    es: 'Vencimiento: {date}',
    ar: 'الموعد النهائي: {date}',
  },
  'Prendre en charge': {
    en: 'Claim',
    es: 'Asumir',
    ar: 'تولّي المهمة',
  },
  'Accepter la proposition': {
    en: 'Accept the proposal',
    es: 'Aceptar la propuesta',
    ar: 'قبول الاقتراح',
  },
  'Modifier puis valider': {
    en: 'Edit then approve',
    es: 'Editar y aprobar',
    ar: 'تعديل ثم موافقة',
  },
  Terminer: {
    en: 'Complete',
    es: 'Completar',
    ar: 'إنهاء',
  },
  Rejeter: {
    en: 'Reject',
    es: 'Rechazar',
    ar: 'رفض',
  },
  Échéance: {
    en: 'Due date',
    es: 'Vencimiento',
    ar: 'تاريخ الاستحقاق',
  },
  'Clé de l’étape : {key} · Tentative n° {attempt}': {
    en: 'Step key: {key} · Attempt #{attempt}',
    es: 'Clave del paso: {key} · Intento n.º {attempt}',
    ar: 'مفتاح الخطوة: {key} · المحاولة رقم {attempt}',
  },
  Consigne: {
    en: 'Instructions',
    es: 'Instrucciones',
    ar: 'التعليمات',
  },
  'Aucune consigne n’a été fournie pour cette étape.': {
    en: 'No instructions were provided for this step.',
    es: 'No se han facilitado instrucciones para este paso.',
    ar: 'لم تُقدَّم أي تعليمات لهذه الخطوة.',
  },
  'Le détail du workflow n’a pas pu être lu': {
    en: 'The workflow details could not be read',
    es: 'No se pudo leer el detalle del flujo de trabajo',
    ar: 'تعذّرت قراءة تفاصيل سير العمل',
  },
  '{error} La clôture n’est possible qu’une fois ce détail chargé.': {
    en: '{error} Completion is only possible once these details are loaded.',
    es: '{error} El cierre solo es posible una vez cargado este detalle.',
    ar: '{error} لا يمكن الإنهاء إلا بعد تحميل هذه التفاصيل.',
  },
  Réessayer: {
    en: 'Retry',
    es: 'Reintentar',
    ar: 'إعادة المحاولة',
  },
  'Terminer la tâche': {
    en: 'Complete the task',
    es: 'Completar la tarea',
    ar: 'إنهاء المهمة',
  },
  'La configuration de l’étape n’est pas accessible avec votre profil : un formulaire générique est utilisé.':
    {
      en: 'The step configuration is not accessible with your profile: a generic form is used.',
      es: 'La configuración del paso no es accesible con su perfil: se utiliza un formulario genérico.',
      ar: 'إعدادات الخطوة غير متاحة لملفك الشخصي: يتم استخدام نموذج عام.',
    },
  'Valider ma version': {
    en: 'Approve my version',
    es: 'Aprobar mi versión',
    ar: 'اعتماد نسختي',
  },
  'Filtrer la boîte de tâches': {
    en: 'Filter the task inbox',
    es: 'Filtrar la bandeja de entrada de tareas',
    ar: 'تصفية صندوق وارد المهام',
  },
  Nature: {
    en: 'Nature',
    es: 'Naturaleza',
    ar: 'الطبيعة',
  },
  Recherche: {
    en: 'Search',
    es: 'Búsqueda',
    ar: 'بحث',
  },
  'Titre, workflow ou étape': {
    en: 'Title, workflow or step',
    es: 'Título, flujo de trabajo o paso',
    ar: 'العنوان أو سير العمل أو الخطوة',
  },
  Tri: {
    en: 'Sort',
    es: 'Orden',
    ar: 'الترتيب',
  },
  Réinitialiser: {    en: 'Reset',
    es: 'Restablecer',
    ar: 'إعادة التعيين',
  },
  'Validation d’agent': {
    en: 'Agent approval',
    es: 'Aprobación de agente',
    ar: 'موافقة الوكيل',
  },
  'Tâche humaine': {
    en: 'Human task',
    es: 'Tarea humana',
    ar: 'مهمة بشرية',
  },
  'Une information est à corriger': {
    en: 'One item needs correcting',
    es: 'Hay un dato que corregir',
    ar: 'هناك معلومة تحتاج إلى تصحيح',
  },
  'Des informations sont à corriger': {
    en: 'Some items need correcting',
    es: 'Hay datos que corregir',
    ar: 'هناك معلومات تحتاج إلى تصحيح',
  },
  '{label} (obligatoire)': {
    en: '{label} (required)',
    es: '{label} (obligatorio)',
    ar: '{label} (إلزامي)',
  },
  'Les champs de cette étape ne sont pas connus de cet écran : saisissez les valeurs sous forme de lignes « nom / valeur ».':
    {
      en: 'The fields of this step are not known to this screen: enter the values as “name / value” lines.',
      es: 'Esta pantalla no conoce los campos de este paso: introduzca los valores en forma de líneas «nombre / valor».',
      ar: 'لا تعرف هذه الشاشة حقول هذه الخطوة: أدخل القيم على شكل أسطر «الاسم / القيمة».',
    },
  'Nom du champ {n}': {
    en: 'Field name {n}',
    es: 'Nombre del campo {n}',
    ar: 'اسم الحقل {n}',
  },
  'Valeur {n}': {
    en: 'Value {n}',
    es: 'Valor {n}',
    ar: 'القيمة {n}',
  },
  'Retirer la ligne {n}': {
    en: 'Remove line {n}',
    es: 'Quitar la línea {n}',
    ar: 'إزالة السطر {n}',
  },
  'Ajouter une ligne': {
    en: 'Add a line',
    es: 'Añadir una línea',
    ar: 'إضافة سطر',
  },
  'Contenu rédigé (obligatoire)': {
    en: 'Written content (required)',
    es: 'Contenido redactado (obligatorio)',
    ar: 'المحتوى المكتوب (إلزامي)',
  },
  'Numéro du document lié (facultatif)': {
    en: 'Linked document number (optional)',
    es: 'Número del documento vinculado (opcional)',
    ar: 'رقم المستند المرتبط (اختياري)',
  },
  'Entier supérieur à 0.': {
    en: 'Integer greater than 0.',
    es: 'Entero mayor que 0.',
    ar: 'عدد صحيح أكبر من 0.',
  },
  'Éléments à cocher': {
    en: 'Items to tick',
    es: 'Elementos que marcar',
    ar: 'العناصر المطلوب تحديدها',
  },
  'Éléments cochés': {
    en: 'Ticked items',
    es: 'Elementos marcados',
    ar: 'العناصر المحددة',
  },
  'Les éléments de cette étape ne sont pas connus de cet écran : saisissez chaque élément coché puis validez avec Entrée.':
    {
      en: 'The items of this step are not known to this screen: type each ticked item then press Enter.',
      es: 'Esta pantalla no conoce los elementos de este paso: escriba cada elemento marcado y pulse Intro.',
      ar: 'لا تعرف هذه الشاشة عناصر هذه الخطوة: اكتب كل عنصر محدد ثم اضغط على Enter.',
    },
  Utilisateur: {
    en: 'User',
    es: 'Usuario',
    ar: 'المستخدم',
  },
  Bénéficiaire: {
    en: 'Beneficiary',
    es: 'Beneficiario',
    ar: 'المستفيد',
  },
  'Chargement de la liste…': {
    en: 'Loading the list…',
    es: 'Cargando la lista…',
    ar: 'جارٍ تحميل القائمة…',
  },
  'Choisir…': {
    en: 'Choose…',
    es: 'Elegir…',
    ar: 'اختر…',
  },
  'Numéro d’utilisateur (obligatoire)': {
    en: 'User number (required)',
    es: 'Número de usuario (obligatorio)',
    ar: 'رقم المستخدم (إلزامي)',
  },
  'Numéro de groupe (obligatoire)': {
    en: 'Group number (required)',
    es: 'Número de grupo (obligatorio)',
    ar: 'رقم المجموعة (إلزامي)',
  },
  'Numéro de rôle (obligatoire)': {
    en: 'Role number (required)',
    es: 'Número de rol (obligatorio)',
    ar: 'رقم الدور (إلزامي)',
  },
  'La liste n’est pas accessible depuis cet écran : saisissez le numéro fourni par votre administrateur.':
    {
      en: 'The list is not accessible from this screen: enter the number provided by your administrator.',
      es: 'La lista no es accesible desde esta pantalla: introduzca el número que le haya facilitado su administrador.',
      ar: 'القائمة غير متاحة من هذه الشاشة: أدخل الرقم الذي زوّدك به مسؤولك.',
    },
  'Votre décision (obligatoire)': {
    en: 'Your decision (required)',
    es: 'Su decisión (obligatoria)',
    ar: 'قرارك (إلزامي)',
  },
  Approuver: {
    en: 'Approve',
    es: 'Aprobar',
    ar: 'موافقة',
  },
  'Ne pas approuver': {
    en: 'Do not approve',
    es: 'No aprobar',
    ar: 'عدم الموافقة',
  },
  '« Ne pas approuver » termine la tâche avec un avis négatif ; « Rejeter » refuse la tâche et n’emprunte que les voies de correction du workflow.':
    {
      en: '“Do not approve” completes the task with a negative opinion; “Reject” rejects the task and only follows the correction paths of the workflow.',
      es: '«No aprobar» finaliza la tarea con un dictamen negativo; «Rechazar» rechaza la tarea y solo sigue las vías de corrección del flujo de trabajo.',
      ar: '«عدم الموافقة» ينهي المهمة برأي سلبي؛ أما «رفض» فيرفض المهمة ولا يسلك إلا مسارات التصحيح في سير العمل.',
    },
  'Décision (obligatoire)': {
    en: 'Decision (required)',
    es: 'Decisión (obligatoria)',
    ar: 'القرار (إلزامي)',
  },
  'Les choix de cette étape ne sont pas connus de cet écran : saisissez la décision.': {
    en: 'The choices of this step are not known to this screen: enter the decision.',
    es: 'Esta pantalla no conoce las opciones de este paso: introduzca la decisión.',
    ar: 'لا تعرف هذه الشاشة خيارات هذه الخطوة: أدخل القرار.',
  },
  'Résultat (objet JSON)': {
    en: 'Result (JSON object)',
    es: 'Resultado (objeto JSON)',
    ar: 'النتيجة (كائن JSON)',
  },
  'Le résultat doit être un objet entre accolades, par exemple {"cle": "valeur"}.': {
    en: 'The result must be an object in curly braces, for example {"cle": "valeur"}.',
    es: 'El resultado debe ser un objeto entre llaves, por ejemplo {"cle": "valeur"}.',
    ar: 'يجب أن تكون النتيجة كائنًا بين أقواس معقوفة، مثل {"cle": "valeur"}.',
  },
  'Abandonner la saisie ?': {
    en: 'Discard what you have entered?',
    es: '¿Descartar lo introducido?',
    ar: 'هل تريد التخلي عن ما أدخلته؟',
  },
  'Ce que vous avez saisi dans cette tâche sera perdu.': {
    en: 'What you entered in this task will be lost.',
    es: 'Se perderá lo que ha introducido en esta tarea.',
    ar: 'سيُفقد ما أدخلته في هذه المهمة.',
  },
  'Abandonner la saisie': {
    en: 'Discard input',
    es: 'Descartar lo introducido',
    ar: 'التخلي عن المُدخلات',
  },
  'Continuer la saisie': {
    en: 'Keep editing',
    es: 'Seguir editando',
    ar: 'متابعة التحرير',
  },
  'Priorité {priority}': {
    en: 'Priority {priority}',
    es: 'Prioridad {priority}',
    ar: 'الأولوية {priority}',
  },
  'À traiter': {
    en: 'To process',
    es: 'Por tratar',
    ar: 'للمعالجة',
  },
  Terminées: {
    en: 'Completed',
    es: 'Finalizadas',
    ar: 'المكتملة',
  },
  'Refusées ou expirées': {
    en: 'Rejected or expired',
    es: 'Rechazadas o vencidas',
    ar: 'المرفوضة أو المنتهية',
  },
  Tout: {
    en: 'All',
    es: 'Todo',
    ar: 'الكل',
  },
  Toutes: {
    en: 'All',
    es: 'Todas',
    ar: 'الكل',
  },
  'Tâches humaines': {
    en: 'Human tasks',
    es: 'Tareas humanas',
    ar: 'المهام البشرية',
  },
  'Validations d’agent': {
    en: 'Agent approvals',
    es: 'Aprobaciones de agente',
    ar: 'موافقات الوكلاء',
  },
  'En retard': {    en: 'Overdue',
    es: 'Con retraso',
    ar: 'متأخرة',
  },
  'Dans les 24 h': {
    en: 'Within 24 h',
    es: 'En las próximas 24 h',
    ar: 'خلال 24 ساعة',
  },
  'Cette semaine': {
    en: 'This week',
    es: 'Esta semana',
    ar: 'هذا الأسبوع',
  },
  'Échéance (retards d’abord)': {
    en: 'Due date (overdue first)',
    es: 'Vencimiento (vencidas primero)',
    ar: 'الموعد النهائي (المتأخرة أولًا)',
  },
  'Plus récentes d’abord': {
    en: 'Most recent first',
    es: 'Más recientes primero',
    ar: 'الأحدث أولًا',
  },
  'Aucun élément': {
    en: 'No items',
    es: 'Ningún elemento',
    ar: 'لا توجد عناصر',
  },
  'Le workflow est suspendu : aucune action n’est possible tant qu’il n’est pas repris.': {
    en: 'The workflow is suspended: no action is possible until it is resumed.',
    es: 'El flujo de trabajo está suspendido: no es posible ninguna acción hasta que se reanude.',
    ar: 'سير العمل معلّق: لا يمكن اتخاذ أي إجراء إلى أن يُستأنف.',
  },
  'Le workflow est terminé : aucune action n’est possible.': {
    en: 'The workflow is finished: no action is possible.',
    es: 'El flujo de trabajo ha terminado: no es posible ninguna acción.',
    ar: 'انتهى سير العمل: لا يمكن اتخاذ أي إجراء.',
  },
  'Cet élément est déjà clos : aucune action n’est possible.': {
    en: 'This item is already closed: no action is possible.',
    es: 'Este elemento ya está cerrado: no es posible ninguna acción.',
    ar: 'هذا العنصر مغلق بالفعل: لا يمكن اتخاذ أي إجراء.',
  },
  'Workflow {name}': {
    en: 'Workflow {name}',
    es: 'Flujo de trabajo {name}',
    ar: 'سير العمل {name}',
  },
  'Le résultat est trop volumineux (65 536 octets au plus). Raccourcissez la saisie.': {
    en: 'The result is too large (65,536 bytes at most). Shorten your input.',
    es: 'El resultado es demasiado voluminoso (65 536 bytes como máximo). Acorte lo introducido.',
    ar: 'النتيجة كبيرة جدًا (65,536 بايت على الأكثر). اختصر ما أدخلته.',
  },
  'Le champ « {label} » est obligatoire.': {
    en: 'The field “{label}” is required.',
    es: 'El campo «{label}» es obligatorio.',
    ar: 'الحقل «{label}» إلزامي.',
  },
  'Ligne {n} : indiquez le nom du champ.': {
    en: 'Line {n}: enter the field name.',
    es: 'Línea {n}: indique el nombre del campo.',
    ar: 'السطر {n}: أدخل اسم الحقل.',
  },
  'Ligne {n} : ce nom de champ n’est pas autorisé.': {
    en: 'Line {n}: this field name is not allowed.',
    es: 'Línea {n}: este nombre de campo no está permitido.',
    ar: 'السطر {n}: اسم الحقل هذا غير مسموح به.',
  },
  'Le champ « {key} » est saisi plusieurs fois.': {
    en: 'The field “{key}” is entered more than once.',
    es: 'El campo «{key}» se ha introducido varias veces.',
    ar: 'تم إدخال الحقل «{key}» أكثر من مرة.',
  },
  'Élément coché plusieurs fois : « {items} ».': {
    en: 'Item ticked more than once: “{items}”.',
    es: 'Elemento marcado varias veces: «{items}».',
    ar: 'عنصر محدد أكثر من مرة: «{items}».',
  },
  'Élément inconnu : « {items} ».': {
    en: 'Unknown item: “{items}”.',
    es: 'Elemento desconocido: «{items}».',
    ar: 'عنصر غير معروف: «{items}».',
  },
  'L’élément « {label} » doit être coché.': {
    en: 'The item “{label}” must be ticked.',
    es: 'El elemento «{label}» debe estar marcado.',
    ar: 'يجب تحديد العنصر «{label}».',
  },
  'Le contenu rédigé ne peut pas être vide.': {
    en: 'The written content cannot be empty.',
    es: 'El contenido redactado no puede estar vacío.',
    ar: 'لا يمكن أن يكون المحتوى المكتوب فارغًا.',
  },
  'Le numéro de document doit être un entier supérieur à 0.': {
    en: 'The document number must be an integer greater than 0.',
    es: 'El número de documento debe ser un entero mayor que 0.',
    ar: 'يجب أن يكون رقم المستند عددًا صحيحًا أكبر من 0.',
  },
  'Indiquez un utilisateur, un groupe ou un rôle.': {
    en: 'Specify a user, a group or a role.',
    es: 'Indique un usuario, un grupo o un rol.',
    ar: 'حدّد مستخدمًا أو مجموعة أو دورًا.',
  },
  'Indiquez un seul bénéficiaire : utilisateur, groupe ou rôle (pas plusieurs).': {
    en: 'Specify a single assignee: user, group or role (not several).',
    es: 'Indique un solo destinatario: usuario, grupo o rol (no varios).',
    ar: 'حدّد مستفيدًا واحدًا فقط: مستخدم أو مجموعة أو دور (وليس أكثر من واحد).',
  },
  'L’identifiant doit être un entier supérieur à 0.': {
    en: 'The identifier must be an integer greater than 0.',
    es: 'El identificador debe ser un entero mayor que 0.',
    ar: 'يجب أن يكون المعرّف عددًا صحيحًا أكبر من 0.',
  },
  'Le commentaire est limité à {max} caractères ({count} saisis).': {
    en: 'The comment is limited to {max} characters ({count} entered).',
    es: 'El comentario está limitado a {max} caracteres ({count} introducidos).',
    ar: 'التعليق محدود بـ {max} حرفًا (تم إدخال {count}).',
  },
  'Choisissez « Approuver » ou « Ne pas approuver ».': {
    en: 'Choose “Approve” or “Do not approve”.',
    es: 'Elija «Aprobar» o «No aprobar».',
    ar: 'اختر «موافقة» أو «عدم الموافقة».',
  },
  'Choisissez une décision.': {
    en: 'Choose a decision.',
    es: 'Elija una decisión.',
    ar: 'اختر قرارًا.',
  },
  'Cette décision ne fait pas partie des choix proposés.': {
    en: 'This decision is not one of the proposed choices.',
    es: 'Esta decisión no figura entre las opciones propuestas.',
    ar: 'هذا القرار ليس من بين الخيارات المقترحة.',
  },
  'Saisissez un objet JSON (par exemple {"cle": "valeur"}).': {
    en: 'Enter a JSON object (for example {"cle": "valeur"}).',
    es: 'Introduzca un objeto JSON (por ejemplo {"cle": "valeur"}).',
    ar: 'أدخل كائن JSON (مثل {"cle": "valeur"}).',
  },
  'Le JSON saisi est invalide : vérifiez les guillemets, virgules et accolades.': {
    en: 'The JSON entered is invalid: check the quotation marks, commas and braces.',
    es: 'El JSON introducido no es válido: compruebe las comillas, las comas y las llaves.',
    ar: 'JSON المُدخل غير صالح: تحقق من علامات الاقتباس والفواصل والأقواس المعقوفة.',
  },
  'Le JSON doit être un objet entre accolades, pas un tableau ni une valeur simple.': {
    en: 'The JSON must be an object in curly braces, not an array or a simple value.',
    es: 'El JSON debe ser un objeto entre llaves, no una matriz ni un valor simple.',
    ar: 'يجب أن يكون JSON كائنًا بين أقواس معقوفة، وليس مصفوفة ولا قيمة بسيطة.',
  },
  'Saisissez le numéro d’utilisateur du destinataire.': {
    en: "Enter the recipient's user number.",
    es: 'Introduzca el número de usuario del destinatario.',
    ar: 'أدخل رقم مستخدم المستلم.',
  },
  'Le numéro d’utilisateur doit être un entier supérieur à 0.': {
    en: 'The user number must be an integer greater than 0.',
    es: 'El número de usuario debe ser un entero mayor que 0.',
    ar: 'يجب أن يكون رقم المستخدم عددًا صحيحًا أكبر من 0.',
  },
  'Vous ne pouvez pas vous déléguer la tâche à vous-même.': {
    en: 'You cannot delegate the task to yourself.',
    es: 'No puede delegarse la tarea a sí mismo.',
    ar: 'لا يمكنك تفويض المهمة لنفسك.',
  },
  'Document n° {id}': {    en: 'Document no. {id}',
    es: 'Documento n.º {id}',
    ar: 'الوثيقة رقم {id}',
  },
  'Suivi des workflows': {
    en: 'Workflow tracking',
    es: 'Seguimiento de flujos de trabajo',
    ar: 'متابعة عمليات سير العمل',
  },
  'Instance n° {id}': {
    en: 'Instance #{id}',
    es: 'Instancia n.º {id}',
    ar: 'المثيل رقم {id}',
  },
  'Instance introuvable': {
    en: 'Instance not found',
    es: 'Instancia no encontrada',
    ar: 'المثيل غير موجود',
  },
  'Instance introuvable ou hors de votre périmètre.': {
    en: 'Instance not found or outside your scope.',
    es: 'Instancia no encontrada o fuera de su ámbito.',
    ar: 'المثيل غير موجود أو خارج نطاقك.',
  },
  'Retour au suivi': {
    en: 'Back to tracking',
    es: 'Volver al seguimiento',
    ar: 'العودة إلى المتابعة',
  },
  'Accès refusé. Vous n’avez pas le droit de consulter cette instance.': {
    en: 'Access denied. You are not allowed to view this instance.',
    es: 'Acceso denegado. No tiene derecho a consultar esta instancia.',
    ar: 'تم رفض الوصول. ليس لديك صلاحية الاطلاع على هذا المثيل.',
  },
  'Vos droits d’accès n’ont pas pu être vérifiés : les actions sur l’instance sont masquées.': {
    en: 'Your access rights could not be verified: actions on the instance are hidden.',
    es: 'No se han podido verificar sus derechos de acceso: las acciones sobre la instancia están ocultas.',
    ar: 'تعذّر التحقق من صلاحيات الوصول الخاصة بك: إجراءات المثيل مخفية.',
  },
  'Étapes franchies': {
    en: 'Steps completed',
    es: 'Pasos superados',
    ar: 'الخطوات المنجزة',
  },
  'Journal des événements': {
    en: 'Event log',
    es: 'Registro de eventos',
    ar: 'سجل الأحداث',
  },
  'Filtrer le journal par famille d’événements': {
    en: 'Filter the log by event family',
    es: 'Filtrar el registro por familia de eventos',
    ar: 'تصفية السجل حسب فئة الأحداث',
  },
  'Plus récent d’abord': {
    en: 'Most recent first',
    es: 'Más reciente primero',
    ar: 'الأحدث أولًا',
  },
  '{count} événements affichés sur {total}.': {
    en: {
      one: '{count} event shown out of {total}.',
      other: '{count} events shown out of {total}.',
    },
    es: {
      one: '{count} evento mostrado de {total}.',
      other: '{count} eventos mostrados de {total}.',
    },
    ar: {
      zero: 'لا أحداث معروضة من أصل {total}.',
      one: 'حدث واحد معروض من أصل {total}.',
      two: 'حدثان معروضان من أصل {total}.',
      few: '{count} أحداث معروضة من أصل {total}.',
      many: '{count} حدثًا معروضًا من أصل {total}.',
      other: '{count} حدث معروض من أصل {total}.',
    },
  },
  'Aucun événement dans cette famille.': {
    en: 'No events in this family.',
    es: 'Ningún evento en esta familia.',
    ar: 'لا توجد أحداث في هذه الفئة.',
  },
  Étape: {
    en: 'Step',
    es: 'Paso',
    ar: 'الخطوة',
  },
  Confiance: {
    en: 'Confidence',
    es: 'Confianza',
    ar: 'الثقة',
  },
  Autonomie: {
    en: 'Autonomy',
    es: 'Autonomía',
    ar: 'الاستقلالية',
  },
  'Niveau {n}': {
    en: 'Level {n}',
    es: 'Nivel {n}',
    ar: 'المستوى {n}',
  },
  'Validé par {who}': {
    en: 'Approved by {who}',
    es: 'Aprobado por {who}',
    ar: 'تمت الموافقة بواسطة {who}',
  },
  '{label} :': {
    en: '{label}:',
    es: '{label}:',
    ar: '{label}:',
  },
  'Explication de la proposition :': {
    en: 'Explanation of the proposal:',
    es: 'Explicación de la propuesta:',
    ar: 'شرح الاقتراح:',
  },
  'Explication :': {
    en: 'Explanation:',
    es: 'Explicación:',
    ar: 'الشرح:',
  },
  'Annuler cette instance ?': {
    en: 'Cancel this instance?',
    es: '¿Cancelar esta instancia?',
    ar: 'هل تريد إلغاء هذا المثيل؟',
  },
  'L’instance sera définitivement arrêtée et ses tâches ouvertes seront annulées. Cette action est irréversible.':
    {
      en: 'The instance will be permanently stopped and its open tasks will be cancelled. This action cannot be undone.',
      es: 'La instancia se detendrá definitivamente y sus tareas abiertas se cancelarán. Esta acción es irreversible.',
      ar: 'سيتم إيقاف المثيل نهائيًا وإلغاء مهامه المفتوحة. هذا الإجراء لا يمكن التراجع عنه.',
    },
  'Annuler l’instance': {
    en: 'Cancel the instance',
    es: 'Cancelar la instancia',
    ar: 'إلغاء المثيل',
  },
  'Instance annulée.': {
    en: 'Instance cancelled.',
    es: 'Instancia cancelada.',
    ar: 'تم إلغاء المثيل.',
  },
  Suspendre: {
    en: 'Suspend',
    es: 'Suspender',
    ar: 'تعليق',
  },
  'Suspendre cette instance ?': {
    en: 'Suspend this instance?',
    es: '¿Suspender esta instancia?',
    ar: 'هل تريد تعليق هذا المثيل؟',
  },
  'L’instance est mise en pause : plus aucune tâche n’avance et les minuteries sont gelées jusqu’à la reprise.':
    {
      en: 'The instance is paused: no task moves forward and timers are frozen until it resumes.',
      es: 'La instancia se pone en pausa: ninguna tarea avanza y los temporizadores se congelan hasta la reanudación.',
      ar: 'يتم إيقاف المثيل مؤقتًا: لن تتقدم أي مهمة وتتجمد المؤقتات حتى الاستئناف.',
    },
  'Suspendre l’instance': {
    en: 'Suspend the instance',
    es: 'Suspender la instancia',
    ar: 'تعليق المثيل',
  },
  'Instance suspendue.': {
    en: 'Instance suspended.',
    es: 'Instancia suspendida.',
    ar: 'تم تعليق المثيل.',
  },
  Reprendre: {
    en: 'Resume',
    es: 'Reanudar',
    ar: 'استئناف',
  },
  'Reprendre cette instance ?': {
    en: 'Resume this instance?',
    es: '¿Reanudar esta instancia?',
    ar: 'هل تريد استئناف هذا المثيل؟',
  },
  'L’instance repart là où elle s’était arrêtée ; les échéances sont décalées de la durée de la pause.':
    {
      en: 'The instance restarts where it stopped; due dates are shifted by the length of the pause.',
      es: 'La instancia se reanuda donde se había detenido; los vencimientos se desplazan por la duración de la pausa.',
      ar: 'يستأنف المثيل من حيث توقف؛ وتُزاح المواعيد النهائية بمقدار مدة التوقف.',
    },
  'Reprendre l’instance': {
    en: 'Resume the instance',
    es: 'Reanudar la instancia',
    ar: 'استئناف المثيل',
  },
  'Instance reprise.': {
    en: 'Instance resumed.',
    es: 'Instancia reanudada.',
    ar: 'تم استئناف المثيل.',
  },
  'Seul le lanceur ou un administrateur peut agir sur cette instance.': {
    en: 'Only the person who launched it or an administrator can act on this instance.',
    es: 'Solo quien la inició o un administrador puede actuar sobre esta instancia.',
    ar: 'لا يمكن لأحد التصرف في هذا المثيل سوى من شغّله أو مسؤول.',
  },
  'L’état de l’instance a changé entre-temps. Actualisez puis réessayez.': {
    en: 'The instance state has changed in the meantime. Refresh and try again.',
    es: 'El estado de la instancia ha cambiado entretanto. Actualice y vuelva a intentarlo.',
    ar: 'تغيّرت حالة المثيل في هذه الأثناء. حدّث الصفحة ثم أعد المحاولة.',
  },
  'Motif (facultatif)': {
    en: 'Reason (optional)',
    es: 'Motivo (opcional)',
    ar: 'السبب (اختياري)',
  },
  'Informations de l’instance': {
    en: 'Instance information',
    es: 'Información de la instancia',
    ar: 'معلومات المثيل',
  },
  'Cette instance a échoué.': {
    en: 'This instance has failed.',
    es: 'Esta instancia ha fallado.',
    ar: 'فشل هذا المثيل.',
  },
  'Aucun détail n’a été enregistré.': {
    en: 'No details were recorded.',
    es: 'No se registró ningún detalle.',
    ar: 'لم يتم تسجيل أي تفاصيل.',
  },
  Version: {
    en: 'Version',
    es: 'Versión',
    ar: 'الإصدار',
  },
  'Lancée par': {
    en: 'Launched by',
    es: 'Iniciada por',
    ar: 'شغّلها',
  },
  Démarrée: {
    en: 'Started',
    es: 'Iniciada',
    ar: 'بدأت',
  },
  'Objet lié': {
    en: 'Linked object',
    es: 'Objeto vinculado',
    ar: 'الكائن المرتبط',
  },
  Déclencheur: {
    en: 'Trigger',
    es: 'Disparador',
    ar: 'المشغّل',
  },
  'Déclencheur n° {id}': {
    en: 'Trigger #{id}',
    es: 'Disparador n.º {id}',
    ar: 'المشغّل رقم {id}',
  },
  'Clé d’idempotence': {
    en: 'Idempotency key',
    es: 'Clave de idempotencia',
    ar: 'مفتاح عدم التكرار',
  },
  'Accès refusé. Votre rôle ne donne pas accès à l’administration des workflows. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not give access to workflow administration. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no da acceso a la administración de flujos de trabajo. Solicite el acceso a un administrador.',
      ar: 'تم رفض الوصول. دورك لا يمنحك الوصول إلى إدارة عمليات سير العمل. اطلب الوصول من مسؤول.',
    },
  'Accès refusé. Votre rôle ne donne pas accès à Docu-Flow. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not give access to Docu-Flow. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no da acceso a Docu-Flow. Solicite el acceso a un administrador.',
      ar: 'تم رفض الوصول. دورك لا يمنحك الوصول إلى Docu-Flow. اطلب الوصول من مسؤول.',
    },
  'Lancer un workflow': {
    en: 'Launch a workflow',
    es: 'Iniciar un flujo de trabajo',
    ar: 'تشغيل سير عمل',
  },
  'N°': {
    en: 'No.',
    es: 'N.º',
    ar: 'الرقم',
  },
  'Filtres des instances': {
    en: 'Instance filters',
    es: 'Filtros de instancias',
    ar: 'عوامل تصفية المثيلات',
  },
  'Tous les workflows': {
    en: 'All workflows',
    es: 'Todos los flujos de trabajo',
    ar: 'جميع عمليات سير العمل',
  },
  'Mes instances seulement': {
    en: 'My instances only',
    es: 'Solo mis instancias',
    ar: 'مثيلاتي فقط',
  },
  'Actualisé à {time}': {
    en: 'Refreshed at {time}',
    es: 'Actualizado a las {time}',
    ar: 'تم التحديث في {time}',
  },
  'Aucune instance ne correspond à ces filtres.': {
    en: 'No instance matches these filters.',
    es: 'Ninguna instancia coincide con estos filtros.',
    ar: 'لا يوجد مثيل يطابق عوامل التصفية هذه.',
  },
  'Aucune instance pour le moment.': {
    en: 'No instances yet.',
    es: 'Ninguna instancia por el momento.',
    ar: 'لا توجد مثيلات حاليًا.',
  },
  '{name} — n° {id}': {
    en: '{name} — #{id}',
    es: '{name} — n.º {id}',
    ar: '{name} — رقم {id}',
  },
  'Démarrée : {date}': {
    en: 'Started: {date}',
    es: 'Iniciada: {date}',
    ar: 'بدأت: {date}',
  },
  'Terminée : {date}': {
    en: 'Completed: {date}',
    es: 'Finalizada: {date}',
    ar: 'اكتملت: {date}',
  },
  'Échéance :': {
    en: 'Due date:',
    es: 'Vencimiento:',
    ar: 'الموعد النهائي:',
  },
  'Voir le détail': {    en: 'Show details',
    es: 'Ver el detalle',
    ar: 'عرض التفاصيل',
  },
  '{count} instances': {
    en: { one: '{count} instance', other: '{count} instances' },
    es: { one: '{count} instancia', other: '{count} instancias' },
    ar: {
      zero: 'لا مثيلات',
      one: 'مثيل واحد',
      two: 'مثيلان',
      few: '{count} مثيلات',
      many: '{count} مثيلًا',
      other: '{count} مثيل',
    },
  },
  'Aucune étape n’a encore été franchie.': {
    en: 'No step has been completed yet.',
    es: 'Todavía no se ha superado ningún paso.',
    ar: 'لم يتم إنجاز أي خطوة بعد.',
  },
  'Statut {n}': {
    en: 'Status {n}',
    es: 'Estado {n}',
    ar: 'الحالة {n}',
  },
  'Étape en cours': {
    en: 'Current step',
    es: 'Paso en curso',
    ar: 'الخطوة الحالية',
  },
  'Passage n° {n}': {
    en: 'Pass #{n}',
    es: 'Pasada n.º {n}',
    ar: 'المرور رقم {n}',
  },
  'Type : {value}': {
    en: 'Type: {value}',
    es: 'Tipo: {value}',
    ar: 'النوع: {value}',
  },
  'Bénéficiaire : {value}': {
    en: 'Assignee: {value}',
    es: 'Destinatario: {value}',
    ar: 'المستفيد: {value}',
  },
  'Début :': {
    en: 'Start:',
    es: 'Inicio:',
    ar: 'البداية:',
  },
  'Fin :': {
    en: 'End:',
    es: 'Fin:',
    ar: 'النهاية:',
  },
  'Terminée par : {who}': {
    en: 'Completed by: {who}',
    es: 'Finalizada por: {who}',
    ar: 'أنهاها: {who}',
  },
  'Étape : {key}': {
    en: 'Step: {key}',
    es: 'Paso: {key}',
    ar: 'الخطوة: {key}',
  },
  'En attente de validation d’une proposition d’agent': {
    en: 'Waiting for approval of an agent proposal',
    es: 'A la espera de la aprobación de una propuesta de agente',
    ar: 'في انتظار الموافقة على اقتراح وكيل',
  },
  'Accès refusé. Votre rôle ne permet pas de lancer des workflows. Demandez l’accès à un administrateur.':
    {
      en: 'Access denied. Your role does not allow launching workflows. Ask an administrator for access.',
      es: 'Acceso denegado. Su rol no permite iniciar flujos de trabajo. Solicite el acceso a un administrador.',
      ar: 'تم رفض الوصول. دورك لا يتيح تشغيل عمليات سير العمل. اطلب الوصول من مسؤول.',
    },
  'Aucun workflow ne correspond à cette recherche.': {
    en: 'No workflow matches this search.',
    es: 'Ningún flujo de trabajo coincide con esta búsqueda.',
    ar: 'لا يوجد سير عمل يطابق هذا البحث.',
  },
  'Aucun workflow publié n’est disponible pour le moment.': {
    en: 'No published workflow is available at the moment.',
    es: 'No hay ningún flujo de trabajo publicado disponible por el momento.',
    ar: 'لا يوجد سير عمل منشور متاح حاليًا.',
  },
  'Effacer la recherche': {
    en: 'Clear the search',
    es: 'Borrar la búsqueda',
    ar: 'مسح البحث',
  },
  'Lancer le workflow {name}': {
    en: 'Launch the workflow {name}',
    es: 'Iniciar el flujo de trabajo {name}',
    ar: 'تشغيل سير العمل {name}',
  },
  Lancer: {
    en: 'Launch',
    es: 'Iniciar',
    ar: 'تشغيل',
  },
  'Cette clé d’idempotence est déjà utilisée par un autre lanceur. Cliquez sur « Régénérer » pour en obtenir une nouvelle.':
    {
      en: 'This idempotency key is already used by another launcher. Click “Regenerate” to get a new one.',
      es: 'Esta clave de idempotencia ya la utiliza otro usuario. Haga clic en «Regenerar» para obtener una nueva.',
      ar: 'مفتاح عدم التكرار هذا مستخدم بالفعل من قِبل جهة تشغيل أخرى. انقر على «إعادة إنشاء» للحصول على مفتاح جديد.',
    },
  'Ce workflow n’est plus publié : il ne peut pas être lancé.': {
    en: 'This workflow is no longer published: it cannot be launched.',
    es: 'Este flujo de trabajo ya no está publicado: no se puede iniciar.',
    ar: 'لم يعد سير العمل هذا منشورًا: لا يمكن تشغيله.',
  },
  'Accès refusé : vous ne pouvez pas lancer ce workflow ou utiliser cet objet lié.': {
    en: 'Access denied: you cannot launch this workflow or use this linked object.',
    es: 'Acceso denegado: no puede iniciar este flujo de trabajo ni utilizar este objeto vinculado.',
    ar: 'تم رفض الوصول: لا يمكنك تشغيل سير العمل هذا أو استخدام هذا الكائن المرتبط.',
  },
  'Workflow lancé.': {
    en: 'Workflow launched.',
    es: 'Flujo de trabajo iniciado.',
    ar: 'تم تشغيل سير العمل.',
  },
  'Une instance existe déjà pour cette clé : la voici.': {
    en: 'An instance already exists for this key: here it is.',
    es: 'Ya existe una instancia para esta clave: aquí está.',
    ar: 'يوجد مثيل لهذا المفتاح بالفعل: ها هو.',
  },
  'Lancer « {name} »': {
    en: 'Launch “{name}”',
    es: 'Iniciar «{name}»',
    ar: 'تشغيل «{name}»',
  },
  'Objet lié (facultatif : le type et l’identifiant vont ensemble)': {
    en: 'Linked object (optional: the type and the identifier go together)',
    es: 'Objeto vinculado (opcional: el tipo y el identificador van juntos)',
    ar: 'الكائن المرتبط (اختياري: النوع والمعرّف يُدخلان معًا)',
  },
  'Type d’objet lié': {
    en: 'Linked object type',
    es: 'Tipo de objeto vinculado',
    ar: 'نوع الكائن المرتبط',
  },
  Type: {
    en: 'Type',
    es: 'Tipo',
    ar: 'النوع',
  },
  'Identifiant de l’objet lié': {
    en: 'Linked object identifier',
    es: 'Identificador del objeto vinculado',
    ar: 'معرّف الكائن المرتبط',
  },
  'Identifiant (nombre)': {
    en: 'Identifier (number)',
    es: 'Identificador (número)',
    ar: 'المعرّف (رقم)',
  },
  'Options avancées': {
    en: 'Advanced options',
    es: 'Opciones avanzadas',
    ar: 'خيارات متقدمة',
  },
  'Données de lancement (JSON, facultatif)': {
    en: 'Launch data (JSON, optional)',
    es: 'Datos de inicio (JSON, opcional)',
    ar: 'بيانات التشغيل (JSON، اختياري)',
  },
  'Un objet JSON de 256 Kio au plus, par exemple {"priorite": "haute"}. Laissez vide s’il n’y a rien à transmettre.':
    {
      en: 'A JSON object of 256 KiB at most, for example {"priorite": "haute"}. Leave empty if there is nothing to pass.',
      es: 'Un objeto JSON de 256 KiB como máximo, por ejemplo {"priorite": "haute"}. Déjelo vacío si no hay nada que transmitir.',
      ar: 'كائن JSON بحجم 256 كيلوبايت على الأكثر، مثل {"priorite": "haute"}. اتركه فارغًا إن لم يكن هناك ما يُرسل.',
    },
  Régénérer: {
    en: 'Regenerate',
    es: 'Regenerar',
    ar: 'إعادة إنشاء',
  },
  'Rejouer la même clé ne crée pas de doublon : si une instance existe déjà pour cette clé, elle vous est simplement montrée. 1 à 200 caractères.':
    {
      en: 'Replaying the same key does not create a duplicate: if an instance already exists for this key, it is simply shown to you. 1 to 200 characters.',
      es: 'Reutilizar la misma clave no crea duplicados: si ya existe una instancia para esta clave, simplemente se le muestra. De 1 a 200 caracteres.',
      ar: 'إعادة استخدام المفتاح نفسه لا تنشئ نسخة مكررة: إذا وُجد مثيل لهذا المفتاح فسيُعرض لك ببساطة. من 1 إلى 200 حرف.',
    },
  'Utilisateur n° {id}': {
    en: 'User #{id}',
    es: 'Usuario n.º {id}',
    ar: 'المستخدم رقم {id}',
  },
  Vous: {
    en: 'You',
    es: 'Usted',
    ar: 'أنت',
  },
  vous: {
    en: 'you',
    es: 'usted',
    ar: 'أنت',
  },
  Système: {
    en: 'System',
    es: 'Sistema',
    ar: 'النظام',
  },
  'Acteur inconnu': {
    en: 'Unknown actor',
    es: 'Actor desconocido',
    ar: 'جهة فاعلة غير معروفة',
  },
  'a enregistré l’événement « {type} »': {
    en: 'recorded the event “{type}”',
    es: 'registró el evento «{type}»',
    ar: 'سجّل الحدث «{type}»',
  },
  'a enregistré un événement': {
    en: 'recorded an event',
    es: 'registró un evento',
    ar: 'سجّل حدثًا',
  },
  Instance: {
    en: 'Instance',
    es: 'Instancia',
    ar: 'مثيل',
  },
  Tâches: {
    en: 'Tasks',
    es: 'Tareas',
    ar: 'المهام',
  },
  Validations: {
    en: 'Approvals',
    es: 'Aprobaciones',
    ar: 'الموافقات',
  },
  Agents: {
    en: 'Agents',
    es: 'Agentes',
    ar: 'الوكلاء',
  },
  Minuteries: {
    en: 'Timers',
    es: 'Temporizadores',
    ar: 'المؤقتات',
  },
  Budget: {
    en: 'Budget',
    es: 'Presupuesto',
    ar: 'الميزانية',
  },
  'Étape choisie : {value}': {
    en: 'Step chosen: {value}',
    es: 'Paso elegido: {value}',
    ar: 'الخطوة المختارة: {value}',
  },
  'Branche suivie : {value}': {
    en: 'Branch followed: {value}',
    es: 'Rama seguida: {value}',
    ar: 'الفرع المتّبع: {value}',
  },
  'Condition satisfaite : {value}': {
    en: 'Condition met: {value}',
    es: 'Condición cumplida: {value}',
    ar: 'الشرط المتحقق: {value}',
  },
  'Source : {value}': {
    en: 'Source: {value}',
    es: 'Fuente: {value}',
    ar: 'المصدر: {value}',
  },
  'Outil refusé : {value}': {
    en: 'Tool denied: {value}',
    es: 'Herramienta denegada: {value}',
    ar: 'الأداة المرفوضة: {value}',
  },
  'Motif du refus : {value}': {
    en: 'Reason for denial: {value}',
    es: 'Motivo de la denegación: {value}',
    ar: 'سبب الرفض: {value}',
  },
  'Actions proposées': {
    en: 'Proposed actions',
    es: 'Acciones propuestas',
    ar: 'الإجراءات المقترحة',
  },
  'Suspicion d’injection de consigne signalée': {
    en: 'Suspected prompt injection reported',
    es: 'Sospecha de inyección de instrucciones señalada',
    ar: 'تم الإبلاغ عن اشتباه في حقن تعليمات',
  },
  'Escalade : {value}': {
    en: 'Escalation: {value}',
    es: 'Escalamiento: {value}',
    ar: 'التصعيد: {value}',
  },
  'Escalade déclenchée': {
    en: 'Escalation triggered',
    es: 'Escalamiento activado',
    ar: 'تم تفعيل التصعيد',
  },
  'Groupe « {name} »': {
    en: 'Group “{name}”',
    es: 'Grupo «{name}»',
    ar: 'المجموعة «{name}»',
  },
  'Rôle « {name} »': {
    en: 'Role “{name}”',
    es: 'Rol «{name}»',
    ar: 'الدور «{name}»',
  },
  'Groupe n° {id}': {
    en: 'Group #{id}',
    es: 'Grupo n.º {id}',
    ar: 'المجموعة رقم {id}',
  },
  'Rôle n° {id}': {
    en: 'Role #{id}',
    es: 'Rol n.º {id}',
    ar: 'الدور رقم {id}',
  },
  'Non assignée': {
    en: 'Unassigned',
    es: 'Sin asignar',
    ar: 'غير مسندة',
  },
  'Les données de lancement dépassent 256 Kio. Réduisez leur taille.': {
    en: 'The launch data exceeds 256 KiB. Reduce its size.',
    es: 'Los datos de inicio superan los 256 KiB. Reduzca su tamaño.',
    ar: 'تتجاوز بيانات التشغيل 256 كيلوبايت. قلّل حجمها.',
  },
  'Syntaxe JSON invalide : vérifiez les guillemets, les virgules et les accolades.': {
    en: 'Invalid JSON syntax: check the quotation marks, commas and braces.',
    es: 'Sintaxis JSON no válida: compruebe las comillas, las comas y las llaves.',
    ar: 'صياغة JSON غير صالحة: تحقق من علامات الاقتباس والفواصل والأقواس المعقوفة.',
  },
  'Les données de lancement doivent être un objet JSON, par exemple {"clé": "valeur"}.': {
    en: 'The launch data must be a JSON object, for example {"clé": "valeur"}.',
    es: 'Los datos de inicio deben ser un objeto JSON, por ejemplo {"clé": "valeur"}.',
    ar: 'يجب أن تكون بيانات التشغيل كائن JSON، مثل {"clé": "valeur"}.',
  },
  'Renseignez le type ET l’identifiant de l’objet lié, ou laissez les deux vides.': {
    en: 'Enter both the type AND the identifier of the linked object, or leave both empty.',
    es: 'Indique el tipo Y el identificador del objeto vinculado, o deje ambos vacíos.',
    ar: 'أدخل نوع الكائن المرتبط ومعرّفه معًا، أو اتركهما فارغين.',
  },
  'Le type d’objet lié est invalide (minuscules, chiffres, « _ » et « . », 50 caractères au plus).':
    {
      en: 'The linked object type is invalid (lowercase letters, digits, “_” and “.”, 50 characters at most).',
      es: 'El tipo de objeto vinculado no es válido (minúsculas, cifras, «_» y «.», 50 caracteres como máximo).',
      ar: 'نوع الكائن المرتبط غير صالح (أحرف صغيرة وأرقام و«_» و«.»، 50 حرفًا على الأكثر).',
    },
  'L’identifiant de l’objet lié doit être un nombre entier positif.': {
    en: 'The linked object identifier must be a positive integer.',
    es: 'El identificador del objeto vinculado debe ser un número entero positivo.',
    ar: 'يجب أن يكون معرّف الكائن المرتبط عددًا صحيحًا موجبًا.',
  },
  'La clé d’idempotence est obligatoire (1 à 200 caractères).': {
    en: 'The idempotency key is required (1 to 200 characters).',
    es: 'La clave de idempotencia es obligatoria (de 1 a 200 caracteres).',
    ar: 'مفتاح عدم التكرار إلزامي (من 1 إلى 200 حرف).',
  },
  'La clé d’idempotence est trop longue ({count} caractères, 200 au plus).': {
    en: 'The idempotency key is too long ({count} characters, 200 at most).',
    es: 'La clave de idempotencia es demasiado larga ({count} caracteres, 200 como máximo).',
    ar: 'مفتاح عدم التكرار طويل جدًا ({count} حرفًا، 200 على الأكثر).',
  },
  Objet: {
    en: 'Subject',
    es: 'Asunto',
    ar: 'الموضوع',
  },
  '{label} n° {id}': {
    en: '{label} #{id}',
    es: '{label} n.º {id}',
    ar: '{label} رقم {id}',
  },
  Courrier: {    en: 'Mail',
    es: 'Correspondencia',
    ar: 'المراسلة',
  },
  Dossier: {
    en: 'Folder',
    es: 'Carpeta',
    ar: 'مجلد',
  },
  Autre: {
    en: 'Other',
    es: 'Otro',
    ar: 'أخرى',
  },
  'a démarré le workflow': {
    en: 'started the workflow',
    es: 'inició el flujo de trabajo',
    ar: 'بدأ سير العمل',
  },
  'a terminé le workflow': {
    en: 'completed the workflow',
    es: 'finalizó el flujo de trabajo',
    ar: 'أنهى سير العمل',
  },
  'a constaté l’échec du workflow': {
    en: 'recorded the failure of the workflow',
    es: 'constató el fallo del flujo de trabajo',
    ar: 'سجّل فشل سير العمل',
  },
  'a annulé le workflow': {
    en: 'cancelled the workflow',
    es: 'canceló el flujo de trabajo',
    ar: 'ألغى سير العمل',
  },
  'a suspendu le workflow': {
    en: 'suspended the workflow',
    es: 'suspendió el flujo de trabajo',
    ar: 'علّق سير العمل',
  },
  'a repris le workflow': {
    en: 'resumed the workflow',
    es: 'reanudó el flujo de trabajo',
    ar: 'استأنف سير العمل',
  },
  'a créé une tâche': {
    en: 'created a task',
    es: 'creó una tarea',
    ar: 'أنشأ مهمة',
  },
  'a assigné la tâche': {
    en: 'assigned the task',
    es: 'asignó la tarea',
    ar: 'أسند المهمة',
  },
  'a pris la tâche en charge': {
    en: 'claimed the task',
    es: 'asumió la tarea',
    ar: 'تولّى المهمة',
  },
  'a terminé la tâche': {
    en: 'completed the task',
    es: 'completó la tarea',
    ar: 'أنهى المهمة',
  },
  'a refusé la tâche': {
    en: 'rejected the task',
    es: 'rechazó la tarea',
    ar: 'رفض المهمة',
  },
  'a délégué la tâche': {
    en: 'delegated the task',
    es: 'delegó la tarea',
    ar: 'فوّض المهمة',
  },
  'a signalé l’échec de la tâche': {
    en: 'reported the failure of the task',
    es: 'informó del fallo de la tarea',
    ar: 'أبلغ عن فشل المهمة',
  },
  'a annulé la tâche': {
    en: 'cancelled the task',
    es: 'canceló la tarea',
    ar: 'ألغى المهمة',
  },
  'a constaté l’expiration de la tâche': {
    en: 'recorded the expiry of the task',
    es: 'constató el vencimiento de la tarea',
    ar: 'سجّل انتهاء صلاحية المهمة',
  },
  'a escaladé la tâche vers un autre bénéficiaire': {
    en: 'escalated the task to another assignee',
    es: 'escaló la tarea a otro destinatario',
    ar: 'صعّد المهمة إلى مستفيد آخر',
  },
  'a demandé une validation': {
    en: 'requested an approval',
    es: 'solicitó una aprobación',
    ar: 'طلب موافقة',
  },
  'a accepté la validation': {
    en: 'accepted the approval',
    es: 'aceptó la aprobación',
    ar: 'قبل الموافقة',
  },
  'a validé en modifiant la proposition': {
    en: 'approved after modifying the proposal',
    es: 'aprobó modificando la propuesta',
    ar: 'وافق مع تعديل الاقتراح',
  },
  'a rejeté la validation': {
    en: 'rejected the approval',
    es: 'rechazó la aprobación',
    ar: 'رفض الموافقة',
  },
  'a enregistré une correction': {
    en: 'recorded a correction',
    es: 'registró una corrección',
    ar: 'سجّل تصحيحًا',
  },
  'a proposé une action, en attente de validation': {
    en: 'proposed an action, pending approval',
    es: 'propuso una acción, pendiente de aprobación',
    ar: 'اقترح إجراءً في انتظار الموافقة',
  },
  'a exécuté une action de manière automatique': {
    en: 'performed an action automatically',
    es: 'ejecutó una acción de forma automática',
    ar: 'نفّذ إجراءً تلقائيًا',
  },
  'a confié la décision à un humain': {
    en: 'handed the decision to a human',
    es: 'confió la decisión a una persona',
    ar: 'أحال القرار إلى شخص',
  },
  'a appelé un outil (ou s’est vu refuser un outil non autorisé)': {
    en: 'called a tool (or was denied an unauthorized tool)',
    es: 'llamó a una herramienta (o se le denegó una herramienta no autorizada)',
    ar: 'استدعى أداة (أو مُنع من استخدام أداة غير مصرّح بها)',
  },
  'a rencontré une erreur lors de l’exécution automatique': {
    en: 'encountered an error during automatic execution',
    es: 'encontró un error durante la ejecución automática',
    ar: 'واجه خطأً أثناء التنفيذ التلقائي',
  },
  'a terminé une évaluation de l’agent': {
    en: 'completed an evaluation of the agent',
    es: 'completó una evaluación del agente',
    ar: 'أنهى تقييمًا للوكيل',
  },
  'a programmé une minuterie': {
    en: 'scheduled a timer',
    es: 'programó un temporizador',
    ar: 'جدول مؤقتًا',
  },
  'a déclenché une minuterie': {
    en: 'fired a timer',
    es: 'activó un temporizador',
    ar: 'شغّل مؤقتًا',
  },
  'a annulé une minuterie': {
    en: 'cancelled a timer',
    es: 'canceló un temporizador',
    ar: 'ألغى مؤقتًا',
  },
  'a abandonné une minuterie après plusieurs échecs': {
    en: 'gave up on a timer after several failures',
    es: 'abandonó un temporizador tras varios fallos',
    ar: 'تخلّى عن مؤقّت بعد عدة إخفاقات',
  },
  'a signalé que le seuil d’alerte du budget est atteint': {
    en: 'reported that the budget alert threshold was reached',
    es: 'informó de que se alcanzó el umbral de alerta del presupuesto',
    ar: 'أبلغ ببلوغ حد التنبيه للميزانية',
  },
  'a signalé le dépassement du budget': {
    en: 'reported that the budget was exceeded',
    es: 'informó de que se superó el presupuesto',
    ar: 'أبلغ بتجاوز الميزانية',
  },
  'a activé l’arrêt d’urgence': {
    en: 'activated the emergency stop',
    es: 'activó la parada de emergencia',
    ar: 'فعّل الإيقاف الطارئ',
  },
  'a levé l’arrêt d’urgence': {
    en: 'lifted the emergency stop',
    es: 'levantó la parada de emergencia',
    ar: 'رفع الإيقاف الطارئ',
  },
  'est supérieur à': {
    en: 'is greater than',
    es: 'es mayor que',
    ar: 'أكبر من',
  },
  'est supérieur ou égal à': {
    en: 'is greater than or equal to',
    es: 'es mayor o igual que',
    ar: 'أكبر من أو يساوي',
  },
  'est inférieur à': {
    en: 'is less than',
    es: 'es menor que',
    ar: 'أصغر من',
  },
  'est inférieur ou égal à': {
    en: 'is less than or equal to',
    es: 'es menor o igual que',
    ar: 'أصغر من أو يساوي',
  },
  '{count} problèmes': {
    en: { one: '{count} issue', other: '{count} issues' },
    es: { one: '{count} problema', other: '{count} problemas' },
    ar: {
      zero: 'لا توجد مشكلات',
      one: 'مشكلة واحدة',
      two: 'مشكلتان',
      few: '{count} مشكلات',
      many: '{count} مشكلة',
      other: '{count} مشكلة',
    },
  },
  '{n} problèmes sur {count} étapes': {
    en: { one: '{n} issues on {count} step', other: '{n} issues on {count} steps' },
    es: { one: '{n} problemas en {count} paso', other: '{n} problemas en {count} pasos' },
    ar: {
      zero: 'المشكلات: {n}، في {count} خطوة',
      one: 'المشكلات: {n}، في خطوة واحدة',
      two: 'المشكلات: {n}، في خطوتين',
      few: 'المشكلات: {n}، في {count} خطوات',
      many: 'المشكلات: {n}، في {count} خطوة',
      other: 'المشكلات: {n}، في {count} خطوة',
    },
  },
  '{count} points à relire': {
    en: { one: '{count} item to review', other: '{count} items to review' },
    es: { one: '{count} punto por revisar', other: '{count} puntos por revisar' },
    ar: {
      zero: 'لا توجد نقاط للمراجعة',
      one: 'نقطة واحدة للمراجعة',
      two: 'نقطتان للمراجعة',
      few: '{count} نقاط للمراجعة',
      many: '{count} نقطة للمراجعة',
      other: '{count} نقطة للمراجعة',
    },
  },
  '{count} éléments': {
    en: { one: '{count} item', other: '{count} items' },
    es: { one: '{count} elemento', other: '{count} elementos' },
    ar: {
      one: 'عنصر واحد',
      two: 'عنصران',
      few: '{count} عناصر',
      many: '{count} عنصرًا',
      other: '{count} عنصر',
    },
  },
  '{count} éléments, dont {overdue} en retard': {
    en: { one: '{count} item, {overdue} overdue', other: '{count} items, {overdue} overdue' },
    es: {
      one: '{count} elemento, vencidos: {overdue}',
      other: '{count} elementos, vencidos: {overdue}',
    },
    ar: {
      zero: 'لا توجد عناصر',
      one: 'عنصر واحد، المتأخر منها: {overdue}',
      two: 'عنصران، المتأخر منها: {overdue}',
      few: '{count} عناصر، المتأخر منها: {overdue}',
      many: '{count} عنصرًا، المتأخر منها: {overdue}',
      other: '{count} عنصر، المتأخر منها: {overdue}',
    },
  },
  'Validé par {who} le {date}': {
    en: 'Approved by {who} on {date}',
    es: 'Aprobado por {who} el {date}',
    ar: 'تمت الموافقة بواسطة {who} بتاريخ {date}',
  },
  'Faible risque : {value}': {
    en: 'Low risk: {value}',
    es: 'Riesgo bajo: {value}',
    ar: 'منخفض المخاطر: {value}',
  },
  'Courrier arrivé (enregistré)': {
    en: 'Mail received (registered)',
    es: 'Correo recibido (registrado)',
    ar: 'وصول مراسلة (مسجَّلة)',
  },
  'Document déposé': {
    en: 'Document filed',
    es: 'Documento depositado',
    ar: 'إيداع وثيقة',
  },
  'Échéance atteinte (date butoir d’un courrier)': {
    en: 'Deadline reached (mail due date)',
    es: 'Plazo alcanzado (fecha límite de un correo)',
    ar: 'حلول الأجل (الموعد النهائي لمراسلة)',
  },
  'Seuil dépassé (métadonnée numérique d’un document)': {
    en: 'Threshold exceeded (numeric document metadata)',
    es: 'Umbral superado (metadato numérico de un documento)',
    ar: 'تجاوز العتبة (بيان وصفي رقمي لوثيقة)',
  },
  'utilisateur désigné par l’étape': {
    en: 'user named by the step',
    es: 'usuario designado por el paso',
    ar: 'المستخدم المعيَّن في الخطوة',
  },
  'groupe désigné par l’étape': {
    en: 'group named by the step',
    es: 'grupo designado por el paso',
    ar: 'المجموعة المعيَّنة في الخطوة',
  },
  'rôle désigné par l’étape': {
    en: 'role named by the step',
    es: 'rol designado por el paso',
    ar: 'الدور المعيَّن في الخطوة',
  },
  'lanceur du workflow': {
    en: 'person who started the workflow',
    es: 'persona que inició el flujo de trabajo',
    ar: 'مُطلِق سير العمل',
  },
  'propriétaire de l’objet lié': {
    en: 'owner of the linked item',
    es: 'propietario del objeto vinculado',
    ar: 'مالك العنصر المرتبط',
  },
  'lanceur, propriétaire de l’objet lié introuvable': {
    en: 'initiator, linked item owner not found',
    es: 'iniciador, propietario del objeto vinculado no encontrado',
    ar: 'المُطلِق، تعذّر العثور على مالك العنصر المرتبط',
  },
  'bénéficiaire désigné par une étape d’affectation': {
    en: 'assignee named by an assignment step',
    es: 'destinatario designado por un paso de asignación',
    ar: 'المستفيد المعيَّن في خطوة إسناد',
  },
  'lanceur, aucune affectation prévue': {
    en: 'initiator, no assignment defined',
    es: 'iniciador, ninguna asignación prevista',
    ar: 'المُطلِق، لا يوجد إسناد محدَّد',
  },
  'reprise après l’agent': {
    en: 'taken over after the agent',
    es: 'relevo tras el agente',
    ar: 'استلام بعد الوكيل',
  },
  'outil non autorisé': {
    en: 'tool not granted',
    es: 'herramienta no autorizada',
    ar: 'أداة غير مصرَّح بها',
  },
  'arguments invalides': {
    en: 'invalid arguments',
    es: 'argumentos no válidos',
    ar: 'وسائط غير صالحة',
  },
  'nombre maximal d’appels atteint': {
    en: 'maximum number of calls reached',
    es: 'número máximo de llamadas alcanzado',
    ar: 'بلغ الحد الأقصى لعدد الاستدعاءات',
  },
  'Saisissez le montant sans séparateur de milliers (par exemple 5000).': {
    en: 'Enter the amount without a thousands separator (for example 5000).',
    es: 'Introduzca el importe sin separador de miles (por ejemplo 5000).',
    ar: 'أدخل المبلغ دون فاصل الآلاف (مثال: 5000).',
  },
  'Minuterie': {
    en: 'Timer',
    es: 'Temporizador',
    ar: 'مؤقّت',
  },
  'La tâche expire et l’instance est suspendue. Si une escalade est redevenue possible, la tâche est réaffectée à la place. Si la tâche n’est plus ouverte, rien ne change.': {
    en: 'The task expires and the instance is suspended. If an escalation has become possible again, the task is reassigned instead. If the task is no longer open, nothing changes.',
    es: 'La tarea caduca y la instancia se suspende. Si vuelve a ser posible un escalado, la tarea se reasigna. Si la tarea ya no está abierta, nada cambia.',
    ar: 'تنتهي صلاحية المهمة وتُعلَّق النسخة. إذا أصبح التصعيد ممكنًا من جديد، يُعاد إسناد المهمة بدلًا من ذلك. وإذا لم تعد المهمة مفتوحة، فلن يتغير شيء.',
  },
  'La relance prévue est envoyée.': {
    en: 'The scheduled reminder is sent.',
    es: 'Se envía el recordatorio previsto.',
    ar: 'يُرسَل التذكير المقرر.',
  },
  'L’effet prévu de cette minuterie est appliqué.': {
    en: 'The planned effect of this timer is applied.',
    es: 'Se aplica el efecto previsto de este temporizador.',
    ar: 'يُطبَّق الأثر المقرر لهذا المؤقّت.',
  },
  'Validation enregistrée. L’effet sera appliqué dans quelques instants : actualisez la fiche pour le voir.': {
    en: 'Approval recorded. The effect will be applied shortly: refresh the page to see it.',
    es: 'Validación registrada. El efecto se aplicará en unos instantes: actualice la ficha para verlo.',
    ar: 'سُجِّلت المصادقة. سيُطبَّق الأثر بعد لحظات: حدِّث الصفحة لرؤيته.',
  },
  'Minuterie déjà traitée ou instance terminée : aucun effet.': {
    en: 'Timer already processed or instance finished: no effect.',
    es: 'Temporizador ya tratado o instancia terminada: sin efecto.',
    ar: 'سبقت معالجة المؤقّت أو انتهت النسخة: لا أثر.',
  },
  'La validation est réservée à l’administration des workflows.': {
    en: 'Approval is reserved for workflow administration.',
    es: 'La validación está reservada a la administración de flujos de trabajo.',
    ar: 'المصادقة مقصورة على إدارة سير العمل.',
  },
  'Minuteries en attente de votre validation': {
    en: 'Timers awaiting your approval',
    es: 'Temporizadores pendientes de su validación',
    ar: 'مؤقّتات في انتظار مصادقتك',
  },
  'Elles sont retenues après une suspension et ne s’appliqueront pas sans validation.': {
    en: 'They are held after a suspension and will not be applied without approval.',
    es: 'Están retenidos tras una suspensión y no se aplicarán sin validación.',
    ar: 'هي محتجزة بعد تعليق ولن تُطبَّق دون مصادقة.',
  },
  'Tâche : {title}': {
    en: 'Task: {title}',
    es: 'Tarea: {title}',
    ar: 'المهمة: {title}',
  },
  'Prévue le {date}': {
    en: 'Scheduled for {date}',
    es: 'Prevista el {date}',
    ar: 'مقررة في {date}',
  },
  'Retenue le {date}': {
    en: 'Held on {date}',
    es: 'Retenida el {date}',
    ar: 'احتُجزت في {date}',
  },
  'Effet prévu : {effect}': {
    en: 'Planned effect: {effect}',
    es: 'Efecto previsto: {effect}',
    ar: 'الأثر المقرر: {effect}',
  },
  'Valider l’exécution': {
    en: 'Approve execution',
    es: 'Validar la ejecución',
    ar: 'المصادقة على التنفيذ',
  },
  'Valider l’exécution de cette minuterie ?': {
    en: 'Approve the execution of this timer?',
    es: '¿Validar la ejecución de este temporizador?',
    ar: 'هل تصادق على تنفيذ هذا المؤقّت؟',
  },
  'Confirmer la validation': {
    en: 'Confirm approval',
    es: 'Confirmar la validación',
    ar: 'تأكيد المصادقة',
  },
  'Étape : {name}': {
    en: 'Step: {name}',
    es: 'Etapa: {name}',
    ar: 'الخطوة: {name}',
  },
  'a retenu une minuterie échue pendant une suspension, à valider': {
    en: 'held a timer that fell due during a suspension, pending approval',
    es: 'retuvo un temporizador vencido durante una suspensión, pendiente de validación',
    ar: 'احتجز مؤقّتًا حلّ أجله أثناء تعليق، في انتظار المصادقة',
  },
  'a validé une minuterie retenue': {
    en: 'approved a held timer',
    es: 'validó un temporizador retenido',
    ar: 'صادق على مؤقّت محتجز',
  },
  'a exécuté une minuterie échue pendant une suspension': {
    en: 'executed a timer that fell due during a suspension',
    es: 'ejecutó un temporizador vencido durante una suspensión',
    ar: 'نفَّذ مؤقّتًا حلّ أجله أثناء تعليق',
  },
  'L’instance est suspendue : cet effet attend sa reprise.': {
    en: 'The instance is suspended: this effect waits for it to resume.',
    es: 'La instancia está suspendida: este efecto espera a que se reanude.',
    ar: 'المثيل معلَّق: ينتظر هذا الأثر استئنافه.',
  },
  'Validation enregistrée. L’effet sera appliqué à la reprise de l’instance.': {
    en: 'Approval recorded. The effect will be applied when the instance resumes.',
    es: 'Validación registrada. El efecto se aplicará cuando se reanude la instancia.',
    ar: 'سُجِّلت المصادقة. سيُطبَّق الأثر عند استئناف المثيل.',
  },
  'L’IA est désactivée : le workflow fonctionne en mode humain, la tâche est confiée à son bénéficiaire.': {
    en: 'AI is disabled: the workflow runs in human mode and the task goes to its assignee.',
    es: 'La IA está desactivada: el workflow funciona en modo humano y la tarea se confía a su beneficiario.',
    ar: 'الذكاء الاصطناعي معطَّل: يعمل سير العمل في الوضع البشري وتُسند المهمة إلى المكلَّف بها.',
  },
  'Arrêt d’urgence global actif : l’agent n’a pas travaillé, la tâche est confiée à son bénéficiaire.': {
    en: 'Global emergency stop active: the agent did not run and the task goes to its assignee.',
    es: 'Parada de emergencia global activa: el agente no ha trabajado y la tarea se confía a su beneficiario.',
    ar: 'الإيقاف الطارئ العام مفعَّل: لم يعمل الوكيل وأُسندت المهمة إلى المكلَّف بها.',
  },
  'Arrêt d’urgence de ce workflow actif : l’agent n’a pas travaillé, la tâche est confiée à son bénéficiaire.': {
    en: 'Emergency stop active on this workflow: the agent did not run and the task goes to its assignee.',
    es: 'Parada de emergencia de este workflow activa: el agente no ha trabajado y la tarea se confía a su beneficiario.',
    ar: 'الإيقاف الطارئ لسير العمل هذا مفعَّل: لم يعمل الوكيل وأُسندت المهمة إلى المكلَّف بها.',
  },
  'Plafond de coût global atteint : tâche confiée à son bénéficiaire.': {
    en: 'Global cost cap reached: the task goes to its assignee.',
    es: 'Se alcanzó el límite de coste global: la tarea se confía a su beneficiario.',
    ar: 'بلغ سقف التكلفة العام: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Plafond de coût du workflow atteint : tâche confiée à son bénéficiaire.': {
    en: 'Workflow cost cap reached: the task goes to its assignee.',
    es: 'Se alcanzó el límite de coste del workflow: la tarea se confía a su beneficiario.',
    ar: 'بلغ سقف تكلفة سير العمل: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Budget illisible (échec fermé) : tâche confiée à son bénéficiaire.': {
    en: 'Budget unreadable (fail closed): the task goes to its assignee.',
    es: 'Presupuesto ilegible (cierre por defecto): la tarea se confía a su beneficiario.',
    ar: 'تعذّرت قراءة الميزانية (رفض احتياطي): أُسندت المهمة إلى المكلَّف بها.',
  },
  'Nombre maximal de tours atteint sans conclusion : tâche confiée à son bénéficiaire.': {
    en: 'Maximum number of turns reached without a conclusion: the task goes to its assignee.',
    es: 'Se alcanzó el número máximo de turnos sin conclusión: la tarea se confía a su beneficiario.',
    ar: 'بلغ عدد الجولات حدّه الأقصى دون نتيجة: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Délai maximal de l’agent dépassé : tâche confiée à son bénéficiaire.': {
    en: 'The agent exceeded its maximum duration: the task goes to its assignee.',
    es: 'El agente superó su plazo máximo: la tarea se confía a su beneficiario.',
    ar: 'تجاوز الوكيل المهلة القصوى: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Coût maximal par exécution atteint : tâche confiée à son bénéficiaire.': {
    en: 'Maximum cost per run reached: the task goes to its assignee.',
    es: 'Se alcanzó el coste máximo por ejecución: la tarea se confía a su beneficiario.',
    ar: 'بلغت التكلفة القصوى للتنفيذ الواحد: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Réponse du modèle refusée (format non conforme) : tâche confiée à son bénéficiaire.': {
    en: 'Model response rejected (invalid format): the task goes to its assignee.',
    es: 'Respuesta del modelo rechazada (formato no conforme): la tarea se confía a su beneficiario.',
    ar: 'رُفض ردّ النموذج (صيغة غير مطابقة): أُسندت المهمة إلى المكلَّف بها.',
  },
  'Appel d’outil refusé ou en échec : tâche confiée à son bénéficiaire.': {
    en: 'Tool call denied or failed: the task goes to its assignee.',
    es: 'Llamada a una herramienta rechazada o fallida: la tarea se confía a su beneficiario.',
    ar: 'رُفض استدعاء الأداة أو فشل: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Le service d’IA n’a pas pu répondre : tâche confiée à son bénéficiaire.': {
    en: 'The AI service could not respond: the task goes to its assignee.',
    es: 'El servicio de IA no pudo responder: la tarea se confía a su beneficiario.',
    ar: 'تعذّر على خدمة الذكاء الاصطناعي الرد: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Envoi refusé, le masquage des données est obligatoire pour ce mode d’IA : tâche confiée à son bénéficiaire.': {
    en: 'Sending refused, data masking is mandatory for this AI mode: the task goes to its assignee.',
    es: 'Envío rechazado, el enmascaramiento de datos es obligatorio en este modo de IA: la tarea se confía a su beneficiario.',
    ar: 'رُفض الإرسال لأن إخفاء البيانات إلزامي في وضع الذكاء الاصطناعي هذا: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Exécution de l’agent interrompue : tâche confiée à son bénéficiaire.': {
    en: 'Agent run interrupted: the task goes to its assignee.',
    es: 'Ejecución del agente interrumpida: la tarea se confía a su beneficiario.',
    ar: 'انقطع تنفيذ الوكيل: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Confiance de l’agent sous le seuil de l’étape : aucune action seule, tâche confiée à son bénéficiaire.': {
    en: 'Agent confidence below the step threshold: no autonomous action, the task goes to its assignee.',
    es: 'Confianza del agente por debajo del umbral de la etapa: ninguna acción autónoma, la tarea se confía a su beneficiario.',
    ar: 'ثقة الوكيل دون عتبة الخطوة: لا إجراء تلقائي، وأُسندت المهمة إلى المكلَّف بها.',
  },
  'L’agent n’a pas pu conclure : tâche confiée à son bénéficiaire.': {
    en: 'The agent could not reach a conclusion: the task goes to its assignee.',
    es: 'El agente no pudo concluir: la tarea se confía a su beneficiario.',
    ar: 'لم يتمكّن الوكيل من الوصول إلى نتيجة: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Configuration d’agent introuvable pour cette étape : tâche confiée à son bénéficiaire.': {
    en: 'No agent configuration found for this step: the task goes to its assignee.',
    es: 'No se encontró la configuración del agente para esta etapa: la tarea se confía a su beneficiario.',
    ar: 'لم يُعثر على إعدادات الوكيل لهذه الخطوة: أُسندت المهمة إلى المكلَّف بها.',
  },
  'Le lanceur est introuvable : l’agent s’arrête, tâche confiée à son bénéficiaire.': {
    en: 'The initiator cannot be found: the agent stops and the task goes to its assignee.',
    es: 'No se encuentra al iniciador: el agente se detiene y la tarea se confía a su beneficiario.',
    ar: 'تعذّر العثور على مُطلِق سير العمل: يتوقف الوكيل وتُسند المهمة إلى المكلَّف بها.',
  },
  'Le compte du lanceur est désactivé : l’agent s’arrête, tâche confiée à son bénéficiaire.': {
    en: 'The initiator’s account is disabled: the agent stops and the task goes to its assignee.',
    es: 'La cuenta del iniciador está desactivada: el agente se detiene y la tarea se confía a su beneficiario.',
    ar: 'حساب مُطلِق سير العمل معطَّل: يتوقف الوكيل وتُسند المهمة إلى المكلَّف بها.',
  },
  'Le lanceur n’a plus le droit de lancer ce workflow : l’agent s’arrête, tâche confiée à son bénéficiaire.': {
    en: 'The initiator may no longer start this workflow: the agent stops and the task goes to its assignee.',
    es: 'El iniciador ya no tiene derecho a iniciar este workflow: el agente se detiene y la tarea se confía a su beneficiario.',
    ar: 'لم يعد لمُطلِق سير العمل الحق في إطلاقه: يتوقف الوكيل وتُسند المهمة إلى المكلَّف بها.',
  },
  'Identité du lanceur invalide : l’agent s’arrête, tâche confiée à son bénéficiaire.': {
    en: 'Invalid initiator identity: the agent stops and the task goes to its assignee.',
    es: 'Identidad del iniciador no válida: el agente se detiene y la tarea se confía a su beneficiario.',
    ar: 'هوية مُطلِق سير العمل غير صالحة: يتوقف الوكيل وتُسند المهمة إلى المكلَّف بها.',
  },
  'Erreur inattendue de l’agent : tâche confiée à son bénéficiaire.': {
    en: 'Unexpected agent error: the task goes to its assignee.',
    es: 'Error inesperado del agente: la tarea se confía a su beneficiario.',
    ar: 'خطأ غير متوقَّع من الوكيل: أُسندت المهمة إلى المكلَّف بها.',
  },
} satisfies Messages;

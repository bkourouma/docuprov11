import type { Messages } from '../types';

/** Zone « workflows » : textes produits par l'API. Voir ../README.md (clé = texte français exact). */
export default {
  'statut de workflow invalide': {
    en: 'invalid workflow status',
    es: 'estado de flujo de trabajo no válido',
    ar: 'حالة سير العمل غير صالحة',
  },
  'aucune modification fournie': {
    en: 'no changes provided',
    es: 'no se ha proporcionado ninguna modificación',
    ar: 'لم يتم تقديم أي تعديل',
  },
  "clé d'étape invalide": {
    en: 'invalid step key',
    es: 'clave de paso no válida',
    ar: 'مفتاح الخطوة غير صالح',
  },
  'subjectType et subjectId vont ensemble': {
    en: 'subjectType and subjectId go together',
    es: 'subjectType y subjectId van juntos',
    ar: 'subjectType وsubjectId يُرسلان معًا',
  },
  "Ce préfixe de clé d'idempotence est réservé aux déclencheurs.": {
    en: 'This idempotency key prefix is reserved for triggers.',
    es: 'Este prefijo de clave de idempotencia está reservado a los desencadenadores.',
    ar: 'بادئة مفتاح عدم التكرار هذه محجوزة للمشغّلات.',
  },
  'result est requis': {
    en: 'result is required',
    es: 'result es obligatorio',
    ar: 'الحقل result مطلوب',
  },
  'Workflow introuvable.': {
    en: 'Workflow not found.',
    es: 'Flujo de trabajo no encontrado.',
    ar: 'سير العمل غير موجود.',
  },
  'Version introuvable.': {
    en: 'Version not found.',
    es: 'Versión no encontrada.',
    ar: 'الإصدار غير موجود.',
  },
  'Aucune version pour ce workflow.': {
    en: 'No version for this workflow.',
    es: 'Este flujo de trabajo no tiene ninguna versión.',
    ar: 'لا يوجد أي إصدار لسير العمل هذا.',
  },
  'Aucun brouillon à valider : modifiez d’abord le workflow.': {
    en: 'No draft to validate: edit the workflow first.',
    es: 'No hay ningún borrador que validar: modifique primero el flujo de trabajo.',
    ar: 'لا توجد مسودة للتحقق منها: عدّل سير العمل أولًا.',
  },
  'Étape introuvable dans le brouillon.': {
    en: 'Step not found in the draft.',
    es: 'Paso no encontrado en el borrador.',
    ar: 'الخطوة غير موجودة في المسودة.',
  },
  'L’étape « {step} » n’est pas de type agent.': {
    en: 'Step “{step}” is not an agent step.',
    es: 'El paso «{step}» no es de tipo agente.',
    ar: 'الخطوة «{step}» ليست من نوع وكيل.',
  },
  'L’objectif de l’agent est obligatoire.': {
    en: 'The agent objective is required.',
    es: 'El objetivo del agente es obligatorio.',
    ar: 'هدف الوكيل مطلوب.',
  },
  'Outils inconnus ou désactivés : {tools}.': {
    en: 'Unknown or disabled tools: {tools}.',
    es: 'Herramientas desconocidas o desactivadas: {tools}.',
    ar: 'أدوات غير معروفة أو معطّلة: {tools}.',
  },
  'Le jeu d’évaluation est introuvable pour ce workflow.': {
    en: 'The evaluation set was not found for this workflow.',
    es: 'No se encuentra el conjunto de evaluación para este flujo de trabajo.',
    ar: 'مجموعة التقييم غير موجودة لسير العمل هذا.',
  },
  'Configuration d’agent invalide : {details}.': {
    en: 'Invalid agent configuration: {details}.',
    es: 'Configuración de agente no válida: {details}.',
    ar: 'إعدادات الوكيل غير صالحة: {details}.',
  },
  'Le workflow ne peut pas être publié : corrigez les problèmes signalés.': {
    en: 'The workflow cannot be published: fix the reported issues.',
    es: 'El flujo de trabajo no se puede publicar: corrija los problemas señalados.',
    ar: 'لا يمكن نشر سير العمل: صحّح المشكلات المبلّغ عنها.',
  },
  'Aucun brouillon à publier.': {
    en: 'No draft to publish.',
    es: 'No hay ningún borrador que publicar.',
    ar: 'لا توجد مسودة للنشر.',
  },
  'Réservé aux administrateurs.': {
    en: 'Reserved for administrators.',
    es: 'Reservado a los administradores.',
    ar: 'مخصص للمسؤولين.',
  },
  'Action réservée à un utilisateur identifié.': {
    en: 'Action reserved for an identified user.',
    es: 'Acción reservada a un usuario identificado.',
    ar: 'الإجراء مخصص لمستخدم معرَّف.',
  },
  'Ce workflow est archivé : il ne peut plus être modifié ni publié.': {
    en: 'This workflow is archived: it can no longer be edited or published.',
    es: 'Este flujo de trabajo está archivado: ya no se puede modificar ni publicar.',
    ar: 'سير العمل هذا مؤرشف: لم يعد بالإمكان تعديله أو نشره.',
  },
  'Retrait du marquage « faible risque » refusé : une étape agent autonome existe encore. Repassez-la en non autonome d’abord.': {
    en: 'Removing the “low risk” marking is refused: an autonomous agent step still exists. Switch it back to non-autonomous first.',
    es: 'Se rechaza quitar la marca «riesgo bajo»: todavía existe un paso de agente autónomo. Páselo primero a no autónomo.',
    ar: 'تم رفض إزالة تعليم «منخفض المخاطر»: لا تزال هناك خطوة وكيل مستقلة. حوّلها إلى غير مستقلة أولًا.',
  },
  'La dernière version n’est pas un brouillon : modifiez le workflow pour créer un brouillon avant de configurer les agents.': {
    en: 'The latest version is not a draft: edit the workflow to create a draft before configuring the agents.',
    es: 'La última versión no es un borrador: modifique el flujo de trabajo para crear un borrador antes de configurar los agentes.',
    ar: 'آخر إصدار ليس مسودة: عدّل سير العمل لإنشاء مسودة قبل إعداد الوكلاء.',
  },
  'Un workflow non archivé porte déjà ce nom : choisissez un autre nom.': {
    en: 'A non-archived workflow already has this name: choose another name.',
    es: 'Ya existe un flujo de trabajo no archivado con este nombre: elija otro nombre.',
    ar: 'يوجد سير عمل غير مؤرشف يحمل هذا الاسم: اختر اسمًا آخر.',
  },
  'Une autre modification vient de créer une version : réessayez.': {
    en: 'Another change has just created a version: try again.',
    es: 'Otra modificación acaba de crear una versión: vuelva a intentarlo.',
    ar: 'أنشأ تعديل آخر إصدارًا للتو: أعد المحاولة.',
  },
  'Le niveau autonome exige que le workflow soit marqué à faible risque (réservé aux administrateurs).': {
    en: 'The autonomous level requires the workflow to be marked as low risk (reserved for administrators).',
    es: 'El nivel autónomo exige que el flujo de trabajo esté marcado como de riesgo bajo (reservado a los administradores).',
    ar: 'يتطلب المستوى المستقل أن يكون سير العمل معلَّمًا على أنه منخفض المخاطر (مخصص للمسؤولين).',
  },
  'Le niveau autonome exige un run d’évaluation réussi pour cette version (jeu lié, seuil atteint) : lancez l’évaluation, puis réessayez.': {
    en: 'The autonomous level requires a successful evaluation run for this version (linked set, threshold reached): run the evaluation, then try again.',
    es: 'El nivel autónomo exige una ejecución de evaluación satisfactoria para esta versión (conjunto vinculado, umbral alcanzado): lance la evaluación y vuelva a intentarlo.',
    ar: 'يتطلب المستوى المستقل تشغيل تقييم ناجح لهذا الإصدار (مجموعة مرتبطة وبلوغ الحد المطلوب): شغّل التقييم ثم أعد المحاولة.',
  },
  'Cette version n’est plus un brouillon : sa configuration est figée. Modifiez le workflow pour créer un nouveau brouillon.': {
    en: 'This version is no longer a draft: its configuration is frozen. Edit the workflow to create a new draft.',
    es: 'Esta versión ya no es un borrador: su configuración está congelada. Modifique el flujo de trabajo para crear un nuevo borrador.',
    ar: 'لم يعد هذا الإصدار مسودة: إعداداته مجمَّدة. عدّل سير العمل لإنشاء مسودة جديدة.',
  },
  'Le niveau autonome exige un workflow à faible risque, un jeu d’évaluation lié et un run d’évaluation réussi pour cette version.': {
    en: 'The autonomous level requires a low-risk workflow, a linked evaluation set and a successful evaluation run for this version.',
    es: 'El nivel autónomo exige un flujo de trabajo de riesgo bajo, un conjunto de evaluación vinculado y una ejecución de evaluación satisfactoria para esta versión.',
    ar: 'يتطلب المستوى المستقل سير عمل منخفض المخاطر ومجموعة تقييم مرتبطة وتشغيل تقييم ناجح لهذا الإصدار.',
  },
  'Le graphe du brouillon est invalide : corrigez-le avant de configurer les agents.': {
    en: 'The draft graph is invalid: fix it before configuring the agents.',
    es: 'El grafo del borrador no es válido: corríjalo antes de configurar los agentes.',
    ar: 'مخطط المسودة غير صالح: صحّحه قبل إعداد الوكلاء.',
  },
  'Escalade invalide sur l’étape « {step} » ({path}) : {details}': {
    en: 'Invalid escalation on step “{step}” ({path}): {details}',
    es: 'Escalado no válido en el paso «{step}» ({path}): {details}',
    ar: 'تصعيد غير صالح في الخطوة «{step}» ({path}): {details}',
  },
  'Escalade invalide sur l’étape « {step} » : {details}': {
    en: 'Invalid escalation on step “{step}”: {details}',
    es: 'Escalado no válido en el paso «{step}»: {details}',
    ar: 'تصعيد غير صالح في الخطوة «{step}»: {details}',
  },
  'L’étape « {step} » est de type agent, mais aucun exécuteur d’agent n’est disponible : publication impossible pour l’instant.': {
    en: 'Step “{step}” is an agent step, but no agent executor is available: publication is not possible for now.',
    es: 'El paso «{step}» es de tipo agente, pero no hay ningún ejecutor de agentes disponible: no se puede publicar por ahora.',
    ar: 'الخطوة «{step}» من نوع وكيل، لكن لا يتوفر منفّذ وكلاء: النشر غير ممكن حاليًا.',
  },
  'Affectation à compléter à l’étape « {step} » : désignez qui traite cette étape avant de publier.': {
    en: 'Assignment to complete at step “{step}”: designate who handles this step before publishing.',
    es: 'Asignación pendiente de completar en el paso «{step}»: designe quién trata este paso antes de publicar.',
    ar: 'تعيين يجب إكماله في الخطوة «{step}»: حدّد من يعالج هذه الخطوة قبل النشر.',
  },
  "l'objectif est vide": {
    en: 'the objective is empty',
    es: 'el objetivo está vacío',
    ar: 'الهدف فارغ',
  },
  'le seuil de confiance doit être compris entre 0 et 1': {
    en: 'the confidence threshold must be between 0 and 1',
    es: 'el umbral de confianza debe estar entre 0 y 1',
    ar: 'يجب أن يكون حد الثقة بين 0 و1',
  },
  "le nombre maximal d'étapes doit être compris entre 1 et 50": {
    en: 'the maximum number of steps must be between 1 and 50',
    es: 'el número máximo de pasos debe estar entre 1 y 50',
    ar: 'يجب أن يكون الحد الأقصى لعدد الخطوات بين 1 و50',
  },
  'le plafond de coût par exécution ne peut pas être négatif': {
    en: 'the cost cap per run cannot be negative',
    es: 'el límite de coste por ejecución no puede ser negativo',
    ar: 'لا يمكن أن يكون سقف التكلفة لكل تشغيل سالبًا',
  },
  'le délai maximal doit être compris entre 1 et {max} secondes': {
    en: 'the maximum delay must be between 1 and {max} seconds',
    es: 'el plazo máximo debe estar entre 1 y {max} segundos',
    ar: 'يجب أن تكون المهلة القصوى بين 1 و{max} ثانية',
  },
  'Configuration d’agent invalide sur l’étape « {step} » : {details}.': {
    en: 'Invalid agent configuration on step “{step}”: {details}.',
    es: 'Configuración de agente no válida en el paso «{step}»: {details}.',
    ar: 'إعدادات الوكيل غير صالحة في الخطوة «{step}»: {details}.',
  },
  'L’étape « {step} » utilise des outils inconnus ou désactivés : {tools}.': {
    en: 'Step “{step}” uses unknown or disabled tools: {tools}.',
    es: 'El paso «{step}» utiliza herramientas desconocidas o desactivadas: {tools}.',
    ar: 'تستخدم الخطوة «{step}» أدوات غير معروفة أو معطّلة: {tools}.',
  },
  'L’étape « {step} » utilise des outils non autorisés pour ce workflow : {tools}. Autorisez-les d’abord.': {
    en: 'Step “{step}” uses tools that are not authorised for this workflow: {tools}. Authorise them first.',
    es: 'El paso «{step}» utiliza herramientas no autorizadas para este flujo de trabajo: {tools}. Autorícelas primero.',
    ar: 'تستخدم الخطوة «{step}» أدوات غير مصرّح بها لسير العمل هذا: {tools}. صرّح بها أولًا.',
  },
  'Le niveau autonome de l’étape « {step} » est refusé : {reason}': {
    en: 'The autonomous level of step “{step}” is refused: {reason}',
    es: 'Se rechaza el nivel autónomo del paso «{step}»: {reason}',
    ar: 'تم رفض المستوى المستقل للخطوة «{step}»: {reason}',
  },
  'aucun jeu d’évaluation n’est lié à l’étape.': {
    en: 'no evaluation set is linked to the step.',
    es: 'no hay ningún conjunto de evaluación vinculado al paso.',
    ar: 'لا توجد مجموعة تقييم مرتبطة بالخطوة.',
  },
  'le jeu d’évaluation lié est introuvable ou n’appartient pas à ce workflow.': {
    en: 'the linked evaluation set was not found or does not belong to this workflow.',
    es: 'el conjunto de evaluación vinculado no se encuentra o no pertenece a este flujo de trabajo.',
    ar: 'مجموعة التقييم المرتبطة غير موجودة أو لا تنتمي إلى سير العمل هذا.',
  },
  'le jeu d’évaluation lié est désactivé.': {
    en: 'the linked evaluation set is disabled.',
    es: 'el conjunto de evaluación vinculado está desactivado.',
    ar: 'مجموعة التقييم المرتبطة معطّلة.',
  },
  'le seuil de précision du jeu d’évaluation ({value}) est inférieur au plancher de {floor}.': {
    en: 'the evaluation set accuracy threshold ({value}) is below the floor of {floor}.',
    es: 'el umbral de precisión del conjunto de evaluación ({value}) es inferior al mínimo de {floor}.',
    ar: 'حد دقة مجموعة التقييم ({value}) أقل من الحد الأدنى {floor}.',
  },
  'aucun run d’évaluation réussi pour cette version avec ce jeu.': {
    en: 'no successful evaluation run for this version with this set.',
    es: 'ninguna ejecución de evaluación satisfactoria para esta versión con este conjunto.',
    ar: 'لا يوجد تشغيل تقييم ناجح لهذا الإصدار مع هذه المجموعة.',
  },
  'la configuration de l’étape a changé depuis la dernière évaluation réussie : relancez l’évaluation.': {
    en: 'the step configuration has changed since the last successful evaluation: run the evaluation again.',
    es: 'la configuración del paso ha cambiado desde la última evaluación satisfactoria: vuelva a lanzar la evaluación.',
    ar: 'تغيّرت إعدادات الخطوة منذ آخر تقييم ناجح: أعد تشغيل التقييم.',
  },
  'les cas du jeu d’évaluation ont changé depuis la dernière évaluation réussie : relancez l’évaluation.': {
    en: 'the evaluation set cases have changed since the last successful evaluation: run the evaluation again.',
    es: 'los casos del conjunto de evaluación han cambiado desde la última evaluación satisfactoria: vuelva a lanzar la evaluación.',
    ar: 'تغيّرت حالات مجموعة التقييم منذ آخر تقييم ناجح: أعد تشغيل التقييم.',
  },
  'Objet lié incomplet (type et identifiant requis).': {
    en: 'Incomplete linked object (type and identifier required).',
    es: 'Objeto vinculado incompleto (se requieren tipo e identificador).',
    ar: 'الكائن المرتبط غير مكتمل (النوع والمعرّف مطلوبان).',
  },
  "Type d'objet sans contrôle d'accès : « {type} ».": {
    en: 'Object type without access control: “{type}”.',
    es: 'Tipo de objeto sin control de acceso: «{type}».',
    ar: 'نوع كائن بلا مراقبة وصول: «{type}».',
  },
  "Accès refusé à l'objet lié.": {
    en: 'Access to the linked object denied.',
    es: 'Acceso denegado al objeto vinculado.',
    ar: 'تم رفض الوصول إلى الكائن المرتبط.',
  },
  "Clé d'idempotence obligatoire (1 à 200 caractères) pour un déclencheur.": {
    en: 'Idempotency key required (1 to 200 characters) for a trigger.',
    es: 'Clave de idempotencia obligatoria (de 1 a 200 caracteres) para un desencadenador.',
    ar: 'مفتاح عدم التكرار مطلوب (من 1 إلى 200 حرف) للمشغّل.',
  },
  "Le compte d'exécution du déclencheur n'est pas autorisé à lancer des workflows.": {
    en: "The trigger's execution account is not allowed to launch workflows.",
    es: 'La cuenta de ejecución del desencadenador no está autorizada para iniciar flujos de trabajo.',
    ar: 'حساب تنفيذ المشغّل غير مصرّح له بتشغيل مسارات سير العمل.',
  },
  'Vous ne pouvez pas déléguer une tâche à vous-même.': {
    en: 'You cannot delegate a task to yourself.',
    es: 'No puede delegarse una tarea a sí mismo.',
    ar: 'لا يمكنك تفويض مهمة لنفسك.',
  },
  'Le destinataire de la délégation doit être un utilisateur actif.': {
    en: 'The delegation recipient must be an active user.',
    es: 'El destinatario de la delegación debe ser un usuario activo.',
    ar: 'يجب أن يكون المستلم المفوَّض إليه مستخدمًا نشطًا.',
  },
  'Élément de boîte introuvable.': {
    en: 'Inbox item not found.',
    es: 'Elemento de la bandeja no encontrado.',
    ar: 'عنصر صندوق الوارد غير موجود.',
  },
  'Seul le lanceur ou un administrateur des workflows peut agir sur cette instance.': {
    en: 'Only the person who launched it or a workflow administrator can act on this instance.',
    es: 'Solo quien la inició o un administrador de flujos de trabajo puede actuar sobre esta instancia.',
    ar: 'لا يمكن لأحد التصرف في هذا المثيل سوى من شغّله أو مسؤول سير العمل.',
  },
  'Minuterie introuvable.': {
    en: 'Timer not found.',
    es: 'Temporizador no encontrado.',
    ar: 'المؤقّت غير موجود.',
  },
  'Seul un administrateur des workflows peut valider une minuterie retenue.': {
    en: 'Only a workflow administrator can approve a held timer.',
    es: 'Solo un administrador de flujos de trabajo puede validar un temporizador retenido.',
    ar: 'لا يمكن لأحد اعتماد مؤقّت محتجز سوى مسؤول سير العمل.',
  },
  'Instance introuvable.': {
    en: 'Instance not found.',
    es: 'Instancia no encontrada.',
    ar: 'المثيل غير موجود.',
  },
  'Identité sans acteur : accès refusé au workflow.': {
    en: 'Identity without an actor: access to the workflow denied.',
    es: 'Identidad sin actor: acceso denegado al flujo de trabajo.',
    ar: 'هوية بلا فاعل: تم رفض الوصول إلى سير العمل.',
  },
  'Compte inactif ou acteur inconnu.': {
    en: 'Inactive account or unknown actor.',
    es: 'Cuenta inactiva o actor desconocido.',
    ar: 'حساب غير نشط أو فاعل غير معروف.',
  },
  "Les données d'entrée doivent être un objet.": {
    en: 'The input data must be an object.',
    es: 'Los datos de entrada deben ser un objeto.',
    ar: 'يجب أن تكون بيانات الإدخال كائنًا.',
  },
  "Les données d'entrée dépassent {max} octets.": {
    en: 'The input data exceeds {max} bytes.',
    es: 'Los datos de entrada superan los {max} bytes.',
    ar: 'تتجاوز بيانات الإدخال {max} بايت.',
  },
  "L'échéance de l'instance est invalide.": {
    en: 'The instance due date is invalid.',
    es: 'El vencimiento de la instancia no es válido.',
    ar: 'موعد استحقاق المثيل غير صالح.',
  },
  "Cette clé d'idempotence est déjà utilisée.": {
    en: 'This idempotency key is already in use.',
    es: 'Esta clave de idempotencia ya está en uso.',
    ar: 'مفتاح عدم التكرار هذا مستخدم بالفعل.',
  },
  "Ce workflow n'a pas de version publiée (ou il est archivé) : lancement impossible.": {
    en: 'This workflow has no published version (or it is archived): it cannot be launched.',
    es: 'Este flujo de trabajo no tiene ninguna versión publicada (o está archivado): no se puede iniciar.',
    ar: 'ليس لسير العمل هذا إصدار منشور (أو أنه مؤرشف): يتعذّر تشغيله.',
  },
  "Résultat refusé pour l'étape « {step} » : {issues}.": {
    en: 'Result refused for step “{step}”: {issues}.',
    es: 'Resultado rechazado para el paso «{step}»: {issues}.',
    ar: 'تم رفض النتيجة للخطوة «{step}»: {issues}.',
  },
  'La personne désignée est introuvable ou son compte est désactivé.': {
    en: 'The designated person was not found or their account is disabled.',
    es: 'La persona designada no se encuentra o su cuenta está desactivada.',
    ar: 'الشخص المحدد غير موجود أو حسابه معطّل.',
  },
  'Destinataire de la délégation invalide.': {
    en: 'Invalid delegation recipient.',
    es: 'Destinatario de la delegación no válido.',
    ar: 'المستلم المفوَّض إليه غير صالح.',
  },
  'La tâche est déjà affectée à cette personne.': {
    en: 'The task is already assigned to this person.',
    es: 'La tarea ya está asignada a esta persona.',
    ar: 'المهمة مسندة بالفعل إلى هذا الشخص.',
  },
  'Le destinataire de la délégation est introuvable ou son compte est désactivé.': {
    en: 'The delegation recipient was not found or their account is disabled.',
    es: 'El destinatario de la delegación no se encuentra o su cuenta está desactivada.',
    ar: 'المستلم المفوَّض إليه غير موجود أو حسابه معطّل.',
  },
  'Version attendue invalide.': {
    en: 'Invalid expected version.',
    es: 'Versión esperada no válida.',
    ar: 'الإصدار المتوقع غير صالح.',
  },
  'Tâche introuvable.': {
    en: 'Task not found.',
    es: 'Tarea no encontrada.',
    ar: 'المهمة غير موجودة.',
  },
  "Vous n'êtes pas le bénéficiaire de cette tâche.": {
    en: 'You are not the beneficiary of this task.',
    es: 'Usted no es el beneficiario de esta tarea.',
    ar: 'أنت لست المستفيد من هذه المهمة.',
  },
  "L'instance a été modifiée entre-temps : recharger puis réessayer.": {
    en: 'The instance was modified in the meantime: reload and try again.',
    es: 'La instancia se ha modificado entretanto: vuelva a cargar e inténtelo de nuevo.',
    ar: 'تم تعديل المثيل في هذه الأثناء: أعد التحميل ثم حاول مجددًا.',
  },
  'Cette tâche a déjà été traitée.': {
    en: 'This task has already been processed.',
    es: 'Esta tarea ya ha sido tratada.',
    ar: 'تمت معالجة هذه المهمة بالفعل.',
  },
  "Cette tâche n'est plus ouverte.": {
    en: 'This task is no longer open.',
    es: 'Esta tarea ya no está abierta.',
    ar: 'لم تعد هذه المهمة مفتوحة.',
  },
  "L'étape de cette tâche n'existe pas dans la version du workflow.": {
    en: 'The step of this task does not exist in the workflow version.',
    es: 'El paso de esta tarea no existe en la versión del flujo de trabajo.',
    ar: 'خطوة هذه المهمة غير موجودة في إصدار سير العمل.',
  },
  'Cette tâche est déjà prise en charge par une autre personne.': {
    en: 'This task is already being handled by someone else.',
    es: 'Esta tarea ya la ha asumido otra persona.',
    ar: 'هذه المهمة قيد المعالجة من شخص آخر.',
  },
  "L'instance est déjà terminée, échouée ou annulée.": {
    en: 'The instance is already completed, failed or cancelled.',
    es: 'La instancia ya está terminada, fallida o cancelada.',
    ar: 'المثيل منتهٍ أو فاشل أو ملغى بالفعل.',
  },
  'Seule une instance en cours ou en attente peut être suspendue.': {
    en: 'Only a running or waiting instance can be suspended.',
    es: 'Solo se puede suspender una instancia en curso o en espera.',
    ar: 'لا يمكن تعليق إلا مثيل قيد التنفيذ أو في الانتظار.',
  },
  'Seule une instance suspendue peut être reprise.': {
    en: 'Only a suspended instance can be resumed.',
    es: 'Solo se puede reanudar una instancia suspendida.',
    ar: 'لا يمكن استئناف إلا مثيل معلَّق.',
  },
  'Instance de workflow introuvable.': {
    en: 'Workflow instance not found.',
    es: 'Instancia de flujo de trabajo no encontrada.',
    ar: 'مثيل سير العمل غير موجود.',
  },
  "L'instance est suspendue : aucune action n'est possible avant sa reprise.": {
    en: 'The instance is suspended: no action is possible until it is resumed.',
    es: 'La instancia está suspendida: no es posible ninguna acción hasta que se reanude.',
    ar: 'المثيل معلَّق: لا يمكن اتخاذ أي إجراء قبل استئنافه.',
  },
  "L'instance n'est plus active (terminée, échouée ou annulée).": {
    en: 'The instance is no longer active (completed, failed or cancelled).',
    es: 'La instancia ya no está activa (terminada, fallida o cancelada).',
    ar: 'لم يعد المثيل نشطًا (منتهٍ أو فاشل أو ملغى).',
  },
  "Un événement d'utilisateur doit nommer l'utilisateur.": {
    en: 'A user event must name the user.',
    es: 'Un evento de usuario debe indicar el usuario.',
    ar: 'يجب أن يحدد حدث المستخدم المستخدم.',
  },
  'Le graphe de la version publiée est illisible.': {
    en: 'The graph of the published version is unreadable.',
    es: 'El grafo de la versión publicada es ilegible.',
    ar: 'مخطط الإصدار المنشور غير قابل للقراءة.',
  },
  'Identifiant de définition invalide.': {
    en: 'Invalid definition identifier.',
    es: 'Identificador de definición no válido.',
    ar: 'معرّف التعريف غير صالح.',
  },
  'Identifiant de lanceur invalide.': {
    en: 'Invalid launcher identifier.',
    es: 'Identificador de quien inicia no válido.',
    ar: 'معرّف المُشغِّل غير صالح.',
  },
  'Identifiant de déclencheur invalide.': {
    en: 'Invalid trigger identifier.',
    es: 'Identificador de desencadenador no válido.',
    ar: 'معرّف المشغّل غير صالح.',
  },
  'Identité de l’utilisateur invalide.': {
    en: 'Invalid user identity.',
    es: 'Identidad de usuario no válida.',
    ar: 'هوية المستخدم غير صالحة.',
  },
  'Auteur de la transition invalide.': {
    en: 'Invalid transition author.',
    es: 'Autor de la transición no válido.',
    ar: 'مُنفِّذ الانتقال غير صالح.',
  },
  "Une action d'utilisateur doit nommer l'utilisateur.": {
    en: 'A user action must name the user.',
    es: 'Una acción de usuario debe indicar el usuario.',
    ar: 'يجب أن يحدد إجراء المستخدم المستخدم.',
  },
  "L'objet lié exige un type ET un identifiant.": {
    en: 'The linked object requires a type AND an identifier.',
    es: 'El objeto vinculado exige un tipo Y un identificador.',
    ar: 'يتطلب الكائن المرتبط نوعًا ومعرّفًا معًا.',
  },
  "Type d'objet lié invalide.": {
    en: 'Invalid linked object type.',
    es: 'Tipo de objeto vinculado no válido.',
    ar: 'نوع الكائن المرتبط غير صالح.',
  },
  "Identifiant d'objet lié invalide.": {
    en: 'Invalid linked object identifier.',
    es: 'Identificador de objeto vinculado no válido.',
    ar: 'معرّف الكائن المرتبط غير صالح.',
  },
  "Clé d'idempotence invalide.": {
    en: 'Invalid idempotency key.',
    es: 'Clave de idempotencia no válida.',
    ar: 'مفتاح عدم التكرار غير صالح.',
  },
  "Clé d'idempotence trop longue (200 caractères au plus).": {
    en: 'Idempotency key too long (200 characters at most).',
    es: 'Clave de idempotencia demasiado larga (200 caracteres como máximo).',
    ar: 'مفتاح عدم التكرار طويل جدًا (200 حرف كحد أقصى).',
  },
  'Filtre de statut invalide.': {
    en: 'Invalid status filter.',
    es: 'Filtro de estado no válido.',
    ar: 'عامل تصفية الحالة غير صالح.',
  },
  "Actions préparées illisibles dans {where} : rien n'a été enregistré.": {
    en: 'Prepared actions unreadable in {where}: nothing was saved.',
    es: 'Acciones preparadas ilegibles en {where}: no se ha guardado nada.',
    ar: 'الإجراءات المُعدّة غير قابلة للقراءة في {where}: لم يتم حفظ أي شيء.',
  },
  'la proposition enregistrée': {
    en: 'the saved proposal',
    es: 'la propuesta guardada',
    ar: 'المقترح المحفوظ',
  },
  'le résultat modifié': {
    en: 'the modified result',
    es: 'el resultado modificado',
    ar: 'النتيجة المعدّلة',
  },
  "Action « {tool} » non proposée par l'agent (ou en nombre supérieur) : une modification ne peut pas ajouter d'action. Rien n'a été enregistré.": {
    en: 'Action “{tool}” not proposed by the agent (or in a higher number): a modification cannot add an action. Nothing was saved.',
    es: 'Acción «{tool}» no propuesta por el agente (o en mayor número): una modificación no puede añadir acciones. No se ha guardado nada.',
    ar: 'الإجراء «{tool}» لم يقترحه الوكيل (أو بعدد أكبر): لا يمكن للتعديل إضافة إجراء. لم يتم حفظ أي شيء.',
  },
  "Trop d'actions préparées dans {where} (au plus {max}) : rien n'a été enregistré.": {
    en: 'Too many prepared actions in {where} (at most {max}): nothing was saved.',
    es: 'Demasiadas acciones preparadas en {where} (como máximo {max}): no se ha guardado nada.',
    ar: 'عدد الإجراءات المُعدّة في {where} كبير جدًا (الحد الأقصى {max}): لم يتم حفظ أي شيء.',
  },
  "Action préparée n°{n} illisible dans {where} : rien n'a été enregistré.": {
    en: 'Prepared action no. {n} unreadable in {where}: nothing was saved.',
    es: 'Acción preparada n.º {n} ilegible en {where}: no se ha guardado nada.',
    ar: 'الإجراء المُعدّ رقم {n} غير قابل للقراءة في {where}: لم يتم حفظ أي شيء.',
  },
  "Les actions validées n'ont pas pu être appliquées (erreur technique) : rien n'a été enregistré, réessayer ou refuser la proposition.": {
    en: 'The validated actions could not be applied (technical error): nothing was saved, try again or refuse the proposal.',
    es: 'No se pudieron aplicar las acciones validadas (error técnico): no se ha guardado nada, vuelva a intentarlo o rechace la propuesta.',
    ar: 'تعذّر تطبيق الإجراءات المعتمدة (خطأ تقني): لم يتم حفظ أي شيء، أعد المحاولة أو ارفض المقترح.',
  },
  "Aucun applicateur pour l'action « {tool} » : elle ne peut pas être appliquée et rien n'a été enregistré. Refuser la proposition ou la modifier sans cette action.": {
    en: 'No applier for action “{tool}”: it cannot be applied and nothing was saved. Refuse the proposal or edit it without this action.',
    es: 'No hay aplicador para la acción «{tool}»: no se puede aplicar y no se ha guardado nada. Rechace la propuesta o modifíquela sin esta acción.',
    ar: 'لا يوجد مُطبِّق للإجراء «{tool}»: لا يمكن تطبيقه ولم يتم حفظ أي شيء. ارفض المقترح أو عدّله بدون هذا الإجراء.',
  },
  'le résultat doit être un objet': {
    en: 'the result must be an object',
    es: 'el resultado debe ser un objeto',
    ar: 'يجب أن تكون النتيجة كائنًا',
  },
  'le résultat dépasse {max} octets': {
    en: 'the result exceeds {max} bytes',
    es: 'el resultado supera los {max} bytes',
    ar: 'تتجاوز النتيجة {max} بايت',
  },
  'le champ « {key} » est obligatoire': {
    en: 'the field “{key}” is required',
    es: 'el campo «{key}» es obligatorio',
    ar: 'الحقل «{key}» مطلوب',
  },
  "le champ « {key} » n'est pas prévu par le formulaire": {
    en: 'the field “{key}” is not part of the form',
    es: 'el campo «{key}» no está previsto en el formulario',
    ar: 'الحقل «{key}» غير مدرج في النموذج',
  },
  'un élément est coché plusieurs fois': {
    en: 'an item is checked more than once',
    es: 'un elemento está marcado varias veces',
    ar: 'تم تحديد عنصر أكثر من مرة',
  },
  "l'élément « {key} » n'existe pas dans la checklist": {
    en: 'the item “{key}” does not exist in the checklist',
    es: 'el elemento «{key}» no existe en la lista de comprobación',
    ar: 'العنصر «{key}» غير موجود في قائمة التحقق',
  },
  "l'élément « {key} » doit être coché": {
    en: 'the item “{key}” must be checked',
    es: 'el elemento «{key}» debe estar marcado',
    ar: 'يجب تحديد العنصر «{key}»',
  },
  'une affectation désigne exactement un utilisateur, un groupe ou un rôle': {
    en: 'an assignment designates exactly one user, group or role',
    es: 'una asignación designa exactamente un usuario, un grupo o un rol',
    ar: 'يحدد التعيين مستخدمًا واحدًا أو مجموعة واحدة أو دورًا واحدًا بالضبط',
  },
  'cette décision est automatique : aucun résultat à saisir': {
    en: 'this decision is automatic: no result to enter',
    es: 'esta decisión es automática: no hay ningún resultado que introducir',
    ar: 'هذا القرار تلقائي: لا توجد نتيجة لإدخالها',
  },
  "le choix « {choice} » n'est pas proposé": {
    en: 'the choice “{choice}” is not offered',
    es: 'la opción «{choice}» no se ofrece',
    ar: 'الخيار «{choice}» غير متاح',
  },
  "type d'étape inconnu": {
    en: 'unknown step type',
    es: 'tipo de paso desconocido',
    ar: 'نوع خطوة غير معروف',
  },
  'Le workflow « {name} » a démarré.': {
    en: 'Workflow “{name}” has started.',
    es: 'El flujo de trabajo «{name}» se ha iniciado.',
    ar: 'بدأ سير العمل «{name}».',
  },
  'Le workflow « {name} » a été annulé.': {
    en: 'Workflow “{name}” has been cancelled.',
    es: 'El flujo de trabajo «{name}» ha sido cancelado.',
    ar: 'تم إلغاء سير العمل «{name}».',
  },
  'Le workflow « {name} » a repris.': {
    en: 'Workflow “{name}” has resumed.',
    es: 'El flujo de trabajo «{name}» se ha reanudado.',
    ar: 'تم استئناف سير العمل «{name}».',
  },
  'Le workflow « {name} » est terminé.': {
    en: 'Workflow “{name}” is completed.',
    es: 'El flujo de trabajo «{name}» ha terminado.',
    ar: 'اكتمل سير العمل «{name}».',
  },
  'Le workflow « {name} » a échoué : {error}': {
    en: 'Workflow “{name}” has failed: {error}',
    es: 'El flujo de trabajo «{name}» ha fallado: {error}',
    ar: 'فشل سير العمل «{name}»: {error}',
  },
  'Le workflow « {name} » est suspendu : {reason}': {
    en: 'Workflow “{name}” is suspended: {reason}',
    es: 'El flujo de trabajo «{name}» está suspendido: {reason}',
    ar: 'سير العمل «{name}» معلَّق: {reason}',
  },
  'Une tâche vous a été déléguée : « {title} » (workflow « {name} »).': {
    en: 'A task has been delegated to you: “{title}” (workflow “{name}”).',
    es: 'Se le ha delegado una tarea: «{title}» (flujo de trabajo «{name}»).',
    ar: 'تم تفويضك بمهمة: «{title}» (سير العمل «{name}»).',
  },
  'Une proposition attend votre validation : « {title} » (workflow « {name} »).': {
    en: 'A proposal is awaiting your validation: “{title}” (workflow “{name}”).',
    es: 'Una propuesta espera su validación: «{title}» (flujo de trabajo «{name}»).',
    ar: 'يوجد مقترح بانتظار اعتمادك: «{title}» (سير العمل «{name}»).',
  },
  'Nouvelle tâche : « {title} » (workflow « {name} »).': {
    en: 'New task: “{title}” (workflow “{name}”).',
    es: 'Nueva tarea: «{title}» (flujo de trabajo «{name}»).',
    ar: 'مهمة جديدة: «{title}» (سير العمل «{name}»).',
  },
  "L'étape « {step} » a été refusée (workflow « {name} »).": {
    en: 'Step “{step}” was refused (workflow “{name}”).',
    es: 'El paso «{step}» ha sido rechazado (flujo de trabajo «{name}»).',
    ar: 'تم رفض الخطوة «{step}» (سير العمل «{name}»).',
  },
  "L'étape « {step} » est terminée (workflow « {name} »).": {
    en: 'Step “{step}” is completed (workflow “{name}”).',
    es: 'El paso «{step}» ha terminado (flujo de trabajo «{name}»).',
    ar: 'اكتملت الخطوة «{step}» (سير العمل «{name}»).',
  },
  'Votre workflow est terminé.': {
    en: 'Your workflow is completed.',
    es: 'Su flujo de trabajo ha terminado.',
    ar: 'اكتمل سير العمل الخاص بك.',
  },
  "Votre workflow a échoué : consultez le détail de l'instance.": {
    en: 'Your workflow has failed: see the instance details.',
    es: 'Su flujo de trabajo ha fallado: consulte el detalle de la instancia.',
    ar: 'فشل سير العمل الخاص بك: راجع تفاصيل المثيل.',
  },
  'Votre workflow a été annulé.': {
    en: 'Your workflow has been cancelled.',
    es: 'Su flujo de trabajo ha sido cancelado.',
    ar: 'تم إلغاء سير العمل الخاص بك.',
  },
  'Votre workflow a été suspendu.': {
    en: 'Your workflow has been suspended.',
    es: 'Su flujo de trabajo ha sido suspendido.',
    ar: 'تم تعليق سير العمل الخاص بك.',
  },
  'Tâche de workflow': {
    en: 'Workflow task',
    es: 'Tarea de flujo de trabajo',
    ar: 'مهمة سير عمل',
  },
  'Une tâche vous a été déléguée : {title}.': {
    en: 'A task has been delegated to you: {title}.',
    es: 'Se le ha delegado una tarea: {title}.',
    ar: 'تم تفويضك بمهمة: {title}.',
  },
  'Nouvelle tâche à traiter : {title}.': {
    en: 'New task to process: {title}.',
    es: 'Nueva tarea por tratar: {title}.',
    ar: 'مهمة جديدة للمعالجة: {title}.',
  },
  // --- Messages communs aux deux modules --------------------------------------------------------
  'La devise ne peut pas changer tant que le budget a du consommé.': {
    en: 'The currency cannot be changed while the budget has consumed amounts.',
    es: 'La moneda no se puede cambiar mientras el presupuesto tenga importes consumidos.',
    ar: 'لا يمكن تغيير العملة ما دامت الميزانية تتضمن مبالغ مستهلكة.',
  },
  'Création du budget impossible, réessayez.': {
    en: 'The budget could not be created, please try again.',
    es: 'No se pudo crear el presupuesto, inténtelo de nuevo.',
    ar: 'تعذّر إنشاء الميزانية، يُرجى المحاولة مرة أخرى.',
  },

  // --- Garde des agents (arrêt d'urgence, mode IA, plafonds) ---------------------------------------
  'Configuration IA illisible : exécution refusée.': {
    en: 'The AI configuration is unreadable: execution refused.',
    es: 'La configuración de IA es ilegible: ejecución rechazada.',
    ar: 'تعذّرت قراءة إعدادات الذكاء الاصطناعي: تم رفض التنفيذ.',
  },
  'L’IA est désactivée : le workflow fonctionne en mode humain.': {
    en: 'AI is disabled: the workflow runs in human mode.',
    es: 'La IA está desactivada: el flujo de trabajo funciona en modo humano.',
    ar: 'الذكاء الاصطناعي معطّل: يعمل سير العمل في الوضع البشري.',
  },
  'Budget des agents illisible : exécution refusée.': {
    en: 'The agent budget is unreadable: execution refused.',
    es: 'El presupuesto de los agentes es ilegible: ejecución rechazada.',
    ar: 'تعذّرت قراءة ميزانية الوكلاء: تم رفض التنفيذ.',
  },
  'Ligne budgétaire globale introuvable : exécution refusée.': {
    en: 'The global budget line was not found: execution refused.',
    es: 'No se encontró la línea presupuestaria global: ejecución rechazada.',
    ar: 'لم يتم العثور على بند الميزانية العام: تم رفض التنفيذ.',
  },
  'Arrêt d’urgence global des agents actif.': {
    en: 'The global emergency stop for agents is active.',
    es: 'La parada de emergencia global de los agentes está activa.',
    ar: 'الإيقاف الطارئ العام للوكلاء مفعّل.',
  },
  'Arrêt d’urgence des agents actif pour ce workflow.': {
    en: 'The agent emergency stop is active for this workflow.',
    es: 'La parada de emergencia de los agentes está activa para este flujo de trabajo.',
    ar: 'الإيقاف الطارئ للوكلاء مفعّل لسير العمل هذا.',
  },
  'Estimation de coût invalide : exécution refusée.': {
    en: 'Invalid cost estimate: execution refused.',
    es: 'Estimación de coste no válida: ejecución rechazada.',
    ar: 'تقدير التكلفة غير صالح: تم رفض التنفيذ.',
  },
  'Budget des agents indisponible : exécution refusée.': {
    en: 'The agent budget is unavailable: execution refused.',
    es: 'El presupuesto de los agentes no está disponible: ejecución rechazada.',
    ar: 'ميزانية الوكلاء غير متاحة: تم رفض التنفيذ.',
  },
  'Ligne budgétaire globale introuvable.': {
    en: 'The global budget line was not found.',
    es: 'No se encontró la línea presupuestaria global.',
    ar: 'لم يتم العثور على بند الميزانية العام.',
  },
  'Plafond budgétaire global atteint : appel refusé avant exécution.': {
    en: 'The global budget cap has been reached: call refused before execution.',
    es: 'Se alcanzó el límite máximo presupuestario global: llamada rechazada antes de la ejecución.',
    ar: 'تم بلوغ السقف العام للميزانية: رُفض الاستدعاء قبل التنفيذ.',
  },
  'Plafond budgétaire du workflow atteint : appel refusé avant exécution.': {
    en: 'The workflow budget cap has been reached: call refused before execution.',
    es: 'Se alcanzó el límite máximo presupuestario del flujo de trabajo: llamada rechazada antes de la ejecución.',
    ar: 'تم بلوغ سقف ميزانية سير العمل: رُفض الاستدعاء قبل التنفيذ.',
  },

  // --- Identité du lanceur -------------------------------------------------------------------------
  'Lanceur introuvable.': {
    en: 'Launcher not found.',
    es: 'No se encontró a quien inicia el flujo.',
    ar: 'مُشغِّل سير العمل غير موجود.',
  },
  'Compte du lanceur désactivé.': {
    en: 'The launcher’s account is disabled.',
    es: 'La cuenta de quien inicia el flujo está desactivada.',
    ar: 'حساب مُشغِّل سير العمل معطّل.',
  },
  'Le lanceur n’a plus le droit de lancer un workflow.': {
    en: 'The launcher no longer has the right to launch a workflow.',
    es: 'Quien inicia el flujo ya no tiene derecho a iniciar un flujo de trabajo.',
    ar: 'لم يعد لمُشغِّل سير العمل الحق في تشغيل سير عمل.',
  },
  'Identité du lanceur refusée.': {
    en: 'The launcher’s identity was refused.',
    es: 'Se rechazó la identidad de quien inicia el flujo.',
    ar: 'تم رفض هوية مُشغِّل سير العمل.',
  },
  'Identité du lanceur incohérente.': {
    en: 'The launcher’s identity is inconsistent.',
    es: 'La identidad de quien inicia el flujo es incoherente.',
    ar: 'هوية مُشغِّل سير العمل غير متسقة.',
  },

  // --- Jeux d'évaluation -----------------------------------------------------------------------------
  'Le workflow d’un jeu ne change jamais.': {
    en: 'The workflow of an evaluation set never changes.',
    es: 'El flujo de trabajo de un conjunto de evaluación nunca cambia.',
    ar: 'لا يتغيّر سير العمل الخاص بمجموعة التقييم أبدًا.',
  },
  'Ce jeu est lié à une étape autonome : son seuil ne peut pas être abaissé ni le jeu désactivé.': {
    en: 'This set is linked to an autonomous step: its threshold cannot be lowered and the set cannot be disabled.',
    es: 'Este conjunto está vinculado a un paso autónomo: no se puede bajar su umbral ni desactivar el conjunto.',
    ar: 'هذه المجموعة مرتبطة بخطوة مستقلة: لا يمكن خفض حدّها ولا تعطيل المجموعة.',
  },
  'Cas introuvable.': {
    en: 'Test case not found.',
    es: 'Caso no encontrado.',
    ar: 'الحالة غير موجودة.',
  },
  'Ce workflow n’a encore aucune version.': {
    en: 'This workflow does not have any version yet.',
    es: 'Este flujo de trabajo aún no tiene ninguna versión.',
    ar: 'ليس لسير العمل هذا أي إصدار بعد.',
  },
  'Ce jeu est désactivé : aucun run possible.': {
    en: 'This set is disabled: no run is possible.',
    es: 'Este conjunto está desactivado: no es posible ninguna ejecución.',
    ar: 'هذه المجموعة معطّلة: لا يمكن إجراء أي تشغيل.',
  },
  'Ce jeu est lié à une autre étape que celle demandée.': {
    en: 'This set is linked to a different step than the one requested.',
    es: 'Este conjunto está vinculado a un paso distinto del solicitado.',
    ar: 'هذه المجموعة مرتبطة بخطوة غير الخطوة المطلوبة.',
  },
  'Indiquez l’étape agent à évaluer.': {
    en: 'Specify the agent step to evaluate.',
    es: 'Indique el paso de agente que se va a evaluar.',
    ar: 'حدّد خطوة الوكيل المراد تقييمها.',
  },
  'Cette étape n’est pas une étape agent de cette version.': {
    en: 'This step is not an agent step of this version.',
    es: 'Este paso no es un paso de agente de esta versión.',
    ar: 'هذه الخطوة ليست خطوة وكيل في هذا الإصدار.',
  },
  'Aucun cas actif : un run exige au moins un cas (total_cases > 0).': {
    en: 'No active test case: a run requires at least one case (total_cases > 0).',
    es: 'Ningún caso activo: una ejecución requiere al menos un caso (total_cases > 0).',
    ar: 'لا توجد حالة نشطة: يتطلب التشغيل حالة واحدة على الأقل (total_cases > 0).',
  },
  'Run introuvable.': {
    en: 'Run not found.',
    es: 'Ejecución no encontrada.',
    ar: 'التشغيل غير موجود.',
  },
  'Jeu d’évaluation introuvable.': {
    en: 'Evaluation set not found.',
    es: 'Conjunto de evaluación no encontrado.',
    ar: 'مجموعة التقييم غير موجودة.',
  },
  'Cette étape n’est pas une étape agent de ce workflow.': {
    en: 'This step is not an agent step of this workflow.',
    es: 'Este paso no es un paso de agente de este flujo de trabajo.',
    ar: 'هذه الخطوة ليست خطوة وكيل في سير العمل هذا.',
  },
  'Un jeu lié à une version ne change pas de workflow.': {
    en: 'A set linked to a version cannot change workflow.',
    es: 'Un conjunto vinculado a una versión no puede cambiar de flujo de trabajo.',
    ar: 'لا يمكن لمجموعة مرتبطة بإصدار أن تنتقل إلى سير عمل آخر.',
  },
  'Le seuil de précision d’un jeu ne peut pas être inférieur à {floor}.': {
    en: 'The accuracy threshold of a set cannot be lower than {floor}.',
    es: 'El umbral de precisión de un conjunto no puede ser inferior a {floor}.',
    ar: 'لا يمكن أن يقل حدّ الدقة في مجموعة التقييم عن {floor}.',
  },
  'Cas trop volumineux ({size} Kio au plus).': {
    en: 'Test case too large (at most {size} KiB).',
    es: 'Caso demasiado voluminoso (como máximo {size} KiB).',
    ar: 'الحالة كبيرة الحجم جدًا (الحد الأقصى {size} كيبي بايت).',
  },
  'cas trop volumineux ({size} Kio au plus)': {
    en: 'test case too large (at most {size} KiB)',
    es: 'caso demasiado voluminoso (como máximo {size} KiB)',
    ar: 'الحالة كبيرة الحجم جدًا (الحد الأقصى {size} كيبي بايت)',
  },
  'Un jeu ne peut pas avoir plus de {max} cas actifs.': {
    en: 'A set cannot have more than {max} active test cases.',
    es: 'Un conjunto no puede tener más de {max} casos activos.',
    ar: 'لا يمكن أن تتضمن المجموعة أكثر من {max} حالة نشطة.',
  },
  'au plus 3 décimales': {
    en: 'at most 3 decimal places',
    es: 'como máximo 3 decimales',
    ar: 'ثلاث خانات عشرية على الأكثر',
  },

  // --- Éligibilité à l'autonomie --------------------------------------------------------------------
  'Non éligible.': {
    en: 'Not eligible.',
    es: 'No elegible.',
    ar: 'غير مؤهَّل.',
  },
  'Éligibilité à l’autonomie illisible : refus par prudence.': {
    en: 'Autonomy eligibility is unreadable: refused as a precaution.',
    es: 'La elegibilidad para la autonomía es ilegible: rechazada por precaución.',
    ar: 'تعذّرت قراءة أهلية الاستقلالية: تم الرفض احتياطًا.',
  },
  'Le workflow n’est pas marqué faible risque.': {
    en: 'The workflow is not marked as low risk.',
    es: 'El flujo de trabajo no está marcado como de bajo riesgo.',
    ar: 'سير العمل غير مصنّف على أنه منخفض المخاطر.',
  },
  'Étape agent introuvable ou illisible.': {
    en: 'Agent step not found or unreadable.',
    es: 'Paso de agente no encontrado o ilegible.',
    ar: 'خطوة الوكيل غير موجودة أو غير قابلة للقراءة.',
  },
  'Aucun jeu d’évaluation n’est lié à cette étape.': {
    en: 'No evaluation set is linked to this step.',
    es: 'Ningún conjunto de evaluación está vinculado a este paso.',
    ar: 'لا توجد مجموعة تقييم مرتبطة بهذه الخطوة.',
  },
  'Le jeu d’évaluation n’appartient pas à ce workflow.': {
    en: 'The evaluation set does not belong to this workflow.',
    es: 'El conjunto de evaluación no pertenece a este flujo de trabajo.',
    ar: 'مجموعة التقييم لا تنتمي إلى سير العمل هذا.',
  },
  'Le jeu d’évaluation est désactivé.': {
    en: 'The evaluation set is disabled.',
    es: 'El conjunto de evaluación está desactivado.',
    ar: 'مجموعة التقييم معطّلة.',
  },
  'Le seuil du jeu est inférieur au plancher de précision.': {
    en: 'The set’s threshold is below the accuracy floor.',
    es: 'El umbral del conjunto es inferior al mínimo de precisión.',
    ar: 'حدّ المجموعة أقل من الحد الأدنى للدقة.',
  },
  'Aucun run d’évaluation réussi pour cette version et ce jeu.': {
    en: 'No successful evaluation run for this version and this set.',
    es: 'Ninguna ejecución de evaluación superada para esta versión y este conjunto.',
    ar: 'لا يوجد أي تشغيل تقييم ناجح لهذا الإصدار ولهذه المجموعة.',
  },
  'Le run réussi a été validé avec un seuil inférieur au seuil actuel du jeu.': {
    en: 'The successful run was validated with a threshold lower than the set’s current threshold.',
    es: 'La ejecución superada se validó con un umbral inferior al umbral actual del conjunto.',
    ar: 'تم اعتماد التشغيل الناجح بحدّ أقل من الحد الحالي للمجموعة.',
  },
  'La configuration de l’agent a changé depuis le dernier run réussi : relancer l’évaluation.': {
    en: 'The agent configuration has changed since the last successful run: run the evaluation again.',
    es: 'La configuración del agente ha cambiado desde la última ejecución superada: vuelva a lanzar la evaluación.',
    ar: 'تغيّرت إعدادات الوكيل منذ آخر تشغيل ناجح: أعد تشغيل التقييم.',
  },
  'Les cas du jeu d’évaluation ont changé depuis le dernier run réussi : relancer l’évaluation.': {
    en: 'The evaluation set’s test cases have changed since the last successful run: run the evaluation again.',
    es: 'Los casos del conjunto de evaluación han cambiado desde la última ejecución superada: vuelva a lanzar la evaluación.',
    ar: 'تغيّرت حالات مجموعة التقييم منذ آخر تشغيل ناجح: أعد تشغيل التقييم.',
  },

  // --- Outils autorisés par workflow -----------------------------------------------------------------
  'Définition introuvable.': {
    en: 'Definition not found.',
    es: 'Definición no encontrada.',
    ar: 'التعريف غير موجود.',
  },
  'Outil inconnu ou désactivé : {outils}.': {
    en: 'Unknown or disabled tool: {outils}.',
    es: 'Herramienta desconocida o desactivada: {outils}.',
    ar: 'أداة غير معروفة أو معطّلة: {outils}.',
  },
  "L'outil « {outil} » est retiré des autorisations mais reste utilisé par l'étape « {etape} » du brouillon.": {
    en: 'The tool “{outil}” is removed from the permissions but is still used by the step “{etape}” of the draft.',
    es: 'La herramienta «{outil}» se retira de las autorizaciones pero sigue utilizándola el paso «{etape}» del borrador.',
    ar: 'تمت إزالة الأداة «{outil}» من التصريحات لكن الخطوة «{etape}» في المسودة ما زالت تستخدمها.',
  },
  'Un outil ne peut figurer qu’une fois.': {
    en: 'A tool can only appear once.',
    es: 'Una herramienta solo puede figurar una vez.',
    ar: 'لا يمكن أن تظهر الأداة إلا مرة واحدة.',
  },
  'Rechercher des documents': {
    en: 'Search documents',
    es: 'Buscar documentos',
    ar: 'البحث في الوثائق',
  },
  'Recherche des documents accessibles au lanceur du workflow et renvoie leur identifiant, leur libellé et un extrait.': {
    en: 'Searches the documents accessible to the workflow launcher and returns their identifier, label and an excerpt.',
    es: 'Busca los documentos accesibles para quien inicia el flujo de trabajo y devuelve su identificador, su etiqueta y un extracto.',
    ar: 'يبحث في الوثائق المتاحة لمُشغِّل سير العمل ويُرجع معرّفها وتسميتها ومقتطفًا منها.',
  },
  'Lire un document': {
    en: 'Read a document',
    es: 'Leer un documento',
    ar: 'قراءة وثيقة',
  },
  'Lit les informations et des extraits bornés d’un document accessible au lanceur. Un document inexistant ou interdit donne la même réponse.': {
    en: 'Reads the information and limited excerpts of a document accessible to the launcher. A non-existent or forbidden document gives the same response.',
    es: 'Lee la información y extractos acotados de un documento accesible para quien inicia el flujo. Un documento inexistente o prohibido da la misma respuesta.',
    ar: 'يقرأ معلومات وثيقة متاحة للمُشغِّل ومقتطفات محدودة منها. الوثيقة غير الموجودة أو الممنوعة تعطي الاستجابة نفسها.',
  },
  'Lire un courrier': {
    en: 'Read a mail',
    es: 'Leer una correspondencia',
    ar: 'قراءة مراسلة',
  },
  'Lit les champs et le texte borné d’un courrier lisible par le lanceur. Un courrier inexistant ou interdit donne la même réponse.': {
    en: 'Reads the fields and limited text of a mail readable by the launcher. A non-existent or forbidden mail gives the same response.',
    es: 'Lee los campos y el texto acotado de una correspondencia legible por quien inicia el flujo. Una correspondencia inexistente o prohibida da la misma respuesta.',
    ar: 'يقرأ حقول مراسلة يمكن للمُشغِّل الاطلاع عليها ونصًّا محدودًا منها. المراسلة غير الموجودة أو الممنوعة تعطي الاستجابة نفسها.',
  },
  'Proposer une imputation': {
    en: 'Propose an assignment',
    es: 'Proponer una imputación',
    ar: 'اقتراح إسناد',
  },
  'Prépare l’imputation d’un courrier à un utilisateur ou à un rôle. N’écrit rien : la proposition attend la validation d’un humain.': {
    en: 'Prepares the assignment of a mail to a user or a role. Writes nothing: the proposal awaits human approval.',
    es: 'Prepara la imputación de una correspondencia a un usuario o a un rol. No escribe nada: la propuesta espera la validación de una persona.',
    ar: 'يُعدّ إسناد مراسلة إلى مستخدم أو إلى دور. لا يكتب شيئًا: يبقى الاقتراح بانتظار اعتماد شخص.',
  },
  'Proposer une réponse': {
    en: 'Propose a reply',
    es: 'Proponer una respuesta',
    ar: 'اقتراح رد',
  },
  'Prépare le brouillon d’une réponse (objet et texte), éventuellement liée à un courrier. N’écrit ni n’envoie rien : un humain valide.': {
    en: 'Prepares a draft reply (subject and text), possibly linked to a mail. Neither writes nor sends anything: a human approves.',
    es: 'Prepara el borrador de una respuesta (asunto y texto), eventualmente vinculada a una correspondencia. No escribe ni envía nada: una persona valida.',
    ar: 'يُعدّ مسودة رد (الموضوع والنص)، وقد تكون مرتبطة بمراسلة. لا يكتب ولا يرسل شيئًا: يعتمدها شخص.',
  },

  // --- Déclencheurs : erreurs ------------------------------------------------------------------------------
  'Le compte lanceur doit être actif et posséder le menu Lancer.': {
    en: 'The launcher account must be active and have the Launch menu.',
    es: 'La cuenta que inicia el flujo debe estar activa y tener el menú Iniciar.',
    ar: 'يجب أن يكون حساب المُشغِّل نشطًا ومزوَّدًا بقائمة «التشغيل».',
  },
  "Seul un administrateur peut modifier ou supprimer un déclencheur dont le lanceur est le compte d'une autre personne.": {
    en: "Only an administrator can modify or delete a trigger whose launcher is another person's account.",
    es: 'Solo un administrador puede modificar o eliminar un disparador cuya persona que lo inicia sea la cuenta de otra persona.',
    ar: 'لا يمكن إلا للمسؤول تعديل أو حذف مُشغِّل يكون حساب شخص آخر هو الذي يشغّله.',
  },
  'Seul un administrateur peut désigner un autre compte comme lanceur.': {
    en: 'Only an administrator can designate another account as launcher.',
    es: 'Solo un administrador puede designar otra cuenta como quien inicia el flujo.',
    ar: 'لا يمكن إلا للمسؤول تعيين حساب آخر مُشغِّلًا.',
  },
  'Ce workflow est archivé : aucun déclencheur ne peut lui être associé ni être activé.': {
    en: 'This workflow is archived: no trigger can be associated with it or activated.',
    es: 'Este flujo de trabajo está archivado: no se puede asociar ni activar ningún disparador.',
    ar: 'سير العمل هذا مؤرشف: لا يمكن ربط أي مُشغِّل به ولا تفعيله.',
  },
  'Identité sans acteur : accès refusé aux déclencheurs.': {
    en: 'Identity without an actor: access to triggers refused.',
    es: 'Identidad sin actor: acceso a los disparadores rechazado.',
    ar: 'هوية بلا فاعل: تم رفض الوصول إلى المشغّلات.',
  },
  'Déclencheur introuvable.': {
    en: 'Trigger not found.',
    es: 'Disparador no encontrado.',
    ar: 'المشغّل غير موجود.',
  },
  'Conditions invalides.': {
    en: 'Invalid conditions.',
    es: 'Condiciones no válidas.',
    ar: 'شروط غير صالحة.',
  },
  "Type d'événement inconnu : « {type} ».": {
    en: 'Unknown event type: “{type}”.',
    es: 'Tipo de evento desconocido: «{type}».',
    ar: 'نوع حدث غير معروف: «{type}».',
  },
  '{where} : le champ doit commencer par « subject. ».': {
    en: '{where}: the field must start with “subject.”.',
    es: '{where}: el campo debe empezar por «subject.».',
    ar: '{where}: يجب أن يبدأ الحقل بـ «subject.».',
  },
  '{where} : champ « {field} » absent du catalogue de {type}.': {
    en: '{where}: field “{field}” is not in the catalogue of {type}.',
    es: '{where}: el campo «{field}» no está en el catálogo de {type}.',
    ar: '{where}: الحقل «{field}» غير موجود في فهرس {type}.',
  },
  "{where} : « {op} » n'est permis que sur un champ numérique.": {
    en: '{where}: “{op}” is only allowed on a numeric field.',
    es: '{where}: «{op}» solo se permite en un campo numérico.',
    ar: '{where}: «{op}» مسموح به على حقل رقمي فقط.',
  },
  '{where} : valeur obligatoire pour « {op} ».': {
    en: '{where}: a value is required for “{op}”.',
    es: '{where}: el valor es obligatorio para «{op}».',
    ar: '{where}: القيمة إلزامية مع «{op}».',
  },
  '{where} : « in » attend une liste non vide de valeurs de type {kind}.': {
    en: '{where}: “in” expects a non-empty list of values of type {kind}.',
    es: '{where}: «in» espera una lista no vacía de valores de tipo {kind}.',
    ar: '{where}: «in» يتوقع قائمة غير فارغة من القيم من النوع {kind}.',
  },
  '{where} : la valeur doit être de type {kind}.': {
    en: '{where}: the value must be of type {kind}.',
    es: '{where}: el valor debe ser de tipo {kind}.',
    ar: '{where}: يجب أن تكون القيمة من النوع {kind}.',
  },
  'deadline : réservé au type deadline.reached.': {
    en: 'deadline: reserved for the deadline.reached type.',
    es: 'deadline: reservado al tipo deadline.reached.',
    ar: 'deadline: مخصص للنوع deadline.reached.',
  },
  'threshold : réservé au type threshold.crossed.': {
    en: 'threshold: reserved for the threshold.crossed type.',
    es: 'threshold: reservado al tipo threshold.crossed.',
    ar: 'threshold: مخصص للنوع threshold.crossed.',
  },
  'threshold : obligatoire pour un déclencheur threshold.crossed (métadonnée, opérateur, seuil).': {
    en: 'threshold: required for a threshold.crossed trigger (metadata, operator, threshold).',
    es: 'threshold: obligatorio para un disparador threshold.crossed (metadato, operador, umbral).',
    ar: 'threshold: إلزامي لمُشغِّل threshold.crossed (البيانات الوصفية والعامل والحد).',
  },

  // --- Catalogue des événements (libellés) ------------------------------------------------------------------
  'Courrier arrivé (enregistré)': {
    en: 'Mail arrived (registered)',
    es: 'Correspondencia llegada (registrada)',
    ar: 'مراسلة واردة (مسجَّلة)',
  },
  'Type de courrier (0 arrivée, 1 départ, 2 interne)': {
    en: 'Mail type (0 incoming, 1 outgoing, 2 internal)',
    es: 'Tipo de correspondencia (0 llegada, 1 salida, 2 interna)',
    ar: 'نوع المراسلة (0 واردة، 1 صادرة، 2 داخلية)',
  },
  'Statut du courrier': {
    en: 'Mail status',
    es: 'Estado de la correspondencia',
    ar: 'حالة المراسلة',
  },
  'Nature (identifiant)': {
    en: 'Nature (identifier)',
    es: 'Naturaleza (identificador)',
    ar: 'الطبيعة (المعرّف)',
  },
  'Confidentialité (identifiant)': {
    en: 'Confidentiality (identifier)',
    es: 'Confidencialidad (identificador)',
    ar: 'السرية (المعرّف)',
  },
  'Correspondant externe (identifiant)': {
    en: 'External correspondent (identifier)',
    es: 'Corresponsal externo (identificador)',
    ar: 'المراسِل الخارجي (المعرّف)',
  },
  'Rôle destinataire (identifiant)': {
    en: 'Recipient role (identifier)',
    es: 'Rol destinatario (identificador)',
    ar: 'دور المستلم (المعرّف)',
  },
  'Destinataire nommé (identifiant)': {
    en: 'Named recipient (identifier)',
    es: 'Destinatario nominal (identificador)',
    ar: 'المستلم المحدَّد بالاسم (المعرّف)',
  },
  'Organigramme (identifiant)': {
    en: 'Organization chart (identifier)',
    es: 'Organigrama (identificador)',
    ar: 'الهيكل التنظيمي (المعرّف)',
  },
  'Objet normalisé (identifiant du référentiel, pas le texte)': {
    en: 'Standardized subject (reference list identifier, not the text)',
    es: 'Asunto normalizado (identificador del referencial, no el texto)',
    ar: 'الموضوع الموحَّد (معرّف المرجع، وليس النص)',
  },
  'Une pièce est rattachée': {
    en: 'A document is attached',
    es: 'Hay una pieza adjunta',
    ar: 'هناك مرفق',
  },
  'Une date butoir est posée': {
    en: 'A deadline is set',
    es: 'Se ha fijado una fecha límite',
    ar: 'تم تحديد موعد نهائي',
  },
  'Date butoir (ISO UTC)': {
    en: 'Deadline (ISO UTC)',
    es: 'Fecha límite (ISO UTC)',
    ar: 'الموعد النهائي (ISO UTC)',
  },
  'Document déposé': {
    en: 'Document deposited',
    es: 'Documento depositado',
    ar: 'وثيقة مودَعة',
  },
  'Type de document (identifiant)': {
    en: 'Document type (identifier)',
    es: 'Tipo de documento (identificador)',
    ar: 'نوع الوثيقة (المعرّف)',
  },
  'Plan de classement (identifiant)': {
    en: 'Classification plan (identifier)',
    es: 'Cuadro de clasificación (identificador)',
    ar: 'خطة التصنيف (المعرّف)',
  },
  'Localisation (identifiant)': {
    en: 'Location (identifier)',
    es: 'Ubicación (identificador)',
    ar: 'الموقع (المعرّف)',
  },
  'Dossier (identifiant)': {
    en: 'Folder (identifier)',
    es: 'Carpeta (identificador)',
    ar: 'المجلد (المعرّف)',
  },
  "Lot d'acquisition (identifiant)": {
    en: 'Acquisition batch (identifier)',
    es: 'Lote de adquisición (identificador)',
    ar: 'دفعة الاقتناء (المعرّف)',
  },
  'Créateur (user_group_id)': {
    en: 'Creator (user_group_id)',
    es: 'Creador (user_group_id)',
    ar: 'المنشئ (user_group_id)',
  },
  'Nombre de pages': {
    en: 'Number of pages',
    es: 'Número de páginas',
    ar: 'عدد الصفحات',
  },
  'Origine : acquisition, fusion, externe, editeur ou scan': {
    en: 'Origin: acquisition, merge, external, editor or scan',
    es: 'Origen: adquisición, fusión, externo, editor o escaneo',
    ar: 'المصدر: اقتناء أو دمج أو خارجي أو محرر أو مسح ضوئي',
  },
  'Échéance atteinte (date butoir d’un courrier)': {
    en: 'Deadline reached (deadline of a mail)',
    es: 'Vencimiento alcanzado (fecha límite de una correspondencia)',
    ar: 'تم بلوغ الأجل (الموعد النهائي لمراسلة)',
  },
  'Type de courrier': {
    en: 'Mail type',
    es: 'Tipo de correspondencia',
    ar: 'نوع المراسلة',
  },
  'Heures de dépassement (négatif : échéance à venir)': {
    en: 'Hours overdue (negative: deadline upcoming)',
    es: 'Horas de retraso (negativo: vencimiento futuro)',
    ar: 'ساعات التأخير (سالب: الأجل لم يحن بعد)',
  },
  'Seuil dépassé (métadonnée numérique d’un document)': {
    en: 'Threshold crossed (numeric metadata of a document)',
    es: 'Umbral superado (metadato numérico de un documento)',
    ar: 'تم تجاوز الحد (بيانات وصفية رقمية لوثيقة)',
  },
  'Métadonnée (identifiant)': {
    en: 'Metadata (identifier)',
    es: 'Metadato (identificador)',
    ar: 'البيانات الوصفية (المعرّف)',
  },
  'Valeur constatée': {
    en: 'Observed value',
    es: 'Valor constatado',
    ar: 'القيمة المرصودة',
  },
  'Seuil configuré': {
    en: 'Configured threshold',
    es: 'Umbral configurado',
    ar: 'الحد المضبوط',
  },
  // --- Rôles et locutions réutilisées dans les refus d'application ---------------------------------
  valideur: { en: 'validator', es: 'validador', ar: 'المصادِق' },
  lanceur: { en: 'launcher', es: 'lanzador', ar: 'مُشغِّل سير العمل' },
  'imputer un courrier': { en: 'to assign a mail', es: 'a asignar una correspondencia', ar: 'في إسناد مراسلة' },
  'l’imputé': { en: 'the assignee', es: 'la persona asignada', ar: 'المُسنَد إليه' },
  'l’auteur de l’imputation': {
    en: 'the author of the assignment',
    es: 'el autor de la asignación',
    ar: 'مُنشئ الإسناد',
  },

  // --- Applicateurs : droits conjoints --------------------------------------------------------------
  "Le {role} n'a pas le droit {what} (menu requis absent) : aucune action n'a été appliquée.": {
    en: 'The {role} is not allowed {what} (required menu missing): no action was applied.',
    es: 'El {role} no tiene derecho {what} (falta el menú requerido): no se ha aplicado ninguna acción.',
    ar: 'لا يملك {role} الحق {what} (القائمة المطلوبة غير متوفرة): لم يتم تطبيق أي إجراء.',
  },
  'Identifiant de courrier invalide : aucune action n’a été appliquée.': {
    en: 'Invalid mail identifier: no action was applied.',
    es: 'Identificador de correspondencia no válido: no se ha aplicado ninguna acción.',
    ar: 'معرّف المراسلة غير صالح: لم يتم تطبيق أي إجراء.',
  },
  "Le courrier n°{mailId} est introuvable ou n'est pas lisible par le {role} : aucune action n'a été appliquée.": {
    en: 'Mail no. {mailId} was not found or cannot be read by the {role}: no action was applied.',
    es: 'La correspondencia n.º {mailId} no se encuentra o el {role} no puede leerla: no se ha aplicado ninguna acción.',
    ar: 'المراسلة رقم {mailId} غير موجودة أو لا يستطيع {role} قراءتها: لم يتم تطبيق أي إجراء.',
  },

  // --- Applicateur de délégation ---------------------------------------------------------------------
  'Délégation refusée : imputation introuvable pour ce courrier.': {
    en: 'Delegation refused: assignment not found for this mail.',
    es: 'Delegación rechazada: no se encontró la asignación para esta correspondencia.',
    ar: 'تم رفض التفويض: الإسناد غير موجود لهذه المراسلة.',
  },
  'Délégation refusée : imputation déjà traitée.': {
    en: 'Delegation refused: assignment already processed.',
    es: 'Delegación rechazada: la asignación ya se ha tramitado.',
    ar: 'تم رفض التفويض: الإسناد تمت معالجته بالفعل.',
  },
  'Délégation refusée : le {role} ne peut pas imputer.': {
    en: 'Delegation refused: the {role} cannot assign.',
    es: 'Delegación rechazada: el {role} no puede asignar.',
    ar: 'تم رفض التفويض: لا يستطيع {role} الإسناد.',
  },
  'Délégation refusée : le délégataire n’est pas imputable par le {role} (compte inactif ou hors périmètre).': {
    en: 'Delegation refused: the delegate cannot be assigned by the {role} (inactive account or out of scope).',
    es: 'Delegación rechazada: el delegado no es asignable por el {role} (cuenta inactiva o fuera del ámbito).',
    ar: 'تم رفض التفويض: لا يمكن الإسناد إلى المفوَّض إليه من جهة {role} (حساب غير نشط أو خارج النطاق).',
  },
  'Délégation refusée : le valideur n’a pas de profil actif.': {
    en: 'Delegation refused: the validator has no active profile.',
    es: 'Delegación rechazada: el validador no tiene un perfil activo.',
    ar: 'تم رفض التفويض: ليس لدى المصادِق ملف نشط.',
  },
  'Délégation refusée : délégataire non déclaré.': {
    en: 'Delegation refused: delegate not declared.',
    es: 'Delegación rechazada: delegado no declarado.',
    ar: 'تم رفض التفويض: المفوَّض إليه غير مُعلَن.',
  },
  'Courrier imputé : {title}': {
    en: 'Mail assigned: {title}',
    es: 'Correspondencia asignada: {title}',
    ar: 'تم إسناد المراسلة: {title}',
  },
  '(copie à l’auteur de l’imputation)': {
    en: '(copy to the author of the assignment)',
    es: '(copia al autor de la asignación)',
    ar: '(نسخة إلى مُنشئ الإسناد)',
  },

  // --- Applicateur de brouillon de réponse ----------------------------------------------------------
  'Aucun espace de destination : renseigner draftSpaceId au lancement.': {
    en: 'No destination space: set draftSpaceId at launch.',
    es: 'No hay espacio de destino: indique draftSpaceId al iniciar.',
    ar: 'لا توجد مساحة وجهة: حدّد draftSpaceId عند التشغيل.',
  },
  'Brouillon refusé : contenu trop volumineux.': {
    en: 'Draft refused: content too large.',
    es: 'Borrador rechazado: contenido demasiado voluminoso.',
    ar: 'تم رفض المسودة: المحتوى كبير جدًا.',
  },
  'Brouillon refusé : droit de contribution requis sur l’espace de destination.': {
    en: 'Draft refused: contribution right required on the destination space.',
    es: 'Borrador rechazado: se requiere derecho de contribución en el espacio de destino.',
    ar: 'تم رفض المسودة: يلزم حق المساهمة في المساحة الوجهة.',
  },
  'Brouillon refusé : le contenu ne peut pas être converti en document.': {
    en: 'Draft refused: the content cannot be converted into a document.',
    es: 'Borrador rechazado: el contenido no se puede convertir en documento.',
    ar: 'تم رفض المسودة: لا يمكن تحويل المحتوى إلى وثيقة.',
  },
  'Brouillon refusé : le {role} ne peut pas contribuer à l’espace de destination.': {
    en: 'Draft refused: the {role} cannot contribute to the destination space.',
    es: 'Borrador rechazado: el {role} no puede contribuir al espacio de destino.',
    ar: 'تم رفض المسودة: لا يستطيع {role} المساهمة في المساحة الوجهة.',
  },
  'Brouillon refusé : modèle de rédaction inconnu.': {
    en: 'Draft refused: unknown drafting template.',
    es: 'Borrador rechazado: plantilla de redacción desconocida.',
    ar: 'تم رفض المسودة: قالب التحرير غير معروف.',
  },

  // --- Répartiteur d'effets -------------------------------------------------------------------------
  "Arguments invalides pour l'action « {tool} » : aucune action n'a été appliquée.": {
    en: 'Invalid arguments for the action “{tool}”: no action was applied.',
    es: 'Argumentos no válidos para la acción «{tool}»: no se ha aplicado ninguna acción.',
    ar: 'وسائط غير صالحة للإجراء «{tool}»: لم يتم تطبيق أي إجراء.',
  },
  "L'action « {tool} » n'a pas pu être appliquée (erreur technique) : rien n'a été enregistré.": {
    en: 'The action “{tool}” could not be applied (technical error): nothing was saved.',
    es: 'No se pudo aplicar la acción «{tool}» (error técnico): no se ha guardado nada.',
    ar: 'تعذّر تطبيق الإجراء «{tool}» (خطأ تقني): لم يتم حفظ أي شيء.',
  },
  "{what} : aucune action n'a été appliquée.": {
    en: '{what}: no action was applied.',
    es: '{what}: no se ha aplicado ninguna acción.',
    ar: '{what}: لم يتم تطبيق أي إجراء.',
  },
  'Le lanceur du workflow est introuvable': {
    en: 'The workflow launcher was not found',
    es: 'No se encuentra a quien inició el flujo de trabajo',
    ar: 'مُشغِّل سير العمل غير موجود',
  },
  'Le compte du lanceur du workflow est désactivé': {
    en: 'The workflow launcher’s account is disabled',
    es: 'La cuenta de quien inició el flujo de trabajo está desactivada',
    ar: 'حساب مُشغِّل سير العمل معطّل',
  },
  "Le lanceur du workflow n'a plus le droit de lancer un workflow": {
    en: 'The workflow launcher is no longer allowed to launch a workflow',
    es: 'Quien inició el flujo de trabajo ya no tiene derecho a iniciar un flujo de trabajo',
    ar: 'لم يعد لمُشغِّل سير العمل حق تشغيل سير عمل',
  },
  'Identité du lanceur du workflow invalide': {
    en: 'Invalid workflow launcher identity',
    es: 'Identidad no válida de quien inició el flujo de trabajo',
    ar: 'هوية مُشغِّل سير العمل غير صالحة',
  },
  'Identité du lanceur du workflow refusée': {
    en: 'Workflow launcher identity refused',
    es: 'Identidad de quien inició el flujo de trabajo rechazada',
    ar: 'تم رفض هوية مُشغِّل سير العمل',
  },
  'Identité du valideur invalide': {
    en: 'Invalid validator identity',
    es: 'Identidad del validador no válida',
    ar: 'هوية المصادِق غير صالحة',
  },
  'Le valideur est introuvable': {
    en: 'The validator was not found',
    es: 'No se encuentra al validador',
    ar: 'المصادِق غير موجود',
  },
  'Identité du valideur incohérente': {
    en: 'Inconsistent validator identity',
    es: 'Identidad del validador incoherente',
    ar: 'هوية المصادِق غير متسقة',
  },
  'Le compte du valideur est désactivé': {
    en: 'The validator’s account is disabled',
    es: 'La cuenta del validador está desactivada',
    ar: 'حساب المصادِق معطّل',
  },

  // --- Revalidation des arguments -------------------------------------------------------------------
  'champ non prévu dans « {path} »': {
    en: 'unexpected field in “{path}”',
    es: 'campo no previsto en «{path}»',
    ar: 'حقل غير متوقع في «{path}»',
  },
  'champ non prévu': { en: 'unexpected field', es: 'campo no previsto', ar: 'حقل غير متوقع' },
  '« {text} »': { en: '“{text}”', es: '«{text}»', ar: '«{text}»' },
  arguments: { en: 'arguments', es: 'argumentos', ar: 'الوسائط' },
  'Action « {tool} » refusée : arguments invalides ({fields}).': {
    en: 'Action “{tool}” refused: invalid arguments ({fields}).',
    es: 'Acción «{tool}» rechazada: argumentos no válidos ({fields}).',
    ar: 'تم رفض الإجراء «{tool}»: وسائط غير صالحة ({fields}).',
  },
  ', ': { en: ', ', es: ', ', ar: '، ' },
  ' ; ': { en: '; ', es: '; ', ar: '؛ ' },

  // --- Applicateurs d'imputation ----------------------------------------------------------------------
  "Arguments invalides pour l'action « {tool} » : aucune imputation n'a été appliquée.": {
    en: 'Invalid arguments for the action “{tool}”: no assignment was applied.',
    es: 'Argumentos no válidos para la acción «{tool}»: no se ha aplicado ninguna asignación.',
    ar: 'وسائط غير صالحة للإجراء «{tool}»: لم يتم تطبيق أي إسناد.',
  },
  "Nombre de destinataires invalide (1 à {max}) : aucune imputation n'a été appliquée.": {
    en: 'Invalid number of recipients (1 to {max}): no assignment was applied.',
    es: 'Número de destinatarios no válido (de 1 a {max}): no se ha aplicado ninguna asignación.',
    ar: 'عدد المستلمين غير صالح (من 1 إلى {max}): لم يتم تطبيق أي إسناد.',
  },
  "Le courrier n°{mailId} est introuvable ou supprimé : aucune imputation n'a été appliquée.": {
    en: 'Mail no. {mailId} was not found or has been deleted: no assignment was applied.',
    es: 'La correspondencia n.º {mailId} no se encuentra o se ha eliminado: no se ha aplicado ninguna asignación.',
    ar: 'المراسلة رقم {mailId} غير موجودة أو محذوفة: لم يتم تطبيق أي إسناد.',
  },
  "Le destinataire n°{id} figure deux fois avec le même type d'imputation : aucune imputation n'a été appliquée.": {
    en: 'Recipient no. {id} appears twice with the same assignment type: no assignment was applied.',
    es: 'El destinatario n.º {id} aparece dos veces con el mismo tipo de asignación: no se ha aplicado ninguna asignación.',
    ar: 'المستلم رقم {id} مذكور مرتين بنفس نوع الإسناد: لم يتم تطبيق أي إسناد.',
  },
  "Le destinataire n°{id} n'est pas imputable (compte désactivé, sans accès au courrier, ou droits insuffisants du {role}) : aucune imputation n'a été appliquée.":
    {
      en: 'Recipient no. {id} cannot be assigned (disabled account, no access to the mail, or insufficient rights of the {role}): no assignment was applied.',
      es: 'El destinatario n.º {id} no se puede asignar (cuenta desactivada, sin acceso a la correspondencia o derechos insuficientes del {role}): no se ha aplicado ninguna asignación.',
      ar: 'لا يمكن الإسناد إلى المستلم رقم {id} (حساب معطّل أو بلا وصول إلى المراسلة أو صلاحيات غير كافية لدى {role}): لم يتم تطبيق أي إسناد.',
    },
  "Type d'imputation n°{id} inconnu ou inactif : aucune imputation n'a été appliquée.": {
    en: 'Assignment type no. {id} is unknown or inactive: no assignment was applied.',
    es: 'El tipo de asignación n.º {id} es desconocido o está inactivo: no se ha aplicado ninguna asignación.',
    ar: 'نوع الإسناد رقم {id} غير معروف أو غير نشط: لم يتم تطبيق أي إسناد.',
  },
  'Imputation à un rôle non prise en charge : proposer des destinataires précis. Aucune imputation n’a été appliquée.': {
    en: 'Assignment to a role is not supported: propose specific recipients. No assignment was applied.',
    es: 'La asignación a un rol no es compatible: proponga destinatarios concretos. No se ha aplicado ninguna asignación.',
    ar: 'الإسناد إلى دور غير مدعوم: اقترح مستلمين محدّدين. لم يتم تطبيق أي إسناد.',
  },

  // --- Applicateur de relance -------------------------------------------------------------------------
  'Relance refusée : imputation introuvable pour ce courrier.': {
    en: 'Reminder refused: assignment not found for this mail.',
    es: 'Recordatorio rechazado: no se encontró la asignación para esta correspondencia.',
    ar: 'تم رفض التذكير: الإسناد غير موجود لهذه المراسلة.',
  },
  'Relance refusée : imputation déjà traitée.': {
    en: 'Reminder refused: assignment already processed.',
    es: 'Recordatorio rechazado: la asignación ya se ha tramitado.',
    ar: 'تم رفض التذكير: الإسناد تمت معالجته بالفعل.',
  },
  'Relance refusée : le destinataire n’est pas l’imputé.': {
    en: 'Reminder refused: the recipient is not the assignee.',
    es: 'Recordatorio rechazado: el destinatario no es la persona asignada.',
    ar: 'تم رفض التذكير: المستلم ليس المُسنَد إليه.',
  },
  'Relance refusée : imputation pas en retard.': {
    en: 'Reminder refused: the assignment is not overdue.',
    es: 'Recordatorio rechazado: la asignación no está retrasada.',
    ar: 'تم رفض التذكير: الإسناد غير متأخر.',
  },
  'Relance refusée : seul l’auteur de l’imputation peut être prévenu en plus.': {
    en: 'Reminder refused: only the author of the assignment can be notified in addition.',
    es: 'Recordatorio rechazado: solo se puede avisar además al autor de la asignación.',
    ar: 'تم رفض التذكير: لا يمكن إبلاغ سوى مُنشئ الإسناد بالإضافة إلى ذلك.',
  },
  'Relance refusée : plafond quotidien atteint pour cet imputé sur ce courrier.': {
    en: 'Reminder refused: daily limit reached for this assignee on this mail.',
    es: 'Recordatorio rechazado: se alcanzó el límite diario para esta persona asignada en esta correspondencia.',
    ar: 'تم رفض التذكير: تم بلوغ الحد اليومي لهذا المُسنَد إليه في هذه المراسلة.',
  },
  'Relance refusée : plafond quotidien de relances atteint pour ce workflow. Tout le lot est annulé.': {
    en: 'Reminder refused: daily reminder limit reached for this workflow. The whole batch is cancelled.',
    es: 'Recordatorio rechazado: se alcanzó el límite diario de recordatorios para este flujo de trabajo. Se cancela todo el lote.',
    ar: 'تم رفض التذكير: تم بلوغ الحد اليومي للتذكيرات لسير العمل هذا. تم إلغاء الدفعة بأكملها.',
  },
  'Relance refusée : le {role} n’a ni le droit d’imputer ni la qualité d’auteur de l’imputation.': {
    en: 'Reminder refused: the {role} neither has the right to assign nor is the author of the assignment.',
    es: 'Recordatorio rechazado: el {role} no tiene derecho a asignar ni es el autor de la asignación.',
    ar: 'تم رفض التذكير: ليس لدى {role} حق الإسناد ولا صفة مُنشئ الإسناد.',
  },
  'Relance refusée : le compte de {who} n’est pas actif.': {
    en: 'Reminder refused: the account of {who} is not active.',
    es: 'Recordatorio rechazado: la cuenta de {who} no está activa.',
    ar: 'تم رفض التذكير: حساب {who} غير نشط.',
  },

  // --- Modèles de workflow (listing) ------------------------------------------------------------------
  'Modèle de workflow introuvable.': {
    en: 'Workflow template not found.',
    es: 'Plantilla de flujo de trabajo no encontrada.',
    ar: 'قالب سير العمل غير موجود.',
  },
  'clé de modèle invalide': {
    en: 'invalid template key',
    es: 'clave de plantilla no válida',
    ar: 'مفتاح القالب غير صالح',
  },
  'Agent aiguilleur de courrier': {
    en: 'Mail routing agent',
    es: 'Agente de enrutamiento de correspondencia',
    ar: 'وكيل توجيه المراسلات',
  },
  "Un agent lit un courrier entrant et propose son imputation (destinataires, type, délai) à partir de l'organigramme imputable et des courriers similaires. La proposition est toujours soumise à validation humaine ; niveau de départ : suggère. Le concepteur doit ensuite affecter l'étape (par défaut le lanceur), faire autoriser les outils de l'agent pour ce workflow (administration) et lancer une évaluation avant tout niveau supérieur. Déclencheur conseillé : arrivée d'un courrier (mail.arrived).":
    {
      en: 'An agent reads an incoming mail and proposes its assignment (recipients, type, deadline) from the assignable organization chart and similar mails. The proposal is always subject to human validation; starting level: suggests. The designer must then assign the step (the launcher by default), have the agent’s tools authorised for this workflow (administration) and run an evaluation before any higher level. Recommended trigger: arrival of a mail (mail.arrived).',
      es: 'Un agente lee una correspondencia entrante y propone su asignación (destinatarios, tipo, plazo) a partir del organigrama asignable y de correspondencias similares. La propuesta siempre se somete a validación humana; nivel inicial: sugiere. Después, el diseñador debe asignar el paso (por defecto, a quien inicia el flujo), hacer que se autoricen las herramientas del agente para este flujo de trabajo (administración) y lanzar una evaluación antes de cualquier nivel superior. Disparador recomendado: llegada de una correspondencia (mail.arrived).',
      ar: 'يقرأ وكيل مراسلة واردة ويقترح إسنادها (المستلمون والنوع والمهلة) انطلاقًا من الهيكل التنظيمي القابل للإسناد والمراسلات المماثلة. يخضع الاقتراح دائمًا لمصادقة بشرية؛ المستوى الابتدائي: يقترح. على المصمّم بعد ذلك أن يُسنِد الخطوة (إلى مُشغِّل سير العمل افتراضيًا)، وأن يطلب الإذن بأدوات الوكيل لسير العمل هذا (الإدارة)، وأن يشغّل تقييمًا قبل أي مستوى أعلى. المشغّل الموصى به: وصول مراسلة (mail.arrived).',
    },
  'Agent rédacteur de réponse': {
    en: 'Reply drafting agent',
    es: 'Agente redactor de respuestas',
    ar: 'وكيل صياغة الردود',
  },
  "Un agent prépare le brouillon d'une réponse à un courrier à partir du courrier et des documents liés, puis une personne le relit à l'étape « relecture » : le brouillon n'est jamais envoyé automatiquement. Au lancement, fournir l'espace de destination dans draftSpaceId (contexte de lancement) : le brouillon y est créé après validation. Niveau de départ : suggère. Le concepteur doit ensuite affecter les étapes, faire autoriser les outils de l'agent pour ce workflow (administration) et évaluer l'agent.":
    {
      en: 'An agent prepares a draft reply to a mail from the mail and its linked documents, then a person reviews it at the “review” step: the draft is never sent automatically. At launch, provide the destination space in draftSpaceId (launch context): the draft is created there after validation. Starting level: suggests. The designer must then assign the steps, have the agent’s tools authorised for this workflow (administration) and evaluate the agent.',
      es: 'Un agente prepara el borrador de una respuesta a una correspondencia a partir de la correspondencia y de los documentos vinculados, y después una persona lo revisa en el paso «revisión»: el borrador nunca se envía automáticamente. Al iniciar, indique el espacio de destino en draftSpaceId (contexto de inicio): el borrador se crea allí tras la validación. Nivel inicial: sugiere. Después, el diseñador debe asignar los pasos, hacer que se autoricen las herramientas del agente para este flujo de trabajo (administración) y evaluar al agente.',
      ar: 'يُعدّ وكيل مسودة ردّ على مراسلة انطلاقًا من المراسلة والوثائق المرتبطة بها، ثم يراجعها شخص في خطوة «المراجعة»: لا تُرسَل المسودة تلقائيًا أبدًا. عند التشغيل، حدّد المساحة الوجهة في draftSpaceId (سياق التشغيل): تُنشأ المسودة فيها بعد المصادقة. المستوى الابتدائي: يقترح. على المصمّم بعد ذلك أن يُسنِد الخطوات، وأن يطلب الإذن بأدوات الوكيل لسير العمل هذا (الإدارة)، وأن يقيّم الوكيل.',
    },
  'Agent contrôleur de dossier': {
    en: 'File checking agent',
    es: 'Agente controlador de expedientes',
    ar: 'وكيل مراقبة الملفات',
  },
  "Un agent contrôle un dossier (pièces manquantes par type de document, montants discordants, dates incohérentes) et propose ses constats avec preuves ; une personne tranche à l'étape « validation finale ». L'agent ne bloque jamais un dossier seul. Niveau de départ : suggère. Le concepteur doit ensuite affecter les étapes, faire autoriser les outils de l'agent pour ce workflow (administration) et évaluer l'agent.":
    {
      en: 'An agent checks a file (missing items by document type, mismatched amounts, inconsistent dates) and proposes its findings with evidence; a person decides at the “final validation” step. The agent never blocks a file on its own. Starting level: suggests. The designer must then assign the steps, have the agent’s tools authorised for this workflow (administration) and evaluate the agent.',
      es: 'Un agente controla un expediente (piezas que faltan por tipo de documento, importes discordantes, fechas incoherentes) y propone sus hallazgos con pruebas; una persona decide en el paso «validación final». El agente nunca bloquea un expediente por sí solo. Nivel inicial: sugiere. Después, el diseñador debe asignar los pasos, hacer que se autoricen las herramientas del agente para este flujo de trabajo (administración) y evaluar al agente.',
      ar: 'يراقب وكيل ملفًا (القطع الناقصة حسب نوع الوثيقة، والمبالغ غير المتطابقة، والتواريخ غير المتسقة) ويقترح ملاحظاته مع الأدلة؛ ويحسم شخص الأمر في خطوة «المصادقة النهائية». لا يحجب الوكيل ملفًا بمفرده أبدًا. المستوى الابتدائي: يقترح. على المصمّم بعد ذلك أن يُسنِد الخطوات، وأن يطلب الإذن بأدوات الوكيل لسير العمل هذا (الإدارة)، وأن يقيّم الوكيل.',
    },
  "Agent relanceur d'imputations": {
    en: 'Assignment reminder agent',
    es: 'Agente de recordatorio de asignaciones',
    ar: 'وكيل تذكير الإسنادات',
  },
  "Quand une imputation de courrier arrive à échéance sans traitement, un agent propose une relance interne (notification, jamais d'e-mail), une escalade vers l'auteur de l'imputation ou une redirection vers un délégataire DÉCLARÉ. La liste des délégataires (delegates) est vide par défaut : le concepteur la renseigne dans la configuration de l'étape ; sans délégataire, aucune redirection n'est possible. Aucune étape d'escalade n'est fournie (elle exige un identifiant propre à l'installation). Niveau de départ : suggère. Le concepteur doit ensuite affecter l'étape, faire autoriser les outils de l'agent (administration) et évaluer l'agent. Déclencheur conseillé : échéance atteinte (deadline.reached).":
    {
      en: 'When a mail assignment reaches its deadline without being processed, an agent proposes an internal reminder (notification, never an e-mail), an escalation to the author of the assignment or a redirection to a DECLARED delegate. The list of delegates (delegates) is empty by default: the designer fills it in in the step configuration; without a delegate, no redirection is possible. No escalation step is provided (it requires an identifier specific to the installation). Starting level: suggests. The designer must then assign the step, have the agent’s tools authorised (administration) and evaluate the agent. Recommended trigger: deadline reached (deadline.reached).',
      es: 'Cuando una asignación de correspondencia vence sin haberse tramitado, un agente propone un recordatorio interno (notificación, nunca un correo electrónico), una escalada al autor de la asignación o una redirección a un delegado DECLARADO. La lista de delegados (delegates) está vacía por defecto: el diseñador la rellena en la configuración del paso; sin delegado, no es posible ninguna redirección. No se proporciona ningún paso de escalada (exige un identificador propio de la instalación). Nivel inicial: sugiere. Después, el diseñador debe asignar el paso, hacer que se autoricen las herramientas del agente (administración) y evaluar al agente. Disparador recomendado: vencimiento alcanzado (deadline.reached).',
      ar: 'عندما يحين موعد استحقاق إسناد مراسلة دون معالجته، يقترح وكيل تذكيرًا داخليًا (إشعار، وليس بريدًا إلكترونيًا أبدًا)، أو تصعيدًا إلى مُنشئ الإسناد، أو إعادة توجيه إلى مفوَّض إليه مُعلَن. قائمة المفوَّض إليهم (delegates) فارغة افتراضيًا: يملؤها المصمّم في إعدادات الخطوة؛ ومن دون مفوَّض إليه لا يمكن إعادة التوجيه. لا تتوفر أي خطوة تصعيد (فهي تتطلب معرّفًا خاصًا بالتثبيت). المستوى الابتدائي: يقترح. على المصمّم بعد ذلك أن يُسنِد الخطوة، وأن يطلب الإذن بأدوات الوكيل (الإدارة)، وأن يقيّم الوكيل. المشغّل الموصى به: بلوغ تاريخ الاستحقاق (deadline.reached).',
    },
  'Validation hiérarchique de courrier': {
    en: 'Hierarchical mail validation',
    es: 'Validación jerárquica de correspondencia',
    ar: 'المصادقة الهرمية على المراسلات',
  },
  "Circuit sans IA : contrôle par le bureau, validation par le responsable, puis décision finale (accepté ou refusé). Le responsable peut renvoyer le courrier au bureau pour correction. Toutes les étapes sont confiées au lanceur à la création : le concepteur doit affecter chaque étape à la bonne personne, au bon groupe ou au bon rôle avant la publication. Déclencheur conseillé : lancement manuel ou arrivée d'un courrier (mail.arrived).":
    {
      en: 'Circuit without AI: check by the office, validation by the manager, then final decision (accepted or refused). The manager can send the mail back to the office for correction. All steps are assigned to the launcher at creation: the designer must assign each step to the right person, group or role before publication. Recommended trigger: manual launch or arrival of a mail (mail.arrived).',
      es: 'Circuito sin IA: control por la oficina, validación por el responsable y, por último, decisión final (aceptada o rechazada). El responsable puede devolver la correspondencia a la oficina para su corrección. Todos los pasos se asignan a quien inicia el flujo al crearlo: el diseñador debe asignar cada paso a la persona, el grupo o el rol adecuados antes de la publicación. Disparador recomendado: inicio manual o llegada de una correspondencia (mail.arrived).',
      ar: 'مسار بلا ذكاء اصطناعي: مراقبة من المكتب، ثم مصادقة من المسؤول، ثم القرار النهائي (مقبول أو مرفوض). يمكن للمسؤول إعادة المراسلة إلى المكتب للتصحيح. تُسنَد جميع الخطوات إلى مُشغِّل سير العمل عند الإنشاء: على المصمّم إسناد كل خطوة إلى الشخص أو المجموعة أو الدور المناسب قبل النشر. المشغّل الموصى به: التشغيل اليدوي أو وصول مراسلة (mail.arrived).',
    },
  'Circuit de visa et signature de document': {
    en: 'Document visa and signature circuit',
    es: 'Circuito de visado y firma de documento',
    ar: 'مسار التأشير والتوقيع على الوثيقة',
  },
  "Circuit sans IA : préparation du document, premier visa, second visa, puis signature. Un refus à n'importe quel visa renvoie le document à la préparation. Toutes les étapes sont confiées au lanceur à la création : le concepteur doit affecter chaque visa et la signature à la bonne personne, au bon groupe ou au bon rôle avant la publication. Lancement manuel depuis le document concerné.":
    {
      en: 'Circuit without AI: document preparation, first visa, second visa, then signature. A refusal at any visa sends the document back to preparation. All steps are assigned to the launcher at creation: the designer must assign each visa and the signature to the right person, group or role before publication. Manual launch from the document concerned.',
      es: 'Circuito sin IA: preparación del documento, primer visado, segundo visado y, por último, firma. Un rechazo en cualquier visado devuelve el documento a la preparación. Todos los pasos se asignan a quien inicia el flujo al crearlo: el diseñador debe asignar cada visado y la firma a la persona, el grupo o el rol adecuados antes de la publicación. Inicio manual desde el documento correspondiente.',
      ar: 'مسار بلا ذكاء اصطناعي: إعداد الوثيقة، ثم التأشيرة الأولى، ثم التأشيرة الثانية، ثم التوقيع. يؤدي الرفض عند أي تأشيرة إلى إعادة الوثيقة إلى الإعداد. تُسنَد جميع الخطوات إلى مُشغِّل سير العمل عند الإنشاء: على المصمّم إسناد كل تأشيرة والتوقيع إلى الشخص أو المجموعة أو الدور المناسب قبل النشر. التشغيل يدوي انطلاقًا من الوثيقة المعنية.',
    },
  'Demande avec liste de vérification': {
    en: 'Request with checklist',
    es: 'Solicitud con lista de verificación',
    ar: 'طلب مع قائمة تحقق',
  },
  "Circuit sans IA : saisie d'une demande, vérification par liste de contrôle, décision (accord ou refus), puis enregistrement de l'issue. La liste de vérification fournie est un exemple à adapter. Toutes les étapes sont confiées au lanceur à la création : le concepteur doit affecter la vérification et la décision à la bonne personne, au bon groupe ou au bon rôle avant la publication. Lancement manuel.":
    {
      en: 'Circuit without AI: entry of a request, verification by checklist, decision (approval or refusal), then recording of the outcome. The checklist provided is an example to adapt. All steps are assigned to the launcher at creation: the designer must assign the verification and the decision to the right person, group or role before publication. Manual launch.',
      es: 'Circuito sin IA: introducción de una solicitud, verificación mediante lista de control, decisión (aprobación o rechazo) y, por último, registro del resultado. La lista de verificación proporcionada es un ejemplo que hay que adaptar. Todos los pasos se asignan a quien inicia el flujo al crearlo: el diseñador debe asignar la verificación y la decisión a la persona, el grupo o el rol adecuados antes de la publicación. Inicio manual.',
      ar: 'مسار بلا ذكاء اصطناعي: إدخال طلب، ثم التحقق بواسطة قائمة مراجعة، ثم القرار (موافقة أو رفض)، ثم تسجيل النتيجة. قائمة التحقق المقدَّمة مثال ينبغي تكييفه. تُسنَد جميع الخطوات إلى مُشغِّل سير العمل عند الإنشاء: على المصمّم إسناد التحقق والقرار إلى الشخص أو المجموعة أو الدور المناسب قبل النشر. التشغيل يدوي.',
    },

  // --- Création en langage naturel : messages d'erreur ----------------------------------------------
  'IA désactivée pour ce client': {
    en: 'AI disabled for this customer',
    es: 'IA desactivada para este cliente',
    ar: 'الذكاء الاصطناعي معطّل لهذا العميل',
  },
  'Arrêt d’urgence des agents actif : la génération est suspendue.': {
    en: 'Agent emergency stop is active: generation is suspended.',
    es: 'La parada de emergencia de los agentes está activa: la generación está suspendida.',
    ar: 'إيقاف الطوارئ للوكلاء مفعّل: تم تعليق التوليد.',
  },
  'Budget IA atteint : génération refusée.': {
    en: 'AI budget reached: generation refused.',
    es: 'Presupuesto de IA alcanzado: generación rechazada.',
    ar: 'تم بلوغ ميزانية الذكاء الاصطناعي: تم رفض التوليد.',
  },
  'Budget IA illisible : la génération est suspendue par prudence.': {
    en: 'AI budget unreadable: generation is suspended as a precaution.',
    es: 'Presupuesto de IA ilegible: la generación se suspende por precaución.',
    ar: 'تعذّرت قراءة ميزانية الذكاء الاصطناعي: تم تعليق التوليد احترازيًا.',
  },
  'Envoi refusé : le masquage des données est obligatoire pour ce mode d’IA.': {
    en: 'Sending refused: data masking is mandatory for this AI mode.',
    es: 'Envío rechazado: el enmascaramiento de datos es obligatorio para este modo de IA.',
    ar: 'تم رفض الإرسال: إخفاء البيانات إلزامي لهذا الوضع من الذكاء الاصطناعي.',
  },
  'Le service d’IA n’a pas pu répondre. Réessayez plus tard.': {
    en: 'The AI service could not respond. Please try again later.',
    es: 'El servicio de IA no ha podido responder. Inténtelo de nuevo más tarde.',
    ar: 'تعذّر على خدمة الذكاء الاصطناعي الرد. أعد المحاولة لاحقًا.',
  },
  'Le brouillon généré est inutilisable : reformulez la description puis réessayez.': {
    en: 'The generated draft is unusable: rephrase the description and try again.',
    es: 'El borrador generado no se puede utilizar: reformule la descripción e inténtelo de nuevo.',
    ar: 'المسودة المولَّدة غير صالحة للاستخدام: أعد صياغة الوصف ثم أعد المحاولة.',
  },
  'Un workflow non archivé porte déjà ce nom : reformulez la description.': {
    en: 'A non-archived workflow already has this name: rephrase the description.',
    es: 'Ya existe un flujo de trabajo no archivado con este nombre: reformule la descripción.',
    ar: 'يوجد سير عمل غير مؤرشف بهذا الاسم: أعد صياغة الوصف.',
  },
  'Ce brouillon est à relire : rien n’est publié.': {
    en: 'This draft needs review: nothing is published.',
    es: 'Este borrador debe revisarse: no se ha publicado nada.',
    ar: 'هذه المسودة بحاجة إلى مراجعة: لم يتم نشر أي شيء.',
  },
  'Le graphe de ce workflow est invalide : il ne peut pas être expliqué.': {
    en: 'This workflow’s graph is invalid: it cannot be explained.',
    es: 'El grafo de este flujo de trabajo no es válido: no se puede explicar.',
    ar: 'مخطط سير العمل هذا غير صالح: لا يمكن شرحه.',
  },
  'Trop de requêtes : limite de {limit} générations par minute atteinte. Réessayez dans {retryAfter} s.': {
    en: 'Too many requests: limit of {limit} generations per minute reached. Try again in {retryAfter} s.',
    es: 'Demasiadas solicitudes: se alcanzó el límite de {limit} generaciones por minuto. Inténtelo de nuevo dentro de {retryAfter} s.',
    ar: 'طلبات كثيرة جدًا: تم بلوغ حد {limit} عمليات توليد في الدقيقة. أعد المحاولة بعد {retryAfter} ث.',
  },
  'La description est obligatoire.': {
    en: 'The description is required.',
    es: 'La descripción es obligatoria.',
    ar: 'الوصف مطلوب.',
  },
  'La description doit être un texte.': {
    en: 'The description must be text.',
    es: 'La descripción debe ser un texto.',
    ar: 'يجب أن يكون الوصف نصًا.',
  },
  'La description est vide.': {
    en: 'The description is empty.',
    es: 'La descripción está vacía.',
    ar: 'الوصف فارغ.',
  },
  // Valeurs de WF_AUTHORING_DESCRIPTION_MIN (10) et _MAX (4000), figées dans le message source.
  'La description est trop courte : 10 caractères au moins.': {
    en: 'The description is too short: at least 10 characters.',
    es: 'La descripción es demasiado corta: al menos 10 caracteres.',
    ar: 'الوصف قصير جدًا: 10 أحرف على الأقل.',
  },
  'La description ne peut pas dépasser 4000 caractères.': {
    en: 'The description cannot exceed 4000 characters.',
    es: 'La descripción no puede superar los 4000 caracteres.',
    ar: 'لا يمكن أن يتجاوز الوصف 4000 حرف.',
  },
  'Type d’événement déclencheur inconnu.': {
    en: 'Unknown trigger event type.',
    es: 'Tipo de evento desencadenante desconocido.',
    ar: 'نوع حدث المشغّل غير معروف.',
  },
  'Champ inconnu dans la demande.': {
    en: 'Unknown field in the request.',
    es: 'Campo desconocido en la solicitud.',
    ar: 'حقل غير معروف في الطلب.',
  },
  'Identifiant de workflow invalide.': {
    en: 'Invalid workflow identifier.',
    es: 'Identificador de flujo de trabajo no válido.',
    ar: 'معرّف سير العمل غير صالح.',
  },

  // --- Hypothèses de relecture : chiffres lus dans la description -----------------------------------
  'Seuil lu dans la description : « {quote} » — à vérifier avant publication.': {
    en: 'Threshold read in the description: “{quote}” — to be checked before publication.',
    es: 'Umbral leído en la descripción: «{quote}» — por verificar antes de la publicación.',
    ar: 'العتبة المقروءة في الوصف: «{quote}» — يجب التحقق منها قبل النشر.',
  },
  'Seuil lu dans la description : « {quote} » soit {amount} — à vérifier avant publication.': {
    en: 'Threshold read in the description: “{quote}”, i.e. {amount} — to be checked before publication.',
    es: 'Umbral leído en la descripción: «{quote}», es decir, {amount} — por verificar antes de la publicación.',
    ar: 'العتبة المقروءة في الوصف: «{quote}» أي {amount} — يجب التحقق منها قبل النشر.',
  },
  'Pourcentage lu dans la description : « {quote} » — à vérifier avant publication.': {
    en: 'Percentage read in the description: “{quote}” — to be checked before publication.',
    es: 'Porcentaje leído en la descripción: «{quote}» — por verificar antes de la publicación.',
    ar: 'النسبة المئوية المقروءة في الوصف: «{quote}» — يجب التحقق منها قبل النشر.',
  },
  'Délai lu dans la description : « {quote} » — à vérifier avant publication.': {
    en: 'Time limit read in the description: “{quote}” — to be checked before publication.',
    es: 'Plazo leído en la descripción: «{quote}» — por verificar antes de la publicación.',
    ar: 'المهلة المقروءة في الوصف: «{quote}» — يجب التحقق منها قبل النشر.',
  },

  // --- Garde-fous : notes de relecture ---------------------------------------------------------------
  '(valeur non textuelle)': {
    en: '(non-text value)',
    es: '(valor no textual)',
    ar: '(قيمة غير نصية)',
  },
  '(nom retiré)': { en: '(name removed)', es: '(nombre eliminado)', ar: '(تم حذف الاسم)' },
  '(vide)': { en: '(empty)', es: '(vacío)', ar: '(فارغ)' },
  'forme invalide': { en: 'invalid form', es: 'forma no válida', ar: 'صيغة غير صالحة' },
  'champ absent ou trop long': {
    en: 'field missing or too long',
    es: 'campo ausente o demasiado largo',
    ar: 'الحقل غائب أو طويل جدًا',
  },
  'chemin interdit': { en: 'forbidden path', es: 'ruta prohibida', ar: 'مسار محظور' },
  'chemin invalide': { en: 'invalid path', es: 'ruta no válida', ar: 'مسار غير صالح' },
  'opérateur inconnu': { en: 'unknown operator', es: 'operador desconocido', ar: 'عامل غير معروف' },
  'valeur non admise': { en: 'value not allowed', es: 'valor no admitido', ar: 'قيمة غير مسموح بها' },
  'Étape « {stepKey} » : condition d’une arête retirée ({reason}) ; l’arête devient une arête de repli, à revoir.': {
    en: 'Step “{stepKey}”: a condition on a transition was removed ({reason}); the transition becomes a fallback transition, to be reviewed.',
    es: 'Paso «{stepKey}»: se eliminó la condición de una transición ({reason}); la transición pasa a ser una transición de reserva, por revisar.',
    ar: 'الخطوة «{stepKey}»: تم حذف شرط انتقال ({reason})؛ يصبح الانتقال انتقالًا احتياطيًا، يلزم مراجعته.',
  },
  'Étape « {stepKey} » : seules les {max} premières arêtes sont conservées.': {
    en: 'Step “{stepKey}”: only the first {max} transitions are kept.',
    es: 'Paso «{stepKey}»: solo se conservan las {max} primeras transiciones.',
    ar: 'الخطوة «{stepKey}»: يتم الاحتفاظ بأول {max} انتقالات فقط.',
  },
  'Étape « {stepKey} » : outil « {name} » retiré, il n’est pas dans le catalogue des outils actifs.': {
    en: 'Step “{stepKey}”: tool “{name}” removed, it is not in the catalog of active tools.',
    es: 'Paso «{stepKey}»: herramienta «{name}» eliminada, no está en el catálogo de herramientas activas.',
    ar: 'الخطوة «{stepKey}»: تم حذف الأداة «{name}» لأنها ليست في فهرس الأدوات النشطة.',
  },
  'Le brouillon proposait {count} étapes : seules les {max} premières sont conservées, à relire.': {
    en: 'The draft proposed {count} steps: only the first {max} are kept, to be reviewed.',
    es: 'El borrador proponía {count} pasos: solo se conservan los {max} primeros, por revisar.',
    ar: 'اقترحت المسودة {count} خطوة: يتم الاحتفاظ بأول {max} خطوات فقط، يلزم مراجعتها.',
  },
  '{count} étape(s) mal formée(s) ignorée(s).': {
    en: '{count} malformed step(s) ignored.',
    es: '{count} paso(s) mal formado(s) ignorado(s).',
    ar: 'عدد الخطوات المعطوبة التي تم تجاهلها: {count}.',
  },
  '{count} autre(s) outil(s) retiré(s).': {
    en: '{count} other tool(s) removed.',
    es: '{count} herramienta(s) más eliminada(s).',
    ar: 'عدد الأدوات الأخرى المحذوفة: {count}.',
  },
  '{count} autre(s) condition(s) retirée(s).': {
    en: '{count} other condition(s) removed.',
    es: '{count} condición(es) más eliminada(s).',
    ar: 'عدد الشروط الأخرى المحذوفة: {count}.',
  },
  'Les outils retenus doivent être autorisés pour ce workflow (Administration) avant publication.': {
    en: 'The tools kept must be authorised for this workflow (Administration) before publication.',
    es: 'Las herramientas conservadas deben estar autorizadas para este flujo de trabajo (Administración) antes de la publicación.',
    ar: 'يجب منح الإذن بالأدوات المحتفظ بها لسير العمل هذا (الإدارة) قبل النشر.',
  },
  'Autonomie ramenée à « suggère » : le générateur ne peut ni rendre un agent autonome ni marquer le workflow à faible risque.':
    {
      en: 'Autonomy set back to “suggests”: the generator can neither make an agent autonomous nor mark the workflow as low risk.',
      es: 'Autonomía restablecida a «sugiere»: el generador no puede ni hacer autónomo a un agente ni marcar el flujo de trabajo como de riesgo bajo.',
      ar: 'تمت إعادة الاستقلالية إلى «يقترح»: لا يستطيع المولِّد جعل وكيل مستقلًا ولا تصنيف سير العمل «منخفض المخاطر».',
    },
  'Seuil de confiance des étapes agent relevé au minimum de {min}.': {
    en: 'Confidence threshold of agent steps raised to the minimum of {min}.',
    es: 'Umbral de confianza de los pasos de agente elevado al mínimo de {min}.',
    ar: 'تم رفع عتبة الثقة لخطوات الوكيل إلى الحد الأدنى {min}.',
  },
  '{count} affectation(s) par identifiant retirée(s) : aucun utilisateur, groupe ou rôle n’est choisi par le générateur.': {
    en: '{count} assignment(s) by identifier removed: the generator chooses no user, group or role.',
    es: '{count} asignación(es) por identificador eliminada(s): el generador no elige ningún usuario, grupo ni rol.',
    ar: 'عدد الإسنادات بالمعرّف المحذوفة: {count}. لا يختار المولِّد أي مستخدم أو مجموعة أو دور.',
  },
  'Escalade retirée : elle exige un destinataire désigné, à configurer dans l’éditeur.': {
    en: 'Escalation removed: it requires a designated recipient, to be configured in the editor.',
    es: 'Escalada eliminada: exige un destinatario designado, que se debe configurar en el editor.',
    ar: 'تم حذف التصعيد: فهو يتطلب مستلمًا محدّدًا، يُضبط في المحرّر.',
  },
  '{count} texte(s) retiré(s) du brouillon : ils ressemblaient à une consigne détournée.': {
    en: '{count} text(s) removed from the draft: they looked like a hijacked instruction.',
    es: '{count} texto(s) eliminado(s) del borrador: parecían una instrucción desviada.',
    ar: 'عدد النصوص المحذوفة من المسودة: {count}. بدت كتعليمات مُحرَّفة.',
  },

  // --- Déclencheur suggéré ---------------------------------------------------------------------------
  "La description évoque l'arrivée d'un courrier.": {
    en: 'The description mentions the arrival of a mail.',
    es: 'La descripción menciona la llegada de una correspondencia.',
    ar: 'يشير الوصف إلى وصول مراسلة.',
  },
  "La description évoque le dépôt d'un document.": {
    en: 'The description mentions the deposit of a document.',
    es: 'La descripción menciona el depósito de un documento.',
    ar: 'يشير الوصف إلى إيداع وثيقة.',
  },
  "La description évoque l'approche ou le dépassement d'une échéance.": {
    en: 'The description mentions an approaching or exceeded deadline.',
    es: 'La descripción menciona la proximidad o el vencimiento de un plazo.',
    ar: 'يشير الوصف إلى اقتراب موعد استحقاق أو تجاوزه.',
  },
  "La description évoque le dépassement d'un seuil sur un document.": {
    en: 'The description mentions a threshold being exceeded on a document.',
    es: 'La descripción menciona la superación de un umbral en un documento.',
    ar: 'يشير الوصف إلى تجاوز عتبة في وثيقة.',
  },
  'Le déclencheur indiqué dans la demande a été retenu.': {
    en: 'The trigger specified in the request was kept.',
    es: 'Se ha conservado el desencadenante indicado en la solicitud.',
    ar: 'تم اعتماد المشغّل المحدد في الطلب.',
  },
  'subject.{name} : à choisir': {
    en: 'subject.{name}: to be chosen',
    es: 'subject.{name}: por elegir',
    ar: 'subject.{name}: يلزم اختياره',
  },
  'threshold.metaDataId : à choisir': {
    en: 'threshold.metaDataId: to be chosen',
    es: 'threshold.metaDataId: por elegir',
    ar: 'threshold.metaDataId: يلزم اختياره',
  },
  'threshold.value : à renseigner': {
    en: 'threshold.value: to be filled in',
    es: 'threshold.value: por rellenar',
    ar: 'threshold.value: يلزم ملؤه',
  },
  'Une condition proposée ne respecte pas le catalogue : elle a été ignorée.': {
    en: 'A proposed condition does not comply with the catalog: it was ignored.',
    es: 'Una condición propuesta no respeta el catálogo: se ha ignorado.',
    ar: 'أحد الشروط المقترحة لا يتوافق مع الفهرس: تم تجاهله.',
  },
  '{count} conditions proposées ne respectent pas le catalogue : elles ont été ignorées.': {
    en: '{count} proposed conditions do not comply with the catalog: they were ignored.',
    es: '{count} condiciones propuestas no respetan el catálogo: se han ignorado.',
    ar: 'عدد الشروط المقترحة التي لا تتوافق مع الفهرس: {count}. تم تجاهلها.',
  },
  'Les conditions proposées ne respectent pas le catalogue : elles ont été écartées.': {
    en: 'The proposed conditions do not comply with the catalog: they were discarded.',
    es: 'Las condiciones propuestas no respetan el catálogo: se han descartado.',
    ar: 'الشروط المقترحة لا تتوافق مع الفهرس: تم استبعادها.',
  },

  // --- Explication d'un workflow ----------------------------------------------------------------------
  valeur: { en: 'value', es: 'valor', ar: 'القيمة' },
  'le champ « {label} »': { en: 'the “{label}” field', es: 'el campo «{label}»', ar: 'الحقل «{label}»' },
  oui: { en: 'yes', es: 'sí', ar: 'نعم' },
  non: { en: 'no', es: 'no', ar: 'لا' },
  vaut: { en: 'equals', es: 'es igual a', ar: 'يساوي' },
  'ne vaut pas': { en: 'does not equal', es: 'no es igual a', ar: 'لا يساوي' },
  'est supérieur à': { en: 'is greater than', es: 'es mayor que', ar: 'أكبر من' },
  'est supérieur ou égal à': { en: 'is greater than or equal to', es: 'es mayor o igual que', ar: 'أكبر من أو يساوي' },
  'est inférieur à': { en: 'is less than', es: 'es menor que', ar: 'أقل من' },
  'est inférieur ou égal à': { en: 'is less than or equal to', es: 'es menor o igual que', ar: 'أقل من أو يساوي' },
  'fait partie de': { en: 'is one of', es: 'es uno de', ar: 'هو من بين' },
  'la validation est acceptée': {
    en: 'the validation is accepted',
    es: 'la validación es aceptada',
    ar: 'تم قبول المصادقة',
  },
  'la validation est refusée': {
    en: 'the validation is refused',
    es: 'la validación es rechazada',
    ar: 'تم رفض المصادقة',
  },
  'le choix est {value}': { en: 'the choice is {value}', es: 'la elección es {value}', ar: 'الاختيار هو {value}' },
  "le choix n'est pas {value}": {
    en: 'the choice is not {value}',
    es: 'la elección no es {value}',
    ar: 'الاختيار ليس {value}',
  },
  '{subject} est renseignée': { en: '{subject} is filled in', es: '{subject} está rellenado', ar: '{subject} مُدخَل' },
  '{subject} est renseigné': { en: '{subject} is filled in', es: '{subject} está rellenado', ar: '{subject} مُدخَل' },
  '{subject} répond à une condition': {
    en: '{subject} meets a condition',
    es: '{subject} cumple una condición',
    ar: '{subject} يستوفي شرطًا',
  },
  'sans outil': { en: 'with no tool', es: 'sin herramientas', ar: 'دون أدوات' },
  'avec les outils {tools}': { en: 'with the tools {tools}', es: 'con las herramientas {tools}', ar: 'بالأدوات {tools}' },
  "avec l'outil {tools}": { en: 'with the tool {tools}', es: 'con la herramienta {tools}', ar: 'بالأداة {tools}' },
  'recherche de documents': { en: 'document search', es: 'búsqueda de documentos', ar: 'البحث عن الوثائق' },
  "lecture d'un document": { en: 'reading a document', es: 'lectura de un documento', ar: 'قراءة وثيقة' },
  "lecture d'un courrier": { en: 'reading a mail', es: 'lectura de una correspondencia', ar: 'قراءة مراسلة' },
  "proposition d'imputation": { en: 'assignment proposal', es: 'propuesta de asignación', ar: 'اقتراح إسناد' },
  'proposition de réponse': { en: 'reply proposal', es: 'propuesta de respuesta', ar: 'اقتراح ردّ' },
  '{count} jours ({hours} heures)': {
    fr: { one: '{count} jour ({hours} heures)', other: '{count} jours ({hours} heures)' },
    en: { one: '{count} day ({hours} hours)', other: '{count} days ({hours} hours)' },
    es: { one: '{count} día ({hours} horas)', other: '{count} días ({hours} horas)' },
    ar: {
      zero: '{count} يوم ({hours} ساعة)',
      one: 'يوم واحد ({hours} ساعة)',
      two: 'يومان ({hours} ساعة)',
      few: '{count} أيام ({hours} ساعة)',
      many: '{count} يومًا ({hours} ساعة)',
      other: '{count} يوم ({hours} ساعة)',
    },
  },
  '{count} heures': {
    fr: { one: '{count} heure', other: '{count} heures' },
    en: { one: '{count} hour', other: '{count} hours' },
    es: { one: '{count} hora', other: '{count} horas' },
    ar: {
      zero: '{count} ساعة',
      one: 'ساعة واحدة',
      two: 'ساعتان',
      few: '{count} ساعات',
      many: '{count} ساعة',
      other: '{count} ساعة',
    },
  },
  '{hint} (à désigner)': { en: '{hint} (to be designated)', es: '{hint} (por designar)', ar: '{hint} (يلزم تعيينه)' },
  'un responsable (à désigner)': {
    en: 'a person in charge (to be designated)',
    es: 'un responsable (por designar)',
    ar: 'مسؤول (يلزم تعيينه)',
  },
  'le lanceur du workflow': {
    en: 'the workflow launcher',
    es: 'quien inicia el flujo de trabajo',
    ar: 'مُشغِّل سير العمل',
  },
  "le responsable de l'objet concerné": {
    en: 'the person in charge of the object concerned',
    es: 'el responsable del objeto afectado',
    ar: 'المسؤول عن الكائن المعني',
  },
  'un utilisateur désigné': { en: 'a designated user', es: 'un usuario designado', ar: 'مستخدم معيَّن' },
  'un groupe désigné': { en: 'a designated group', es: 'un grupo designado', ar: 'مجموعة معيَّنة' },
  'un rôle désigné': { en: 'a designated role', es: 'un rol designado', ar: 'دور معيَّن' },
  'un responsable': { en: 'a person in charge', es: 'un responsable', ar: 'مسؤول' },
  "À l'étape {label}, l'agent saisit les informations demandées ({fields}).": {
    en: 'At step {label}, the agent enters the requested information ({fields}).',
    es: 'En el paso {label}, el agente introduce la información solicitada ({fields}).',
    ar: 'في الخطوة {label}، يُدخل الوكيل المعلومات المطلوبة ({fields}).',
  },
  "À l'étape {label}, l'agent saisit les informations demandées.": {
    en: 'At step {label}, the agent enters the requested information.',
    es: 'En el paso {label}, el agente introduce la información solicitada.',
    ar: 'في الخطوة {label}، يُدخل الوكيل المعلومات المطلوبة.',
  },
  "À l'étape {label}, un texte est rédigé par {who} ; toute suggestion reste à relire.": {
    en: 'At step {label}, a text is written by {who}; any suggestion remains to be reviewed.',
    es: 'En el paso {label}, {who} redacta un texto; toda sugerencia queda pendiente de revisión.',
    ar: 'في الخطوة {label}، يحرّر {who} نصًا؛ وتبقى أي اقتراحات بحاجة إلى مراجعة.',
  },
  "À l'étape {label}, un texte est rédigé ; toute suggestion reste à relire.": {
    en: 'At step {label}, a text is written; any suggestion remains to be reviewed.',
    es: 'En el paso {label}, se redacta un texto; toda sugerencia queda pendiente de revisión.',
    ar: 'في الخطوة {label}، يُحرَّر نص؛ وتبقى أي اقتراحات بحاجة إلى مراجعة.',
  },
  "À l'étape {label}, l'agent coche la liste de contrôle ({items}).": {
    en: 'At step {label}, the agent ticks the checklist ({items}).',
    es: 'En el paso {label}, el agente marca la lista de control ({items}).',
    ar: 'في الخطوة {label}، يؤشّر الوكيل على قائمة المراجعة ({items}).',
  },
  "À l'étape {label}, l'agent coche la liste de contrôle.": {
    en: 'At step {label}, the agent ticks the checklist.',
    es: 'En el paso {label}, el agente marca la lista de control.',
    ar: 'في الخطوة {label}، يؤشّر الوكيل على قائمة المراجعة.',
  },
  "À l'étape {label}, {who} désigne la personne qui traitera la suite.": {
    en: 'At step {label}, {who} designates the person who will handle what follows.',
    es: 'En el paso {label}, {who} designa a la persona que se encargará de lo que sigue.',
    ar: 'في الخطوة {label}، يعيّن {who} الشخص الذي سيتولى ما يلي.',
  },
  'Validation {label} par {who} : la demande est acceptée ou refusée.': {
    en: 'Validation {label} by {who}: the request is accepted or refused.',
    es: 'Validación {label} por {who}: la solicitud es aceptada o rechazada.',
    ar: 'المصادقة {label} من {who}: يتم قبول الطلب أو رفضه.',
  },
  'Validation {label} : la demande est acceptée ou refusée.': {
    en: 'Validation {label}: the request is accepted or refused.',
    es: 'Validación {label}: la solicitud es aceptada o rechazada.',
    ar: 'المصادقة {label}: يتم قبول الطلب أو رفضه.',
  },
  "Décision automatique {label} : le chemin est choisi d'après les données du dossier.": {
    en: 'Automatic decision {label}: the path is chosen from the file data.',
    es: 'Decisión automática {label}: la ruta se elige según los datos del expediente.',
    ar: 'القرار التلقائي {label}: يُختار المسار بحسب بيانات الملف.',
  },
  'Décision manuelle {label} : {who} choisit le chemin à suivre.': {
    en: 'Manual decision {label}: {who} chooses the path to follow.',
    es: 'Decisión manual {label}: {who} elige la ruta a seguir.',
    ar: 'القرار اليدوي {label}: يختار {who} المسار الواجب اتباعه.',
  },
  'Décision manuelle {label} : un responsable choisit le chemin à suivre.': {
    en: 'Manual decision {label}: a person in charge chooses the path to follow.',
    es: 'Decisión manual {label}: un responsable elige la ruta a seguir.',
    ar: 'القرار اليدوي {label}: يختار مسؤول المسار الواجب اتباعه.',
  },
  "À l'étape {label}, l'agent IA a pour objectif : {objective}, {tools}": {
    en: 'At step {label}, the AI agent’s objective is: {objective}, {tools}',
    es: 'En el paso {label}, el agente de IA tiene como objetivo: {objective}, {tools}',
    ar: 'في الخطوة {label}، هدف وكيل الذكاء الاصطناعي هو: {objective}، {tools}',
  },
  'non précisé': { en: 'not specified', es: 'no especificado', ar: 'غير محدد' },
  "{lead} ; il prépare l'action, mais un humain la valide avant son application.": {
    en: '{lead}; it prepares the action, but a human validates it before it is applied.',
    es: '{lead}; prepara la acción, pero una persona la valida antes de aplicarla.',
    ar: '{lead}؛ يُعدّ الإجراء، لكن يصادق عليه إنسان قبل تطبيقه.',
  },
  '{lead} ; il agit seul (niveau autonome, réservé aux workflows à faible risque).': {
    en: '{lead}; it acts alone (autonomous level, reserved for low-risk workflows).',
    es: '{lead}; actúa por sí solo (nivel autónomo, reservado a los flujos de trabajo de riesgo bajo).',
    ar: '{lead}؛ يتصرف بمفرده (المستوى المستقل، المخصّص لسير العمل منخفض المخاطر).',
  },
  '{lead} ; il ne fait que SUGGÉRER, un humain valide.': {
    en: '{lead}; it only SUGGESTS, a human validates.',
    es: '{lead}; solo SUGIERE, una persona valida.',
    ar: '{lead}؛ يقتصر على الاقتراح فقط، ويصادق إنسان.',
  },
  "À l'étape {label}, une tâche est réalisée.": {
    en: 'At step {label}, a task is carried out.',
    es: 'En el paso {label}, se realiza una tarea.',
    ar: 'في الخطوة {label}، تُنجَز مهمة.',
  },
  'Délai prévu : {delay}.': { en: 'Planned time limit: {delay}.', es: 'Plazo previsto: {delay}.', ar: 'المهلة المقررة: {delay}.' },
  'Un rappel est envoyé après {delay}.': {
    en: 'A reminder is sent after {delay}.',
    es: 'Se envía un recordatorio transcurrido {delay}.',
    ar: 'يُرسَل تذكير بعد {delay}.',
  },
  'En cas de dépassement, la tâche est escaladée vers un autre responsable avec un nouveau délai de {delay}.': {
    en: 'If the time limit is exceeded, the task is escalated to another person in charge with a new time limit of {delay}.',
    es: 'Si se supera el plazo, la tarea se escala a otro responsable con un nuevo plazo de {delay}.',
    ar: 'عند تجاوز المهلة، تُصعَّد المهمة إلى مسؤول آخر بمهلة جديدة مدتها {delay}.',
  },
  'En cas de dépassement, la tâche est escaladée vers un autre responsable.': {
    en: 'If the time limit is exceeded, the task is escalated to another person in charge.',
    es: 'Si se supera el plazo, la tarea se escala a otro responsable.',
    ar: 'عند تجاوز المهلة، تُصعَّد المهمة إلى مسؤول آخر.',
  },
  'Le workflow se termine ici.': {
    en: 'The workflow ends here.',
    es: 'El flujo de trabajo termina aquí.',
    ar: 'ينتهي سير العمل هنا.',
  },
  'retour à {name} (boucle de correction)': {
    en: 'back to {name} (correction loop)',
    es: 'vuelta a {name} (bucle de corrección)',
    ar: 'العودة إلى {name} (حلقة تصحيح)',
  },
  'on passe à {name}': { en: 'we move on to {name}', es: 'se pasa a {name}', ar: 'ننتقل إلى {name}' },
  'Si {condition}, {target}.': { en: 'If {condition}, {target}.', es: 'Si {condition}, {target}.', ar: 'إذا {condition}، {target}.' },
  'Ensuite, retour à {name} (boucle de correction).': {
    en: 'Then, back to {name} (correction loop).',
    es: 'A continuación, vuelta a {name} (bucle de corrección).',
    ar: 'بعد ذلك، العودة إلى {name} (حلقة تصحيح).',
  },
  'Ensuite : {name}.': { en: 'Then: {name}.', es: 'A continuación: {name}.', ar: 'بعد ذلك: {name}.' },
  'Sinon, {target}.': { en: 'Otherwise, {target}.', es: 'De lo contrario, {target}.', ar: 'وإلا، {target}.' },
  'Choix {label} : {target}.': { en: 'Choice {label}: {target}.', es: 'Opción {label}: {target}.', ar: 'الخيار {label}: {target}.' },
  'Autre cas : {target}.': { en: 'Other case: {target}.', es: 'Otro caso: {target}.', ar: 'حالة أخرى: {target}.' },
  'Choix possibles : {labels}.': {
    en: 'Possible choices: {labels}.',
    es: 'Opciones posibles: {labels}.',
    ar: 'الخيارات الممكنة: {labels}.',
  },
  'Sans titre': { en: 'Untitled', es: 'Sin título', ar: 'بلا عنوان' },
  'Workflow {title} (version {version}). Ce workflow ne contient aucune étape.': {
    en: 'Workflow {title} (version {version}). This workflow contains no steps.',
    es: 'Flujo de trabajo {title} (versión {version}). Este flujo de trabajo no contiene ningún paso.',
    ar: 'سير العمل {title} (الإصدار {version}). لا يحتوي سير العمل هذا على أي خطوة.',
  },
  'Ce workflow démarre par {first}, puis {next}.': {
    en: 'This workflow starts with {first}, then {next}.',
    es: 'Este flujo de trabajo comienza con {first} y después {next}.',
    ar: 'يبدأ سير العمل هذا بـ{first}، ثم {next}.',
  },
  'Ce workflow démarre par {first}, puis se poursuit selon les cas.': {
    en: 'This workflow starts with {first}, then continues depending on the case.',
    es: 'Este flujo de trabajo comienza con {first} y continúa según los casos.',
    ar: 'يبدأ سير العمل هذا بـ{first}، ثم يستمر بحسب الحالات.',
  },
  'Ce workflow démarre par {first} et se termine aussitôt.': {
    en: 'This workflow starts with {first} and ends immediately.',
    es: 'Este flujo de trabajo comienza con {first} y termina de inmediato.',
    ar: 'يبدأ سير العمل هذا بـ{first} وينتهي فورًا.',
  },
  'Il comporte {count} étapes': {
    fr: { one: 'Il comporte {count} étape', other: 'Il comporte {count} étapes' },
    en: { one: 'It has {count} step', other: 'It has {count} steps' },
    es: { one: 'Tiene {count} paso', other: 'Tiene {count} pasos' },
    ar: {
      zero: 'لا يحتوي على أي خطوة',
      one: 'يحتوي على خطوة واحدة',
      two: 'يحتوي على خطوتين',
      few: 'يحتوي على {count} خطوات',
      many: 'يحتوي على {count} خطوة',
      other: 'يحتوي على {count} خطوة',
    },
  },
  'dont {count} confiées à un agent IA': {
    fr: { one: 'dont {count} confiée à un agent IA', other: 'dont {count} confiées à un agent IA' },
    en: { one: 'of which {count} is handled by an AI agent', other: 'of which {count} are handled by an AI agent' },
    es: {
      one: 'de los cuales {count} está a cargo de un agente de IA',
      other: 'de los cuales {count} están a cargo de un agente de IA',
    },
    ar: {
      zero: 'ولا خطوة منها يتولاها وكيل ذكاء اصطناعي',
      one: 'منها خطوة واحدة يتولاها وكيل ذكاء اصطناعي',
      two: 'منها خطوتان يتولاهما وكيل ذكاء اصطناعي',
      few: 'منها {count} خطوات يتولاها وكيل ذكاء اصطناعي',
      many: 'منها {count} خطوة يتولاها وكيل ذكاء اصطناعي',
      other: 'منها {count} خطوة يتولاها وكيل ذكاء اصطناعي',
    },
  },
  '{count} points de branchement': {
    fr: { one: '{count} point de branchement', other: '{count} points de branchement' },
    en: { one: '{count} branching point', other: '{count} branching points' },
    es: { one: '{count} punto de bifurcación', other: '{count} puntos de bifurcación' },
    ar: {
      zero: 'لا نقاط تفرّع',
      one: 'نقطة تفرّع واحدة',
      two: 'نقطتا تفرّع',
      few: '{count} نقاط تفرّع',
      many: '{count} نقطة تفرّع',
      other: '{count} نقطة تفرّع',
    },
  },
  'une boucle de correction': { en: 'a correction loop', es: 'un bucle de corrección', ar: 'حلقة تصحيح' },
  '{base} ({details}).': { en: '{base} ({details}).', es: '{base} ({details}).', ar: '{base} ({details}).' },
  '{base}.': { en: '{base}.', es: '{base}.', ar: '{base}.' },
  'Workflow {title} (version {version}).': {
    en: 'Workflow {title} (version {version}).',
    es: 'Flujo de trabajo {title} (versión {version}).',
    ar: 'سير العمل {title} (الإصدار {version}).',
  },
  '{index}. {name} : {text}': { en: '{index}. {name}: {text}', es: '{index}. {name}: {text}', ar: '{index}. {name}: {text}' },
  'affectation de {step} ({hint})': {
    en: 'assignment of {step} ({hint})',
    es: 'asignación de {step} ({hint})',
    ar: 'إسناد {step} ({hint})',
  },
  'affectation de {step}': { en: 'assignment of {step}', es: 'asignación de {step}', ar: 'إسناد {step}' },
  'Attention : {count} éléments restent à compléter avant la publication : {what}.': {
    fr: {
      one: 'Attention : {count} élément reste à compléter avant la publication : {what}.',
      other: 'Attention : {count} éléments restent à compléter avant la publication : {what}.',
    },
    en: {
      one: 'Warning: {count} item remains to be completed before publication: {what}.',
      other: 'Warning: {count} items remain to be completed before publication: {what}.',
    },
    es: {
      one: 'Atención: queda {count} elemento por completar antes de la publicación: {what}.',
      other: 'Atención: quedan {count} elementos por completar antes de la publicación: {what}.',
    },
    ar: {
      zero: 'تنبيه: لا عناصر متبقية للإكمال قبل النشر: {what}.',
      one: 'تنبيه: يتبقى عنصر واحد للإكمال قبل النشر: {what}.',
      two: 'تنبيه: يتبقى عنصران للإكمال قبل النشر: {what}.',
      few: 'تنبيه: تتبقى {count} عناصر للإكمال قبل النشر: {what}.',
      many: 'تنبيه: يتبقى {count} عنصرًا للإكمال قبل النشر: {what}.',
      other: 'تنبيه: يتبقى {count} عنصر للإكمال قبل النشر: {what}.',
    },
  },
  'Bénéficiaire introuvable à l’étape « {step} » : désignez une personne, un groupe ou un rôle existant.': {
    en: 'Assignee not found at step “{step}”: choose an existing person, group or role.',
    es: 'Destinatario no encontrado en el paso «{step}»: designe una persona, un grupo o un rol existente.',
    ar: 'المستفيد غير موجود في الخطوة «{step}»: حدّد شخصًا أو مجموعة أو دورًا موجودًا.',
  },
  "Type d'imputation par défaut introuvable : aucune imputation n'a été appliquée.": {
    en: 'Default assignment type not found: no assignment was applied.',
    es: 'Tipo de imputación predeterminado no encontrado: no se aplicó ninguna imputación.',
    ar: 'نوع الإحالة الافتراضي غير موجود: لم تُطبَّق أي إحالة.',
  },
} satisfies Messages;

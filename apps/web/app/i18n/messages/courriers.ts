import type { Messages } from '../types';

/** Traductions de la zone « courriers » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  'Racine': { en: 'Root', es: 'Raíz', ar: 'الجذر' },
  'Tableau de bord courrier': {
    en: 'Mail dashboard',
    es: 'Panel de correspondencia',
    ar: 'لوحة متابعة المراسلات',
  },
  'Tableau de bord enregistré': {
    en: 'Dashboard saved',
    es: 'Panel guardado',
    ar: 'تم حفظ لوحة المتابعة',
  },
  'Enregistrement impossible.': {
    en: 'Unable to save.',
    es: 'No se pudo guardar.',
    ar: 'تعذّر الحفظ.',
  },
  'Agencement par défaut rétabli': {
    en: 'Default layout restored',
    es: 'Diseño predeterminado restablecido',
    ar: 'تمت استعادة التخطيط الافتراضي',
  },
  'Rétablir l’agencement par défaut ?': {
    en: 'Restore the default layout?',
    es: '¿Restablecer el diseño predeterminado?',
    ar: 'هل تريد استعادة التخطيط الافتراضي؟',
  },
  'Les changements non enregistrés et l’agencement enregistré seront remplacés par l’agencement par défaut.': {
    en: 'Unsaved changes and the saved layout will be replaced by the default layout.',
    es: 'Los cambios no guardados y el diseño guardado se sustituirán por el diseño predeterminado.',
    ar: 'سيتم استبدال التغييرات غير المحفوظة والتخطيط المحفوظ بالتخطيط الافتراضي.',
  },
  'Réinitialiser': {
    en: 'Reset',
    es: 'Restablecer',
    ar: 'إعادة التعيين',
  },
  'Ajouter un widget': {
    en: 'Add a widget',
    es: 'Añadir un widget',
    ar: 'إضافة أداة',
  },
  'Rétablir l\'agencement livré et suivre ses évolutions futures': {
    en: 'Restore the delivered layout and follow its future updates',
    es: 'Restablecer el diseño original y seguir sus futuras actualizaciones',
    ar: 'استعادة التخطيط الأصلي ومتابعة تحديثاته المستقبلية',
  },
  'Annuler': {
    en: 'Cancel',
    es: 'Cancelar',
    ar: 'إلغاء',
  },
  'Enregistrer': {
    en: 'Save',
    es: 'Guardar',
    ar: 'حفظ',
  },
  'Personnaliser': {
    en: 'Customize',
    es: 'Personalizar',
    ar: 'تخصيص',
  },
  'Aucun périmètre de suivi ne vous est accordé': {
    en: 'No monitoring scope has been granted to you',
    es: 'No se le ha concedido ningún ámbito de seguimiento',
    ar: 'لم يتم منحك أي نطاق للمتابعة',
  },
  'Le tableau de bord reste vide tant qu\'une permission de suivi (permanent ou sur vos imputations) n\'a pas été attribuée à votre rôle.': {
    en: 'The dashboard stays empty until a monitoring permission (permanent or on your assignments) has been granted to your role.',
    es: 'El panel permanece vacío hasta que se asigne a su rol un permiso de seguimiento (permanente o sobre sus asignaciones).',
    ar: 'تبقى لوحة المتابعة فارغة إلى أن يُمنح دورك إذن متابعة (دائم أو على الإسنادات الخاصة بك).',
  },
  'Bienvenue sur Docu-Courriers': {
    en: 'Welcome to Docu-Courriers',
    es: 'Bienvenido a Docu-Courriers',
    ar: 'مرحبًا بك في Docu-Courriers',
  },
  'Enregistrer un courrier': {
    en: 'Register a mail item',
    es: 'Registrar una correspondencia',
    ar: 'تسجيل مراسلة',
  },
  'Courriers arrivés': {
    en: 'Incoming mail',
    es: 'Correspondencia recibida',
    ar: 'المراسلات الواردة',
  },
  'Rechercher un courrier': {
    en: 'Search for a mail item',
    es: 'Buscar una correspondencia',
    ar: 'البحث عن مراسلة',
  },
  'Glissez l\'en-tête d\'un widget pour le déplacer, son coin inférieur droit pour le redimensionner.': {
    en: 'Drag a widget\'s header to move it, or its bottom corner to resize it.',
    es: 'Arrastre el encabezado de un widget para moverlo o su esquina inferior para cambiar su tamaño.',
    ar: 'اسحب رأس الأداة لنقلها، أو زاويتها السفلية لتغيير حجمها.',
  },
  'Le tableau de bord n’a pas pu être chargé': {
    en: 'The dashboard could not be loaded',
    es: 'No se pudo cargar el panel',
    ar: 'تعذّر تحميل لوحة المتابعة',
  },
  'Les alertes n’ont pas pu être chargées': {
    en: 'The alerts could not be loaded',
    es: 'No se pudieron cargar las alertas',
    ar: 'تعذّر تحميل التنبيهات',
  },
  'Aucune alerte : pas de retard, pas de courrier sans imputation.': {
    en: 'No alerts: nothing overdue, no mail without an assignment.',
    es: 'Sin alertas: ningún retraso ni correspondencia sin asignación.',
    ar: 'لا توجد تنبيهات: لا تأخير ولا مراسلات دون إسناد.',
  },
  'Courriers en retard': {
    en: 'Overdue mail',
    es: 'Correspondencia con retraso',
    ar: 'مراسلات متأخرة',
  },
  'Échéance dépassée — au-delà de 3 jours, plus aucune relance n\'est envoyée.': {
    en: 'Due date passed — after 3 days, no more reminders are sent.',
    es: 'Vencimiento superado: pasados 3 días, ya no se envían recordatorios.',
    ar: 'تم تجاوز الموعد النهائي — بعد 3 أيام لا يُرسل أي تذكير آخر.',
  },
  'Imputations en retard': {
    en: 'Overdue assignments',
    es: 'Asignaciones con retraso',
    ar: 'إسنادات متأخرة',
  },
  'Échues : les rappels automatiques se sont tus.': {
    en: 'Past due: automatic reminders have stopped.',
    es: 'Vencidas: los recordatorios automáticos han cesado.',
    ar: 'انتهى أجلها: توقفت التذكيرات التلقائية.',
  },
  'Courriers sans imputation': {
    en: 'Mail without an assignment',
    es: 'Correspondencia sin asignación',
    ar: 'مراسلات دون إسناد',
  },
  'En cours et affectés à personne.': {
    en: 'In progress and assigned to no one.',
    es: 'En curso y sin asignar a nadie.',
    ar: 'قيد المعالجة وغير مسندة إلى أحد.',
  },
  'À contrôler': {
    en: 'To check',
    es: 'Por revisar',
    ar: 'للمراجعة',
  },
  'Parapheur': {
    en: 'Signing folder',
    es: 'Carpeta de firma',
    ar: 'دفتر التوقيع',
  },
  'Validation Direction': {
    en: 'Management validation',
    es: 'Validación de la Dirección',
    ar: 'مصادقة المديرية',
  },
  'Décharges en attente': {
    en: 'Pending discharges',
    es: 'Descargos pendientes',
    ar: 'إبراءات ذمة قيد الانتظار',
  },
  'En cours': {
    en: 'In progress',
    es: 'En curso',
    ar: 'قيد التنفيذ',
  },
  'Mon périmètre': {
    en: 'My scope',
    es: 'Mi ámbito',
    ar: 'نطاقي',
  },
  'Tous services': {
    en: 'All departments',
    es: 'Todos los servicios',
    ar: 'جميع المصالح',
  },
  'plus ancien : {n} j': {
    en: 'oldest: {n} d',
    es: 'más antiguo: {n} d',
    ar: 'الأقدم: {n} يوم',
  },
  'Périmètre : tous les courriers': {
    en: 'Scope: all mail',
    es: 'Ámbito: toda la correspondencia',
    ar: 'النطاق: جميع المراسلات',
  },
  'Périmètre : les courriers où vous êtes imputé': {
    en: 'Scope: mail assigned to you',
    es: 'Ámbito: la correspondencia que se le ha asignado',
    ar: 'النطاق: المراسلات المسندة إليك',
  },
  'Aucun périmètre de suivi accordé': {
    en: 'No monitoring scope granted',
    es: 'Ningún ámbito de seguimiento concedido',
    ar: 'لم يُمنح أي نطاق للمتابعة',
  },
  'Le périmètre découle de vos permissions de suivi ; il n\'est pas modifiable ici.': {
    en: 'The scope comes from your monitoring permissions; it cannot be changed here.',
    es: 'El ámbito se deriva de sus permisos de seguimiento; no se puede modificar aquí.',
    ar: 'ينتج النطاق عن أذونات المتابعة الخاصة بك؛ ولا يمكن تعديله هنا.',
  },
  'Enregistrés': {
    en: 'Registered',
    es: 'Registrados',
    ar: 'المسجّلة',
  },
  'Archivés': {
    en: 'Archived',
    es: 'Archivados',
    ar: 'المؤرشفة',
  },
  'Sur la période sélectionnée': {
    en: 'Over the selected period',
    es: 'En el período seleccionado',
    ar: 'خلال الفترة المحددة',
  },
  'Stock total — indépendant de la période': {
    en: 'Total stock — independent of the period',
    es: 'Existencias totales: independientes del período',
    ar: 'المخزون الكلي — مستقل عن الفترة',
  },
  'Délai de traitement': {
    en: 'Processing time',
    es: 'Plazo de tratamiento',
    ar: 'مدة المعالجة',
  },
  'j (médiane)': {
    en: 'd (median)',
    es: 'd (mediana)',
    ar: 'يوم (الوسيط)',
  },
  'Aucun courrier archivé sur la période': {
    en: 'No mail archived over the period',
    es: 'Ninguna correspondencia archivada en el período',
    ar: 'لا توجد مراسلات مؤرشفة خلال الفترة',
  },
  'Détail par type de courrier': {
    en: 'Breakdown by mail type',
    es: 'Detalle por tipo de correspondencia',
    ar: 'التفصيل حسب نوع المراسلة',
  },
  'Arrivées et Départs suivent des cycles distincts — les totaux agrégés peuvent se recouper.': {
    en: 'Incoming and Outgoing mail follow distinct cycles — aggregated totals may overlap.',
    es: 'La correspondencia entrante y saliente siguen ciclos distintos: los totales agregados pueden solaparse.',
    ar: 'تتبع المراسلات الواردة والصادرة دورات مختلفة — وقد تتداخل المجاميع المجمّعة.',
  },
  'Aucun courrier sur la période.': {
    en: 'No mail over the period.',
    es: 'Ninguna correspondencia en el período.',
    ar: 'لا توجد مراسلات خلال الفترة.',
  },
  'Type': {
    en: 'Type',
    es: 'Tipo',
    ar: 'النوع',
  },
  'Type {n}': {
    en: 'Type {n}',
    es: 'Tipo {n}',
    ar: 'النوع {n}',
  },
  'Arrivée': {
    en: 'Incoming',
    es: 'Entrada',
    ar: 'وارد',
  },
  'Départ': {
    en: 'Outgoing',
    es: 'Salida',
    ar: 'صادر',
  },
  'Interne': {
    en: 'Internal',
    es: 'Interno',
    ar: 'داخلي',
  },
  '« Enregistrés » et « Archivés » portent sur la période ; « En cours » est un stock.': {
    en: '“Registered” and “Archived” cover the period; “In progress” is a stock.',
    es: '«Registrados» y «Archivados» se refieren al período; «En curso» es un stock.',
    ar: '«المسجّلة» و«المؤرشفة» تخص الفترة؛ أما «قيد التنفيذ» فهي مخزون.',
  },
  'Jour': {
    en: 'Day',
    es: 'Día',
    ar: 'يوم',
  },
  'Semaine': {
    en: 'Week',
    es: 'Semana',
    ar: 'أسبوع',
  },
  'Mois': {
    en: 'Month',
    es: 'Mes',
    ar: 'شهر',
  },
  'Pas de temps': {
    en: 'Time step',
    es: 'Intervalo de tiempo',
    ar: 'الفاصل الزمني',
  },
  'Dimension de répartition': {
    en: 'Breakdown dimension',
    es: 'Criterio de distribución',
    ar: 'معيار التوزيع',
  },
  'Sélectionner tous les courriers de la page': {
    en: 'Select all mail on this page',
    es: 'Seleccionar toda la correspondencia de la página',
    ar: 'تحديد جميع المراسلات في هذه الصفحة',
  },
  'Sélectionner le courrier {ref}': {
    en: 'Select mail item {ref}',
    es: 'Seleccionar la correspondencia {ref}',
    ar: 'تحديد المراسلة {ref}',
  },
  'Entrées et sorties': {
    en: 'Inflow and outflow',
    es: 'Entradas y salidas',
    ar: 'الوارد والمنجَز',
  },
  'Courriers enregistrés et courriers archivés sur la période': {
    en: 'Mail registered and mail archived over the period',
    es: 'Correspondencia registrada y archivada en el período',
    ar: 'المراسلات المسجّلة والمؤرشفة خلال الفترة',
  },
  'Encours cumulé': {
    en: 'Cumulative backlog',
    es: 'Pendientes acumulados',
    ar: 'المراسلات المتراكمة قيد المعالجة',
  },
  'Départ de période : {n}': {
    en: 'Start of period: {n}',
    es: 'Inicio del período: {n}',
    ar: 'بداية الفترة: {n}',
  },
  '{n} sur la période': {
    en: '{n} over the period',
    es: '{n} en el período',
    ar: '{n} خلال الفترة',
  },
  'Entrées': {
    en: 'Inflow',
    es: 'Entradas',
    ar: 'الوارد',
  },
  'Sorties': {
    en: 'Outflow',
    es: 'Salidas',
    ar: 'المنجَز',
  },
  'Encours': {
    en: 'Backlog',
    es: 'Pendientes',
    ar: 'قيد المعالجة',
  },
  'Courriers': {
    en: 'Mail',
    es: 'Correspondencia',
    ar: 'المراسلات',
  },
  'Répartition': {
    en: 'Breakdown',
    es: 'Distribución',
    ar: 'التوزيع',
  },
  '{n} courriers sur la période': {
    en: { one: '{n} mail item over the period', other: '{n} mail items over the period' },
    es: { one: '{n} correspondencia en el período', other: '{n} correspondencias en el período' },
    ar: { zero: 'لا توجد مراسلات خلال الفترة', one: 'مراسلة واحدة خلال الفترة', two: 'مراسلتان خلال الفترة', few: '{n} مراسلات خلال الفترة', many: '{n} مراسلة خلال الفترة', other: '{n} مراسلة خلال الفترة' },
  },
  '8 premières valeurs + « Autres »': {
    en: 'first 8 values + “Others”',
    es: '8 primeros valores + «Otros»',
    ar: 'أول 8 قيم + «أخرى»',
  },
  'Détail': {
    en: 'Details',
    es: 'Detalle',
    ar: 'التفاصيل',
  },
  'La tranche « non renseignée » est toujours affichée en dernier, jamais fondue dans « Autres ».': {
    en: 'The “not specified” slice is always shown last, never merged into “Others”.',
    es: 'El segmento «sin especificar» se muestra siempre al final, nunca incluido en «Otros».',
    ar: 'تُعرض شريحة «غير محدد» دائمًا في النهاية، ولا تُدمج أبدًا في «أخرى».',
  },
  'Type de courrier': {
    en: 'Mail type',
    es: 'Tipo de correspondencia',
    ar: 'نوع المراسلة',
  },
  'Statut': {
    en: 'Status',
    es: 'Estado',
    ar: 'الحالة',
  },
  'Correspondant': {
    en: 'Correspondent',
    es: 'Corresponsal',
    ar: 'المراسِل',
  },
  'Type d\'entité externe': {
    en: 'External entity type',
    es: 'Tipo de entidad externa',
    ar: 'نوع الجهة الخارجية',
  },
  'Service (Arrivées)': {
    en: 'Department (Incoming)',
    es: 'Servicio (Entradas)',
    ar: 'المصلحة (الواردة)',
  },
  'Nature': {
    en: 'Nature',
    es: 'Naturaleza',
    ar: 'الطبيعة',
  },
  'Objet': {
    en: 'Subject',
    es: 'Asunto',
    ar: 'الموضوع',
  },
  'Confidentialité': {
    en: 'Confidentiality',
    es: 'Confidencialidad',
    ar: 'السرية',
  },
  'Type de départ': {
    en: 'Outgoing type',
    es: 'Tipo de salida',
    ar: 'نوع الصادر',
  },
  'Autres': {
    en: 'Others',
    es: 'Otros',
    ar: 'أخرى',
  },
  '— Non rattaché —': {
    en: '— Not attached —',
    es: '— Sin vincular —',
    ar: '— غير مرتبط —',
  },
  '— Sans correspondant —': {
    en: '— No correspondent —',
    es: '— Sin corresponsal —',
    ar: '— بلا مراسِل —',
  },
  '— Non renseigné —': {
    en: '— Not specified —',
    es: '— Sin especificar —',
    ar: '— غير محدد —',
  },
  'Rédaction': {
    en: 'Drafting',
    es: 'Redacción',
    ar: 'قيد التحرير',
  },
  'Rédigé': {
    en: 'Drafted',
    es: 'Redactado',
    ar: 'تمت صياغته',
  },
  'Déchargé': {
    en: 'Receipted',
    es: 'Con acuse de recibo',
    ar: 'تم تسجيل وصل الاستلام',
  },
  'Traité': {
    en: 'Processed',
    es: 'Tratado',
    ar: 'تمت معالجته',
  },
  'Supprimé': {
    en: 'Deleted',
    es: 'Eliminado',
    ar: 'محذوف',
  },
  'Échéances des courriers en cours': {
    en: 'Due dates of mail in progress',
    es: 'Vencimientos de la correspondencia en curso',
    ar: 'مواعيد استحقاق المراسلات قيد المعالجة',
  },
  'Les relances automatiques ne se déclenchent que dans 7 jours, dans 3 jours, dans 1 jour et le jour même : tout le reste est muet.': {
    en: 'Automatic reminders are only triggered 7 days, 3 days and 1 day before the due date, and on the day itself: everything else is silent.',
    es: 'Los recordatorios automáticos solo se envían 7 días, 3 días y 1 día antes del vencimiento y el mismo día: todo lo demás queda en silencio.',
    ar: 'لا تُرسل التذكيرات التلقائية إلا قبل 7 أيام وقبل 3 أيام وقبل يوم واحد من الموعد النهائي وفي يوم الاستحقاق نفسه: وما عدا ذلك فلا تذكير.',
  },
  'Aucun courrier en cours avec une échéance.': {
    en: 'No mail in progress with a due date.',
    es: 'Ninguna correspondencia en curso con vencimiento.',
    ar: 'لا توجد مراسلات قيد المعالجة لها موعد نهائي.',
  },
  'En retard': {
    en: 'Overdue',
    es: 'Con retraso',
    ar: 'متأخرة',
  },
  'Échéance aujourd\'hui': {
    en: 'Due today',
    es: 'Vence hoy',
    ar: 'الاستحقاق اليوم',
  },
  'Sous 3 jours': {
    en: 'Within 3 days',
    es: 'En menos de 3 días',
    ar: 'خلال 3 أيام',
  },
  'Sous 7 jours': {
    en: 'Within 7 days',
    es: 'En menos de 7 días',
    ar: 'خلال 7 أيام',
  },
  'Au-delà de 7 jours': {
    en: 'More than 7 days away',
    es: 'Dentro de más de 7 días',
    ar: 'بعد أكثر من 7 أيام',
  },
  'Ancienneté des courriers en attente': {
    en: 'Age of pending mail',
    es: 'Antigüedad de la correspondencia pendiente',
    ar: 'أقدمية المراسلات المنتظرة',
  },
  'Indépendante de l\'échéance — seul filet pour les courriers qui n\'en ont pas.': {
    en: 'Independent of the due date — the only safety net for mail that has none.',
    es: 'Independiente del vencimiento: la única red de seguridad para la correspondencia que no lo tiene.',
    ar: 'مستقلة عن الموعد النهائي — وهي شبكة الأمان الوحيدة للمراسلات التي لا موعد لها.',
  },
  'Aucun courrier en cours.': {
    en: 'No mail in progress.',
    es: 'Ninguna correspondencia en curso.',
    ar: 'لا توجد مراسلات قيد المعالجة.',
  },
  'Moins de 7 jours': {
    en: 'Less than 7 days',
    es: 'Menos de 7 días',
    ar: 'أقل من 7 أيام',
  },
  'De 7 à 15 jours': {
    en: '7 to 15 days',
    es: 'De 7 a 15 días',
    ar: 'من 7 إلى 15 يومًا',
  },
  'De 16 à 30 jours': {
    en: '16 to 30 days',
    es: 'De 16 a 30 días',
    ar: 'من 16 إلى 30 يومًا',
  },
  'Plus de 30 jours': {
    en: 'More than 30 days',
    es: 'Más de 30 días',
    ar: 'أكثر من 30 يومًا',
  },
  '{n} courriers en cours sans date butoir': {
    en: { one: '{n} mail item in progress with no deadline', other: '{n} mail items in progress with no deadline' },
    es: { one: '{n} correspondencia en curso sin fecha límite', other: '{n} correspondencias en curso sin fecha límite' },
    ar: { zero: 'لا توجد مراسلات قيد المعالجة دون موعد نهائي', one: 'مراسلة واحدة قيد المعالجة دون موعد نهائي', two: 'مراسلتان قيد المعالجة دون موعد نهائي', few: '{n} مراسلات قيد المعالجة دون موعد نهائي', many: '{n} مراسلة قيد المعالجة دون موعد نهائي', other: '{n} مراسلة قيد المعالجة دون موعد نهائي' },
  },
  'Sans échéance, ils ne sont jamais « en retard » : aucune relance ne les signalera, et ils n\'apparaissent pas dans les paliers ci-dessus. Seule leur ancienneté les rattrape.': {
    en: 'With no due date, they are never “overdue”: no reminder will flag them, and they do not appear in the tiers above. Only their age catches them.',
    es: 'Sin vencimiento, nunca están «con retraso»: ningún recordatorio los señalará y no aparecen en los tramos anteriores. Solo su antigüedad los detecta.',
    ar: 'بلا موعد نهائي لا تكون «متأخرة» أبدًا: فلن ينبّه إليها أي تذكير، ولا تظهر في الفئات أعلاه. ولا يكشفها إلا عمرها.',
  },
  'Retards les plus anciens': {
    en: 'Oldest overdue items',
    es: 'Retrasos más antiguos',
    ar: 'أقدم حالات التأخر',
  },
  'Cliquez un titre pour ouvrir le courrier.': {
    en: 'Click a title to open the mail item.',
    es: 'Haga clic en un título para abrir la correspondencia.',
    ar: 'انقر على عنوان لفتح المراسلة.',
  },
  'Aucun courrier en retard.': {
    en: 'No overdue mail.',
    es: 'Ninguna correspondencia con retraso.',
    ar: 'لا توجد مراسلات متأخرة.',
  },
  'Courrier': {
    en: 'Mail',
    es: 'Correspondencia',
    ar: 'المراسلة',
  },
  'Référence': {
    en: 'Reference',
    es: 'Referencia',
    ar: 'المرجع',
  },
  'Retard': {
    en: 'Delay',
    es: 'Retraso',
    ar: 'التأخر',
  },
  'retard {n} j': {
    en: 'late by {n} d',
    es: 'retraso de {n} d',
    ar: 'متأخر {n} يوم',
  },
  'Délais de traitement': {
    en: 'Processing times',
    es: 'Plazos de tratamiento',
    ar: 'آجال المعالجة',
  },
  'Délai habituel (médiane), puis délai dans lequel 9 courriers sur 10 sont traités — la moyenne serait trompeuse sur ces volumes.': {
    en: 'Typical time (median), then the time within which 9 out of 10 mail items are processed — an average would be misleading at these volumes.',
    es: 'Plazo habitual (mediana) y plazo en el que se tratan 9 de cada 10 correspondencias; la media sería engañosa con estos volúmenes.',
    ar: 'المدة المعتادة (الوسيط)، ثم المدة التي تتم خلالها معالجة 9 مراسلات من كل 10 — فالمتوسط مضلِّل مع هذه الأحجام.',
  },
  'Prise en charge': {
    en: 'Intake',
    es: 'Toma a cargo',
    ar: 'التكفّل',
  },
  'De la date du courrier à son enregistrement au bureau d\'ordre.': {
    en: 'From the date of the mail to its registration at the mail office.',
    es: 'Desde la fecha de la correspondencia hasta su registro en la oficina de partes.',
    ar: 'من تاريخ المراسلة إلى تسجيلها في مكتب الضبط.',
  },
  'Traitement complet': {
    en: 'Full processing',
    es: 'Tratamiento completo',
    ar: 'المعالجة الكاملة',
  },
  'De l\'enregistrement à l\'archivage. Pour un Départ, la date d\'archivage est celle de décharge.': {
    en: 'From registration to archiving. For Outgoing mail, the archiving date is the discharge date.',
    es: 'Desde el registro hasta el archivo. En la correspondencia saliente, la fecha de archivo es la del descargo.',
    ar: 'من التسجيل إلى الأرشفة. وفي المراسلات الصادرة، يكون تاريخ الأرشفة هو تاريخ إبراء الذمة.',
  },
  'Imputations — ségrégées, car les types « auto-traités » sont soldés à la simple lecture du courrier :': {
    en: 'Assignments — shown separately, because “auto-processed” types are closed as soon as the mail is read:',
    es: 'Asignaciones, separadas porque los tipos «autotratados» se cierran con la simple lectura de la correspondencia:',
    ar: 'الإسنادات — معروضة على حدة، لأن الأنواع «المعالَجة تلقائيًا» تُغلق بمجرد قراءة المراسلة:',
  },
  'Imputations (travail réel)': {
    en: 'Assignments (actual work)',
    es: 'Asignaciones (trabajo real)',
    ar: 'الإسنادات (العمل الفعلي)',
  },
  'Types sans auto-traitement : le délai reflète un traitement effectif.': {
    en: 'Types without auto-processing: the time reflects actual handling.',
    es: 'Tipos sin autotratamiento: el plazo refleja un tratamiento efectivo.',
    ar: 'أنواع بلا معالجة تلقائية: تعكس المدة معالجة فعلية.',
  },
  'Imputations (auto-traitées)': {
    en: 'Assignments (auto-processed)',
    es: 'Asignaciones (autotratadas)',
    ar: 'الإسنادات (المعالَجة تلقائيًا)',
  },
  'Soldées à l\'ouverture du courrier : un délai proche de zéro n\'y est pas une performance.': {
    en: 'Closed when the mail is opened: a time close to zero is not a performance here.',
    es: 'Se cierran al abrir la correspondencia: un plazo cercano a cero no es un buen rendimiento.',
    ar: 'تُغلق عند فتح المراسلة: فالمدة القريبة من الصفر ليست أداءً هنا.',
  },
  'Respect des délais': {
    en: 'Deadline compliance',
    es: 'Cumplimiento de plazos',
    ar: 'احترام الآجال',
  },
  'Comparaison au délai de suivi paramétré sur l\'objet du courrier.': {
    en: 'Comparison with the follow-up time set on the mail subject.',
    es: 'Comparación con el plazo de seguimiento definido en el asunto de la correspondencia.',
    ar: 'مقارنة مع مدة المتابعة المحددة في موضوع المراسلة.',
  },
  '{n} j': {
    en: '{n} d',
    es: '{n} d',
    ar: '{n} يوم',
  },
  'effectif faible': {
    en: 'small sample',
    es: 'muestra pequeña',
    ar: 'عدد قليل',
  },
  'Aucune donnée sur la période': {
    en: 'No data over the period',
    es: 'Sin datos en el período',
    ar: 'لا توجد بيانات خلال الفترة',
  },
  'Délai cible non configuré': {
    en: 'Target time not configured',
    es: 'Plazo objetivo no configurado',
    ar: 'لم يتم ضبط المدة المستهدفة',
  },
  'Aucun objet de courrier ne porte de durée de suivi exploitable.': {
    en: 'No mail subject carries a usable follow-up duration.',
    es: 'Ningún asunto de correspondencia tiene una duración de seguimiento utilizable.',
    ar: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام.',
  },
  'Aucun objet de courrier ne porte de durée de suivi exploitable ({n} objets à zéro).': {
    en: { one: 'No mail subject carries a usable follow-up duration ({n} subject set to zero).', other: 'No mail subject carries a usable follow-up duration ({n} subjects set to zero).' },
    es: { one: 'Ningún asunto de correspondencia tiene una duración de seguimiento utilizable ({n} asunto a cero).', other: 'Ningún asunto de correspondencia tiene una duración de seguimiento utilizable ({n} asuntos a cero).' },
    ar: { zero: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام.', one: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام (موضوع واحد مدته صفر).', two: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام (موضوعان مدتهما صفر).', few: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام ({n} مواضيع مدتها صفر).', many: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام ({n} موضوعًا مدتها صفر).', other: 'لا يحمل أي موضوع مراسلة مدة متابعة قابلة للاستخدام ({n} موضوع مدتها صفر).' },
  },
  'Renseignez les durées dans {lien} pour activer cet indicateur.': {
    en: 'Enter the durations in {lien} to enable this indicator.',
    es: 'Indique las duraciones en {lien} para activar este indicador.',
    ar: 'أدخل المدد في {lien} لتفعيل هذا المؤشر.',
  },
  'Objets de courrier': {
    en: 'Mail subjects',
    es: 'Asuntos de correspondencia',
    ar: 'مواضيع البريد',
  },
  'Les durées se règlent sur l’objet du courrier, dont l’écran de paramétrage n’est pas ouvert : demandez à un administrateur de les renseigner.': {
    en: 'Durations are set on the mail subject, whose settings screen is not available to you: ask an administrator to fill them in.',
    es: 'Las duraciones se definen en el asunto de la correspondencia, cuya pantalla de configuración no está disponible: pida a un administrador que las indique.',
    ar: 'تُضبط المدد على موضوع المراسلة، وشاشة إعداده غير متاحة لك: اطلب من أحد المسؤولين إدخالها.',
  },
  'traités dans les délais': {
    en: 'processed on time',
    es: 'tratados dentro de plazo',
    ar: 'تمت معالجتها في الآجال',
  },
  '{dans} dans les délais · {hors} hors délais': {
    en: '{dans} on time · {hors} late',
    es: '{dans} dentro de plazo · {hors} fuera de plazo',
    ar: '{dans} في الآجال · {hors} خارج الآجال',
  },
  'Ces courriers n\'ont pas de durée de suivi paramétrée sur leur objet. Ils ne sont comptés ni en succès ni en échec — les compter en échec fausserait l\'indicateur.': {
    en: 'These mail items have no follow-up duration set on their subject. They are counted neither as successes nor as failures — counting them as failures would skew the indicator.',
    es: 'Estas correspondencias no tienen una duración de seguimiento definida en su asunto. No se cuentan ni como éxito ni como fallo: contarlas como fallo falsearía el indicador.',
    ar: 'هذه المراسلات ليس لها مدة متابعة محددة في موضوعها. ولا تُحتسب نجاحًا ولا إخفاقًا — فاحتسابها إخفاقًا يحرّف المؤشر.',
  },
  '{n} courriers non évalués': {
    en: { one: '{n} mail item not assessed', other: '{n} mail items not assessed' },
    es: { one: '{n} correspondencia no evaluada', other: '{n} correspondencias no evaluadas' },
    ar: { zero: 'لا توجد مراسلات غير مقيَّمة', one: 'مراسلة واحدة غير مقيَّمة', two: 'مراسلتان غير مقيَّمتين', few: '{n} مراسلات غير مقيَّمة', many: '{n} مراسلة غير مقيَّمة', other: '{n} مراسلة غير مقيَّمة' },
  },
  '{n} objets sans durée': {
    en: { one: '{n} subject without a duration', other: '{n} subjects without a duration' },
    es: { one: '{n} asunto sin duración', other: '{n} asuntos sin duración' },
    ar: { zero: 'لا توجد مواضيع بلا مدة', one: 'موضوع واحد بلا مدة', two: 'موضوعان بلا مدة', few: '{n} مواضيع بلا مدة', many: '{n} موضوعًا بلا مدة', other: '{n} موضوع بلا مدة' },
  },
  '9 courriers sur 10 traités en {jours} j ou moins': {
    en: '9 out of 10 mail items processed in {jours} d or less',
    es: '9 de cada 10 correspondencias tratadas en {jours} d o menos',
    ar: 'تمت معالجة 9 من كل 10 مراسلات خلال {jours} يوم أو أقل',
  },
  '9 courriers sur 10 pris en charge en {jours} j ou moins': {
    en: '9 out of 10 mail items taken in charge in {jours} d or less',
    es: '9 de cada 10 correspondencias tomadas a cargo en {jours} d o menos',
    ar: 'تم التكفّل بـ 9 من كل 10 مراسلات خلال {jours} يوم أو أقل',
  },
  '9 imputations sur 10 traitées en {jours} j ou moins': {
    en: '9 out of 10 assignments processed in {jours} d or less',
    es: '9 de cada 10 asignaciones tratadas en {jours} d o menos',
    ar: 'تمت معالجة 9 من كل 10 إسنادات خلال {jours} يوم أو أقل',
  },
  '9 sur 10 en {jours} j ou moins': {
    en: '9 out of 10 in {jours} d or less',
    es: '9 de cada 10 en {jours} d o menos',
    ar: '9 من كل 10 خلال {jours} يوم أو أقل',
  },
  'sur {n}': {
    en: 'out of {n}',
    es: 'sobre {n}',
    ar: 'من أصل {n}',
  },
  'sur {n} courriers': {
    en: { one: 'out of {n} mail item', other: 'out of {n} mail items' },
    es: { one: 'sobre {n} correspondencia', other: 'sobre {n} correspondencias' },
    ar: { zero: 'من أصل {n} مراسلة', one: 'من أصل {n} مراسلة', two: 'من أصل {n} مراسلتين', few: 'من أصل {n} مراسلات', many: 'من أصل {n} مراسلة', other: 'من أصل {n} مراسلة' },
  },
  'sur {n} imputations': {
    en: { one: 'out of {n} assignment', other: 'out of {n} assignments' },
    es: { one: 'sobre {n} asignación', other: 'sobre {n} asignaciones' },
    ar: { zero: 'من أصل {n} إسناد', one: 'من أصل {n} إسناد', two: 'من أصل {n} إسنادين', few: 'من أصل {n} إسنادات', many: 'من أصل {n} إسنادًا', other: 'من أصل {n} إسناد' },
  },
  '{debut} · {effectif}': {
    en: '{debut} · {effectif}',
    es: '{debut} · {effectif}',
    ar: '{debut} · {effectif}',
  },
  'Charge par agent': {
    en: 'Workload by agent',
    es: 'Carga por agente',
    ar: 'عبء العمل حسب الموظف',
  },
  'Imputations ouvertes et traitées sur la période. Le délai médian n\'est affiché qu\'à partir de {seuil} dossiers traités.': {
    en: 'Assignments opened and processed over the period. The median time is only shown from {seuil} processed cases.',
    es: 'Asignaciones abiertas y tratadas en el período. El plazo mediano solo se muestra a partir de {seuil} expedientes tratados.',
    ar: 'الإسنادات المفتوحة والمعالَجة خلال الفترة. لا يُعرض الوسيط الزمني إلا ابتداءً من {seuil} ملفات معالَجة.',
  },
  'Aucune imputation sur la période.': {
    en: 'No assignments over the period.',
    es: 'Ninguna asignación en el período.',
    ar: 'لا توجد إسنادات خلال الفترة.',
  },
  'Agent': {
    en: 'Agent',
    es: 'Agente',
    ar: 'الموظف',
  },
  'Ouvertes': {
    en: 'Open',
    es: 'Abiertas',
    ar: 'المفتوحة',
  },
  'Traitées': {
    en: 'Processed',
    es: 'Tratadas',
    ar: 'المعالَجة',
  },
  'Délai médian': {
    en: 'Median time',
    es: 'Plazo mediano',
    ar: 'الوسيط الزمني',
  },
  'Effectif insuffisant': {
    en: 'Insufficient sample',
    es: 'Muestra insuficiente',
    ar: 'عدد غير كافٍ',
  },
  '{count} dossiers traités': {
    en: { one: '{count} case processed', other: '{count} cases processed' },
    es: { one: '{count} expediente tratado', other: '{count} expedientes tratados' },
    ar: { zero: 'لا توجد ملفات معالَجة', one: 'ملف واحد معالَج', two: 'ملفان معالَجان', few: '{count} ملفات معالَجة', many: '{count} ملفًا معالَجًا', other: '{count} ملف معالَج' },
  },
  'Charge par service': {
    en: 'Workload by department',
    es: 'Carga por servicio',
    ar: 'عبء العمل حسب المصلحة',
  },
  'Un service inclut ses sous-services. Arrivées uniquement — les Départs ne portent pas d\'organigramme.': {
    en: 'A department includes its sub-departments. Incoming mail only — Outgoing mail carries no org chart.',
    es: 'Un servicio incluye sus subservicios. Solo correspondencia entrante: la saliente no lleva organigrama.',
    ar: 'تشمل المصلحة مصالحها الفرعية. المراسلات الواردة فقط — فالمراسلات الصادرة لا ترتبط بالهيكل التنظيمي.',
  },
  'Aucun rattachement organisationnel.': {
    en: 'No organizational attachment.',
    es: 'Ninguna vinculación organizativa.',
    ar: 'لا يوجد ارتباط تنظيمي.',
  },
  'Les points de vigilance n’ont pas pu être chargés': {
    en: 'The watch points could not be loaded',
    es: 'No se pudieron cargar los puntos de atención',
    ar: 'تعذّر تحميل نقاط الانتباه',
  },
  'Aucun défaut de saisie ou de paramétrage détecté.': {
    en: 'No data-entry or configuration defects detected.',
    es: 'No se ha detectado ningún defecto de captura ni de configuración.',
    ar: 'لم يتم رصد أي خلل في الإدخال أو الإعداد.',
  },
  '{n} points de vigilance dégradent la fiabilité des indicateurs ci-dessus.': {
    en: { one: '{n} watch point undermines the reliability of the indicators above.', other: '{n} watch points undermine the reliability of the indicators above.' },
    es: { one: '{n} punto de atención degrada la fiabilidad de los indicadores anteriores.', other: '{n} puntos de atención degradan la fiabilidad de los indicadores anteriores.' },
    ar: { zero: 'لا توجد نقاط انتباه تؤثر في موثوقية المؤشرات أعلاه.', one: 'نقطة انتباه واحدة تضعف موثوقية المؤشرات أعلاه.', two: 'نقطتا انتباه تضعفان موثوقية المؤشرات أعلاه.', few: '{n} نقاط انتباه تضعف موثوقية المؤشرات أعلاه.', many: '{n} نقطة انتباه تضعف موثوقية المؤشرات أعلاه.', other: '{n} نقطة انتباه تضعف موثوقية المؤشرات أعلاه.' },
  },
  'Masquer': {
    en: 'Hide',
    es: 'Ocultar',
    ar: 'إخفاء',
  },
  'Voir le détail': {
    en: 'Show details',
    es: 'Ver el detalle',
    ar: 'عرض التفاصيل',
  },
  'Courriers en cours sans échéance': {
    en: 'Mail in progress with no due date',
    es: 'Correspondencia en curso sin vencimiento',
    ar: 'مراسلات قيد المعالجة بلا موعد نهائي',
  },
  'Jamais « en retard » : aucune relance ne les signalera, seule l\'ancienneté les rattrape.': {
    en: 'Never “overdue”: no reminder will flag them, only their age catches them.',
    es: 'Nunca están «con retraso»: ningún recordatorio los señalará, solo su antigüedad los detecta.',
    ar: 'لا تكون «متأخرة» أبدًا: فلن ينبّه إليها أي تذكير، ولا يكشفها إلا عمرها.',
  },
  'Imputations ouvertes sans échéance': {
    en: 'Open assignments with no due date',
    es: 'Asignaciones abiertas sin vencimiento',
    ar: 'إسنادات مفتوحة بلا موعد نهائي',
  },
  'Le worker ne relance que sur une date butoir : celles-ci sont muettes par construction.': {
    en: 'The worker only sends reminders against a deadline: these are silent by design.',
    es: 'El worker solo envía recordatorios respecto a una fecha límite: estas quedan en silencio por diseño.',
    ar: 'لا يُرسل العامل التذكيرات إلا استنادًا إلى موعد نهائي: وهذه صامتة بحكم تصميمها.',
  },
  'Scans en attente depuis plus de 30 jours': {
    en: 'Scans pending for more than 30 days',
    es: 'Digitalizaciones pendientes desde hace más de 30 días',
    ar: 'مسحات ضوئية منتظرة منذ أكثر من 30 يومًا',
  },
  'Backlog de numérisation oublié : ces documents n\'existent dans aucun courrier.': {
    en: 'Forgotten scanning backlog: these documents exist in no mail item.',
    es: 'Atraso de digitalización olvidado: estos documentos no existen en ninguna correspondencia.',
    ar: 'تراكم مسح ضوئي منسي: هذه الوثائق غير موجودة في أي مراسلة.',
  },
  'Objets de courrier sans durée de suivi': {
    en: 'Mail subjects without a follow-up duration',
    es: 'Asuntos de correspondencia sin duración de seguimiento',
    ar: 'مواضيع مراسلات بلا مدة متابعة',
  },
  'Rend le respect des délais (SLA) incalculable pour les courriers concernés.': {
    en: 'Makes deadline compliance (SLA) impossible to calculate for the mail concerned.',
    es: 'Hace imposible calcular el cumplimiento de plazos (SLA) de la correspondencia afectada.',
    ar: 'يجعل حساب احترام الآجال (SLA) مستحيلًا بالنسبة إلى المراسلات المعنية.',
  },
  'Courriers pointant un référentiel désactivé': {
    en: 'Mail pointing to a disabled reference value',
    es: 'Correspondencia que apunta a un valor de referencia desactivado',
    ar: 'مراسلات تشير إلى مرجع معطَّل',
  },
  'Des libellés apparaissent dans les répartitions sans pouvoir être administrés.': {
    en: 'Labels appear in the breakdowns without being manageable.',
    es: 'Aparecen etiquetas en las distribuciones sin poder administrarse.',
    ar: 'تظهر تسميات في التوزيعات دون إمكانية إدارتها.',
  },
  'Courriers supprimés': {
    en: 'Deleted mail',
    es: 'Correspondencia eliminada',
    ar: 'مراسلات محذوفة',
  },
  'Exclus de tous les indicateurs — contrôle d\'usage de la suppression logique.': {
    en: 'Excluded from all indicators — a check on how soft deletion is used.',
    es: 'Excluida de todos los indicadores: control del uso de la eliminación lógica.',
    ar: 'مستبعدة من جميع المؤشرات — مراقبة لاستخدام الحذف المنطقي.',
  },
  'Notifications non lues': {
    en: 'Unread notifications',
    es: 'Notificaciones sin leer',
    ar: 'إشعارات غير مقروءة',
  },
  'Un volume élevé suggère que les alertes ne parviennent plus à leurs destinataires.': {
    en: 'A high volume suggests that alerts no longer reach their recipients.',
    es: 'Un volumen elevado sugiere que las alertas ya no llegan a sus destinatarios.',
    ar: 'يوحي العدد المرتفع بأن التنبيهات لم تعد تصل إلى مستلميها.',
  },
  'Correspondants en doublon probable': {
    en: 'Correspondents likely duplicated',
    es: 'Corresponsales probablemente duplicados',
    ar: 'مراسِلون يُحتمل تكرارهم',
  },
  'Fractionnent le Top correspondants : un même organisme y compte deux fois.': {
    en: 'They split the Top correspondents: the same organization is counted twice.',
    es: 'Fraccionan el Top de corresponsales: un mismo organismo se cuenta dos veces.',
    ar: 'يجزّئون قائمة أبرز المراسِلين: إذ تُحتسب الجهة نفسها مرتين.',
  },
  'Arrivées sans rattachement organisationnel': {
    en: 'Incoming mail with no organizational attachment',
    es: 'Entradas sin vinculación organizativa',
    ar: 'مراسلات واردة بلا ارتباط تنظيمي',
  },
  'Invisibles de toute analyse par service (le rôle destinataire n\'a pas d\'organigramme).': {
    en: 'Invisible to any analysis by department (the recipient role has no org chart).',
    es: 'Invisibles en cualquier análisis por servicio (el rol destinatario no tiene organigrama).',
    ar: 'غير ظاهرة في أي تحليل حسب المصلحة (فدور المستلِم لا يملك هيكلًا تنظيميًا).',
  },
  'destinataires': {
    en: 'recipients',
    es: 'destinatarios',
    ar: 'المستلمون',
  },
  'expéditeurs': {
    en: 'senders',
    es: 'remitentes',
    ar: 'المرسلون',
  },
  'personnes en copie': {
    en: 'people in copy',
    es: 'personas en copia',
    ar: 'الأشخاص في النسخة',
  },
  'types d’expéditeur': {
    en: 'sender types',
    es: 'tipos de remitente',
    ar: 'أنواع المرسل',
  },
  'prochain n° d’enregistrement': {
    en: 'next registration no.',
    es: 'próximo n.º de registro',
    ar: 'رقم التسجيل التالي',
  },
  'document scanné rattaché': {
    en: 'attached scanned document',
    es: 'documento escaneado adjunto',
    ar: 'الوثيقة الممسوحة ضوئيًا المرفقة',
  },
  'Cette donnée n’a pas pu être chargée : {noms}.': {
    en: 'This item could not be loaded: {noms}.',
    es: 'No se pudo cargar este dato: {noms}.',
    ar: 'تعذّر تحميل هذا العنصر: {noms}.',
  },
  'Ces données n’ont pas pu être chargées : {noms}.': {
    en: 'These items could not be loaded: {noms}.',
    es: 'No se pudieron cargar estos datos: {noms}.',
    ar: 'تعذّر تحميل هذه العناصر: {noms}.',
  },
  ', ': {
    en: ', ',
    es: ', ',
    ar: '، ',
  },
  'Scan #{id}': {
    en: 'Scan #{id}',
    es: 'Escaneo n.º {id}',
    ar: 'مسح ضوئي رقم {id}',
  },
  '{label} (aucun utilisateur)': {
    en: '{label} (no users)',
    es: '{label} (sin usuarios)',
    ar: '{label} (لا يوجد مستخدمون)',
  },
  'Enregistrement impossible : la liste des destinataires et la liste des expéditeurs n’ont pas pu être chargées. Utilisez « Réessayer ».': {
    en: 'Registration is not possible: the recipient list and the sender list could not be loaded. Use “Retry”.',
    es: 'No es posible registrar: no se pudieron cargar la lista de destinatarios ni la de remitentes. Utilice «Reintentar».',
    ar: 'التسجيل غير ممكن: تعذّر تحميل قائمة المستلمين وقائمة المرسلين. استخدم «إعادة المحاولة».',
  },
  'Enregistrement impossible : la liste des destinataires n’a pas pu être chargée. Utilisez « Réessayer ».': {
    en: 'Registration is not possible: the recipient list could not be loaded. Use “Retry”.',
    es: 'No es posible registrar: no se pudo cargar la lista de destinatarios. Utilice «Reintentar».',
    ar: 'التسجيل غير ممكن: تعذّر تحميل قائمة المستلمين. استخدم «إعادة المحاولة».',
  },
  'Enregistrement impossible : la liste des expéditeurs n’a pas pu être chargée. Utilisez « Réessayer ».': {
    en: 'Registration is not possible: the sender list could not be loaded. Use “Retry”.',
    es: 'No es posible registrar: no se pudo cargar la lista de remitentes. Utilice «Reintentar».',
    ar: 'التسجيل غير ممكن: تعذّر تحميل قائمة المرسلين. استخدم «إعادة المحاولة».',
  },
  'Enregistrement impossible : aucun rôle destinataire n’est paramétré, le courrier ne pourrait être adressé à personne.': {
    en: 'Registration is not possible: no recipient role is configured, so the mail could not be addressed to anyone.',
    es: 'No es posible registrar: no hay ningún rol de destinatario configurado, por lo que la correspondencia no podría dirigirse a nadie.',
    ar: 'التسجيل غير ممكن: لم يتم إعداد أي دور مستلم، ولا يمكن توجيه المراسلة إلى أي شخص.',
  },
  'Aucune donnée exploitable n\'a pu être lue sur ce document.': {
    en: 'No usable data could be read from this document.',
    es: 'No se pudo leer ningún dato utilizable en este documento.',
    ar: 'تعذّرت قراءة أي بيانات قابلة للاستخدام من هذه الوثيقة.',
  },
  '{count} champs pré-remplis. Relisez avant d\'enregistrer.': {
    en: { one: '{count} field pre-filled. Review before saving.', other: '{count} fields pre-filled. Review before saving.' },
    es: { one: '{count} campo rellenado. Revise antes de guardar.', other: '{count} campos rellenados. Revise antes de guardar.' },
    ar: { one: 'تمت تعبئة حقل واحد. راجعه قبل الحفظ.', two: 'تمت تعبئة حقلين. راجعهما قبل الحفظ.', few: 'تمت تعبئة {count} حقول. راجعها قبل الحفظ.', many: 'تمت تعبئة {count} حقلًا. راجعها قبل الحفظ.', other: 'تمت تعبئة {count} حقل. راجعها قبل الحفظ.' },
  },
  'L’analyse du document a échoué.': {
    en: 'The document analysis failed.',
    es: 'Falló el análisis del documento.',
    ar: 'فشل تحليل الوثيقة.',
  },
  'Courrier n° {numero} enregistré.': {
    en: 'Mail no. {numero} registered.',
    es: 'Correspondencia n.º {numero} registrada.',
    ar: 'تم تسجيل المراسلة رقم {numero}.',
  },
  'Courrier enregistré.': {
    en: 'Mail registered.',
    es: 'Correspondencia registrada.',
    ar: 'تم تسجيل المراسلة.',
  },
  'Retour aux documents scannés': {
    en: 'Back to scanned documents',
    es: 'Volver a los documentos escaneados',
    ar: 'العودة إلى الوثائق الممسوحة ضوئيًا',
  },
  'L’enregistrement a échoué.': {
    en: 'Registration failed.',
    es: 'Falló el registro.',
    ar: 'فشل التسجيل.',
  },
  'Enregistrement d\'un courrier': {
    en: 'Mail registration',
    es: 'Registro de correspondencia',
    ar: 'تسجيل مراسلة',
  },
  'Document scanné rattaché': {
    en: 'Attached scanned document',
    es: 'Documento escaneado adjunto',
    ar: 'الوثيقة الممسوحة ضوئيًا المرفقة',
  },
  'Ce courrier sera rattaché au scan {fichier}, qui sera marqué comme traité à l\'enregistrement.': {
    en: 'This mail will be linked to scan {fichier}, which will be marked as processed upon registration.',
    es: 'Esta correspondencia se vinculará al escaneo {fichier}, que se marcará como tratado al registrarla.',
    ar: 'سيتم ربط هذه المراسلة بالمسح الضوئي {fichier}، وسيُعلَّم كمعالَج عند التسجيل.',
  },
  'Saisie automatique par IA': {
    en: 'Automatic entry with AI',
    es: 'Introducción automática con IA',
    ar: 'الإدخال التلقائي بالذكاء الاصطناعي',
  },
  'Analyse du document en cours…': {
    en: 'Analysing the document…',
    es: 'Analizando el documento…',
    ar: 'جارٍ تحليل الوثيقة…',
  },
  'Déposer le courrier à analyser': {
    en: 'Drop the mail to analyse',
    es: 'Suelte la correspondencia que desea analizar',
    ar: 'أفلت المراسلة المراد تحليلها',
  },
  'PDF, JPG, PNG, GIF ou WebP — 10 Mo maximum.': {
    en: 'PDF, JPG, PNG, GIF or WebP — 10 MB maximum.',
    es: 'PDF, JPG, PNG, GIF o WebP — 10 MB como máximo.',
    ar: 'PDF أو JPG أو PNG أو GIF أو WebP — 10 ميغابايت كحد أقصى.',
  },
  'Expéditeur non reconnu': {
    en: 'Unrecognised sender',
    es: 'Remitente no reconocido',
    ar: 'مرسل غير معروف',
  },
  'Le document mentionne {expediteur}, absent des correspondants enregistrés. Sélectionnez-en un, ou créez-le avec le bouton « + » du champ Expéditeur.': {
    en: 'The document mentions {expediteur}, who is not among the registered correspondents. Select one, or create it with the “+” button of the Sender field.',
    es: 'El documento menciona a {expediteur}, que no figura entre los corresponsales registrados. Seleccione uno o créelo con el botón «+» del campo Remitente.',
    ar: 'تذكر الوثيقة {expediteur}، وهو غير موجود بين المراسلين المسجلين. اختر أحدهم أو أنشئه بزر «+» في حقل المرسل.',
  },
  'Chargement du formulaire…': {
    en: 'Loading the form…',
    es: 'Cargando el formulario…',
    ar: 'جارٍ تحميل النموذج…',
  },
  'Identification du courrier': {
    en: 'Mail identification',
    es: 'Identificación de la correspondencia',
    ar: 'تعريف المراسلة',
  },
  'Objet du courrier': {
    en: 'Mail subject',
    es: 'Asunto de la correspondencia',
    ar: 'موضوع المراسلة',
  },
  'L\'objet est obligatoire': {
    en: 'The subject is required',
    es: 'El asunto es obligatorio',
    ar: 'الموضوع مطلوب',
  },
  'Ex. Demande de subvention': {
    en: 'e.g. Grant application',
    es: 'Ej. Solicitud de subvención',
    ar: 'مثال: طلب منحة',
  },
  'Date du courrier': {
    en: 'Mail date',
    es: 'Fecha de la correspondencia',
    ar: 'تاريخ المراسلة',
  },
  'La date est obligatoire': {
    en: 'The date is required',
    es: 'La fecha es obligatoria',
    ar: 'التاريخ مطلوب',
  },
  'JJ/MM/AAAA': {
    en: 'DD/MM/YYYY',
    es: 'DD/MM/AAAA',
    ar: 'DD/MM/YYYY',
  },
  'Expéditeur et destinataire': {
    en: 'Sender and recipient',
    es: 'Remitente y destinatario',
    ar: 'المرسل والمستلم',
  },
  'Référence expéditeur': {
    en: 'Sender reference',
    es: 'Referencia del remitente',
    ar: 'مرجع المرسل',
  },
  'La référence expéditeur est obligatoire': {
    en: 'The sender reference is required',
    es: 'La referencia del remitente es obligatoria',
    ar: 'مرجع المرسل مطلوب',
  },
  'Référence du correspondant': {
    en: 'Correspondent’s reference',
    es: 'Referencia del corresponsal',
    ar: 'مرجع المراسل',
  },
  'Expéditeur (entité externe)': {
    en: 'Sender (external entity)',
    es: 'Remitente (entidad externa)',
    ar: 'المرسل (جهة خارجية)',
  },
  'L\'expéditeur est obligatoire': {
    en: 'The sender is required',
    es: 'El remitente es obligatorio',
    ar: 'المرسل مطلوب',
  },
  'Sélectionner un correspondant': {
    en: 'Select a correspondent',
    es: 'Seleccionar un corresponsal',
    ar: 'اختر مراسلًا',
  },
  'La liste n’a pas pu être chargée.': {
    en: 'The list could not be loaded.',
    es: 'No se pudo cargar la lista.',
    ar: 'تعذّر تحميل القائمة.',
  },
  'Créer un expéditeur': {
    en: 'Create a sender',
    es: 'Crear un remitente',
    ar: 'إنشاء مرسل',
  },
  'Destinataire': {
    en: 'Recipient',
    es: 'Destinatario',
    ar: 'المستلم',
  },
  'Le destinataire est obligatoire': {
    en: 'The recipient is required',
    es: 'El destinatario es obligatorio',
    ar: 'المستلم مطلوب',
  },
  'Sélectionner un rôle destinataire': {
    en: 'Select a recipient role',
    es: 'Seleccionar un rol de destinatario',
    ar: 'اختر دور المستلم',
  },
  'Aucun rôle destinataire n’est paramétré.': {
    en: 'No recipient role is configured.',
    es: 'No hay ningún rol de destinatario configurado.',
    ar: 'لم يتم إعداد أي دور مستلم.',
  },
  'En copie (facultatif)': {
    en: 'In copy (optional)',
    es: 'En copia (opcional)',
    ar: 'نسخة إلى (اختياري)',
  },
  'Aucun': {
    en: 'None',
    es: 'Ninguno',
    ar: 'لا شيء',
  },
  'Pièce jointe et description': {
    en: 'Attachment and description',
    es: 'Archivo adjunto y descripción',
    ar: 'المرفق والوصف',
  },
  'Courrier numérisé (PDF)': {
    en: 'Scanned mail (PDF)',
    es: 'Correspondencia digitalizada (PDF)',
    ar: 'المراسلة الممسوحة ضوئيًا (PDF)',
  },
  'Le courrier numérisé est obligatoire': {
    en: 'The scanned mail is required',
    es: 'La correspondencia digitalizada es obligatoria',
    ar: 'المراسلة الممسوحة ضوئيًا مطلوبة',
  },
  'Seuls les fichiers PDF sont acceptés.': {
    en: 'Only PDF files are accepted.',
    es: 'Solo se aceptan archivos PDF.',
    ar: 'يُقبل ملفات PDF فقط.',
  },
  'Sélectionner un PDF': {
    en: 'Select a PDF',
    es: 'Seleccionar un PDF',
    ar: 'اختيار ملف PDF',
  },
  'Résumé / description (facultatif)': {
    en: 'Summary / description (optional)',
    es: 'Resumen / descripción (opcional)',
    ar: 'الملخص / الوصف (اختياري)',
  },
  'Résumé du courrier': {
    en: 'Mail summary',
    es: 'Resumen de la correspondencia',
    ar: 'ملخص المراسلة',
  },
  'Date d\'enregistrement': {
    en: 'Registration date',
    es: 'Fecha de registro',
    ar: 'تاريخ التسجيل',
  },
  'La date d\'enregistrement est obligatoire': {
    en: 'The registration date is required',
    es: 'La fecha de registro es obligatoria',
    ar: 'تاريخ التسجيل مطلوب',
  },
  'N° d\'enregistrement': {
    en: 'Registration no.',
    es: 'N.º de registro',
    ar: 'رقم التسجيل',
  },
  'Le n° d\'enregistrement est obligatoire': {
    en: 'The registration number is required',
    es: 'El número de registro es obligatorio',
    ar: 'رقم التسجيل مطلوب',
  },
  'Ex. 2026-0001': {
    en: 'e.g. 2026-0001',
    es: 'Ej. 2026-0001',
    ar: 'مثال: 2026-0001',
  },
  'Enregistrer le courrier': {
    en: 'Register the mail',
    es: 'Registrar la correspondencia',
    ar: 'تسجيل المراسلة',
  },
  'Le prochain n° n’a pas pu être proposé : il sera généré à la création.': {
    en: 'The next number could not be suggested: it will be generated on creation.',
    es: 'No se pudo proponer el siguiente número: se generará al crear.',
    ar: 'تعذّر اقتراح الرقم التالي: سيتم توليده عند الإنشاء.',
  },
  'Courrier de départ n° {numero} créé.': {
    en: 'Outgoing mail no. {numero} created.',
    es: 'Correspondencia saliente n.º {numero} creada.',
    ar: 'تم إنشاء المراسلة الصادرة رقم {numero}.',
  },
  'Courrier de départ créé.': {
    en: 'Outgoing mail created.',
    es: 'Correspondencia saliente creada.',
    ar: 'تم إنشاء المراسلة الصادرة.',
  },
  'Création impossible': {
    en: 'Unable to create',
    es: 'No se pudo crear',
    ar: 'تعذّر الإنشاء',
  },
  'Créer le départ et archiver le courrier lié ?': {
    en: 'Create the outgoing mail and archive the linked mail?',
    es: '¿Crear la correspondencia saliente y archivar la correspondencia vinculada?',
    ar: 'هل تريد إنشاء المراسلة الصادرة وأرشفة المراسلة المرتبطة؟',
  },
  'Le courrier lié ({courrier}) sera archivé, donc clos, à la création du départ.': {
    en: 'The linked mail ({courrier}) will be archived, and therefore closed, when the outgoing mail is created.',
    es: 'La correspondencia vinculada ({courrier}) se archivará, y por tanto se cerrará, al crear la correspondencia saliente.',
    ar: 'ستتم أرشفة المراسلة المرتبطة ({courrier}) وبالتالي إغلاقها عند إنشاء المراسلة الصادرة.',
  },
  'Le courrier lié sera archivé, donc clos, à la création du départ.': {
    en: 'The linked mail will be archived, and therefore closed, when the outgoing mail is created.',
    es: 'La correspondencia vinculada se archivará, y por tanto se cerrará, al crear la correspondencia saliente.',
    ar: 'ستتم أرشفة المراسلة المرتبطة وبالتالي إغلاقها عند إنشاء المراسلة الصادرة.',
  },
  'Créer le départ': {
    en: 'Create the outgoing mail',
    es: 'Crear la correspondencia saliente',
    ar: 'إنشاء المراسلة الصادرة',
  },
  'Courrier de départ': {
    en: 'Outgoing mail',
    es: 'Correspondencia saliente',
    ar: 'المراسلات الصادرة',
  },
  'Les listes de choix (types de départ, destinataires) n’ont pas pu être chargées.': {
    en: 'The choice lists (outgoing types, recipients) could not be loaded.',
    es: 'No se pudieron cargar las listas de opciones (tipos de salida, destinatarios).',
    ar: 'تعذّر تحميل قوائم الاختيار (أنواع الصادر، المستلمون).',
  },
  'Identification': {
    en: 'Identification',
    es: 'Identificación',
    ar: 'التعريف',
  },
  'Ex. Réponse à la demande de subvention': {
    en: 'e.g. Reply to the grant application',
    es: 'Ej. Respuesta a la solicitud de subvención',
    ar: 'مثال: الرد على طلب المنحة',
  },
  'Type de courrier départ': {
    en: 'Outgoing mail type',
    es: 'Tipo de correspondencia saliente',
    ar: 'نوع المراسلة الصادرة',
  },
  'Sélectionnez un type…': {
    en: 'Select a type…',
    es: 'Seleccione un tipo…',
    ar: 'اختر نوعًا…',
  },
  'Aucun type de courrier départ paramétré': {
    en: 'No outgoing mail type configured',
    es: 'No hay ningún tipo de correspondencia saliente configurado',
    ar: 'لم يتم إعداد أي نوع من المراسلات الصادرة',
  },
  'N° de référence': {
    en: 'Reference no.',
    es: 'N.º de referencia',
    ar: 'رقم المرجع',
  },
  'Proposé automatiquement selon le type (numérotation par type).': {
    en: 'Suggested automatically based on the type (numbering by type).',
    es: 'Se propone automáticamente según el tipo (numeración por tipo).',
    ar: 'يُقترح تلقائيًا حسب النوع (ترقيم حسب النوع).',
  },
  'Généré si vide': {
    en: 'Generated if empty',
    es: 'Se genera si está vacío',
    ar: 'يُولَّد إذا ترك فارغًا',
  },
  'Destinataire et courrier lié': {
    en: 'Recipient and linked mail',
    es: 'Destinatario y correspondencia vinculada',
    ar: 'المستلم والمراسلة المرتبطة',
  },
  'Destinataire externe': {
    en: 'External recipient',
    es: 'Destinatario externo',
    ar: 'مستلم خارجي',
  },
  'Sélectionnez un correspondant…': {
    en: 'Select a correspondent…',
    es: 'Seleccione un corresponsal…',
    ar: 'اختر مراسلًا…',
  },
  'Aucune entité externe enregistrée': {
    en: 'No external entity registered',
    es: 'No hay ninguna entidad externa registrada',
    ar: 'لا توجد جهة خارجية مسجلة',
  },
  'Lié au courrier': {
    en: 'Linked to mail',
    es: 'Vinculado a la correspondencia',
    ar: 'مرتبط بالمراسلة',
  },
  'Courriers du destinataire externe sélectionné. Le courrier lié est archivé à la création du départ.': {
    en: 'Mail of the selected external recipient. The linked mail is archived when the outgoing mail is created.',
    es: 'Correspondencia del destinatario externo seleccionado. La correspondencia vinculada se archiva al crear la correspondencia saliente.',
    ar: 'مراسلات المستلم الخارجي المحدد. تتم أرشفة المراسلة المرتبطة عند إنشاء المراسلة الصادرة.',
  },
  'Les courriers de ce destinataire n’ont pas pu être chargés.': {
    en: 'The mail of this recipient could not be loaded.',
    es: 'No se pudo cargar la correspondencia de este destinatario.',
    ar: 'تعذّر تحميل مراسلات هذا المستلم.',
  },
  'Choisissez d’abord un destinataire externe…': {
    en: 'Choose an external recipient first…',
    es: 'Elija primero un destinatario externo…',
    ar: 'اختر أولًا مستلمًا خارجيًا…',
  },
  'Chargement…': {
    en: 'Loading…',
    es: 'Cargando…',
    ar: 'جارٍ التحميل…',
  },
  'Aucun courrier enregistré pour ce correspondant': {
    en: 'No mail registered for this correspondent',
    es: 'No hay correspondencia registrada para este corresponsal',
    ar: 'لا توجد مراسلات مسجلة لهذا المراسل',
  },
  'Pièce jointe': {
    en: 'Attachment',
    es: 'Archivo adjunto',
    ar: 'المرفق',
  },
  'Courrier à envoyer (PDF, facultatif)': {
    en: 'Mail to send (PDF, optional)',
    es: 'Correspondencia a enviar (PDF, opcional)',
    ar: 'المراسلة المراد إرسالها (PDF، اختياري)',
  },
  'Parcourir': {
    en: 'Browse',
    es: 'Examinar',
    ar: 'استعراض',
  },
  'ou déposez le fichier ici': {
    en: 'or drop the file here',
    es: 'o suelte el archivo aquí',
    ar: 'أو أفلت الملف هنا',
  },
  'Retirer': {
    en: 'Remove',
    es: 'Quitar',
    ar: 'إزالة',
  },
  'Créer le courrier de départ': {
    en: 'Create the outgoing mail',
    es: 'Crear la correspondencia saliente',
    ar: 'إنشاء المراسلة الصادرة',
  },
  'Dépôt impossible.': {
    en: 'Upload failed.',
    es: 'No se pudo cargar.',
    ar: 'تعذّر الرفع.',
  },
  '« {nom} » déposé.': {
    en: '“{nom}” uploaded.',
    es: '«{nom}» cargado.',
    ar: 'تم رفع «{nom}».',
  },
  'Document': {
    en: 'Document',
    es: 'Documento',
    ar: 'وثيقة',
  },
  '{count} documents déposés.': {
    en: { one: '{count} document uploaded.', other: '{count} documents uploaded.' },
    es: { one: '{count} documento cargado.', other: '{count} documentos cargados.' },
    ar: { one: 'تم رفع وثيقة واحدة.', two: 'تم رفع وثيقتين.', few: 'تم رفع {count} وثائق.', many: 'تم رفع {count} وثيقة.', other: 'تم رفع {count} وثيقة.' },
  },
  '{ok} sur {total} documents déposés.': {
    en: '{ok} of {total} documents uploaded.',
    es: '{ok} de {total} documentos cargados.',
    ar: 'تم رفع {ok} من أصل {total} وثيقة.',
  },
  'Aucun des {total} documents n’a pu être déposé.': {
    en: 'None of the {total} documents could be uploaded.',
    es: 'No se pudo cargar ninguno de los {total} documentos.',
    ar: 'تعذّر رفع أي من الوثائق الـ {total}.',
  },
  '{nom} : {motif}': {
    en: '{nom}: {motif}',
    es: '{nom}: {motif}',
    ar: '{nom}: {motif}',
  },
  'Aperçu indisponible (fichier introuvable).': {
    en: 'Preview unavailable (file not found).',
    es: 'Vista previa no disponible (archivo no encontrado).',
    ar: 'المعاينة غير متاحة (الملف غير موجود).',
  },
  'Aperçu impossible.': {
    en: 'Unable to show the preview.',
    es: 'No se puede mostrar la vista previa.',
    ar: 'تعذّر عرض المعاينة.',
  },
  'Consulter': {
    en: 'Browse',
    es: 'Consultar',
    ar: 'استعراض',
  },
  'Fichier': {
    en: 'File',
    es: 'Archivo',
    ar: 'الملف',
  },
  'Scanné le': {
    en: 'Scanned on',
    es: 'Escaneado el',
    ar: 'تاريخ المسح الضوئي',
  },
  'Documents scannés': {
    en: 'Scanned documents',
    es: 'Documentos escaneados',
    ar: 'الوثائق الممسوحة ضوئيًا',
  },
  'Formats acceptés : PDF, JPG, PNG, TIFF. Plusieurs fichiers à la fois.': {
    en: 'Accepted formats: PDF, JPG, PNG, TIFF. Several files at once.',
    es: 'Formatos aceptados: PDF, JPG, PNG, TIFF. Varios archivos a la vez.',
    ar: 'الصيغ المقبولة: PDF وJPG وPNG وTIFF. عدة ملفات دفعة واحدة.',
  },
  'Déposer un document': {
    en: 'Upload a document',
    es: 'Cargar un documento',
    ar: 'رفع وثيقة',
  },
  'Documents en attente': {
    en: 'Pending documents',
    es: 'Documentos pendientes',
    ar: 'وثائق قيد الانتظار',
  },
  'documents en attente': {
    en: { one: 'pending document', other: 'pending documents' },
    es: { one: 'documento pendiente', other: 'documentos pendientes' },
    ar: { one: 'وثيقة قيد الانتظار', two: 'وثيقتان قيد الانتظار', few: 'وثائق قيد الانتظار', many: 'وثيقة قيد الانتظار', other: 'وثيقة قيد الانتظار' },
  },
  'Rafraîchir': {
    en: 'Refresh',
    es: 'Actualizar',
    ar: 'تحديث',
  },
  'La file des documents scannés n’a pas pu être chargée.': {
    en: 'The scanned documents queue could not be loaded.',
    es: 'No se pudo cargar la cola de documentos escaneados.',
    ar: 'تعذّر تحميل قائمة الوثائق الممسوحة ضوئيًا.',
  },
  'Aucun document scanné en attente': {
    en: 'No scanned documents pending',
    es: 'No hay documentos escaneados pendientes',
    ar: 'لا توجد وثائق ممسوحة ضوئيًا قيد الانتظار',
  },
  'L’actualisation de la file a échoué. La liste affichée peut ne plus être à jour.': {
    en: 'Refreshing the queue failed. The list shown may no longer be up to date.',
    es: 'Falló la actualización de la cola. Es posible que la lista mostrada ya no esté al día.',
    ar: 'فشل تحديث القائمة. قد لا تكون القائمة المعروضة محدّثة.',
  },
  '{count} documents': {
    en: { one: '{count} document', other: '{count} documents' },
    es: { one: '{count} documento', other: '{count} documentos' },
    ar: { one: 'وثيقة واحدة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
  },
  'Document scanné': {
    en: 'Scanned document',
    es: 'Documento escaneado',
    ar: 'وثيقة ممسوحة ضوئيًا',
  },
  'Aperçu indisponible': {
    en: 'Preview unavailable',
    es: 'Vista previa no disponible',
    ar: 'المعاينة غير متاحة',
  },
  'n° {numero}': {
    en: 'No. {numero}',
    es: 'N.º {numero}',
    ar: 'رقم {numero}',
  },
  'Décharge intégrée : courrier déchargé et archivé.': {
    en: 'Receipt imported: mail discharged and archived.',
    es: 'Acuse de recibo integrado: correspondencia descargada y archivada.',
    ar: 'تم إدراج وصل الاستلام: تم تفريغ المراسلة وأرشفتها.',
  },
  'Intégration impossible': {
    en: 'Unable to import',
    es: 'No se pudo integrar',
    ar: 'تعذّر الإدراج',
  },
  'Intégration décharge': {
    en: 'Receipt import',
    es: 'Integración del acuse de recibo',
    ar: 'إدراج وصل الاستلام',
  },
  'Courrier concerné': {
    en: 'Mail concerned',
    es: 'Correspondencia afectada',
    ar: 'المراسلة المعنية',
  },
  'La liste des courriers de départ n’a pas pu être chargée.': {
    en: 'The list of outgoing mail could not be loaded.',
    es: 'No se pudo cargar la lista de correspondencia saliente.',
    ar: 'تعذّر تحميل قائمة المراسلات الصادرة.',
  },
  'Le courrier est obligatoire': {
    en: 'The mail is required',
    es: 'La correspondencia es obligatoria',
    ar: 'المراسلة مطلوبة',
  },
  'Courriers de départ dont la décharge signée n\'a pas encore été intégrée.': {
    en: 'Outgoing mail whose signed receipt has not been imported yet.',
    es: 'Correspondencia saliente cuyo acuse de recibo firmado aún no se ha integrado.',
    ar: 'المراسلات الصادرة التي لم يتم إدراج وصل الاستلام الموقّع الخاص بها بعد.',
  },
  'Sélectionnez le courrier de départ…': {
    en: 'Select the outgoing mail…',
    es: 'Seleccione la correspondencia saliente…',
    ar: 'اختر المراسلة الصادرة…',
  },
  'La liste n’a pas pu être chargée': {
    en: 'The list could not be loaded',
    es: 'No se pudo cargar la lista',
    ar: 'تعذّر تحميل القائمة',
  },
  'Aucun courrier de départ en attente de décharge': {
    en: 'No outgoing mail awaiting a receipt',
    es: 'No hay correspondencia saliente pendiente de acuse de recibo',
    ar: 'لا توجد مراسلات صادرة بانتظار وصل الاستلام',
  },
  'Décharge signée': {
    en: 'Signed receipt',
    es: 'Acuse de recibo firmado',
    ar: 'وصل الاستلام الموقّع',
  },
  'Décharge signée (PDF)': {
    en: 'Signed receipt (PDF)',
    es: 'Acuse de recibo firmado (PDF)',
    ar: 'وصل الاستلام الموقّع (PDF)',
  },
  'Le scan de la décharge signée est obligatoire': {
    en: 'The scan of the signed receipt is required',
    es: 'El escaneo del acuse de recibo firmado es obligatorio',
    ar: 'المسح الضوئي لوصل الاستلام الموقّع مطلوب',
  },
  'Intégrer cette décharge ?': {
    en: 'Import this receipt?',
    es: '¿Integrar este acuse de recibo?',
    ar: 'هل تريد إدراج وصل الاستلام هذا؟',
  },
  'Le courrier passera en « Déchargé » et sera archivé définitivement.': {
    en: 'The mail will move to “Discharged” and will be permanently archived.',
    es: 'La correspondencia pasará a «Descargada» y se archivará definitivamente.',
    ar: 'ستنتقل المراسلة إلى حالة «مفرَّغة» وستتم أرشفتها نهائيًا.',
  },
  'Intégrer': {
    en: 'Import',
    es: 'Integrar',
    ar: 'إدراج',
  },
  'Intégrer la décharge': {
    en: 'Import the receipt',
    es: 'Integrar el acuse de recibo',
    ar: 'إدراج وصل الاستلام',
  },
  'Texte : « {texte} »': {
    en: 'Text: “{texte}”',
    es: 'Texto: «{texte}»',
    ar: 'النص: «{texte}»',
  },
  'Sens : {valeur}': {
    en: 'Direction: {valeur}',
    es: 'Sentido: {valeur}',
    ar: 'الاتجاه: {valeur}',
  },
  'Statut : {valeur}': {
    en: 'Status: {valeur}',
    es: 'Estado: {valeur}',
    ar: 'الحالة: {valeur}',
  },
  'Correspondant : {valeur}': {
    en: 'Correspondent: {valeur}',
    es: 'Corresponsal: {valeur}',
    ar: 'المراسِل: {valeur}',
  },
  'Nature : {valeur}': {
    en: 'Nature: {valeur}',
    es: 'Naturaleza: {valeur}',
    ar: 'الطبيعة: {valeur}',
  },
  'Date : {du} → {au}': {
    en: 'Date: {du} → {au}',
    es: 'Fecha: {du} → {au}',
    ar: 'التاريخ: {du} ← {au}',
  },
  'Filtres actifs :': {
    en: 'Active filters:',
    es: 'Filtros activos:',
    ar: 'عوامل التصفية النشطة:',
  },
  'Tout effacer': {
    en: 'Clear all',
    es: 'Borrar todo',
    ar: 'مسح الكل',
  },
  'N° enregistrement': {
    en: 'Registration no.',
    es: 'N.º de registro',
    ar: 'رقم التسجيل',
  },
  'Sens': {
    en: 'Direction',
    es: 'Sentido',
    ar: 'الاتجاه',
  },
  'Tous': {
    en: 'All',
    es: 'Todos',
    ar: 'الكل',
  },
  'Du': {
    en: 'From',
    es: 'Desde',
    ar: 'من',
  },
  'Au': {
    en: 'To',
    es: 'Hasta',
    ar: 'إلى',
  },
  'Objet, description, référence, n° d\'enregistrement…': {
    en: 'Subject, description, reference, registration no.…',
    es: 'Asunto, descripción, referencia, n.º de registro…',
    ar: 'الموضوع، الوصف، المرجع، رقم التسجيل…',
  },
  'Les listes de choix (correspondants, natures) n’ont pas pu être chargées.': {
    en: 'The choice lists (correspondents, natures) could not be loaded.',
    es: 'No se pudieron cargar las listas de opciones (corresponsales, naturalezas).',
    ar: 'تعذّر تحميل قوائم الاختيار (المراسِلون، الطبائع).',
  },
  'Recherche…': {
    en: 'Searching…',
    es: 'Buscando…',
    ar: 'جارٍ البحث…',
  },
  'Recherche en cours…': {
    en: 'Search in progress…',
    es: 'Búsqueda en curso…',
    ar: 'البحث جارٍ…',
  },
  'Résultats': {
    en: 'Results',
    es: 'Resultados',
    ar: 'النتائج',
  },
  'résultats': {
    en: { one: 'result', other: 'results' },
    es: { one: 'resultado', other: 'resultados' },
    ar: { zero: 'نتيجة', one: 'نتيجة', two: 'نتيجتان', few: 'نتائج', many: 'نتيجة', other: 'نتيجة' },
  },
  '{count} courriers': {
    en: { one: '{count} mail item', other: '{count} mail items' },
    es: { one: '{count} correspondencia', other: '{count} correspondencias' },
    ar: { zero: '{count} مراسلة', one: '{count} مراسلة', two: '{count} مراسلتان', few: '{count} مراسلات', many: '{count} مراسلة', other: '{count} مراسلة' },
  },
  'La recherche a échoué': {
    en: 'The search failed',
    es: 'La búsqueda ha fallado',
    ar: 'فشل البحث',
  },
  'Aucun courrier archivé ne correspond': {
    en: 'No archived mail matches',
    es: 'Ninguna correspondencia archivada coincide',
    ar: 'لا توجد مراسلة مؤرشفة مطابقة',
  },
  'Aucun courrier à contrôler': {
    en: 'No mail to check',
    es: 'Ninguna correspondencia por controlar',
    ar: 'لا توجد مراسلات للمراقبة',
  },
  'Aucun courrier imputé': {
    en: 'No assigned mail',
    es: 'Ninguna correspondencia asignada',
    ar: 'لا توجد مراسلات مُسنَدة',
  },
  'Aucun courrier en cours': {
    en: 'No mail in progress',
    es: 'Ninguna correspondencia en curso',
    ar: 'لا توجد مراسلات قيد المعالجة',
  },
  'Aucun courrier à traiter': {
    en: 'No mail to process',
    es: 'Ninguna correspondencia por tratar',
    ar: 'لا توجد مراسلات للمعالجة',
  },
  'Fiche d\'imputation': {
    en: 'Assignment sheet',
    es: 'Ficha de asignación',
    ar: 'بطاقة الإسناد',
  },
  'Fiche d\'imputation du courrier {ref}': {
    en: 'Assignment sheet for mail {ref}',
    es: 'Ficha de asignación de la correspondencia {ref}',
    ar: 'بطاقة إسناد المراسلة {ref}',
  },
  'Marquer comme traité': {
    en: 'Mark as processed',
    es: 'Marcar como tratado',
    ar: 'تحديد كمعالَج',
  },
  'Sélectionnez des courriers à marquer comme traités.': {
    en: 'Select the mail items to mark as processed.',
    es: 'Seleccione las correspondencias que desea marcar como tratadas.',
    ar: 'حدِّد المراسلات المراد تحديدها كمعالَجة.',
  },
  '{count} courriers sélectionnés': {
    en: { one: '{count} mail item selected', other: '{count} mail items selected' },
    es: { one: '{count} correspondencia seleccionada', other: '{count} correspondencias seleccionadas' },
    ar: { zero: 'لم تُحدَّد أي مراسلة', one: 'تم تحديد مراسلة واحدة', two: 'تم تحديد مراسلتين', few: 'تم تحديد {count} مراسلات', many: 'تم تحديد {count} مراسلة', other: 'تم تحديد {count} مراسلة' },
  },
  'Marquer {count} courriers comme traités ?': {
    en: { one: 'Mark {count} mail item as processed?', other: 'Mark {count} mail items as processed?' },
    es: { one: '¿Marcar {count} correspondencia como tratada?', other: '¿Marcar {count} correspondencias como tratadas?' },
    ar: { zero: 'تحديد {count} مراسلة كمعالَجة؟', one: 'تحديد مراسلة واحدة كمعالَجة؟', two: 'تحديد مراسلتين كمعالَجتين؟', few: 'تحديد {count} مراسلات كمعالَجة؟', many: 'تحديد {count} مراسلة كمعالَجة؟', other: 'تحديد {count} مراسلة كمعالَجة؟' },
  },
  'Les imputations de ces courriers seront closes : il ne sera plus possible de les rouvrir depuis l’application.': {
    en: { one: 'The assignments of this mail item will be closed: they can no longer be reopened from the application.', other: 'The assignments of these mail items will be closed: they can no longer be reopened from the application.' },
    es: { one: 'Las asignaciones de esta correspondencia se cerrarán: ya no se podrán reabrir desde la aplicación.', other: 'Las asignaciones de estas correspondencias se cerrarán: ya no se podrán reabrir desde la aplicación.' },
    ar: { zero: 'سيتم إغلاق إسنادات هذه المراسلات: ولن يكون بالإمكان إعادة فتحها من التطبيق.', one: 'سيتم إغلاق إسنادات هذه المراسلة: ولن يكون بالإمكان إعادة فتحها من التطبيق.', two: 'سيتم إغلاق إسنادات هاتين المراسلتين: ولن يكون بالإمكان إعادة فتحها من التطبيق.', few: 'سيتم إغلاق إسنادات هذه المراسلات: ولن يكون بالإمكان إعادة فتحها من التطبيق.', many: 'سيتم إغلاق إسنادات هذه المراسلات: ولن يكون بالإمكان إعادة فتحها من التطبيق.', other: 'سيتم إغلاق إسنادات هذه المراسلات: ولن يكون بالإمكان إعادة فتحها من التطبيق.' },
  },
  '{count} courriers marqués comme traités.': {
    en: { one: '{count} mail item marked as processed.', other: '{count} mail items marked as processed.' },
    es: { one: '{count} correspondencia marcada como tratada.', other: '{count} correspondencias marcadas como tratadas.' },
    ar: { zero: 'لم تُحدَّد أي مراسلة كمعالَجة.', one: 'تم تحديد مراسلة واحدة كمعالَجة.', two: 'تم تحديد مراسلتين كمعالَجتين.', few: 'تم تحديد {count} مراسلات كمعالَجة.', many: 'تم تحديد {count} مراسلة كمعالَجة.', other: 'تم تحديد {count} مراسلة كمعالَجة.' },
  },
  'Imputation non créée : {raison}': {
    en: 'Assignment not created: {raison}',
    es: 'Asignación no creada: {raison}',
    ar: 'لم يتم إنشاء الإسناد: {raison}',
  },
  'Aucune imputation créée, {echecs} en échec : {raison}': {
    en: 'No assignment created, {echecs} failed: {raison}',
    es: 'Ninguna asignación creada, {echecs} con error: {raison}',
    ar: 'لم يتم إنشاء أي إسناد، عدد الإخفاقات {echecs}: {raison}',
  },
  '{creees} imputation(s) créée(s), {echecs} en échec : {raison}': {
    en: '{creees} assignment(s) created, {echecs} failed: {raison}',
    es: '{creees} asignación(es) creada(s), {echecs} con error: {raison}',
    ar: 'الإسنادات المنشأة: {creees}، الإخفاقات: {echecs}: {raison}',
  },
} satisfies Messages;

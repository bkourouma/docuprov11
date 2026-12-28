import type { Messages } from '../types';

/**
 * Traductions de la zone « dashboards » (lot 5).
 * Les entrées marquées « déjà ailleurs » reprennent à l'identique la traduction
 * d'une autre zone (test de cohérence : même clé, même traduction).
 */
export default {
  // --- Carte de graphique (ChartCard.tsx) -------------------------------------------------------
  'Les données n’ont pas pu être chargées': {
    en: 'The data could not be loaded',
    es: 'No se han podido cargar los datos',
    ar: 'تعذر تحميل البيانات',
  },
  // déjà ailleurs (recherche-ia)
  Réessayer: { en: 'Retry', es: 'Reintentar', ar: 'إعادة المحاولة' },
  'Aucune donnée pour cette période.': {
    en: 'No data for this period.',
    es: 'No hay datos para este período.',
    ar: 'لا توجد بيانات لهذه الفترة.',
  },

  // --- Graphiques (charts.tsx) ------------------------------------------------------------------
  'Masquer les chiffres': { en: 'Hide the figures', es: 'Ocultar las cifras', ar: 'إخفاء الأرقام' },
  'Voir les chiffres': { en: 'View the figures', es: 'Ver las cifras', ar: 'عرض الأرقام' },
  'Chiffres : {title}': { en: 'Figures: {title}', es: 'Cifras: {title}', ar: 'الأرقام: {title}' },
  'Croissance du fonds': { en: 'Collection growth', es: 'Crecimiento del fondo', ar: 'نمو الرصيد' },
  'Fonds cumulé': { en: 'Cumulative collection', es: 'Fondo acumulado', ar: 'الرصيد التراكمي' },
  'Par type de document': { en: 'By document type', es: 'Por tipo de documento', ar: 'حسب نوع الوثيقة' },
  // déjà ailleurs (admin)
  Type: { en: 'Type', es: 'Tipo', ar: 'النوع' },
  // déjà ailleurs (espaces)
  Documents: { en: 'Documents', es: 'Documentos', ar: 'الوثائق' },
  Répartition: { en: 'Breakdown', es: 'Distribución', ar: 'التوزيع' },
  // déjà ailleurs (admin)
  Libellé: { en: 'Label', es: 'Etiqueta', ar: 'التسمية' },

  // --- Alternative textuelle (chiffres.ts) ------------------------------------------------------
  '{title} : aucune donnée.': { en: '{title}: no data.', es: '{title}: sin datos.', ar: '{title}: لا توجد بيانات.' },
  '{title} : {list} (total {total}).': {
    en: '{title}: {list} (total {total}).',
    es: '{title}: {list} (total {total}).',
    ar: '{title}: {list} (الإجمالي {total}).',
  },
  '{title} : {value} au {date}.': {
    en: '{title}: {value} on {date}.',
    es: '{title}: {value} el {date}.',
    ar: '{title}: {value} بتاريخ {date}.',
  },
  '{title} : de {from} au {fromDate} à {to} au {toDate}, soit {delta}.': {
    en: '{title}: from {from} on {fromDate} to {to} on {toDate}, a change of {delta}.',
    es: '{title}: de {from} el {fromDate} a {to} el {toDate}, es decir, {delta}.',
    ar: '{title}: من {from} بتاريخ {fromDate} إلى {to} بتاريخ {toDate}، أي {delta}.',
  },
  Catégorie: { en: 'Category', es: 'Categoría', ar: 'الفئة' },
  Part: { en: 'Share', es: 'Proporción', ar: 'النسبة' },
  // déjà ailleurs (admin)
  Date: { en: 'Date', es: 'Fecha', ar: 'التاريخ' },
  Ajoutés: { en: 'Added', es: 'Añadidos', ar: 'المضافة' },
  Cumul: { en: 'Cumulative', es: 'Acumulado', ar: 'التراكمي' },
  '{count} autres': {
    en: { one: '{count} other', other: '{count} others' },
    es: { one: '{count} más', other: '{count} más' },
    ar: {
      one: 'عنصر آخر واحد',
      two: 'عنصران آخران',
      few: '{count} عناصر أخرى',
      many: '{count} عنصرًا آخر',
      other: '{count} عنصر آخر',
    },
  },

  // --- Filtre de période (PeriodFilter.tsx, periode.ts) -----------------------------------------
  'Aujourd’hui': { en: 'Today', es: 'Hoy', ar: 'اليوم' },
  '7 j': { en: '7 d', es: '7 d', ar: '7 أيام' },
  'Les 7 derniers jours': { en: 'The last 7 days', es: 'Los últimos 7 días', ar: 'آخر 7 أيام' },
  '30 j': { en: '30 d', es: '30 d', ar: '30 يومًا' },
  'Les 30 derniers jours': { en: 'The last 30 days', es: 'Los últimos 30 días', ar: 'آخر 30 يومًا' },
  Mois: { en: 'Month', es: 'Mes', ar: 'شهر' },
  'Depuis le début du mois': { en: 'Since the start of the month', es: 'Desde el inicio del mes', ar: 'منذ بداية الشهر' },
  Trimestre: { en: 'Quarter', es: 'Trimestre', ar: 'الربع' },
  'Depuis le début du trimestre': { en: 'Since the start of the quarter', es: 'Desde el inicio del trimestre', ar: 'منذ بداية الربع' },
  Année: { en: 'Year', es: 'Año', ar: 'السنة' },
  'Depuis le début de l’année': { en: 'Since the start of the year', es: 'Desde el inicio del año', ar: 'منذ بداية السنة' },
  Personnalisée: { en: 'Custom', es: 'Personalizado', ar: 'مخصص' },
  'Choisir les dates de début et de fin': {
    en: 'Choose the start and end dates',
    es: 'Elegir las fechas de inicio y de fin',
    ar: 'اختيار تاريخي البداية والنهاية',
  },
  'Période affichée': { en: 'Period shown', es: 'Período mostrado', ar: 'الفترة المعروضة' },
  'Le {date}': { en: 'On {date}', es: 'El {date}', ar: 'بتاريخ {date}' },
  'Du {from} au {to}': { en: 'From {from} to {to}', es: 'Del {from} al {to}', ar: 'من {from} إلى {to}' },
  '{range} · actualisé à {time}': {
    en: '{range} · updated at {time}',
    es: '{range} · actualizado a las {time}',
    ar: '{range} · تم التحديث في {time}',
  },

  // --- Zones (zones.tsx) ------------------------------------------------------------------------
  'Documents archivés': { en: 'Archived documents', es: 'Documentos archivados', ar: 'الوثائق المؤرشفة' },
  // déjà ailleurs (admin)
  'Types de document': { en: 'Document types', es: 'Tipos de documento', ar: 'أنواع الوثائق' },
  Dossiers: { en: 'Folders', es: 'Carpetas', ar: 'المجلدات' },
  "Taux d'indexation": { en: 'Indexing rate', es: 'Tasa de indexación', ar: 'معدل الفهرسة' },
  'Par dossier': { en: 'By folder', es: 'Por carpeta', ar: 'حسب المجلد' },
  'Documents rangés dans chaque dossier': {
    en: 'Documents filed in each folder',
    es: 'Documentos archivados en cada carpeta',
    ar: 'الوثائق المصنّفة في كل مجلد',
  },
  'Par plan de classement': { en: 'By classification plan', es: 'Por cuadro de clasificación', ar: 'حسب خطة التصنيف' },
  'Fonds cumulé sur la période': { en: 'Cumulative collection over the period', es: 'Fondo acumulado en el período', ar: 'الرصيد التراكمي خلال الفترة' },

  // --- Page (page.tsx) --------------------------------------------------------------------------
  'Tableau de bord enregistré': { en: 'Dashboard saved', es: 'Panel guardado', ar: 'تم حفظ لوحة المتابعة' },
  'Le tableau de bord n’a pas pu être enregistré.': {
    en: 'The dashboard could not be saved.',
    es: 'No se ha podido guardar el panel.',
    ar: 'تعذر حفظ لوحة المعلومات.',
  },
  'Agencement par défaut rétabli': { en: 'Default layout restored', es: 'Diseño predeterminado restablecido', ar: 'تمت استعادة التخطيط الافتراضي' },
  'Rétablir l’agencement par défaut ?': { en: 'Restore the default layout?', es: '¿Restablecer el diseño predeterminado?', ar: 'هل تريد استعادة التخطيط الافتراضي؟' },
  'Votre agencement personnalisé sera remplacé par celui livré avec l’application, et vous suivrez ses évolutions futures. Cette action ne peut pas être annulée.':
    {
      en: 'Your custom layout will be replaced by the one shipped with the application, and you will follow its future changes. This action cannot be undone.',
      es: 'Su disposición personalizada se sustituirá por la que se entrega con la aplicación, y seguirá sus futuras evoluciones. Esta acción no se puede deshacer.',
      ar: 'سيتم استبدال تخطيطك المخصص بالتخطيط المرفق مع التطبيق، وستتبع تحديثاته المستقبلية. لا يمكن التراجع عن هذا الإجراء.',
    },
  // déjà ailleurs (search)
  Réinitialiser: { en: 'Reset', es: 'Restablecer', ar: 'إعادة التعيين' },
  // déjà ailleurs (admin)
  'Quitter sans enregistrer ?': { en: 'Leave without saving?', es: '¿Salir sin guardar?', ar: 'هل تريد المغادرة دون حفظ؟' },
  'Les modifications de l’agencement ne seront pas conservées.': {
    en: 'Changes to the layout will not be kept.',
    es: 'Los cambios de la disposición no se conservarán.',
    ar: 'لن يتم الاحتفاظ بتعديلات التخطيط.',
  },
  Quitter: { en: 'Leave', es: 'Salir', ar: 'مغادرة' },
  'Ajouter un widget': { en: 'Add a widget', es: 'Añadir un widget', ar: 'إضافة أداة' },
  'Rétablir l’agencement par défaut': { en: 'Restore the default layout', es: 'Restablecer la disposición predeterminada', ar: 'استعادة التخطيط الافتراضي' },
  'Tableaux de bord': { en: 'Dashboards', es: 'Paneles', ar: 'لوحات المعلومات' },
  Annuler: { en: 'Cancel', es: 'Cancelar', ar: 'إلغاء' },
  Enregistrer: { en: 'Save', es: 'Guardar', ar: 'حفظ' },
  Personnaliser: { en: 'Customize', es: 'Personalizar', ar: 'تخصيص' },
  Actualiser: { en: 'Refresh', es: 'Actualizar', ar: 'تحديث' },
  'Bienvenue sur Docu-Archives': { en: 'Welcome to Docu-Archives', es: 'Bienvenido a Docu-Archives', ar: 'مرحبًا بك في Docu-Archives' },
  'Démarrer une acquisition': { en: 'Start an acquisition', es: 'Iniciar una adquisición', ar: 'بدء عملية استحواذ' },
  'Rechercher un document': { en: 'Search for a document', es: 'Buscar un documento', ar: 'البحث عن وثيقة' },
  'Glissez l’en-tête d’un widget pour le déplacer, son coin inférieur droit pour le redimensionner. Au clavier, utilisez les boutons « Monter » et « Descendre » de chaque widget.':
    {
      en: 'Drag a widget’s header to move it, or its bottom-right corner to resize it. With the keyboard, use the “Move up” and “Move down” buttons on each widget.',
      es: 'Arrastre el encabezado de un widget para moverlo o su esquina inferior derecha para cambiar su tamaño. Con el teclado, utilice los botones «Subir» y «Bajar» de cada widget.',
      ar: 'اسحب رأس الأداة لتحريكها، أو زاويتها السفلية لتغيير حجمها. وباستخدام لوحة المفاتيح، استعمل زري «تحريك لأعلى» و«تحريك لأسفل» في كل أداة.',
    },
  'Rétablir l’agencement livré et suivre ses évolutions futures': {
    en: 'Restore the shipped layout and follow its future changes',
    es: 'Restablecer la disposición entregada y seguir sus futuras evoluciones',
    ar: 'استعادة التخطيط المرفق ومتابعة تحديثاته المستقبلية',
  },
  'L’agencement du tableau de bord n’a pas pu être chargé.': {
    en: 'The dashboard layout could not be loaded.',
    es: 'No se ha podido cargar la disposición del panel.',
    ar: 'تعذر تحميل تخطيط لوحة المعلومات.',
  },
  '— Sans type —': { en: '— No type —', es: '— Sin tipo —', ar: '— بلا نوع —' },
  '— Sans dossier —': { en: '— No folder —', es: '— Sin carpeta —', ar: '— بلا مجلد —' },
  '— Sans plan —': { en: '— No plan —', es: '— Sin plan —', ar: '— بلا خطة —' },
} satisfies Messages;

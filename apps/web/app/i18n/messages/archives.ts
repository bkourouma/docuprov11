import type { Messages } from '../types';

/** Traductions de la zone « archives » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  'Chargement des listes de choix impossible.': {
    en: 'Unable to load the choice lists.',
    es: 'No se pudieron cargar las listas de selección.',
    ar: 'تعذّر تحميل قوائم الاختيار.',
  },
  'Chargement des documents du dossier impossible.': {
    en: 'Unable to load the folder’s documents.',
    es: 'No se pudieron cargar los documentos de la carpeta.',
    ar: 'تعذّر تحميل وثائق المجلد.',
  },
  'Pour communiquer : choisissez un dossier.': {
    en: 'To lend: choose a folder.',
    es: 'Para prestar: elija una carpeta.',
    ar: 'للإعارة: اختر مجلدًا.',
  },
  'Pour communiquer : sélectionnez au moins un document.': {
    en: 'To lend: select at least one document.',
    es: 'Para prestar: seleccione al menos un documento.',
    ar: 'للإعارة: حدّد وثيقة واحدة على الأقل.',
  },
  'Pour communiquer : désignez le bénéficiaire.': {
    en: 'To lend: specify the recipient.',
    es: 'Para prestar: indique el beneficiario.',
    ar: 'للإعارة: حدّد المستفيد.',
  },
  'Pour communiquer : choisissez un motif.': {
    en: 'To lend: choose a reason.',
    es: 'Para prestar: elija un motivo.',
    ar: 'للإعارة: اختر سببًا.',
  },
  'Pour communiquer : la date de début ne peut pas être future.': {
    en: 'To lend: the start date cannot be in the future.',
    es: 'Para prestar: la fecha de inicio no puede ser futura.',
    ar: 'للإعارة: لا يمكن أن يكون تاريخ البدء في المستقبل.',
  },
  'Pour communiquer : la date de retour prévue doit suivre la date de début.': {
    en: 'To lend: the expected return date must be after the start date.',
    es: 'Para prestar: la fecha de devolución prevista debe ser posterior a la fecha de inicio.',
    ar: 'للإعارة: يجب أن يكون تاريخ الإرجاع المتوقع بعد تاريخ البدء.',
  },
  'Communication impossible.': {
    en: 'Unable to lend the document.',
    es: 'No se pudo prestar el documento.',
    ar: 'تعذّرت الإعارة.',
  },
  'Document': {
    en: 'Document',
    es: 'Documento',
    ar: 'وثيقة',
  },
  'N° pièce {cote}': {
    en: 'Piece no. {cote}',
    es: 'N.º de pieza {cote}',
    ar: 'رقم القطعة {cote}',
  },
  'Date': {
    en: 'Date',
    es: 'Fecha',
    ar: 'التاريخ',
  },
  'Type': {
    en: 'Type',
    es: 'Tipo',
    ar: 'النوع',
  },
  'Communiquer un document': {
    en: 'Release a document',
    es: 'Comunicar un documento',
    ar: 'إتاحة وثيقة',
  },
  'Les listes de choix (dossiers, motifs, bénéficiaires) n’ont pas pu être chargées.': {
    en: 'The choice lists (folders, reasons, recipients) could not be loaded.',
    es: 'No se pudieron cargar las listas de selección (carpetas, motivos, beneficiarios).',
    ar: 'تعذّر تحميل قوائم الاختيار (المجلدات، الأسباب، المستفيدون).',
  },
  'Documents du dossier': {
    en: 'Folder documents',
    es: 'Documentos de la carpeta',
    ar: 'وثائق المجلد',
  },
  'Dossier': {
    en: 'Folder',
    es: 'Carpeta',
    ar: 'مجلد',
  },
  'Sélectionner un dossier': {
    en: 'Select a folder',
    es: 'Seleccionar una carpeta',
    ar: 'اختر مجلدًا',
  },
  'Liste non chargée — utilisez « Réessayer »': {
    en: 'List not loaded — use “Retry”',
    es: 'Lista no cargada: use «Reintentar»',
    ar: 'لم يتم تحميل القائمة — استخدم «إعادة المحاولة»',
  },
  'Choisissez un dossier': {
    en: 'Choose a folder',
    es: 'Elija una carpeta',
    ar: 'اختر مجلدًا',
  },
  'Chargement des documents du dossier…': {
    en: 'Loading the folder’s documents…',
    es: 'Cargando los documentos de la carpeta…',
    ar: 'جارٍ تحميل وثائق المجلد…',
  },
  'Les documents du dossier n’ont pas pu être chargés': {
    en: 'The folder’s documents could not be loaded',
    es: 'No se pudieron cargar los documentos de la carpeta',
    ar: 'تعذّر تحميل وثائق المجلد',
  },
  'Aucun document communicable dans ce dossier': {
    en: 'No lendable document in this folder',
    es: 'Ningún documento prestable en esta carpeta',
    ar: 'لا توجد وثائق قابلة للإعارة في هذا المجلد',
  },
  'Communication': {
    en: 'Loan',
    es: 'Préstamo',
    ar: 'الإعارة',
  },
  'Bénéficiaire': {
    en: 'Beneficiary',
    es: 'Beneficiario',
    ar: 'المستفيد',
  },
  'À qui le document est-il remis ?': {
    en: 'Who is the document handed to?',
    es: '¿A quién se entrega el documento?',
    ar: 'لمن تُسلَّم الوثيقة؟',
  },
  'Motif': {
    en: 'Reason',
    es: 'Motivo',
    ar: 'السبب',
  },
  'Pourquoi ce document sort-il ?': {
    en: 'Why is this document leaving?',
    es: '¿Por qué sale este documento?',
    ar: 'لماذا تخرج هذه الوثيقة؟',
  },
  'Aucun motif — paramétrez-en dans « Motifs de prêt »': {
    en: 'No reason — set some up in “Loan reasons”',
    es: 'Ningún motivo: configure alguno en «Motivos de préstamo»',
    ar: 'لا يوجد سبب — أعدّ أسبابًا في «أسباب الإعارة»',
  },
  'Date de début': {
    en: 'Start date',
    es: 'Fecha de inicio',
    ar: 'تاريخ البدء',
  },
  'Retour prévu': {
    en: 'Expected return',
    es: 'Devolución prevista',
    ar: 'الإرجاع المتوقع',
  },
  'Communiquer': {
    en: 'Release',
    es: 'Comunicar',
    ar: 'إتاحة',
  },
  '{count} documents communiqués à {beneficiary} — communication n° {id}': {
    en: {
        one: '{count} document loaned to {beneficiary} — loan no. {id}',
        other: '{count} documents loaned to {beneficiary} — loan no. {id}',
      },
    es: {
        one: '{count} documento prestado a {beneficiary} — préstamo n.º {id}',
        other: '{count} documentos prestados a {beneficiary} — préstamo n.º {id}',
      },
    ar: {
        zero: 'تمت إعارة {count} وثيقة إلى {beneficiary} — الإعارة رقم {id}',
        one: 'تمت إعارة وثيقة واحدة إلى {beneficiary} — الإعارة رقم {id}',
        two: 'تمت إعارة وثيقتان إلى {beneficiary} — الإعارة رقم {id}',
        few: 'تمت إعارة {count} وثائق إلى {beneficiary} — الإعارة رقم {id}',
        many: 'تمت إعارة {count} وثيقة إلى {beneficiary} — الإعارة رقم {id}',
        other: 'تمت إعارة {count} وثيقة إلى {beneficiary} — الإعارة رقم {id}',
      },
  },
  '{count} documents communiqués — communication n° {id}': {
    en: {
        one: '{count} document loaned — loan no. {id}',
        other: '{count} documents loaned — loan no. {id}',
      },
    es: {
        one: '{count} documento prestado — préstamo n.º {id}',
        other: '{count} documentos prestados — préstamo n.º {id}',
      },
    ar: {
        zero: 'تمت إعارة {count} وثيقة — الإعارة رقم {id}',
        one: 'تمت إعارة وثيقة واحدة — الإعارة رقم {id}',
        two: 'تمت إعارة وثيقتان — الإعارة رقم {id}',
        few: 'تمت إعارة {count} وثائق — الإعارة رقم {id}',
        many: 'تمت إعارة {count} وثيقة — الإعارة رقم {id}',
        other: 'تمت إعارة {count} وثيقة — الإعارة رقم {id}',
      },
  },
  '{count} documents communicables': {
    en: {
        one: '{count} lendable document',
        other: '{count} lendable documents',
      },
    es: {
        one: '{count} documento prestable',
        other: '{count} documentos prestables',
      },
    ar: {
        zero: '{count} وثيقة قابلة للإعارة',
        one: 'وثيقة واحدة قابلة للإعارة',
        two: 'وثيقتان قابلتان للإعارة',
        few: '{count} وثائق قابلة للإعارة',
        many: '{count} وثيقة قابلة للإعارة',
        other: '{count} وثيقة قابلة للإعارة',
      },
  },
  'Prêt à communiquer — {count} documents sélectionnés': {
    en: {
        one: 'Ready to lend — {count} document selected',
        other: 'Ready to lend — {count} documents selected',
      },
    es: {
        one: 'Listo para prestar: {count} documento seleccionado',
        other: 'Listo para prestar: {count} documentos seleccionados',
      },
    ar: {
        zero: 'جاهز للإعارة — تم تحديد {count} وثيقة',
        one: 'جاهز للإعارة — تم تحديد وثيقة واحدة',
        two: 'جاهز للإعارة — تم تحديد وثيقتان',
        few: 'جاهز للإعارة — تم تحديد {count} وثائق',
        many: 'جاهز للإعارة — تم تحديد {count} وثيقة',
        other: 'جاهز للإعارة — تم تحديد {count} وثيقة',
      },
  },
  'Documents communiqués': {
    en: 'Released documents',
    es: 'Documentos comunicados',
    ar: 'الوثائق المُتاحة',
  },
  'Historique des documents communiqués': {
    en: 'Loaned documents history',
    es: 'Historial de documentos prestados',
    ar: 'سجل الوثائق المعارة',
  },
  'Mes documents communiqués': {
    en: 'My released documents',
    es: 'Mis documentos comunicados',
    ar: 'وثائقي المُتاحة',
  },
  'Chargement de la liste impossible.': {
    en: 'Unable to load the list.',
    es: 'No se pudo cargar la lista.',
    ar: 'تعذّر تحميل القائمة.',
  },
  'Date du document': {
    en: 'Document date',
    es: 'Fecha del documento',
    ar: 'تاريخ الوثيقة',
  },
  'Échéance DUA': {
    en: 'Retention deadline',
    es: 'Vencimiento de conservación',
    ar: 'أجل الحفظ',
  },
  'Sort final': {
    en: 'Final disposition',
    es: 'Destino final',
    ar: 'المصير النهائي',
  },
  'Mode de destruction': {
    en: 'Destruction method',
    es: 'Método de destrucción',
    ar: 'طريقة الإتلاف',
  },
  'Documents épurés': {
    en: 'Purged documents',
    es: 'Documentos depurados',
    ar: 'الوثائق المُتلَفة',
  },
  'Actualiser': {
    en: 'Refresh',
    es: 'Actualizar',
    ar: 'تحديث',
  },
  'Rechercher un document épuré': {
    en: 'Search for a purged document',
    es: 'Buscar un documento depurado',
    ar: 'ابحث عن وثيقة مُنقّاة',
  },
  'Rechercher un document, un n° de pièce, un type…': {
    en: 'Search for a document, a piece number, a type…',
    es: 'Buscar un documento, un n.º de pieza, un tipo…',
    ar: 'ابحث عن وثيقة أو رقم قطعة أو نوع…',
  },
  'Aucun document épuré à ce jour': {
    en: 'No purged document to date',
    es: 'Ningún documento depurado hasta la fecha',
    ar: 'لا توجد وثائق مُنقّاة حتى الآن',
  },
  'Voir les DUA expirés': {
    en: 'View expired retention periods',
    es: 'Ver los plazos de conservación vencidos',
    ar: 'عرض مدد الحفظ المنتهية',
  },
  '{count} documents': {
    en: { one: '{count} document', other: '{count} documents' },
    es: { one: '{count} documento', other: '{count} documentos' },
    ar: { one: 'وثيقة واحدة', two: 'وثيقتان', few: '{count} وثائق', many: '{count} وثيقة', other: '{count} وثيقة' },
  },
  'Échu aujourd’hui': {
    en: 'Due today',
    es: 'Vence hoy',
    ar: 'مستحق اليوم',
  },
  'Échu dans les 3 mois': {
    en: 'Due within 3 months',
    es: 'Vence en los próximos 3 meses',
    ar: 'مستحق خلال 3 أشهر',
  },
  'Échu dans les 6 mois': {
    en: 'Due within 6 months',
    es: 'Vence en los próximos 6 meses',
    ar: 'مستحق خلال 6 أشهر',
  },
  'Échu dans les 12 mois': {
    en: 'Due within 12 months',
    es: 'Vence en los próximos 12 meses',
    ar: 'مستحق خلال 12 شهرًا',
  },
  'échue depuis {days} j': {
    en: 'expired {days} d ago',
    es: 'vencida hace {days} d',
    ar: 'منتهية منذ {days} ي',
  },
  'échue aujourd’hui': {
    en: 'overdue today',
    es: 'vencida hoy',
    ar: 'منتهية اليوم',
  },
  'dans {days} j': {
    en: 'in {days} d',
    es: 'en {days} d',
    ar: 'بعد {days} ي',
  },
  'Document n° {id}': {
    en: 'Document no. {id}',
    es: 'Documento n.º {id}',
    ar: 'الوثيقة رقم {id}',
  },
  '{label} (N° pièce {cote})': {
    en: '{label} (item no. {cote})',
    es: '{label} (n.º de pieza {cote})',
    ar: '{label} (رقم القطعة {cote})',
  },
  'Il quittera cette liste et rejoindra « Documents épurés ».': {
    en: 'It will leave this list and move to “Purged documents”.',
    es: 'Saldrá de esta lista y pasará a «Documentos depurados».',
    ar: 'ستغادر هذه القائمة وتنتقل إلى «الوثائق المُنقّاة».',
  },
  'Ils quitteront cette liste et rejoindront « Documents épurés ».': {
    en: 'They will leave this list and move to “Purged documents”.',
    es: 'Saldrán de esta lista y pasarán a «Documentos depurados».',
    ar: 'ستغادر هذه القائمة وتنتقل إلى «الوثائق المُنقّاة».',
  },
  'Épurer': {
    en: 'Purge',
    es: 'Depurar',
    ar: 'تنقية',
  },
  'Départ du décompte': {
    en: 'Start',
    es: 'Inicio',
    ar: 'البداية',
  },
  'Date du document, à défaut sa date de création — point de départ du décompte.': {
    en: 'Document date, or its creation date if none — the starting point of the count.',
    es: 'Fecha del documento o, en su defecto, su fecha de creación: punto de partida del cómputo.',
    ar: 'تاريخ الوثيقة، وإلا فتاريخ إنشائها — نقطة بداية الاحتساب.',
  },
  'Échéance conformité': {
    en: 'Compliance deadline',
    es: 'Vencimiento de conformidad',
    ar: 'أجل الامتثال',
  },
  'DUA expirés': {
    en: 'Expired retention periods',
    es: 'Plazos de conservación vencidos',
    ar: 'انتهاء مدد الحفظ',
  },
  'Fenêtre d’échéance': {
    en: 'Deadline window',
    es: 'Ventana de vencimiento',
    ar: 'نافذة الاستحقاق',
  },
  'Rechercher un document échu': {
    en: 'Search for an expired document',
    es: 'Buscar un documento vencido',
    ar: 'ابحث عن وثيقة منتهية',
  },
  'Échéance au plus tard le {date}': {
    en: 'Deadline no later than {date}',
    es: 'Vencimiento a más tardar el {date}',
    ar: 'الأجل في موعد أقصاه {date}',
  },
  'Aucun document échu sur cette période': {
    en: 'No expired document in this period',
    es: 'Ningún documento vencido en este periodo',
    ar: 'لا توجد وثائق منتهية في هذه الفترة',
  },
  'Tout désélectionner': {
    en: 'Deselect all',
    es: 'Deseleccionar todo',
    ar: 'إلغاء تحديد الكل',
  },
  'Épurer la sélection': {
    en: 'Purge the selection',
    es: 'Depurar la selección',
    ar: 'تنقية المحدد',
  },
  '{count} documents épurés': {
    en: {
        one: '{count} document purged',
        other: '{count} documents purged',
      },
    es: {
        one: '{count} documento depurado',
        other: '{count} documentos depurados',
      },
    ar: {
        zero: '{count} وثيقة مُنقّاة',
        one: 'وثيقة واحدة مُنقّاة',
        two: 'وثيقتان مُنقّاتان',
        few: '{count} وثائق مُنقّاة',
        many: '{count} وثيقة مُنقّاة',
        other: '{count} وثيقة مُنقّاة',
      },
  },
  '{done}. Non épurés, encore communiqués : {labels}': {
    en: {
        one: '{done}. Not purged, still on loan: {labels}',
        other: '{done}. Not purged, still on loan: {labels}',
      },
    es: {
        one: '{done}. No depurado, aún prestado: {labels}',
        other: '{done}. No depurados, aún prestados: {labels}',
      },
    ar: {
        zero: '{done}. لم تُنقَّ الوثائق لأنها لا تزال معارة: {labels}',
        one: '{done}. لم تُنقَّ الوثيقة لأنها لا تزال معارة: {labels}',
        two: '{done}. لم تُنقَّ الوثيقتان لأنهما لا تزالان معارتين: {labels}',
        few: '{done}. لم تُنقَّ الوثائق لأنها لا تزال معارة: {labels}',
        many: '{done}. لم تُنقَّ الوثائق لأنها لا تزال معارة: {labels}',
        other: '{done}. لم تُنقَّ الوثائق لأنها لا تزال معارة: {labels}',
      },
  },
  '{done}. Non épurés, gelés pendant la demande : {labels}': {
    en: {
      one: '{done}. Not purged, frozen during the request: {labels}',
      other: '{done}. Not purged, frozen during the request: {labels}',
    },
    es: {
      one: '{done}. No depurado, congelado durante la solicitud: {labels}',
      other: '{done}. No depurados, congelados durante la solicitud: {labels}',
    },
    ar: {
      zero: '{done}. لم تُنقَّ الوثائق لأنها جُمِّدت أثناء الطلب: {labels}',
      one: '{done}. لم تُنقَّ الوثيقة لأنها جُمِّدت أثناء الطلب: {labels}',
      two: '{done}. لم تُنقَّ الوثيقتان لأنهما جُمِّدتا أثناء الطلب: {labels}',
      few: '{done}. لم تُنقَّ الوثائق لأنها جُمِّدت أثناء الطلب: {labels}',
      many: '{done}. لم تُنقَّ الوثائق لأنها جُمِّدت أثناء الطلب: {labels}',
      other: '{done}. لم تُنقَّ الوثائق لأنها جُمِّدت أثناء الطلب: {labels}',
    },
  },
  'Déclarer épurés ces {count} documents ?': {
    en: {
        one: 'Declare this document as purged?',
        other: 'Declare these {count} documents as purged?',
      },
    es: {
        one: '¿Declarar depurado este documento?',
        other: '¿Declarar depurados estos {count} documentos?',
      },
    ar: {
        zero: 'هل تريد اعتبار {count} وثيقة مُنقّاة؟',
        one: 'هل تريد اعتبار هذه الوثيقة مُنقّاة؟',
        two: 'هل تريد اعتبار هاتين الوثيقتين مُنقّاتين؟',
        few: 'هل تريد اعتبار {count} وثائق مُنقّاة؟',
        many: 'هل تريد اعتبار {count} وثيقة مُنقّاة؟',
        other: 'هل تريد اعتبار {count} وثيقة مُنقّاة؟',
      },
  },
  'et {count} autres': {
    en: { one: 'and {count} other', other: 'and {count} others' },
    es: { one: 'y {count} más', other: 'y {count} más' },
    ar: { one: 'وآخر', two: 'وآخران', few: 'و{count} آخرين', many: 'و{count} آخرين', other: 'و{count} آخرين' },
  },
  '{count} documents sélectionnés': {
    en: {
        one: '{count} document selected',
        other: '{count} documents selected',
      },
    es: {
        one: '{count} documento seleccionado',
        other: '{count} documentos seleccionados',
      },
    ar: {
        zero: '{count} وثيقة محددة',
        one: 'وثيقة واحدة محددة',
        two: 'وثيقتان محددتان',
        few: '{count} وثائق محددة',
        many: '{count} وثيقة محددة',
        other: '{count} وثيقة محددة',
      },
  },
  'Aucune communication en cours pour cette recherche': {
    en: 'No releases in progress match this search',
    es: 'Ninguna comunicación en curso corresponde a esta búsqueda',
    ar: 'لا توجد إعارات جارية تطابق هذا البحث',
  },
  'Aucune communication terminée pour cette recherche': {
    en: 'No completed releases match this search',
    es: 'Ninguna comunicación terminada corresponde a esta búsqueda',
    ar: 'لا توجد إعارات منتهية تطابق هذا البحث',
  },
  'Sélectionner {label}': {
    en: 'Select {label}',
    es: 'Seleccionar {label}',
    ar: 'تحديد {label}',
  },
  'Chargement impossible.': {
    en: 'Unable to load.',
    es: 'No se pudo cargar.',
    ar: 'تعذّر التحميل.',
  },
  'Le fonds n’a pas pu être lu : rechargez les indicateurs avant de lancer le contrôle.': {
    en: 'The holdings could not be read: reload the indicators before starting the check.',
    es: 'No se pudo leer el fondo: recargue los indicadores antes de iniciar el control.',
    ar: 'تعذّرت قراءة الرصيد: أعد تحميل المؤشرات قبل بدء الفحص.',
  },
  'Aucun document au fonds.': {
    en: 'No document in the holdings.',
    es: 'Ningún documento en el fondo.',
    ar: 'لا توجد وثائق في الرصيد.',
  },
  'Balayage impossible.': {
    en: 'Unable to run the sweep.',
    es: 'No se pudo realizar el barrido.',
    ar: 'تعذّر إجراء الفحص الشامل.',
  },
  'Aucun document à sceller : le fonds est déjà couvert.': {
    en: 'No document to seal: the holdings are already covered.',
    es: 'Ningún documento que sellar: el fondo ya está cubierto.',
    ar: 'لا توجد وثائق للختم: الرصيد مشمول بالكامل.',
  },
  'Scellement impossible.': {
    en: 'Unable to seal.',
    es: 'No se pudo sellar.',
    ar: 'تعذّر الختم.',
  },
  'Sceller les documents non scellés ?': {
    en: 'Seal the unsealed documents?',
    es: '¿Sellar los documentos sin sellar?',
    ar: 'هل تريد ختم الوثائق غير المختومة؟',
  },
  'Chacun recevra une signature et une date du serveur. Un scellement ne peut pas être annulé depuis l’application.': {
    en: 'Each will receive a signature and a date from the server. A seal cannot be undone from the application.',
    es: 'Cada uno recibirá una firma y una fecha del servidor. Un sellado no se puede deshacer desde la aplicación.',
    ar: 'ستحصل كل وثيقة على توقيع وتاريخ من الخادم. لا يمكن التراجع عن الختم من التطبيق.',
  },
  'Sceller': {
    en: 'Seal',
    es: 'Sellar',
    ar: 'ختم',
  },
  'Constaté le': {
    en: 'Recorded on',
    es: 'Constatado el',
    ar: 'تاريخ المعاينة',
  },
  'Intégrité non garantie': {
    en: 'Integrity not guaranteed',
    es: 'Integridad no garantizada',
    ar: 'السلامة غير مضمونة',
  },
  'Intégrité du fonds': {
    en: 'Collection integrity',
    es: 'Integridad del fondo',
    ar: 'سلامة الأرشيف',
  },
  'Arrêt demandé…': {
    en: 'Stop requested…',
    es: 'Parada solicitada…',
    ar: 'تم طلب الإيقاف…',
  },
  'Arrêter après la tranche en cours': {
    en: 'Stop after the current batch',
    es: 'Detener tras el lote en curso',
    ar: 'الإيقاف بعد الدفعة الجارية',
  },
  'Contrôler tout le fonds': {
    en: 'Check the whole holdings',
    es: 'Controlar todo el fondo',
    ar: 'فحص الرصيد بالكامل',
  },
  'Tous les documents sont déjà scellés.': {
    en: 'All documents are already sealed.',
    es: 'Todos los documentos ya están sellados.',
    ar: 'جميع الوثائق مختومة بالفعل.',
  },
  'Sceller les documents non scellés': {
    en: 'Seal the unsealed documents',
    es: 'Sellar los documentos sin sellar',
    ar: 'ختم الوثائق غير المختومة',
  },
  'Les indicateurs du fonds n’ont pas pu être chargés : aucun chiffre ci-dessous n’est fiable.': {
    en: 'The holdings indicators could not be loaded: none of the figures below is reliable.',
    es: 'No se pudieron cargar los indicadores del fondo: ninguna de las cifras siguientes es fiable.',
    ar: 'تعذّر تحميل مؤشرات الرصيد: لا يمكن الوثوق بأي رقم أدناه.',
  },
  'Documents au fonds': {
    en: 'Documents in the holdings',
    es: 'Documentos en el fondo',
    ar: 'الوثائق في الرصيد',
  },
  'Empreintes posées': {
    en: 'Fingerprints set',
    es: 'Huellas registradas',
    ar: 'البصمات المسجّلة',
  },
  'Une empreinte (SHA-256) est un code calculé à partir du contenu du fichier : il change si le fichier change. Elle rend le fichier MESURABLE. Elle est posée automatiquement à l’entrée au coffre ; un document plus ancien la reçoit à son premier contrôle.': {
    en: 'A fingerprint (SHA-256) is a code computed from the file’s content: it changes if the file changes. It makes the file MEASURABLE. It is set automatically when the file enters the vault; an older document receives it at its first check.',
    es: 'Una huella (SHA-256) es un código calculado a partir del contenido del archivo: cambia si el archivo cambia. Hace que el archivo sea MEDIBLE. Se registra automáticamente al entrar en la bóveda; un documento más antiguo la recibe en su primer control.',
    ar: 'البصمة (SHA-256) رمز يُحسب من محتوى الملف: يتغيّر إذا تغيّر الملف. وهي تجعل الملف قابلاً للقياس. تُسجَّل تلقائيًا عند دخول الملف إلى الخزنة، أما الوثيقة الأقدم فتحصل عليها عند أول فحص لها.',
  },
  'Documents vérifiés': {
    en: 'Documents verified',
    es: 'Documentos verificados',
    ar: 'الوثائق التي جرى التحقق منها',
  },
  'Vérifié = on a relu le binaire (le fichier archivé lui-même) sur le coffre et comparé son empreinte. C’est ce chiffre, et non les empreintes posées, qui dit ce qu’on a réellement contrôlé.': {
    en: 'Verified = the binary (the archived file itself) was re-read from the vault and its fingerprint compared. This figure, not the fingerprints set, tells what was actually checked.',
    es: 'Verificado = se ha vuelto a leer el binario (el propio archivo archivado) en la bóveda y se ha comparado su huella. Esta cifra, y no las huellas registradas, indica lo que se ha controlado realmente.',
    ar: 'التحقق يعني أنه أُعيدت قراءة الملف الثنائي (الملف المؤرشف نفسه) من الخزنة وقورنت بصمته. هذا الرقم، وليس البصمات المسجّلة، هو ما يدل على ما جرى فحصه فعلًا.',
  },
  'Non conformes': {
    en: 'Non-compliant',
    es: 'No conformes',
    ar: 'غير مطابقة',
  },
  'Documents scellés': {
    en: 'Documents sealed',
    es: 'Documentos sellados',
    ar: 'الوثائق المختومة',
  },
  'Scellé = signé et daté par le serveur. C’est automatique à l’acquisition et à la validation de l’indexation ; les documents plus anciens se rattrapent avec le bouton « Sceller les documents non scellés ».': {
    en: 'Sealed = signed and dated by the server. This is automatic at acquisition and when indexing is validated; older documents are caught up with the “Seal the unsealed documents” button.',
    es: 'Sellado = firmado y fechado por el servidor. Es automático en la adquisición y en la validación de la indexación; los documentos más antiguos se regularizan con el botón «Sellar los documentos sin sellar».',
    ar: 'مختوم = موقَّع ومؤرَّخ من الخادم. يتم ذلك تلقائيًا عند الاستحواذ وعند اعتماد الفهرسة؛ أما الوثائق الأقدم فتُستدرك بزر «ختم الوثائق غير المختومة».',
  },
  'Le fonds est parcouru par tranches de {tranche} documents, les jamais contrôlés d’abord. Vous pouvez arrêter à tout moment : ce qui est déjà contrôlé reste acquis.': {
    en: 'The holdings are processed in batches of {tranche} documents, never-checked ones first. You can stop at any time: what has already been checked remains valid.',
    es: 'El fondo se recorre por lotes de {tranche} documentos, empezando por los nunca controlados. Puede detenerlo en cualquier momento: lo ya controlado queda registrado.',
    ar: 'يُفحص الرصيد على دفعات من {tranche} وثيقة، مع البدء بالوثائق التي لم تُفحص قط. يمكنك الإيقاف في أي وقت: ما تم فحصه يبقى معتمدًا.',
  },
  'Relancez le balayage : il reprend là où il s’est arrêté.': {
    en: 'Run the sweep again: it resumes where it stopped.',
    es: 'Vuelva a lanzar el barrido: se reanuda donde se detuvo.',
    ar: 'أعد تشغيل الفحص الشامل: يستأنف من حيث توقف.',
  },
  'Le fonds n’a pas été parcouru en entier. Relancez le balayage : il reprend par les documents dont le contrôle est le plus ancien.': {
    en: 'The holdings were not fully processed. Run the sweep again: it resumes with the documents whose last check is the oldest.',
    es: 'El fondo no se ha recorrido por completo. Vuelva a lanzar el barrido: se reanuda por los documentos cuyo control es más antiguo.',
    ar: 'لم يُفحص الرصيد بالكامل. أعد تشغيل الفحص الشامل: يستأنف بالوثائق الأقدم فحصًا.',
  },
  'Documents non conformes': {
    en: 'Non-compliant documents',
    es: 'Documentos no conformes',
    ar: 'الوثائق غير المطابقة',
  },
  'Le binaire (le fichier archivé lui-même) a changé sur le coffre depuis son archivage, ou il a disparu. Ouvrez la fiche pour voir quel fichier est en cause.': {
    en: 'The binary (the archived file itself) has changed in the vault since it was archived, or has disappeared. Open the record to see which file is involved.',
    es: 'El binario (el propio archivo archivado) ha cambiado en la bóveda desde su archivo, o ha desaparecido. Abra la ficha para ver qué archivo está afectado.',
    ar: 'تغيّر الملف الثنائي (الملف المؤرشف نفسه) في الخزنة منذ أرشفته، أو اختفى. افتح البطاقة لمعرفة الملف المعني.',
  },
  'que signale cette liste ?': {
    en: 'what does this list report?',
    es: '¿qué indica esta lista?',
    ar: 'ماذا تُبلغ هذه القائمة؟',
  },
  'Chargement des documents non conformes…': {
    en: 'Loading non-compliant documents…',
    es: 'Cargando los documentos no conformes…',
    ar: 'جارٍ تحميل الوثائق غير المطابقة…',
  },
  'La liste des documents non conformes n’a pas pu être chargée': {
    en: 'The list of non-compliant documents could not be loaded',
    es: 'No se pudo cargar la lista de documentos no conformes',
    ar: 'تعذّر تحميل قائمة الوثائق غير المطابقة',
  },
  'Aucun écart constaté': {
    en: 'No discrepancy found',
    es: 'Ninguna discrepancia constatada',
    ar: 'لم تُسجَّل أي فروقات',
  },
  'Sur les documents déjà contrôlés — il en reste à passer en revue.': {
    en: 'Among the documents already checked — some remain to be reviewed.',
    es: 'Entre los documentos ya controlados: aún quedan por revisar.',
    ar: 'ضمن الوثائق التي فُحصت بالفعل — وما زالت هناك وثائق تنتظر المراجعة.',
  },
  'Sur l’ensemble des documents du fonds, tous contrôlés.': {
    en: 'Across all documents in the holdings, all checked.',
    es: 'En el conjunto de los documentos del fondo, todos controlados.',
    ar: 'على مستوى جميع وثائق الرصيد، وقد فُحصت كلها.',
  },
  'Ce que ce contrôle établit': {
    en: 'What this check establishes',
    es: 'Lo que establece este control',
    ar: 'ما يثبته هذا الفحص',
  },
  'Le balayage relit chaque binaire (le fichier archivé lui-même) sur le coffre et compare son empreinte SHA-256 (un code calculé à partir du contenu du fichier : il change dès que le fichier change) à celle enregistrée. Il parcourt le fonds par tranches de {tranche} documents, en commençant par ceux qui n’ont jamais été contrôlés — le découpage évite de tenir le serveur des minutes durant sur un fonds volumineux, mais les tranches s’enchaînent seules jusqu’au bout.': {
    en: 'The sweep re-reads each binary (the archived file itself) from the vault and compares its SHA-256 fingerprint (a code computed from the file’s content: it changes as soon as the file changes) with the one on record. It goes through the holdings in batches of {tranche} documents, starting with those never checked — the split avoids tying up the server for minutes on a large holdings, but the batches follow one another automatically to the end.',
    es: 'El barrido vuelve a leer cada binario (el propio archivo archivado) en la bóveda y compara su huella SHA-256 (un código calculado a partir del contenido del archivo: cambia en cuanto el archivo cambia) con la registrada. Recorre el fondo por lotes de {tranche} documentos, empezando por los que nunca se han controlado: la división evita ocupar el servidor durante minutos en un fondo voluminoso, pero los lotes se encadenan solos hasta el final.',
    ar: 'يعيد الفحص الشامل قراءة كل ملف ثنائي (الملف المؤرشف نفسه) من الخزنة ويقارن بصمته SHA-256 (رمز يُحسب من محتوى الملف ويتغيّر بمجرد تغيّر الملف) بالبصمة المسجّلة. ويمرّ على الرصيد على دفعات من {tranche} وثيقة، بادئًا بالوثائق التي لم تُفحص قط — فالتقسيم يتجنب إشغال الخادم لدقائق على رصيد كبير، لكن الدفعات تتتابع تلقائيًا حتى النهاية.',
  },
  'Un document sans empreinte de référence — cas de documents plus anciens — la reçoit à son premier passage. Cela authentifie les contrôles suivants, mais n’établit rien sur le passé du fichier. Le scellement est une opération distincte : bouton « Sceller les documents non scellés » ci-dessus, ou onglet « Sécurité et conformité » d’une fiche.': {
    en: 'A document without a reference fingerprint — the case for older documents — receives one on its first pass. This authenticates the following checks, but establishes nothing about the file’s past. Sealing is a separate operation: the “Seal the unsealed documents” button above, or the “Security and compliance” tab of a record.',
    es: 'Un documento sin huella de referencia —caso de los documentos más antiguos— la recibe en su primer paso. Esto autentica los controles siguientes, pero no establece nada sobre el pasado del archivo. El sellado es una operación distinta: botón «Sellar los documentos sin sellar» de arriba, o pestaña «Seguridad y conformidad» de una ficha.',
    ar: 'الوثيقة التي لا تملك بصمة مرجعية — وهي حال الوثائق الأقدم — تحصل عليها عند أول مرور. وهذا يوثّق الفحوص اللاحقة، لكنه لا يثبت شيئًا عن ماضي الملف. أما الختم فعملية منفصلة: زر «ختم الوثائق غير المختومة» أعلاه، أو تبويب «الأمان والامتثال» في بطاقة الوثيقة.',
  },
  '{count} documents NON conformes — voir la liste ci-dessous.': {
    en: {
        one: '{count} NON-compliant document — see the list below.',
        other: '{count} NON-compliant documents — see the list below.',
      },
    es: {
        one: '{count} documento NO conforme: vea la lista siguiente.',
        other: '{count} documentos NO conformes: vea la lista siguiente.',
      },
    ar: {
        zero: '{count} وثيقة غير مطابقة — راجع القائمة أدناه.',
        one: 'وثيقة واحدة غير مطابقة — راجع القائمة أدناه.',
        two: 'وثيقتان غير مطابقتين — راجع القائمة أدناه.',
        few: '{count} وثائق غير مطابقة — راجع القائمة أدناه.',
        many: '{count} وثيقة غير مطابقة — راجع القائمة أدناه.',
        other: '{count} وثيقة غير مطابقة — راجع القائمة أدناه.',
      },
  },
  'Balayage interrompu après {count} documents contrôlés.': {
    en: {
        one: 'Sweep interrupted after {count} document checked.',
        other: 'Sweep interrupted after {count} documents checked.',
      },
    es: {
        one: 'Barrido interrumpido tras {count} documento controlado.',
        other: 'Barrido interrumpido tras {count} documentos controlados.',
      },
    ar: {
        zero: 'توقف الفحص الشامل بعد فحص {count} وثيقة.',
        one: 'توقف الفحص الشامل بعد فحص وثيقة واحدة.',
        two: 'توقف الفحص الشامل بعد فحص وثيقتين.',
        few: 'توقف الفحص الشامل بعد فحص {count} وثائق.',
        many: 'توقف الفحص الشامل بعد فحص {count} وثيقة.',
        other: 'توقف الفحص الشامل بعد فحص {count} وثيقة.',
      },
  },
  '{count} documents contrôlés, tous conformes.': {
    en: {
        one: '{count} document checked, compliant.',
        other: '{count} documents checked, all compliant.',
      },
    es: {
        one: '{count} documento controlado, conforme.',
        other: '{count} documentos controlados, todos conformes.',
      },
    ar: {
        zero: 'تم فحص {count} وثيقة وجميعها مطابقة.',
        one: 'تم فحص وثيقة واحدة وهي مطابقة.',
        two: 'تم فحص وثيقتين وكلتاهما مطابقة.',
        few: 'تم فحص {count} وثائق وجميعها مطابقة.',
        many: 'تم فحص {count} وثيقة وجميعها مطابقة.',
        other: 'تم فحص {count} وثيقة وجميعها مطابقة.',
      },
  },
  '{count} documents scellés.': {
    en: {
        one: '{count} document sealed.',
        other: '{count} documents sealed.',
      },
    es: {
        one: '{count} documento sellado.',
        other: '{count} documentos sellados.',
      },
    ar: {
        zero: 'تم ختم {count} وثيقة.',
        one: 'تم ختم وثيقة واحدة.',
        two: 'تم ختم وثيقتين.',
        few: 'تم ختم {count} وثائق.',
        many: 'تم ختم {count} وثيقة.',
        other: 'تم ختم {count} وثيقة.',
      },
  },
  '{count} documents ne sont pas encore scellés.': {
    en: {
        one: '{count} document is not sealed yet.',
        other: '{count} documents are not sealed yet.',
      },
    es: {
        one: '{count} documento aún no está sellado.',
        other: '{count} documentos aún no están sellados.',
      },
    ar: {
        zero: '{count} وثيقة لم تُختم بعد.',
        one: 'وثيقة واحدة لم تُختم بعد.',
        two: 'وثيقتان لم تُختما بعد.',
        few: '{count} وثائق لم تُختم بعد.',
        many: '{count} وثيقة لم تُختم بعد.',
        other: '{count} وثيقة لم تُختم بعد.',
      },
  },
  'Contrôle en cours : {faits} / {count} documents': {
    en: {
        one: 'Check in progress: {faits} / {count} document',
        other: 'Check in progress: {faits} / {count} documents',
      },
    es: {
        one: 'Control en curso: {faits} / {count} documento',
        other: 'Control en curso: {faits} / {count} documentos',
      },
    ar: {
        zero: 'الفحص جارٍ: {faits} / {count} وثيقة',
        one: 'الفحص جارٍ: {faits} / وثيقة واحدة',
        two: 'الفحص جارٍ: {faits} / وثيقتين',
        few: 'الفحص جارٍ: {faits} / {count} وثائق',
        many: 'الفحص جارٍ: {faits} / {count} وثيقة',
        other: 'الفحص جارٍ: {faits} / {count} وثيقة',
      },
  },
  'Scellement : {count} documents scellés': {
    en: {
        one: 'Sealing: {count} document sealed',
        other: 'Sealing: {count} documents sealed',
      },
    es: {
        one: 'Sellado: {count} documento sellado',
        other: 'Sellado: {count} documentos sellados',
      },
    ar: {
        zero: 'الختم: تم ختم {count} وثيقة',
        one: 'الختم: تم ختم وثيقة واحدة',
        two: 'الختم: تم ختم وثيقتين',
        few: 'الختم: تم ختم {count} وثائق',
        many: 'الختم: تم ختم {count} وثيقة',
        other: 'الختم: تم ختم {count} وثيقة',
      },
  },
  '{count} documents restent non scellés.': {
    en: {
        one: '{count} document remains unsealed.',
        other: '{count} documents remain unsealed.',
      },
    es: {
        one: '{count} documento sigue sin sellar.',
        other: '{count} documentos siguen sin sellar.',
      },
    ar: {
        zero: 'تبقى {count} وثيقة غير مختومة.',
        one: 'تبقى وثيقة واحدة غير مختومة.',
        two: 'تبقى وثيقتان غير مختومتين.',
        few: 'تبقى {count} وثائق غير مختومة.',
        many: 'تبقى {count} وثيقة غير مختومة.',
        other: 'تبقى {count} وثيقة غير مختومة.',
      },
  },
  '{count} échecs : {ids}. Un document sans empreinte de référence ne peut pas être scellé — lancez d’abord un contrôle.': {
    en: {
        one: '{count} failure: {ids}. A document without a reference fingerprint cannot be sealed — run a check first.',
        other: '{count} failures: {ids}. A document without a reference fingerprint cannot be sealed — run a check first.',
      },
    es: {
        one: '{count} fallo: {ids}. Un documento sin huella de referencia no se puede sellar: lance primero un control.',
        other: '{count} fallos: {ids}. Un documento sin huella de referencia no se puede sellar: lance primero un control.',
      },
    ar: {
        zero: '{count} إخفاقًا: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
        one: 'إخفاق واحد: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
        two: 'إخفاقان: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
        few: '{count} إخفاقات: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
        many: '{count} إخفاقًا: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
        other: '{count} إخفاقًا: {ids}. لا يمكن ختم وثيقة لا تملك بصمة مرجعية — شغّل الفحص أولًا.',
      },
  },
  'Balayage interrompu : {count} documents contrôlés': {
    en: {
        one: 'Sweep interrupted: {count} document checked',
        other: 'Sweep interrupted: {count} documents checked',
      },
    es: {
        one: 'Barrido interrumpido: {count} documento controlado',
        other: 'Barrido interrumpido: {count} documentos controlados',
      },
    ar: {
        zero: 'توقف الفحص الشامل: تم فحص {count} وثيقة',
        one: 'توقف الفحص الشامل: تم فحص وثيقة واحدة',
        two: 'توقف الفحص الشامل: تم فحص وثيقتين',
        few: 'توقف الفحص الشامل: تم فحص {count} وثائق',
        many: 'توقف الفحص الشامل: تم فحص {count} وثيقة',
        other: 'توقف الفحص الشامل: تم فحص {count} وثيقة',
      },
  },
  'Fonds contrôlé : {count} documents': {
    en: {
        one: 'Holdings checked: {count} document',
        other: 'Holdings checked: {count} documents',
      },
    es: {
        one: 'Fondo controlado: {count} documento',
        other: 'Fondo controlado: {count} documentos',
      },
    ar: {
        zero: 'تم فحص الرصيد: {count} وثيقة',
        one: 'تم فحص الرصيد: وثيقة واحدة',
        two: 'تم فحص الرصيد: وثيقتان',
        few: 'تم فحص الرصيد: {count} وثائق',
        many: 'تم فحص الرصيد: {count} وثيقة',
        other: 'تم فحص الرصيد: {count} وثيقة',
      },
  },
  '{count} conformes': {
    en: {
        one: '{count} compliant',
        other: '{count} compliant',
      },
    es: {
        one: '{count} conforme',
        other: '{count} conformes',
      },
    ar: {
        zero: '{count} وثيقة مطابقة',
        one: 'وثيقة واحدة مطابقة',
        two: 'وثيقتان مطابقتان',
        few: '{count} وثائق مطابقة',
        many: '{count} وثيقة مطابقة',
        other: '{count} وثيقة مطابقة',
      },
  },
  '{count} non conformes': {
    en: {
        one: '{count} non-compliant',
        other: '{count} non-compliant',
      },
    es: {
        one: '{count} no conforme',
        other: '{count} no conformes',
      },
    ar: {
        zero: '{count} وثيقة غير مطابقة',
        one: 'وثيقة واحدة غير مطابقة',
        two: 'وثيقتان غير مطابقتين',
        few: '{count} وثائق غير مطابقة',
        many: '{count} وثيقة غير مطابقة',
        other: '{count} وثيقة غير مطابقة',
      },
  },
  '{count} empreintes de référence posées': {
    en: {
        one: '{count} reference fingerprint set',
        other: '{count} reference fingerprints set',
      },
    es: {
        one: '{count} huella de referencia registrada',
        other: '{count} huellas de referencia registradas',
      },
    ar: {
        zero: '{count} بصمة مرجعية مسجّلة',
        one: 'بصمة مرجعية واحدة مسجّلة',
        two: 'بصمتان مرجعيتان مسجّلتان',
        few: '{count} بصمات مرجعية مسجّلة',
        many: '{count} بصمة مرجعية مسجّلة',
        other: '{count} بصمة مرجعية مسجّلة',
      },
  },
  '{count} documents n’ont encore jamais été contrôlés.': {
    en: {
        one: '{count} document has never been checked yet.',
        other: '{count} documents have never been checked yet.',
      },
    es: {
        one: '{count} documento aún no se ha controlado nunca.',
        other: '{count} documentos aún no se han controlado nunca.',
      },
    ar: {
        zero: '{count} وثيقة لم تُفحص بعد قط.',
        one: 'وثيقة واحدة لم تُفحص بعد قط.',
        two: 'وثيقتان لم تُفحصا بعد قط.',
        few: '{count} وثائق لم تُفحص بعد قط.',
        many: '{count} وثيقة لم تُفحص بعد قط.',
        other: '{count} وثيقة لم تُفحص بعد قط.',
      },
  },
  '{count} documents n’ont pas pu être contrôlés (erreur technique) : {ids}.': {
    en: {
        one: '{count} document could not be checked (technical error): {ids}.',
        other: '{count} documents could not be checked (technical error): {ids}.',
      },
    es: {
        one: 'No se pudo controlar {count} documento (error técnico): {ids}.',
        other: 'No se pudieron controlar {count} documentos (error técnico): {ids}.',
      },
    ar: {
        zero: 'تعذّر فحص {count} وثيقة (خطأ تقني): {ids}.',
        one: 'تعذّر فحص وثيقة واحدة (خطأ تقني): {ids}.',
        two: 'تعذّر فحص وثيقتين (خطأ تقني): {ids}.',
        few: 'تعذّر فحص {count} وثائق (خطأ تقني): {ids}.',
        many: 'تعذّر فحص {count} وثيقة (خطأ تقني): {ids}.',
        other: 'تعذّر فحص {count} وثيقة (خطأ تقني): {ids}.',
      },
  },
  'Non sélectionnable : DUA non échue': {
    en: 'Cannot be selected: retention period not expired',
    es: 'No seleccionable: plazo de conservación no vencido',
    ar: 'غير قابل للتحديد: لم تنتهِ مدة الحفظ الإداري',
  },
  'Au moins un document sélectionné est gelé ou sa DUA n’est pas échue. Aucun document n’a été épuré.': {
    en: 'At least one selected document is frozen or its retention period has not expired. No document was purged.',
    es: 'Al menos un documento seleccionado está congelado o su plazo de conservación no ha vencido. No se ha depurado ningún documento.',
    ar: 'وثيقة محددة واحدة على الأقل مجمَّدة أو لم تنتهِ مدة حفظها الإداري. لم تُتلَف أي وثيقة.',
  },
  'Un mode de destruction actif porte déjà ce libellé.': {
    en: 'An active destruction method already has this label.',
    es: 'Un modo de destrucción activo ya tiene esta denominación.',
    ar: 'توجد طريقة إتلاف نشطة تحمل هذه التسمية.',
  },
  'Un sort final actif porte déjà ce libellé.': {
    en: 'An active final disposition already has this label.',
    es: 'Un destino final activo ya tiene esta denominación.',
    ar: 'يوجد مصير نهائي نشط يحمل هذه التسمية.',
  },
  'Un motif de prêt actif porte déjà ce libellé.': {
    en: 'An active lending reason already has this label.',
    es: 'Un motivo de préstamo activo ya tiene esta denominación.',
    ar: 'يوجد سبب إعارة نشط يحمل هذه التسمية.',
  },
  'Une métadonnée active porte déjà ce libellé.': {
    en: 'An active metadata field already has this label.',
    es: 'Un metadato activo ya tiene esta denominación.',
    ar: 'توجد بيانات وصفية نشطة تحمل هذه التسمية.',
  },
  'Cette métadonnée a déjà une valeur portant ce libellé.': {
    en: 'This metadata field already has a value with this label.',
    es: 'Este metadato ya tiene un valor con esta denominación.',
    ar: 'لدى هذه البيانات الوصفية قيمة تحمل هذه التسمية بالفعل.',
  },
} satisfies Messages;

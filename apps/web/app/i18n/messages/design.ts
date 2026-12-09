import type { Messages } from '../types';

/**
 * Traductions de la zone « design » (lot 5).
 * Les entrées marquées « déjà ailleurs » reprennent à l'identique la traduction d'une autre zone
 * (test de cohérence : même clé, même traduction). Les noms de jetons (primary, bgLayout…), de
 * polices et de composants (StatTile, StatusTile) ne sont pas traduits.
 */
export default {
  // --- Données de démonstration -----------------------------------------------------------------
  'Facture fournisseur 2026-0812': { en: 'Supplier invoice 2026-0812', es: 'Factura de proveedor 2026-0812', ar: 'فاتورة مورّد 2026-0812' },
  Facture: { en: 'Invoice', es: 'Factura', ar: 'فاتورة' },
  'Marché public — avenant n°2': { en: 'Public contract — amendment no. 2', es: 'Contrato público — adenda n.º 2', ar: 'صفقة عمومية — الملحق رقم 2' },
  Contrat: { en: 'Contract', es: 'Contrato', ar: 'عقد' },
  'Courrier préfecture — réponse': { en: 'Prefecture letter — reply', es: 'Carta de la prefectura — respuesta', ar: 'مراسلة الولاية — الرد' },
  Courrier: { en: 'Mail', es: 'Correspondencia', ar: 'المراسلة' },
  'PV du conseil du 15 juin': { en: 'Minutes of the 15 June council meeting', es: 'Acta del consejo del 15 de junio', ar: 'محضر اجتماع المجلس بتاريخ 15 يونيو' },
  'Procès-verbal': { en: 'Minutes', es: 'Acta', ar: 'محضر' },
  // déjà ailleurs (admin)
  Libellé: { en: 'Label', es: 'Etiqueta', ar: 'التسمية' },
  Type: { en: 'Type', es: 'Tipo', ar: 'النوع' },
  // déjà ailleurs (search)
  'Enregistré le': { en: 'Recorded on', es: 'Registrado el', ar: 'تاريخ التسجيل' },

  // --- En-tête et palette -----------------------------------------------------------------------
  'Design system Registre': { en: 'Registre design system', es: 'Sistema de diseño Registre', ar: 'نظام التصميم Registre' },
  Succès: { en: 'Success', es: 'Éxito', ar: 'نجاح' },
  Info: { en: 'Info', es: 'Información', ar: 'معلومة' },
  Alerte: { en: 'Warning', es: 'Alerta', ar: 'تنبيه' },
  Danger: { en: 'Danger', es: 'Peligro', ar: 'خطر' },
  'Palette (thème clair — les valeurs sombres sont dans colorsDark)': {
    en: 'Palette (light theme — dark values are in colorsDark)',
    es: 'Paleta (tema claro — los valores oscuros están en colorsDark)',
    ar: 'لوحة الألوان (السمة الفاتحة — القيم الداكنة في colorsDark)',
  },
  "Règle d'or §4.1 : les sémantiques VIVES ne portent jamais de texte (pastilles, icônes, remplissages) ; tout texte d'état et tout fond de badge passe par les dérivés FORTS AA.":
    {
      en: 'Golden rule §4.1: VIVID semantic colors never carry text (dots, icons, fills); all status text and every badge background uses the STRONG AA derivatives.',
      es: 'Regla de oro §4.1: los colores semánticos VIVOS nunca llevan texto (puntos, iconos, rellenos); todo texto de estado y todo fondo de insignia usa los derivados FUERTES AA.',
      ar: 'القاعدة الذهبية §4.1: الألوان الدلالية الزاهية لا تحمل نصًا أبدًا (نقاط وأيقونات وتعبئات)؛ وكل نص حالة وكل خلفية شارة تستخدم المشتقات القوية AA.',
    },
  'Sémantiques : forte (texte + badge) vs vive (surface seule)': {
    en: 'Semantic colors: strong (text + badge) vs vivid (surface only)',
    es: 'Colores semánticos: fuerte (texto + insignia) frente a vivo (solo superficie)',
    ar: 'الألوان الدلالية: القوية (نص + شارة) مقابل الزاهية (سطح فقط)',
  },
  '{name} — forte': { en: '{name} — strong', es: '{name} — fuerte', ar: '{name} — قوي' },
  'texte OK (≥ 4,5:1)': { en: 'text OK (≥ 4.5:1)', es: 'texto OK (≥ 4,5:1)', ar: 'النص مقبول (≥ 4.5:1)' },
  '{name} — vive': { en: '{name} — vivid', es: '{name} — vivo', ar: '{name} — زاهٍ' },
  'jamais de texte': { en: 'never any text', es: 'nunca texto', ar: 'لا نص أبدًا' },
  'Sombre (extraits)': { en: 'Dark (excerpts)', es: 'Oscuro (extractos)', ar: 'الداكن (مقتطفات)' },
  '{name} (sombre)': { en: '{name} (dark)', es: '{name} (oscuro)', ar: '{name} (داكن)' },

  // --- Typographie ------------------------------------------------------------------------------
  'Typographie — Open Sans': { en: 'Typography — Open Sans', es: 'Tipografía — Open Sans', ar: 'الخطوط — Open Sans' },
  'Graisses 300 / 400 / 600 / 700 uniquement ; Geist Mono pour les cotes et références.': {
    en: 'Weights 300 / 400 / 600 / 700 only; Geist Mono for reference codes and references.',
    es: 'Solo los pesos 300 / 400 / 600 / 700; Geist Mono para las signaturas y referencias.',
    ar: 'الأوزان 300 / 400 / 600 / 700 فقط؛ وخط Geist Mono للرموز والمراجع.',
  },
  'Open Sans 300 — top bar': { en: 'Open Sans 300 — top bar', es: 'Open Sans 300 — barra superior', ar: 'Open Sans 300 — الشريط العلوي' },
  'Open Sans 400 · 14 px — corps, tables, labels': {
    en: 'Open Sans 400 · 14 px — body, tables, labels',
    es: 'Open Sans 400 · 14 px — cuerpo, tablas, etiquetas',
    ar: 'Open Sans 400 · 14 px — النص والجداول والتسميات',
  },
  'Open Sans 400 · 13 px — champs de saisie': {
    en: 'Open Sans 400 · 13 px — input fields',
    es: 'Open Sans 400 · 13 px — campos de entrada',
    ar: 'Open Sans 400 · 13 px — حقول الإدخال',
  },
  'OPEN SANS 600 · 12 PX — BOUTONS': { en: 'OPEN SANS 600 · 12 PX — BUTTONS', es: 'OPEN SANS 600 · 12 PX — BOTONES', ar: 'OPEN SANS 600 · 12 PX — الأزرار' },
  'Open Sans 700 · 16 px — titre de carte': {
    en: 'Open Sans 700 · 16 px — card title',
    es: 'Open Sans 700 · 16 px — título de tarjeta',
    ar: 'Open Sans 700 · 16 px — عنوان البطاقة',
  },
  'Geist Mono — ARR-2026-000814 · N° pièce 042': {
    en: 'Geist Mono — ARR-2026-000814 · Item no. 042',
    es: 'Geist Mono — ARR-2026-000814 · N.º de pieza 042',
    ar: 'Geist Mono — ARR-2026-000814 · رقم القطعة 042',
  },

  // --- Grille de rondeur ------------------------------------------------------------------------
  "Grille de rondeur (règle d'or §4.2)": {
    en: 'Corner-radius grid (golden rule §4.2)',
    es: 'Cuadrícula de redondeo (regla de oro §4.2)',
    ar: 'شبكة استدارة الزوايا (القاعدة الذهبية §4.2)',
  },
  "Champs 8 px · cartes 12 px · boutons 8 px · badges 4 px · modales, dropdowns, popovers, infobulles 12 px · pilules 50 px · avatars cercle. Aucun autre rayon n'existe.":
    {
      en: 'Fields 8 px · cards 12 px · buttons 8 px · badges 4 px · modals, dropdowns, popovers, tooltips 12 px · pills 50 px · avatars circle. No other radius exists.',
      es: 'Campos 8 px · tarjetas 12 px · botones 8 px · insignias 4 px · modales, desplegables, popovers, información sobre herramientas 12 px · píldoras 50 px · avatares circulares. No existe ningún otro radio.',
      ar: 'الحقول 8 px · البطاقات 12 px · الأزرار 8 px · الشارات 4 px · النوافذ المنبثقة والقوائم المنسدلة والنوافذ العائمة والتلميحات 12 px · الأقراص 50 px · الصور الرمزية دائرية. لا يوجد أي نصف قطر آخر.',
    },
  'Champ — {value} px': { en: 'Field — {value} px', es: 'Campo — {value} px', ar: 'حقل — {value} px' },
  Saisie: { en: 'Data entry', es: 'Entrada de datos', ar: 'إدخال البيانات' },
  'Carte — {value} px': { en: 'Card — {value} px', es: 'Tarjeta — {value} px', ar: 'بطاقة — {value} px' },
  'Bouton — {value} px': { en: 'Button — {value} px', es: 'Botón — {value} px', ar: 'زر — {value} px' },
  // déjà ailleurs (admin)
  Enregistrer: { en: 'Save', es: 'Guardar', ar: 'حفظ' },
  'Badge — {value} px': { en: 'Badge — {value} px', es: 'Insignia — {value} px', ar: 'شارة — {value} px' },
  Validé: { en: 'Validated', es: 'Validado', ar: 'معتمد' },
  'Infobulle / Popover — {value} px': {
    en: 'Tooltip / Popover — {value} px',
    es: 'Información sobre herramientas / Popover — {value} px',
    ar: 'تلميح / نافذة عائمة — {value} px',
  },
  'Infobulle {value} px': { en: 'Tooltip {value} px', es: 'Información sobre herramientas {value} px', ar: 'تلميح {value} px' },
  'Popover {value} px': { en: 'Popover {value} px', es: 'Popover {value} px', ar: 'نافذة عائمة {value} px' },
  Aperçu: { en: 'Preview', es: 'Vista previa', ar: 'معاينة' },
  'Dropdown — {value} px': { en: 'Dropdown — {value} px', es: 'Desplegable — {value} px', ar: 'قائمة منسدلة — {value} px' },
  // déjà ailleurs (search)
  Exporter: { en: 'Export', es: 'Exportar', ar: 'تصدير' },
  'Modale — {value} px': { en: 'Modal — {value} px', es: 'Modal — {value} px', ar: 'نافذة منبثقة — {value} px' },
  'Ouvrir la modale': { en: 'Open the modal', es: 'Abrir el modal', ar: 'فتح النافذة المنبثقة' },
  'Pilule — 50 px': { en: 'Pill — 50 px', es: 'Píldora — 50 px', ar: 'قرص — 50 px' },
  '12 résultats': { en: '12 results', es: '12 resultados', ar: '12 نتيجة' },
  'Avatar — cercle': { en: 'Avatar — circle', es: 'Avatar — círculo', ar: 'صورة رمزية — دائرة' },
  'Modale de démonstration': { en: 'Demonstration modal', es: 'Modal de demostración', ar: 'نافذة منبثقة توضيحية' },
  // déjà ailleurs (admin)
  Fermer: { en: 'Close', es: 'Cerrar', ar: 'إغلاق' },
  'Rayon {value} px, ombre portée réservée aux surfaces flottantes.': {
    en: 'Radius {value} px, drop shadow reserved for floating surfaces.',
    es: 'Radio {value} px, sombra proyectada reservada a las superficies flotantes.',
    ar: 'نصف القطر {value} px، والظل المسقط مخصص للأسطح العائمة.',
  },

  // --- Signatures du thème ----------------------------------------------------------------------
  'Signatures du thème': { en: 'Theme signatures', es: 'Firmas del tema', ar: 'سمات التصميم المميّزة' },
  '1 · Barre supérieure posée sur le fond de page ({color}), un filet pour seule limite': {
    en: '1 · Top bar set on the page background ({color}), a thin rule as its only boundary',
    es: '1 · Barra superior apoyada en el fondo de página ({color}), con un filete como único límite',
    ar: '1 · الشريط العلوي موضوع على خلفية الصفحة ({color})، وخط رفيع هو حدّه الوحيد',
  },
  '2 · Écran courant : aplat de toile, libellé blanc ({color})': {
    en: '2 · Current screen: solid canvas fill, white label ({color})',
    es: '2 · Pantalla actual: relleno liso de lienzo, etiqueta blanca ({color})',
    ar: '2 · الشاشة الحالية: تعبئة صلبة بلون القماش، وتسمية بيضاء ({color})',
  },
  '3 · Marge numérotée : le numéro à gauche du double filet rouge': {
    en: '3 · Numbered margin: the number beside the double red rule',
    es: '3 · Margen numerado: el número junto al doble filete rojo',
    ar: '3 · الهامش المرقّم: الرقم إلى جانب الخط الأحمر المزدوج',
  },
  '4 · Carte plate bordée : bordure fine, {emphasis} — la hiérarchie vient du fond de page, pas des ombres.': {
    en: '4 · Flat bordered card: thin border, {emphasis} — hierarchy comes from the page background, not from shadows.',
    es: '4 · Tarjeta plana con borde: borde fino, {emphasis} — la jerarquía viene del fondo de página, no de las sombras.',
    ar: '4 · بطاقة مسطحة ذات حدود: حدّ رفيع، {emphasis} — يأتي التسلسل الهرمي من خلفية الصفحة لا من الظلال.',
  },
  'aucune ombre': { en: 'no shadow', es: 'sin sombra', ar: 'بلا ظل' },
  '5 · Coins nets (section précédente) · 6 · États en pastille + libellé :': {
    en: '5 · Sharp corners (previous section) · 6 · Statuses as a dot + label:',
    es: '5 · Esquinas nítidas (sección anterior) · 6 · Estados como punto + etiqueta:',
    ar: '5 · زوايا حادة (القسم السابق) · 6 · الحالات بنقطة + تسمية:',
  },
  'et pastilles vives sans texte :': { en: 'and vivid dots without text:', es: 'y puntos vivos sin texto:', ar: 'ونقاط زاهية بلا نص:' },

  // --- Tables -----------------------------------------------------------------------------------
  'Tables — deux densités (§4.4)': { en: 'Tables — two densities (§4.4)', es: 'Tablas — dos densidades (§4.4)', ar: 'الجداول — كثافتان (§4.4)' },
  'Production (size=small, lignes 32-36 px) pour les files et recherches ; consultation (middle, padding 15 px) pour les référentiels et registres.':
    {
      en: 'Production (size=small, rows 32–36 px) for queues and searches; consultation (middle, padding 15 px) for reference lists and registers.',
      es: 'Producción (size=small, filas de 32-36 px) para las colas y búsquedas; consulta (middle, padding de 15 px) para los referenciales y registros.',
      ar: 'الإنتاج (size=small، صفوف 32-36 px) لقوائم الانتظار وعمليات البحث؛ والاطلاع (middle، حشو 15 px) للمراجع والسجلات.',
    },
  'Production — size="small"': { en: 'Production — size="small"', es: 'Producción — size="small"', ar: 'الإنتاج — size="small"' },
  'Consultation — size="middle"': { en: 'Consultation — size="middle"', es: 'Consulta — size="middle"', ar: 'الاطلاع — size="middle"' },

  // --- Formulaires ------------------------------------------------------------------------------
  'Formulaires (§6.2)': { en: 'Forms (§6.2)', es: 'Formularios (§6.2)', ar: 'النماذج (§6.2)' },
  "Densité UNIQUE : tous les champs et boutons de l'application sont à 36 px, rayon 8 px, libellés 14 px au-dessus. Le gabarit 46 px n'existe plus nulle part.":
    {
      en: 'SINGLE density: all fields and buttons in the application are 36 px, 8 px radius, 14 px labels above. The 46 px template no longer exists anywhere.',
      es: 'Densidad ÚNICA: todos los campos y botones de la aplicación miden 36 px, con radio de 8 px y etiquetas de 14 px encima. La plantilla de 46 px ya no existe en ningún sitio.',
      ar: 'كثافة واحدة فقط: جميع الحقول والأزرار في التطبيق بارتفاع 36 px ونصف قطر 8 px وتسميات 14 px فوقها. لم يعد قالب 46 px موجودًا في أي مكان.',
    },
  'Objet du courrier': { en: 'Mail subject', es: 'Asunto de la correspondencia', ar: 'موضوع المراسلة' },
  'ex. Demande de subvention': { en: 'e.g. Grant application', es: 'p. ej., Solicitud de subvención', ar: 'مثال: طلب منحة' },
  // déjà ailleurs (admin)
  'Type de document': { en: 'Document type', es: 'Tipo de documento', ar: 'نوع الوثيقة' },
  'Choisir…': { en: 'Choose…', es: 'Elegir…', ar: 'اختر…' },
  'Date du courrier': { en: 'Mail date', es: 'Fecha de la correspondencia', ar: 'تاريخ المراسلة' },

  // --- Tuiles -----------------------------------------------------------------------------------
  'Tuiles de synthèse': { en: 'Summary tiles', es: 'Mosaicos de resumen', ar: 'بطاقات الملخص' },
  'StatTile (pastille décorative) et StatusTile (pastille et chiffre à la couleur d’état) — tuiles de papier.': {
    en: 'StatTile (decorative dot) and StatusTile (dot and figure in the status color) — paper tiles.',
    es: 'StatTile (punto decorativo) y StatusTile (punto y cifra con el color del estado) — mosaicos de papel.',
    ar: 'StatTile (نقطة زخرفية) وStatusTile (نقطة ورقم بلون الحالة) — بطاقات ورقية.',
  },
  'Documents au fonds': { en: 'Documents in the holdings', es: 'Documentos en el fondo', ar: 'الوثائق في الرصيد' },
  'Lots ce mois': { en: 'Batches this month', es: 'Lotes este mes', ar: 'الدفعات هذا الشهر' },
  'Types actifs': { en: 'Active types', es: 'Tipos activos', ar: 'الأنواع النشطة' },
  Exports: { en: 'Exports', es: 'Exportaciones', ar: 'عمليات التصدير' },
  Traités: { en: 'Processed', es: 'Tratados', ar: 'تمت معالجتها' },
  'Échéance proche': { en: 'Due soon', es: 'Vencimiento próximo', ar: 'موعد استحقاق قريب' },
  'En retard': { en: 'Overdue', es: 'Con retraso', ar: 'متأخرة' },
  // déjà ailleurs (connecteurs)
  'En cours': { en: 'In progress', es: 'En curso', ar: 'قيد التنفيذ' },

  // --- Espacement et ombres ---------------------------------------------------------------------
  'Espacement (8 / 16 / 24 / 28) et ombres': {
    en: 'Spacing (8 / 16 / 24 / 28) and shadows',
    es: 'Espaciado (8 / 16 / 24 / 28) y sombras',
    ar: 'التباعد (8 / 16 / 24 / 28) والظلال',
  },
  "Une seule échelle d'espacement ; cartes sans ombre, popovers 0 3px 21px.": {
    en: 'A single spacing scale; cards without shadow, popovers 0 3px 21px.',
    es: 'Una única escala de espaciado; tarjetas sin sombra, popovers 0 3px 21px.',
    ar: 'مقياس تباعد واحد؛ بطاقات بلا ظل، ونوافذ عائمة 0 3px 21px.',
  },
  'Carte plate — aucune ombre': { en: 'Flat card — no shadow', es: 'Tarjeta plana — sin sombra', ar: 'بطاقة مسطحة — بلا ظل' },
  'Surface flottante — 0 3px 21px': { en: 'Floating surface — 0 3px 21px', es: 'Superficie flotante — 0 3px 21px', ar: 'سطح عائم — 0 3px 21px' },
} satisfies Messages;

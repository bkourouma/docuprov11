import type { Messages } from '../types';

/** Traductions de la zone « tenant-auth » (socle multi-tenant, lot G) : clé = texte français. Voir ../README.md. */
export default {
  // --- Erreurs d'authentification (par code) ---
  "L'accès de votre organisation est suspendu.": {
    en: 'Your organization’s access is suspended.',
    es: 'El acceso de su organización está suspendido.',
    ar: 'تم تعليق وصول مؤسستك.',
  },
  'Votre accès à cette organisation est désactivé.': {
    en: 'Your access to this organization is disabled.',
    es: 'Su acceso a esta organización está desactivado.',
    ar: 'تم تعطيل وصولك إلى هذه المؤسسة.',
  },
  'Votre compte est désactivé.': {
    en: 'Your account is disabled.',
    es: 'Su cuenta está desactivada.',
    ar: 'تم تعطيل حسابك.',
  },
  'Votre session a été fermée. Reconnectez-vous.': {
    en: 'Your session has been closed. Sign in again.',
    es: 'Su sesión se ha cerrado. Vuelva a iniciar sesión.',
    ar: 'تم إغلاق جلستك. سجّل الدخول مجددًا.',
  },
  "Aucune organisation n'est accessible avec ce compte.": {
    en: 'No organization is accessible with this account.',
    es: 'Ninguna organización es accesible con esta cuenta.',
    ar: 'لا توجد أي مؤسسة يمكن الوصول إليها بهذا الحساب.',
  },
  "Cette organisation est introuvable ou n'est plus accessible.": {
    en: 'This organization could not be found or is no longer accessible.',
    es: 'Esta organización no se encuentra o ya no es accesible.',
    ar: 'تعذّر العثور على هذه المؤسسة أو لم يعد الوصول إليها متاحًا.',
  },
  'Cette action nécessite une session dans une organisation.': {
    en: 'This action requires a session in an organization.',
    es: 'Esta acción requiere una sesión en una organización.',
    ar: 'يتطلب هذا الإجراء جلسة داخل مؤسسة.',
  },
  "Cette action est réservée à l'exploitant de la plateforme.": {
    en: 'This action is reserved for the platform operator.',
    es: 'Esta acción está reservada al operador de la plataforma.',
    ar: 'هذا الإجراء مخصص لمشغّل المنصة.',
  },
  'Le délai de choix est dépassé. Saisissez de nouveau vos identifiants.': {
    en: 'The time to choose has run out. Enter your credentials again.',
    es: 'Se agotó el tiempo para elegir. Introduzca de nuevo sus credenciales.',
    ar: 'انتهت مهلة الاختيار. أدخل بيانات الدخول من جديد.',
  },
  // --- Avis de retour à l'écran de connexion ---
  'Votre session a été fermée.': {
    en: 'Your session has been closed.',
    es: 'Su sesión se ha cerrado.',
    ar: 'تم إغلاق جلستك.',
  },
  'Reconnectez-vous pour continuer.': {
    en: 'Sign in again to continue.',
    es: 'Vuelva a iniciar sesión para continuar.',
    ar: 'سجّل الدخول مجددًا للمتابعة.',
  },
  "Contactez l'administrateur de votre organisation.": {
    en: 'Contact your organization’s administrator.',
    es: 'Póngase en contacto con el administrador de su organización.',
    ar: 'تواصل مع مسؤول مؤسستك.',
  },
  "Contactez l'administrateur de la plateforme. Si votre compte donne accès à une autre organisation, reconnectez-vous pour y entrer.": {
    en: 'Contact the platform administrator. If your account gives access to another organization, sign in again to enter it.',
    es: 'Póngase en contacto con el administrador de la plataforma. Si su cuenta da acceso a otra organización, vuelva a iniciar sesión para entrar en ella.',
    ar: 'تواصل مع مسؤول المنصة. إذا كان حسابك يمنحك الوصول إلى مؤسسة أخرى، فسجّل الدخول مجددًا للدخول إليها.',
  },
  // --- Étape de sélection ---
  'Choisissez une organisation': {
    en: 'Choose an organization',
    es: 'Elija una organización',
    ar: 'اختر مؤسسة',
  },
  'Votre compte donne accès à plusieurs organisations.': {
    en: 'Your account gives access to several organizations.',
    es: 'Su cuenta da acceso a varias organizaciones.',
    ar: 'يمنحك حسابك الوصول إلى عدة مؤسسات.',
  },
  'Dernière utilisation : {date}': {
    en: 'Last used: {date}',
    es: 'Último uso: {date}',
    ar: 'آخر استخدام: {date}',
  },
  'Jamais utilisée': { en: 'Never used', es: 'Nunca utilizada', ar: 'لم تُستخدم بعد' },
  'Accès suspendu': { en: 'Access suspended', es: 'Acceso suspendido', ar: 'الوصول معلّق' },
  'Console exploitant': { en: 'Operator console', es: 'Consola del operador', ar: 'وحدة تحكم المشغّل' },
  'Utiliser un autre compte': { en: 'Use another account', es: 'Usar otra cuenta', ar: 'استخدام حساب آخر' },
  'Connexion impossible pour le moment. Réessayez.': {
    en: 'Sign-in is not possible right now. Try again.',
    es: 'No es posible iniciar sesión por ahora. Inténtelo de nuevo.',
    ar: 'تعذّر تسجيل الدخول حاليًا. أعد المحاولة.',
  },
  // --- Coque : organisation courante et sélecteur ---
  Organisation: { en: 'Organization', es: 'Organización', ar: 'المؤسسة' },
  Organisations: { en: 'Organizations', es: 'Organizaciones', ar: 'المؤسسات' },
  'Organisation : {name}': { en: 'Organization: {name}', es: 'Organización: {name}', ar: 'المؤسسة: {name}' },
  'Organisation courante': { en: 'Current organization', es: 'Organización actual', ar: 'المؤسسة الحالية' },
  'Changer d’organisation': { en: 'Switch organization', es: 'Cambiar de organización', ar: 'تبديل المؤسسة' },
  'Changer d’organisation : {name}': {
    en: 'Switch organization: {name}',
    es: 'Cambiar de organización: {name}',
    ar: 'تبديل المؤسسة: {name}',
  },
  'Impossible de changer d’organisation pour le moment. Réessayez.': {
    en: 'Switching organization is not possible right now. Try again.',
    es: 'No es posible cambiar de organización por ahora. Inténtelo de nuevo.',
    ar: 'تعذّر تبديل المؤسسة حاليًا. أعد المحاولة.',
  },
  // --- Avis de suspension à l'entrée (FR-064) ---
  "L'accès à certaines de vos organisations est suspendu.": {
    en: 'Access to some of your organizations is suspended.',
    es: 'El acceso a algunas de sus organizaciones está suspendido.',
    ar: 'تم تعليق الوصول إلى بعض مؤسساتك.',
  },
  'Organisations suspendues : {names}. Vous êtes entré dans une organisation active.': {
    en: 'Suspended organizations: {names}. You have entered an active organization.',
    es: 'Organizaciones suspendidas: {names}. Ha entrado en una organización activa.',
    ar: 'المؤسسات المعلّقة: {names}. لقد دخلت إلى مؤسسة نشطة.',
  },
} satisfies Messages;

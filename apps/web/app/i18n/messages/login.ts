import type { Messages } from '../types';

/** Traductions de la zone « login » : `'Texte français': { en: '…', es: '…', ar: '…' }`. Voir ../README.md. */
export default {
  'Vos archives, retrouvées en un instant.': { en: 'Your archives, found in an instant.', es: 'Sus archivos, encontrados al instante.', ar: 'أرشيفك، تجده في لحظة.' },
  "Transformez vos piles de documents papier en archives numériques classées et recherchables — des intercalaires QR jusqu'à la recherche plein-texte.": {
    en: 'Turn your stacks of paper documents into organized, searchable digital archives — from QR divider sheets to full-text search.',
    es: 'Convierta sus montones de documentos en papel en archivos digitales clasificados y con búsqueda — desde las hojas separadoras con QR hasta la búsqueda de texto completo.',
    ar: 'حوّل أكوام وثائقك الورقية إلى أرشيف رقمي مصنَّف وقابل للبحث — من الأوراق الفاصلة برمز QR إلى البحث في النص الكامل.',
  },
  "Espace d'archivage de {name} — intercalaires QR, acquisition par lot, recherche & export.": {
    en: 'Archive workspace of {name} — QR divider sheets, batch acquisition, search & export.',
    es: 'Espacio de archivo de {name} — hojas separadoras con QR, adquisición por lotes, búsqueda y exportación.',
    ar: 'مساحة الأرشفة الخاصة بـ {name} — أوراق فاصلة برمز QR، إدخال بالدفعات، بحث وتصدير.',
  },
  "Génération d'intercalaires · Acquisition par lot · Recherche & export": {
    en: 'Divider sheet generation · Batch acquisition · Search & export',
    es: 'Generación de hojas separadoras · Adquisición por lotes · Búsqueda y exportación',
    ar: 'إنشاء الأوراق الفاصلة · الإدخال بالدفعات · البحث والتصدير',
  },
  'Connexion': { en: 'Sign in', es: 'Iniciar sesión', ar: 'تسجيل الدخول' },
  "Accédez à l'espace d'archivage de {name}.": { en: 'Access the archive workspace of {name}.', es: 'Acceda al espacio de archivo de {name}.', ar: 'ادخل إلى مساحة الأرشفة الخاصة بـ {name}.' },
  "Accédez à votre espace d'archivage.": { en: 'Access your archive workspace.', es: 'Acceda a su espacio de archivo.', ar: 'ادخل إلى مساحة الأرشفة الخاصة بك.' },
  "Nom d'utilisateur": { en: 'Username', es: 'Nombre de usuario', ar: 'اسم المستخدم' },
  'Saisissez votre nom d’utilisateur.': { en: 'Enter your username.', es: 'Introduzca su nombre de usuario.', ar: 'أدخل اسم المستخدم.' },
  'ex. agent.archives': { en: 'e.g. archives.agent', es: 'p. ej. agente.archivo', ar: 'مثال: agent.archives' },
  'Mot de passe': { en: 'Password', es: 'Contraseña', ar: 'كلمة المرور' },
  'Saisissez votre mot de passe.': { en: 'Enter your password.', es: 'Introduzca su contraseña.', ar: 'أدخل كلمة المرور.' },
  'Se connecter': { en: 'Sign in', es: 'Iniciar sesión', ar: 'تسجيل الدخول' },
  'Connexion sécurisée — vos accès sont journalisés.': { en: 'Secure connection — your access is logged.', es: 'Conexión segura — sus accesos quedan registrados.', ar: 'اتصال آمن — يتم تسجيل عمليات الدخول الخاصة بك.' },
  'Votre session a expiré.': { en: 'Your session has expired.', es: 'Su sesión ha caducado.', ar: 'انتهت صلاحية جلستك.' },
  'Reconnectez-vous pour reprendre là où vous étiez.': { en: 'Sign in again to pick up where you left off.', es: 'Vuelva a iniciar sesión para continuar donde lo dejó.', ar: 'سجّل الدخول مجددًا لمتابعة ما كنت عليه.' },
  // Première connexion : changement du mot de passe provisoire.
  'Ce mot de passe a été attribué par un administrateur. Choisissez un mot de passe personnel pour continuer.': {
    en: 'This password was assigned by an administrator. Choose a personal password to continue.',
    es: 'Un administrador asignó esta contraseña. Elija una contraseña personal para continuar.',
    ar: 'عيّن أحد المسؤولين كلمة المرور هذه. اختر كلمة مرور شخصية للمتابعة.',
  },
  'Choisissez un mot de passe différent du mot de passe provisoire.': {
    en: 'Choose a password different from the temporary one.',
    es: 'Elija una contraseña distinta de la provisional.',
    ar: 'اختر كلمة مرور مختلفة عن كلمة المرور المؤقتة.',
  },
  'Confirmez le nouveau mot de passe.': {
    en: 'Confirm the new password.',
    es: 'Confirme la nueva contraseña.',
    ar: 'أكّد كلمة المرور الجديدة.',
  },
  'Valider et continuer': { en: 'Confirm and continue', es: 'Validar y continuar', ar: 'تأكيد ومتابعة' },
} satisfies Messages;

import type { Messages } from '../types';

/** Traductions de la zone « espaces » (components/espaces). */
export default {
  'Non publié': { en: 'Unpublished', es: 'No publicado', ar: 'غير منشور' },
  'Lecture publique': { en: 'Public read access', es: 'Lectura pública', ar: 'قراءة عامة' },
  'Propriétaire': { en: 'Owner', es: 'Propietario', ar: 'المالك' },
  'Nombre non communiqué': { en: 'Count not disclosed', es: 'Número no comunicado', ar: 'العدد غير معلن' },
  'Rattaché le': { en: 'Attached on', es: 'Asociado el', ar: 'تاريخ الربط' },
  'Détacher {label}': { en: 'Detach {label}', es: 'Desasociar {label}', ar: 'فصل {label}' },
  'Détacher': { en: 'Detach', es: 'Desasociar', ar: 'فصل' },
  'Espace « {label} » modifié': { en: 'Space “{label}” updated', es: 'Espacio «{label}» modificado', ar: 'تم تعديل المساحة «{label}»' },
  'Espace « {label} » créé': { en: 'Space “{label}” created', es: 'Espacio «{label}» creado', ar: 'تم إنشاء المساحة «{label}»' },
  "Modifier l'espace": { en: 'Edit space', es: 'Editar el espacio', ar: 'تعديل المساحة' },
  'Nouvel espace': { en: 'New space', es: 'Nuevo espacio', ar: 'مساحة جديدة' },
  "Créer l'espace": { en: 'Create space', es: 'Crear el espacio', ar: 'إنشاء المساحة' },
  'Saisissez un libellé': { en: 'Enter a label', es: 'Introduzca una etiqueta', ar: 'أدخل تسمية' },
  "Type d'espace": { en: 'Space type', es: 'Tipo de espacio', ar: 'نوع المساحة' },
  "{help} La publication se fait ensuite depuis le détail de l'espace.": {
    en: '{help} Publishing is then done from the space details.',
    es: '{help} La publicación se realiza después desde el detalle del espacio.',
    ar: '{help} يتم النشر لاحقًا من تفاصيل المساحة.',
  },
} satisfies Messages;

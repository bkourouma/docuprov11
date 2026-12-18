import { MAILER_MESSAGES } from '@archivage/mailer';
import type { Messages } from '../types';

/**
 * Zone « mailer » : textes fixes de l'e-mail (dictionnaire du paquet @archivage/mailer, réexporté
 * ici pour bénéficier du test de complétude) + messages d'erreur du paramétrage e-mail.
 * Voir ../README.md (clé = texte français exact).
 */
export default {
  ...MAILER_MESSAGES,

  // --- Paramétrage e-mail : logo -----------------------------------------------------------------
  'Aucun fichier reçu': {
    en: 'No file received',
    es: 'No se ha recibido ningún archivo',
    ar: 'لم يتم استلام أي ملف',
  },
  'Logo trop volumineux (1 Mo maximum)': {
    en: 'Logo too large (1 MB maximum)',
    es: 'Logotipo demasiado grande (máximo 1 MB)',
    ar: 'الشعار كبير جدًا (الحد الأقصى 1 ميغابايت)',
  },
  'Format non accepté ({ext}) — attendu : {formats}': {
    en: 'Format not accepted ({ext}) — expected: {formats}',
    es: 'Formato no admitido ({ext}): se esperaba {formats}',
    ar: 'الصيغة غير مقبولة ({ext}) — المطلوب: {formats}',
  },
  'inconnu': { en: 'unknown', es: 'desconocido', ar: 'غير معروف' },
  'Aucun logo paramétré': {
    en: 'No logo configured',
    es: 'No hay ningún logotipo configurado',
    ar: 'لم يتم تعيين أي شعار',
  },
  'Logo introuvable sur le disque': {
    en: 'Logo not found on disk',
    es: 'Logotipo no encontrado en el disco',
    ar: 'الشعار غير موجود على القرص',
  },
} satisfies Messages;

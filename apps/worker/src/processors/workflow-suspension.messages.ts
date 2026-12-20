/**
 * Textes du lot « socle multi-tenant » pour les minuteries et échéances de workflow arrivées à terme
 * pendant la suspension d'un espace. Fichier PROPRE au lot : il complète `WORKER_MESSAGES` sans
 * toucher au catalogue partagé (même format : clé = texte français exact, valeurs en/es/ar).
 */
import type { MailEntry } from '@archivage/mailer';

export const WF_SUSPENSION_NOTICE_KEY =
  'Des échéances de workflow ({count}) sont arrivées à terme pendant la suspension de votre espace : les relances ont été traitées une seule fois, les actions irréversibles (expiration) attendent votre validation.';

export const WF_SUSPENSION_MESSAGES: Record<string, MailEntry> = {
  [WF_SUSPENSION_NOTICE_KEY]: {
    en: 'Workflow deadlines ({count}) fell due while your workspace was suspended: reminders were processed once, and irreversible actions (expiry) are waiting for your validation.',
    es: 'Vencieron plazos de flujo de trabajo ({count}) durante la suspensión de su espacio: los recordatorios se trataron una sola vez y las acciones irreversibles (caducidad) esperan su validación.',
    ar: 'حلّت مواعيد استحقاق في سير العمل ({count}) أثناء تعليق مساحتك: عولجت التذكيرات مرة واحدة، وتنتظر الإجراءات غير القابلة للتراجع (الانتهاء) موافقتك.',
  },
};

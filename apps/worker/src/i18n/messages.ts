/**
 * Textes du worker destinés à un utilisateur final (notifications persistées, objets d'e-mail) en
 * quatre langues. Le worker ne peut pas importer l'i18n de l'API : ce dictionnaire est LOCAL, au
 * même format que les zones de l'API (clé = texte français exact, apostrophes typographiques
 * comprises ; valeurs en/es/ar non vides, mêmes {variables}). Il complète `MAILER_MESSAGES`.
 *
 * Ne sont PAS traduits : le texte saisi par un administrateur (message d'escalade), les titres et
 * valeurs issus des données, les journaux et erreurs internes.
 */
import type { MailEntry } from '@archivage/mailer';

export const WORKER_MESSAGES: Record<string, MailEntry> = {
  // --- Rappels d'échéance de courrier (paliers) ------------------------------------------------
  'Première alerte — échéance dans 7 jours': {
    en: 'First alert — due in 7 days',
    es: 'Primera alerta — vence en 7 días',
    ar: 'التنبيه الأول — الاستحقاق خلال 7 أيام',
  },
  'Rappel — échéance dans 3 jours': {
    en: 'Reminder — due in 3 days',
    es: 'Recordatorio — vence en 3 días',
    ar: 'تذكير — الاستحقاق خلال 3 أيام',
  },
  'Dernière chance — échéance demain': {
    en: 'Last chance — due tomorrow',
    es: 'Última oportunidad — vence mañana',
    ar: 'الفرصة الأخيرة — الاستحقاق غدًا',
  },
  "Urgence — échéance aujourd'hui": {
    en: 'Urgent — due today',
    es: 'Urgente — vence hoy',
    ar: 'عاجل — الاستحقاق اليوم',
  },
  'Retard — échéance dépassée': {
    en: 'Overdue — due date passed',
    es: 'Retraso — plazo vencido',
    ar: 'تأخر — تجاوزت الموعد المحدد',
  },
  // --- Rappels d'échéance d'imputation ---------------------------------------------------------
  "Échéance d'imputation le {when} (UTC) : {title}": {
    en: 'Assignment due on {when} (UTC): {title}',
    es: 'Vencimiento de la asignación el {when} (UTC): {title}',
    ar: 'موعد استحقاق الإسناد في {when} (UTC): {title}',
  },
  // --- Objets et titres d'e-mail ---------------------------------------------------------------
  'Échéance de courrier': {
    en: 'Mail due date',
    es: 'Vencimiento de correspondencia',
    ar: 'استحقاق المراسلة',
  },
  "Échéance d'imputation": {
    en: 'Assignment due date',
    es: 'Vencimiento de la asignación',
    ar: 'استحقاق الإسناد',
  },
  // --- Minuteries de workflow ------------------------------------------------------------------
  'Relance : la tâche « {title} » est en attente de traitement.': {
    en: 'Reminder: the task “{title}” is awaiting processing.',
    es: 'Recordatorio: la tarea «{title}» está pendiente de tramitación.',
    ar: 'تذكير: المهمة «{title}» في انتظار المعالجة.',
  },
  'La tâche « {title} » vous a été ré-affectée : l’échéance est dépassée.': {
    en: 'The task “{title}” has been reassigned to you: the due date has passed.',
    es: 'La tarea «{title}» le ha sido reasignada: el plazo ha vencido.',
    ar: 'أُعيد إسناد المهمة «{title}» إليك: تجاوزت الموعد المحدد.',
  },
  'La tâche « {title} » a expiré : le workflow est suspendu et nécessite une reprise manuelle.': {
    en: 'The task “{title}” has expired: the workflow is suspended and needs to be resumed manually.',
    es: 'La tarea «{title}» ha caducado: el workflow está suspendido y requiere una reanudación manual.',
    ar: 'انتهت مهلة المهمة «{title}»: تم تعليق سير العمل ويتطلب استئنافًا يدويًا.',
  },
};

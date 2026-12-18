import IORedis from 'ioredis';

/** File du pipeline IA (producteur api, consommateur worker) — nom défini dans le contrat partagé. */
export { GED_AI_QUEUE } from '@archivage/types';

/** Must match the API producer (apps/api/.../queue.constants.ts). */
export const ACQUISITION_QUEUE = 'acquisition';

export interface AcquisitionJobData {
  /** Tenant du lot (posé automatiquement par la file de l'API). */
  tenantId: number;
  batchId: number;
  reprocess?: boolean;
}

/**
 * Rappels Docu-Courriers (§03.5). Pas de producteur côté API : le worker planifie lui-même ses
 * jobs répétables au démarrage (l'équivalent des `RecurringJob` Hangfire enregistrés au Startup).
 */
export const REMINDERS_QUEUE = 'courriers-reminders';

/** Un job par rappel du §03.5 ; le nom sert aussi d'id de planificateur (upsert idempotent). */
export const REMINDER_JOBS = {
  dateButoire: 'mail-reminder-datebutoire',
  inputationDeadline: 'mail-inputation-reminder-deadline',
} as const;

export type ReminderJobName = (typeof REMINDER_JOBS)[keyof typeof REMINDER_JOBS];

export function createRedis(url: string): IORedis {
  return new IORedis(url, { maxRetriesPerRequest: null });
}

// --- Lot 3 : indexation sémantique ---
/** File d'indexation (segmentation + embeddings) — nom défini dans le contrat partagé. */
export { GED_EMBEDDING_QUEUE } from '@archivage/types';
// --- fin lot 3 ---

// --- Lot 2a : connecteurs ---
/** File des synchronisations de sources GED (producteur api, consommateur worker). */
export { GED_CONNECTOR_SYNC_QUEUE } from '@archivage/types';
// --- fin Lot 2a ---

// --- Lot 5 : nettoyage et gouvernance ---
/** File des analyses de gouvernance (producteur api, consommateur worker). */
export { GED_GOVERNANCE_QUEUE } from '@archivage/types';
// --- fin Lot 5 ---
// --- Lot 2c : WhatsApp ---
/** File des messages WhatsApp entrants (producteur api, consommateur worker). */
export { GED_WHATSAPP_QUEUE } from '@archivage/types';
// --- fin Lot 2c ---

// --- Docu-Flow W1 : minuteries ---
/** Minuteries durables du workflow (`wf_timer`) : planificateur répétable + consommateur, tous deux dans le worker. */
export const WF_TIMERS_QUEUE = 'wf-timers';
// --- fin Docu-Flow W1 ---

// --- Docu-Flow W3 ---
/** Balayages périodiques des échéances et des seuils (planificateur répétable + consommateur, dans le worker). */
export const WF_DEADLINES_QUEUE = 'wf-deadlines';
/** File des événements produits par le worker, consommée par l'API : doit correspondre à workflow-triggers/domain/contracts.ts de l'API. */
export const WF_EVENTS_QUEUE = 'wf-events';
// --- fin Docu-Flow W3 ---

// Docu-Flow W1 — traitement des minuteries durables (`wf_timer`) : relance, échéance (avec escalade
// par ré-affectation), expiration + suspension, et points d'extension pour les natures 0 / 3.
//
// Le worker NE contient PAS le moteur : le moteur (api) crée les minuteries, le worker les consomme.
// Garanties :
//  - réclamation par bail (`locked_by` / `locked_until`) en SQL paramétré, `FOR UPDATE OF t SKIP LOCKED` :
//    deux workers ne prennent jamais la même minuterie, et une minuterie dont le bail a expiré (worker
//    mort, redémarrage) est reprise ;
//  - UNE transaction par minuterie : CAS sur la minuterie (0 -> 1 avec `locked_by` = ce worker), puis
//    l'effet ET le journal `wf_event_log` dans la même transaction => exactement une fois, aucun effet partiel ;
//  - seules les instances actives (statut 0 ou 1) sont traitées ;
//  - la notification est écrite APRÈS le commit et ne fait jamais échouer le traitement ;
//  - multi-tenant : un tick traite UN tenant à la fois, dans `runAsTenant` (tick global : chaque tenant actif, un
//    contexte chacun) ; tout SQL brut filtre `tenant_id` (`sqlTenantFilter`) ; un tenant suspendu n'est jamais traité ;
//  - la décision d'exécuter est prise DANS la transaction de l'effet, tenant verrouillé (`FOR SHARE`) : une suspension ou
//    une réactivation est soit déjà visible, soit en attente de la fin de l'effet. Statut ou historique qui ne permettent
//    plus d'exécuter : la minuterie est rendue sans effet et reclassée au lot ou au tick suivant ;
//  - minuteries échues PENDANT une suspension : marquées (`overdueDuringSuspension`), responsables notifiés une fois,
//    effets réversibles exécutés UNE fois, effets irréversibles retenus (`heldForValidation`) jusqu'à validation humaine ;
//  - la validation (api) lève la retenue et pose `validationReleasedAt` : la minuterie s'exécute alors normalement ;
//    une nouvelle suspension du tenant avant exécution annule la validation (elle est à refaire).
// Journalisation : compteurs et identifiants uniquement, jamais de donnée métier.
import { hostname } from 'node:os';
import { Prisma, type PrismaClient } from '@prisma/client';
import { wfEscalationConfigSchema, type WfEscalationConfig } from '@archivage/types';
import { currentTenantId, sqlTenantFilter } from '@archivage/db';
import { workerTranslator } from '../i18n';
import {
  adminNotificationRows,
  dateInWindows,
  isTenantActive,
  loadSuspensionWindows,
  runTickForTenants,
  type SuspensionWindow,
} from './workflow-suspension';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Natures de minuterie (`wf_timer.kind`). */
export const WF_TIMER_KIND = { wait: 0, reminder: 1, deadline: 2, resume: 3 } as const;

export const WF_TIMERS_DEFAULTS = {
  batchSize: 50,
  leaseSeconds: 120,
  maxAttempts: 5,
  /** Plafond de membres notifiés pour un bénéficiaire groupe / rôle. */
  maxRecipients: 200,
  /** Nombre maximal de lots enchaînés par tick. */
  maxRoundsPerTick: 20,
} as const;

const TARGET_TYPE = 'workflow_task';
const INT4_MAX = 2147483647;

export interface WorkflowTimersLog {
  info(obj: Record<string, unknown>, msg: string): void;
  warn(obj: Record<string, unknown>, msg: string): void;
  error(obj: Record<string, unknown>, msg: string): void;
}

const silentLog: WorkflowTimersLog = {
  info: () => undefined,
  warn: () => undefined,
  error: () => undefined,
};

/** Minuterie réclamée (ligne retournée par la requête de bail). */
export interface ClaimedTimer {
  timerId: bigint;
  instanceId: bigint;
  taskId: bigint | null;
  stepKey: string;
  kind: number;
  fireAt: Date;
  attempts: number;
  payload: unknown;
}

export interface TimerInstance {
  instanceId: bigint;
  status: number;
  definitionVersionId: number;
  startedBy: number;
}

export type WorkflowTx = Prisma.TransactionClient;

export interface WorkflowTimerHandlerContext {
  tx: WorkflowTx;
  timer: ClaimedTimer;
  instance: TimerInstance;
  now: Date;
}

/**
 * Point d'extension des natures 0 (attente) et 3 (reprise). Appelé DANS la transaction, après le CAS :
 * si le gestionnaire lève, tout est annulé et la minuterie sera reprise au bail suivant.
 */
export type WorkflowTimerHandler = (ctx: WorkflowTimerHandlerContext) => Promise<void>;

const registry = new Map<number, WorkflowTimerHandler>();

/** Enregistre le gestionnaire d'une nature de minuterie (0 attente, 3 reprise). */
export function registerTimerHandler(kind: number, handler: WorkflowTimerHandler): void {
  if (kind !== WF_TIMER_KIND.wait && kind !== WF_TIMER_KIND.resume) {
    throw new Error(
      'Seules les minuteries de nature 0 (attente) et 3 (reprise) acceptent un gestionnaire.',
    );
  }
  registry.set(kind, handler);
}

/** Bénéficiaire d'une notification, avant extension aux membres d'un groupe / rôle. */
export interface PendingNotification {
  beneficiary: { userGroupId?: number; groupId?: number; roleId?: number };
  /**
   * Texte final, ou descripteur résolu dans la langue de CHAQUE destinataire à l'écriture : les
   * messages sont construits avant que les destinataires (groupe / rôle) soient connus.
   */
  message: string | LocalizedMessage;
  taskId: bigint;
}

/** Message à traduire : `key` = texte français exact du dictionnaire du worker ; `suffix` = texte saisi, ajouté tel quel. */
export interface LocalizedMessage {
  key: string;
  vars?: Record<string, string | number>;
  suffix?: string;
}

/** Notification prête à écrire dans la table `notification`. */
export interface NotificationRow {
  recipientUserGroupId: number;
  message: string;
  targetType: string;
  targetId: number | null;
}

export type NotifyFn = (rows: NotificationRow[]) => Promise<void>;

export type TimerOutcome =
  | 'reminded'
  | 'escalated'
  | 'expired'
  | 'handled'
  | 'noop'
  | 'lost'
  | 'skipped'
  | 'abandoned'
  | 'held'
  | 'failed';

export interface RunDueTimersOptions {
  now: Date;
  workerId: string;
  batchSize?: number;
  leaseSeconds?: number;
  maxAttempts?: number;
  /** Écriture des notifications ; défaut : insertion directe dans `notification`. */
  notify?: NotifyFn;
  /** Gestionnaires injectés (surchargent ceux de `registerTimerHandler`). */
  handlers?: Partial<Record<number, WorkflowTimerHandler>>;
  log?: WorkflowTimersLog;
}

export interface RunDueTimersResult {
  claimed: number;
  reminded: number;
  escalated: number;
  expired: number;
  handled: number;
  noop: number;
  lost: number;
  /** Rendues sans effet : instance ou tenant suspendu entre-temps, ou classement à refaire. */
  skipped: number;
  abandoned: number;
  /** Minuteries échues pendant une suspension et retenues (effet irréversible, validation humaine requise). */
  held: number;
  failed: number;
  notified: number;
}

/** Résultat d'un tick : compteurs agrégés sur les tenants traités. */
export interface WorkflowTimersTickResult extends RunDueTimersResult {
  /** Minuteries marquées « échues pendant la suspension » pendant ce tick. */
  markedOverdue: number;
  tenants: number;
  tenantsSkipped: number;
  tenantsFailed: number;
}

interface TimerEffect {
  outcome: TimerOutcome;
  notifications: PendingNotification[];
}

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

const HOUR_MS = 3_600_000;

function addHours(date: Date, hours: number): Date {
  return new Date(date.getTime() + hours * HOUR_MS);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toBigInt(value: unknown): bigint {
  return typeof value === 'bigint' ? value : BigInt(value as number | string);
}

function toTargetId(taskId: bigint): number | null {
  return taskId <= BigInt(INT4_MAX) ? Number(taskId) : null;
}

function errorLabel(err: unknown): string {
  if (err instanceof Error) {
    const code = (err as { code?: unknown }).code;
    return typeof code === 'string' ? `${err.name}:${code}` : err.name;
  }
  return 'UnknownError';
}

/** Paramètres d'étape lus dans le graphe de la version de l'instance (lecture tolérante). */
interface StepParams {
  dueInHours: number | null;
  reminderAfterHours: number | null;
  /** `undefined` : aucune escalade déclarée ; `null` : déclarée mais invalide ; sinon valide. */
  escalation: WfEscalationConfig | null | undefined;
}

function positiveInt(value: unknown): number | null {
  return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : null;
}

export function readStepParams(graph: unknown, stepKey: string): StepParams {
  const empty: StepParams = { dueInHours: null, reminderAfterHours: null, escalation: undefined };
  if (!isRecord(graph) || !Array.isArray(graph.steps)) return empty;
  const step = graph.steps.find(
    (s): s is Record<string, unknown> => isRecord(s) && s.key === stepKey,
  );
  if (!step) return empty;
  const config = isRecord(step.config) ? step.config : undefined;
  let escalation: StepParams['escalation'];
  if (config && config.escalation !== undefined && config.escalation !== null) {
    const parsed = wfEscalationConfigSchema.safeParse(config.escalation);
    escalation = parsed.success ? parsed.data : null;
  }
  return {
    dueInHours: positiveInt(step.dueInHours),
    reminderAfterHours: positiveInt(step.reminderAfterHours),
    escalation,
  };
}

function exclusiveAssignee(a: { kind: 'user' | 'group' | 'role'; id: number }): {
  assigneeUserGroupId: number | null;
  assigneeGroupId: number | null;
  assigneeRoleId: number | null;
} {
  return {
    assigneeUserGroupId: a.kind === 'user' ? a.id : null,
    assigneeGroupId: a.kind === 'group' ? a.id : null,
    assigneeRoleId: a.kind === 'role' ? a.id : null,
  };
}

type TaskRow = {
  wfTaskId: bigint;
  status: number;
  title: string;
  attempt: number;
  dueAt: Date | null;
  assigneeUserGroupId: number | null;
  assigneeGroupId: number | null;
  assigneeRoleId: number | null;
};

function beneficiaryOf(task: TaskRow): PendingNotification['beneficiary'] {
  if (task.assigneeUserGroupId != null) return { userGroupId: task.assigneeUserGroupId };
  if (task.assigneeGroupId != null) return { groupId: task.assigneeGroupId };
  if (task.assigneeRoleId != null) return { roleId: task.assigneeRoleId };
  return {};
}

function describeAssignee(a: {
  assigneeUserGroupId: number | null;
  assigneeGroupId: number | null;
  assigneeRoleId: number | null;
}): Prisma.InputJsonValue {
  if (a.assigneeUserGroupId != null) return { kind: 'user', id: a.assigneeUserGroupId };
  if (a.assigneeGroupId != null) return { kind: 'group', id: a.assigneeGroupId };
  if (a.assigneeRoleId != null) return { kind: 'role', id: a.assigneeRoleId };
  return { kind: 'none' };
}

async function logEvent(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  now: Date,
  eventType: string,
  decision?: Prisma.InputJsonValue,
  explanation?: string,
): Promise<void> {
  await tx.wfEventLog.create({
    data: {
      instanceId: timer.instanceId,
      taskId: timer.taskId,
      stepKey: timer.stepKey,
      eventType,
      actorKind: 0,
      ...(decision !== undefined ? { decision } : {}),
      ...(explanation !== undefined ? { explanation } : {}),
      occurredAt: now,
    },
  });
}

// ---------------------------------------------------------------------------
// Réclamation par bail
// ---------------------------------------------------------------------------

interface ClaimRow {
  wf_timer_id: bigint | number;
  instance_id: bigint | number;
  task_id: bigint | number | null;
  step_key: string;
  kind: number;
  fire_at: Date;
  attempts: number;
  payload: unknown;
}

/** Colonne `task_id`, à défaut `payload.taskId` (le moteur écrit `{ taskId, attempt }`). */
function resolveTaskId(column: bigint | number | null, payload: unknown): bigint | null {
  if (column != null) return toBigInt(column);
  if (
    isRecord(payload) &&
    (typeof payload.taskId === 'string' || typeof payload.taskId === 'number')
  ) {
    try {
      return BigInt(payload.taskId);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Réclame un lot de minuteries échues : SQL paramétré (aucune interpolation de chaîne). `FOR UPDATE OF t
 * SKIP LOCKED` : un autre worker en train de réclamer les mêmes lignes ne bloque pas celui-ci ; la jointure
 * sur l'instance écarte les instances non actives (suspendues, terminées, annulées). Tenant courant obligatoire
 * (`sqlTenantFilter` sur chaque table) ; une minuterie retenue pour validation humaine n'est jamais réclamée.
 */
export async function claimDueTimers(
  prisma: Pick<PrismaClient, '$queryRaw'>,
  opts: { now: Date; workerId: string; batchSize: number; leaseSeconds: number },
): Promise<ClaimedTimer[]> {
  const leaseUntil = new Date(opts.now.getTime() + opts.leaseSeconds * 1000);
  const rows = await prisma.$queryRaw<ClaimRow[]>(Prisma.sql`
    UPDATE "wf_timer" AS u
       SET "locked_by" = ${opts.workerId},
           "locked_until" = ${leaseUntil}::timestamptz,
           "attempts" = u."attempts" + 1
     WHERE u."wf_timer_id" IN (
       SELECT t."wf_timer_id"
         FROM "wf_timer" t
         JOIN "wf_instance" i ON i."wf_instance_id" = t."instance_id"
        WHERE ${sqlTenantFilter('t')}
          AND ${sqlTenantFilter('i')}
          AND t."status" = 0
          AND t."fire_at" <= ${opts.now}::timestamptz
          AND (t."locked_until" IS NULL OR t."locked_until" < ${opts.now}::timestamptz)
          AND i."status" IN (0, 1)
          AND COALESCE(t."payload"->>'heldForValidation', '') <> 'true'
        ORDER BY t."fire_at", t."wf_timer_id"
        LIMIT ${opts.batchSize}
        FOR UPDATE OF t SKIP LOCKED
     )
       AND ${sqlTenantFilter('u')}
    RETURNING u."wf_timer_id", u."instance_id", u."task_id", u."step_key", u."kind", u."fire_at",
              u."attempts", u."payload"
  `);
  return rows.map((r) => ({
    timerId: toBigInt(r.wf_timer_id),
    instanceId: toBigInt(r.instance_id),
    taskId: resolveTaskId(r.task_id, r.payload),
    stepKey: r.step_key,
    kind: Number(r.kind),
    fireAt: r.fire_at,
    attempts: Number(r.attempts),
    payload: r.payload,
  }));
}

// ---------------------------------------------------------------------------
// Garde de suspension (dans la transaction de l'effet)
// ---------------------------------------------------------------------------

/**
 * Verrouille le tenant courant jusqu'à la fin de la transaction et dit s'il est actif. `FOR SHARE` s'oppose au
 * `FOR UPDATE` de la suspension et de la réactivation (api), pas aux autres traitements du tenant.
 */
async function lockActiveTenant(tx: WorkflowTx): Promise<boolean> {
  const rows = await tx.$queryRaw<Array<{ status: string }>>(Prisma.sql`
    SELECT "status" FROM "tenant" WHERE ${sqlTenantFilter()} FOR SHARE
  `);
  return rows[0]?.status === 'active';
}

/**
 * Le classement porté par la minuterie tient-il compte de TOUTES les suspensions connues ? Faux si elle est échue
 * pendant une suspension sans être marquée, ou si sa validation humaine n'est pas postérieure à la dernière suspension.
 * Mêmes bornes que `markTimersOverdueDuringSuspension` et `revokeReleasesAfterSuspension`, qui la reclasseront.
 */
function isClassificationCurrent(timer: ClaimedTimer, windows: readonly SuspensionWindow[]): boolean {
  if (windows.length === 0) return true;
  const payload = isRecord(timer.payload) ? timer.payload : {};
  if (typeof payload.validationReleasedAt === 'string') {
    return Date.parse(payload.validationReleasedAt) > lastSuspensionEnd(windows).getTime();
  }
  return payload.overdueDuringSuspension === true || !dateInWindows(timer.fireAt, windows);
}

/** Rend une minuterie réclamée : bail levé, tentative non comptée (rien n'a été tenté). */
async function giveBackTimer(tx: WorkflowTx, timer: ClaimedTimer, workerId: string): Promise<void> {
  await tx.wfTimer.updateMany({
    where: { wfTimerId: timer.timerId, status: 0, lockedBy: workerId },
    data: { lockedBy: null, lockedUntil: null, attempts: { decrement: 1 } },
  });
}

// ---------------------------------------------------------------------------
// Effets
// ---------------------------------------------------------------------------

interface InstanceLockRow {
  wf_instance_id: bigint | number;
  status: number;
  definition_version_id: number;
  started_by: number;
}

async function processInTransaction(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  ctx: { now: Date; workerId: string; handlers: Partial<Record<number, WorkflowTimerHandler>> },
): Promise<TimerEffect> {
  const { now, workerId } = ctx;

  // 1. Verrou de l'instance (sérialise avec le moteur, qui prend le même verrou en premier).
  const rows = await tx.$queryRaw<InstanceLockRow[]>(Prisma.sql`
    SELECT "wf_instance_id", "status", "definition_version_id", "started_by"
      FROM "wf_instance"
     WHERE "wf_instance_id" = ${timer.instanceId}
       AND ${sqlTenantFilter()}
       FOR UPDATE
  `);
  const row = rows[0];
  if (!row || (Number(row.status) !== 0 && Number(row.status) !== 1)) {
    // Suspendue / terminée entre la réclamation et maintenant : on rend la minuterie (bail levé), sans effet.
    await tx.wfTimer.updateMany({
      where: { wfTimerId: timer.timerId, status: 0, lockedBy: workerId },
      data: { lockedBy: null, lockedUntil: null },
    });
    return { outcome: 'skipped', notifications: [] };
  }
  const instance: TimerInstance = {
    instanceId: toBigInt(row.wf_instance_id),
    status: Number(row.status),
    definitionVersionId: Number(row.definition_version_id),
    startedBy: Number(row.started_by),
  };

  // 1 bis. État du tenant et historique de suspension relus sous verrou : ils ne changent plus avant la fin de l'effet.
  if (
    !(await lockActiveTenant(tx)) ||
    !isClassificationCurrent(timer, await loadSuspensionWindows(tx))
  ) {
    await giveBackTimer(tx, timer, workerId);
    return { outcome: 'skipped', notifications: [] };
  }

  // 1 ter. Échue PENDANT une suspension : un effet irréversible n'est jamais exécuté seul (validation humaine).
  const overdue = isOverdueMarked(timer.payload);
  if (overdue && (await mustHoldForValidation(tx, timer, instance))) {
    return holdTimer(tx, timer, now, workerId);
  }

  // 2. CAS sur la minuterie : encore active ET toujours à nous.
  const cas = await tx.wfTimer.updateMany({
    where: { wfTimerId: timer.timerId, status: 0, lockedBy: workerId },
    data: { status: 1, firedAt: now, lockedBy: null, lockedUntil: null },
  });
  if (cas.count !== 1) return { outcome: 'lost', notifications: [] };

  // 3. Effet selon la nature.
  const effect = await applyEffect(tx, timer, instance, now, ctx.handlers);
  if (overdue && (effect.outcome === 'reminded' || effect.outcome === 'escalated')) {
    await logEvent(tx, timer, now, 'timer.overdue_executed', { kind: timer.kind, executedOnce: true });
  }
  return effect;
}

async function applyEffect(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  instance: TimerInstance,
  now: Date,
  handlers: Partial<Record<number, WorkflowTimerHandler>>,
): Promise<TimerEffect> {
  if (timer.kind === WF_TIMER_KIND.reminder || timer.kind === WF_TIMER_KIND.deadline) {
    return timer.kind === WF_TIMER_KIND.reminder
      ? applyReminder(tx, timer, instance, now)
      : applyDeadline(tx, timer, instance, now);
  }
  // Natures 0 / 3 : événement + point d'extension, aucun effet par défaut.
  await logEvent(tx, timer, now, 'timer.fired', { kind: timer.kind });
  const handler = handlers[timer.kind] ?? registry.get(timer.kind);
  if (handler) await handler({ tx, timer, instance, now });
  return { outcome: 'handled', notifications: [] };
}

const TASK_SELECT = {
  wfTaskId: true,
  status: true,
  title: true,
  attempt: true,
  dueAt: true,
  assigneeUserGroupId: true,
  assigneeGroupId: true,
  assigneeRoleId: true,
} as const;

async function loadOpenTask(tx: WorkflowTx, timer: ClaimedTimer): Promise<TaskRow | null> {
  if (timer.taskId == null) return null;
  const task = await tx.wfTask.findUnique({
    where: { wfTaskId: timer.taskId },
    select: TASK_SELECT,
  });
  if (!task || (task.status !== 0 && task.status !== 1)) return null;
  return task;
}

async function loadStepParams(
  tx: WorkflowTx,
  instance: TimerInstance,
  stepKey: string,
): Promise<StepParams> {
  const version = await tx.wfDefinitionVersion.findUnique({
    where: { wfDefinitionVersionId: instance.definitionVersionId },
    select: { graph: true },
  });
  return readStepParams(version?.graph, stepKey);
}

/** Nature 1 : relance au bénéficiaire, puis ré-armement borné par l'échéance de la tâche. */
async function applyReminder(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  instance: TimerInstance,
  now: Date,
): Promise<TimerEffect> {
  const task = await loadOpenTask(tx, timer);
  if (!task) {
    // Tâche déjà terminée / annulée : aucun effet, mais la minuterie est tracée comme déclenchée.
    await logEvent(tx, timer, now, 'timer.fired', { noop: true });
    return { outcome: 'noop', notifications: [] };
  }
  await logEvent(tx, timer, now, 'timer.fired', { kind: 'reminder', attempt: task.attempt });

  const params = await loadStepParams(tx, instance, timer.stepKey);
  if (params.reminderAfterHours !== null && task.dueAt) {
    const next = addHours(now, params.reminderAfterHours);
    if (next < task.dueAt) {
      await tx.wfTimer.create({
        data: {
          instanceId: timer.instanceId,
          taskId: task.wfTaskId,
          stepKey: timer.stepKey,
          kind: WF_TIMER_KIND.reminder,
          fireAt: next,
          payload: { taskId: task.wfTaskId.toString(), attempt: task.attempt },
        },
      });
      await logEvent(tx, timer, now, 'timer.scheduled', {
        kind: 'reminder',
        fireAt: next.toISOString(),
      });
    }
  }
  return {
    outcome: 'reminded',
    notifications: [
      {
        beneficiary: beneficiaryOf(task),
        message: {
          key: 'Relance : la tâche « {title} » est en attente de traitement.',
          vars: { title: task.title },
        },
        taskId: task.wfTaskId,
      },
    ],
  };
}

/** Le bénéficiaire d'escalade existe-t-il et est-il actif (compte non désactivé, groupe actif, rôle actif) ? */
async function isEscalationTargetActive(
  tx: WorkflowTx,
  a: { kind: 'user' | 'group' | 'role'; id: number },
): Promise<boolean> {
  if (a.kind === 'user') {
    return (
      (await tx.appUserGroup.findFirst({
        where: { userGroupId: a.id, user: { isDisabled: false } },
        select: { userGroupId: true },
      })) !== null
    );
  }
  if (a.kind === 'group') {
    return (
      (await tx.appGroup.findFirst({
        where: { groupId: a.id, isActive: true },
        select: { groupId: true },
      })) !== null
    );
  }
  return (
    (await tx.role.findFirst({
      where: { roleId: a.id, isActive: true },
      select: { roleId: true },
    })) !== null
  );
}

interface DeadlinePlan {
  escalationInvalid: boolean;
  escalation: WfEscalationConfig | undefined;
  previous: number;
  maxEscalations: number;
  targetOk: boolean;
  /** Escalade possible (réversible) ; sinon expiration + suspension de l'instance (irréversible). */
  willEscalate: boolean;
}

async function planDeadline(
  tx: WorkflowTx,
  instance: TimerInstance,
  timer: ClaimedTimer,
  task: TaskRow,
): Promise<DeadlinePlan> {
  const params = await loadStepParams(tx, instance, timer.stepKey);
  const escalationInvalid = params.escalation === null;
  const escalation = params.escalation ?? undefined;
  const previous = escalation
    ? await tx.wfEventLog.count({ where: { taskId: task.wfTaskId, eventType: 'task.escalated' } })
    : 0;
  const maxEscalations = escalation?.maxEscalations ?? 1;
  // Cible vérifiée à l'exécution : compte actif / groupe actif / rôle actif, sinon repli sur l'expiration.
  const targetOk = escalation ? await isEscalationTargetActive(tx, escalation.assignee) : false;
  return {
    escalationInvalid,
    escalation,
    previous,
    maxEscalations,
    targetOk,
    willEscalate: escalation !== undefined && previous < maxEscalations && targetOk,
  };
}

/**
 * Minuterie échue pendant une suspension : faut-il la retenir ? Classement (justifié dans le rapport du lot) :
 *  - nature 1 (relance) : réversible (notification + ré-armement) -> exécutée une fois ;
 *  - nature 2 (échéance) : escalade par ré-affectation = réversible -> exécutée une fois ; expiration de la tâche +
 *    suspension de l'instance = irréversible -> retenue ; sans tâche ouverte : aucun effet -> exécutée (noop) ;
 *  - natures 0 (attente) et 3 (reprise) : l'effet est porté par un gestionnaire externe dont la réversibilité n'est
 *    pas connue -> traité comme irréversible (option prudente), retenue.
 */
async function mustHoldForValidation(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  instance: TimerInstance,
): Promise<boolean> {
  if (timer.kind === WF_TIMER_KIND.reminder) return false;
  if (timer.kind === WF_TIMER_KIND.deadline) {
    const task = await loadOpenTask(tx, timer);
    if (!task) return false;
    return !(await planDeadline(tx, instance, timer, task)).willEscalate;
  }
  return true;
}

/** Minuterie retenue : reste en attente (statut 0), exclue des baux tant que `heldForValidation` est posé. */
async function holdTimer(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  now: Date,
  workerId: string,
): Promise<TimerEffect> {
  const base = isRecord(timer.payload) ? timer.payload : {};
  const res = await tx.wfTimer.updateMany({
    where: { wfTimerId: timer.timerId, status: 0, lockedBy: workerId },
    data: {
      lockedBy: null,
      lockedUntil: null,
      payload: { ...base, heldForValidation: true, heldAt: now.toISOString() } as Prisma.InputJsonValue,
    },
  });
  if (res.count !== 1) return { outcome: 'lost', notifications: [] };
  await logEvent(tx, timer, now, 'timer.held', {
    kind: timer.kind,
    reason: 'overdue_during_suspension',
  });
  return { outcome: 'held', notifications: [] };
}

/** Échue pendant une suspension, ni déjà retenue ni validée par une personne depuis. */
function isOverdueMarked(payload: unknown): boolean {
  return (
    isRecord(payload) &&
    payload.overdueDuringSuspension === true &&
    payload.heldForValidation !== true &&
    typeof payload.validationReleasedAt !== 'string'
  );
}

/** Nature 2 : échéance dépassée => escalade par ré-affectation, sinon expiration + suspension. */
async function applyDeadline(
  tx: WorkflowTx,
  timer: ClaimedTimer,
  instance: TimerInstance,
  now: Date,
): Promise<TimerEffect> {
  const task = await loadOpenTask(tx, timer);
  if (!task) {
    // Tâche déjà terminée / annulée : aucun effet, mais la minuterie est tracée comme déclenchée.
    await logEvent(tx, timer, now, 'timer.fired', { noop: true });
    return { outcome: 'noop', notifications: [] };
  }

  const { escalationInvalid, escalation, previous, maxEscalations, targetOk, willEscalate } =
    await planDeadline(tx, instance, timer, task);

  if (escalation && willEscalate) {
    const target = exclusiveAssignee(escalation.assignee);
    const newDue = addHours(now, escalation.dueInHours);
    await tx.wfTask.update({
      where: { wfTaskId: task.wfTaskId },
      data: { ...target, status: 0, dueAt: newDue },
    });
    await tx.wfInboxItem.updateMany({
      where: { taskId: task.wfTaskId, status: { in: [0, 1] } },
      data: { ...target, status: 0, dueAt: newDue, claimedBy: null, claimedAt: null },
    });
    await tx.wfInstance.updateMany({
      where: { wfInstanceId: instance.instanceId },
      data: { rowVersion: { increment: 1 } },
    });
    await logEvent(tx, timer, now, 'timer.fired', { kind: 'deadline', action: 'escalation' });
    await logEvent(
      tx,
      timer,
      now,
      'task.escalated',
      {
        from: describeAssignee(task),
        to: describeAssignee(target),
        escalation: previous + 1,
        maxEscalations,
      },
      'Échéance dépassée : tâche ré-affectée par escalade.',
    );
    {
      await tx.wfTimer.create({
        data: {
          instanceId: timer.instanceId,
          taskId: task.wfTaskId,
          stepKey: timer.stepKey,
          kind: WF_TIMER_KIND.deadline,
          fireAt: newDue,
          payload: { taskId: task.wfTaskId.toString(), attempt: task.attempt },
        },
      });
      await logEvent(tx, timer, now, 'timer.scheduled', {
        kind: 'deadline',
        fireAt: newDue.toISOString(),
      });
    }
    const extra = escalation.message ? ` ${escalation.message}` : '';
    return {
      outcome: 'escalated',
      notifications: [
        {
          beneficiary: beneficiaryOf({ ...task, ...target }),
          message: {
            key: 'La tâche « {title} » vous a été ré-affectée : l’échéance est dépassée.',
            vars: { title: task.title },
            suffix: extra,
          },
          taskId: task.wfTaskId,
        },
      ],
    };
  }

  // Pas d'escalade (ou épuisée) : expiration de la tâche, suspension de l'instance.
  await tx.wfTask.update({ where: { wfTaskId: task.wfTaskId }, data: { status: 4 } });
  await tx.wfInboxItem.updateMany({
    where: { taskId: task.wfTaskId, status: { in: [0, 1] } },
    data: { status: 4 },
  });
  // Les autres minuteries actives de cette tâche (relance…) n'ont plus d'objet.
  await tx.wfTimer.updateMany({
    where: { instanceId: timer.instanceId, taskId: task.wfTaskId, status: 0 },
    data: { status: 2, lockedBy: null, lockedUntil: null },
  });
  const suspended = await tx.wfInstance.updateMany({
    where: { wfInstanceId: instance.instanceId, status: { in: [0, 1] } },
    data: { status: 5, rowVersion: { increment: 1 } },
  });
  if (suspended.count !== 1) throw new Error('Suspension de l’instance impossible (état modifié).');
  await logEvent(tx, timer, now, 'timer.fired', {
    kind: 'deadline',
    action: 'expiration',
    ...(escalationInvalid ? { escalation: 'invalid_config' } : {}),
    ...(escalation ? { escalationsDone: previous } : {}),
    ...(escalation && previous < maxEscalations && !targetOk
      ? { escalation: 'target_inactive' }
      : {}),
  });
  await logEvent(tx, timer, now, 'task.expired', { attempt: task.attempt });
  await logEvent(
    tx,
    timer,
    now,
    'instance.suspended',
    { reason: 'deadline_exceeded' },
    'Échéance dépassée.',
  );
  return {
    outcome: 'expired',
    notifications: [
      {
        beneficiary: { userGroupId: instance.startedBy },
        message: {
          key: 'La tâche « {title} » a expiré : le workflow est suspendu et nécessite une reprise manuelle.',
          vars: { title: task.title },
        },
        taskId: task.wfTaskId,
      },
    ],
  };
}

// ---------------------------------------------------------------------------
// Notifications (après commit)
// ---------------------------------------------------------------------------

/** Étend un bénéficiaire groupe / rôle à ses membres actifs (plafond 200, un seul compte par personne). */
export async function expandRecipients(
  prisma: PrismaClient,
  pending: PendingNotification[],
): Promise<NotificationRow[]> {
  const out: NotificationRow[] = [];
  // Langue des destinataires : lue en une requête, une fois les bénéficiaires connus ; repli fr.
  const locales = new Map<number, string>();
  const resolved: Array<{ p: PendingNotification; ids: number[] }> = [];
  for (const p of pending) {
    const { userGroupId, groupId, roleId } = p.beneficiary;
    let ids: number[] = [];
    if (userGroupId != null) {
      ids = [userGroupId];
    } else if (groupId != null || roleId != null) {
      const members = await prisma.appUserGroup.findMany({
        where:
          groupId != null
            ? { groupId, user: { isDisabled: false } }
            : { user: { roleId, isDisabled: false } },
        select: { userGroupId: true },
        distinct: ['userId'],
        orderBy: { userGroupId: 'asc' },
        take: WF_TIMERS_DEFAULTS.maxRecipients,
      });
      ids = members.map((m) => m.userGroupId);
    }
    resolved.push({ p, ids });
  }
  if (resolved.some(({ p, ids }) => typeof p.message !== 'string' && ids.length > 0)) {
    await loadLocales(
      prisma,
      resolved.flatMap((r) => r.ids),
      locales,
    );
  }
  for (const { p, ids } of resolved) {
    for (const id of ids) {
      out.push({
        recipientUserGroupId: id,
        message:
          typeof p.message === 'string'
            ? p.message
            : `${workerTranslator(locales.get(id))(p.message.key, p.message.vars)}${p.message.suffix ?? ''}`,
        targetType: TARGET_TYPE,
        targetId: toTargetId(p.taskId),
      });
    }
  }
  return out;
}

/** `app_user.locale` des destinataires, en une requête ; une lecture impossible laisse le repli français. */
async function loadLocales(
  prisma: PrismaClient,
  userGroupIds: number[],
  into: Map<number, string>,
): Promise<void> {
  if (userGroupIds.length === 0) return;
  try {
    const rows = await prisma.appUserGroup.findMany({
      where: { userGroupId: { in: [...new Set(userGroupIds)] } },
      select: { userGroupId: true, user: { select: { locale: true } } },
    });
    for (const r of rows) into.set(r.userGroupId, r.user.locale);
  } catch {
    // Repli français.
  }
}

function defaultNotify(prisma: PrismaClient): NotifyFn {
  return async (rows) => {
    if (rows.length === 0) return;
    await prisma.notification.createMany({ data: rows });
  };
}

// ---------------------------------------------------------------------------
// Boucle
// ---------------------------------------------------------------------------

/** Abandon d'une minuterie qui a épuisé ses tentatives : annulée + événement `timer.failed`. Rendue si le tenant est suspendu. */
async function abandonTimer(
  prisma: PrismaClient,
  timer: ClaimedTimer,
  now: Date,
  workerId: string,
): Promise<'abandoned' | 'lost' | 'skipped'> {
  return prisma.$transaction(async (tx) => {
    if (!(await lockActiveTenant(tx))) {
      await giveBackTimer(tx, timer, workerId);
      return 'skipped';
    }
    const res = await tx.wfTimer.updateMany({
      where: { wfTimerId: timer.timerId, status: 0, lockedBy: workerId },
      data: { status: 2, lockedBy: null, lockedUntil: null },
    });
    if (res.count !== 1) return 'lost';
    await logEvent(tx, timer, now, 'timer.failed', { kind: timer.kind, attempts: timer.attempts });
    return 'abandoned';
  });
}

const EMPTY_RESULT = (): RunDueTimersResult => ({
  claimed: 0,
  reminded: 0,
  escalated: 0,
  expired: 0,
  handled: 0,
  noop: 0,
  lost: 0,
  skipped: 0,
  abandoned: 0,
  held: 0,
  failed: 0,
  notified: 0,
});

/**
 * Traite UN lot de minuteries échues (réclamation par bail puis une transaction par minuterie).
 * Ne lève jamais pour une minuterie en échec : elle sera reprise quand son bail expirera.
 */
export async function runDueTimers(
  prisma: PrismaClient,
  options: RunDueTimersOptions,
): Promise<RunDueTimersResult> {
  const {
    now,
    workerId,
    batchSize = WF_TIMERS_DEFAULTS.batchSize,
    leaseSeconds = WF_TIMERS_DEFAULTS.leaseSeconds,
    maxAttempts = WF_TIMERS_DEFAULTS.maxAttempts,
    handlers = {},
    log = silentLog,
  } = options;
  const notify = options.notify ?? defaultNotify(prisma);
  const result = EMPTY_RESULT();

  const claimed = await claimDueTimers(prisma, { now, workerId, batchSize, leaseSeconds });
  result.claimed = claimed.length;

  for (const timer of claimed) {
    let effect: TimerEffect;
    try {
      if (timer.attempts > maxAttempts) {
        const outcome = await abandonTimer(prisma, timer, now, workerId);
        result[outcome] += 1;
        if (outcome === 'abandoned')
          log.warn(
            { timerId: String(timer.timerId), kind: timer.kind, attempts: timer.attempts },
            'minuterie abandonnée',
          );
        continue;
      }
      effect = await prisma.$transaction(
        (tx) => processInTransaction(tx, timer, { now, workerId, handlers }),
        {
          maxWait: 5000,
          timeout: 30000,
        },
      );
    } catch (err) {
      result.failed += 1;
      log.error(
        {
          timerId: String(timer.timerId),
          kind: timer.kind,
          attempts: timer.attempts,
          err: errorLabel(err),
        },
        'minuterie en échec (reprise au prochain bail)',
      );
      continue;
    }
    result[effect.outcome] += 1;

    // Après commit : jamais d'échec propagé.
    if (effect.notifications.length > 0) {
      try {
        const rows = await expandRecipients(prisma, effect.notifications);
        await notify(rows);
        result.notified += rows.length;
      } catch (err) {
        log.warn(
          { timerId: String(timer.timerId), err: errorLabel(err) },
          'notification de minuterie non écrite',
        );
      }
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Dépendances du processeur
// ---------------------------------------------------------------------------

export interface WorkflowTimersDeps {
  workerId?: string;
  batchSize?: number;
  leaseSeconds?: number;
  maxAttempts?: number;
  notify?: NotifyFn;
  handlers?: Partial<Record<number, WorkflowTimerHandler>>;
  log?: WorkflowTimersLog;
  /** Horloge injectable (tests). */
  clock?: () => Date;
  maxRoundsPerTick?: number;
}

export function defaultWorkerId(): string {
  return `${hostname()}:${process.pid}`;
}

// ---------------------------------------------------------------------------
// Minuteries échues pendant une suspension
// ---------------------------------------------------------------------------

/**
 * Marque (une seule fois, atomiquement) les minuteries ACTIVES du tenant courant dont `fire_at` tombe dans une période
 * de suspension terminée, bornes comprises : `payload.overdueDuringSuspension = true` + `overdueMarkedAt` (aucun changement de schéma).
 * Retourne le nombre de minuteries nouvellement marquées ; déjà marquées, elles ne sont pas recomptées.
 */
export async function markTimersOverdueDuringSuspension(
  prisma: Pick<PrismaClient, '$queryRaw'>,
  windows: readonly SuspensionWindow[],
  now: Date,
): Promise<number> {
  if (windows.length === 0) return 0;
  const inWindows = Prisma.join(
    windows.map(
      (w) =>
        Prisma.sql`(t."fire_at" >= ${w.from}::timestamptz AND t."fire_at" <= ${w.to}::timestamptz)`,
    ),
    ' OR ',
  );
  const rows = await prisma.$queryRaw<Array<{ wf_timer_id: bigint | number }>>(Prisma.sql`
    UPDATE "wf_timer" AS t
       SET "payload" = (CASE WHEN jsonb_typeof(t."payload") = 'object' THEN t."payload" ELSE '{}'::jsonb END)
                       || jsonb_build_object('overdueDuringSuspension', true, 'overdueMarkedAt', ${now.toISOString()}::text)
     WHERE ${sqlTenantFilter('t')}
       AND t."status" = 0
       AND (${inWindows})
       AND COALESCE(t."payload"->>'overdueDuringSuspension', '') <> 'true'
       AND EXISTS (
         SELECT 1 FROM "wf_instance" i
          WHERE i."wf_instance_id" = t."instance_id"
            AND ${sqlTenantFilter('i')}
            AND i."status" IN (0, 1)
       )
    RETURNING t."wf_timer_id"
  `);
  return rows.length;
}

/** Fin (marge comprise) de la dernière suspension terminée. */
function lastSuspensionEnd(windows: readonly SuspensionWindow[]): Date {
  return new Date(Math.max(...windows.map((w) => w.to.getTime())));
}

/**
 * Annule les validations antérieures à la fin d'une suspension : une minuterie validée mais pas encore exécutée
 * quand le tenant est de nouveau suspendu repasse par le classement (et, s'il y a lieu, par la retenue).
 * Retourne le nombre de validations annulées.
 */
export async function revokeReleasesAfterSuspension(
  prisma: Pick<PrismaClient, '$queryRaw'>,
  windows: readonly SuspensionWindow[],
): Promise<number> {
  if (windows.length === 0) return 0;
  const lastEnd = lastSuspensionEnd(windows);
  const rows = await prisma.$queryRaw<Array<{ wf_timer_id: bigint | number }>>(Prisma.sql`
    UPDATE "wf_timer" AS t
       SET "payload" = t."payload" - 'validationReleasedAt'::text - 'validationReleasedBy'::text
     WHERE ${sqlTenantFilter('t')}
       AND t."status" = 0
       AND t."payload"->>'validationReleasedAt' IS NOT NULL
       AND (t."payload"->>'validationReleasedAt')::timestamptz <= ${lastEnd}::timestamptz
    RETURNING t."wf_timer_id"
  `);
  return rows.length;
}

// ---------------------------------------------------------------------------
// Processeur (un tick)
// ---------------------------------------------------------------------------

/**
 * Un tick. Donnée du job : `{ tenantId }` -> ce tenant seulement (ignoré s'il n'est plus actif) ; vide -> chaque
 * tenant actif, séquentiellement, dans son propre contexte (un échec n'arrête pas les autres). Pour chaque tenant :
 * marquage des minuteries échues pendant une suspension passée, notification groupée des responsables (une fois),
 * puis un lot ; tant qu'un lot est plein (plafonné) et le tenant actif, on recommence, compteurs additionnés.
 */
export function createWorkflowTimersProcessor(
  prisma: PrismaClient,
  deps: WorkflowTimersDeps = {},
): (data?: unknown) => Promise<WorkflowTimersTickResult> {
  const workerId = deps.workerId ?? defaultWorkerId();
  const batchSize = deps.batchSize ?? WF_TIMERS_DEFAULTS.batchSize;
  const rounds = deps.maxRoundsPerTick ?? WF_TIMERS_DEFAULTS.maxRoundsPerTick;
  const clock = deps.clock ?? (() => new Date());
  const log = deps.log ?? silentLog;
  const notify = deps.notify ?? defaultNotify(prisma);

  /** Rattrapage de suspension : marquage atomique, puis UNE notification groupée des minuteries nouvellement marquées. */
  const catchUpSuspensions = async (total: RunDueTimersResult): Promise<number> => {
    const windows = await loadSuspensionWindows(prisma);
    const revoked = await revokeReleasesAfterSuspension(prisma, windows);
    const marked = await markTimersOverdueDuringSuspension(prisma, windows, clock());
    if (marked + revoked > 0) {
      try {
        const rows = await adminNotificationRows(prisma, marked + revoked);
        await notify(rows);
        total.notified += rows.length;
      } catch (err) {
        log.warn({ marked, err: errorLabel(err) }, 'notification de rattrapage de suspension non écrite');
      }
    }
    return marked;
  };

  const tickOneTenant = async (): Promise<{ total: RunDueTimersResult; marked: number }> => {
    const total = EMPTY_RESULT();
    let marked = 0;
    for (let i = 0; i < rounds; i += 1) {
      if (i > 0 && !(await isTenantActive(prisma, currentTenantId()))) break;
      marked += await catchUpSuspensions(total);
      const res = await runDueTimers(prisma, {
        now: clock(),
        workerId,
        batchSize,
        notify,
        ...(deps.leaseSeconds !== undefined ? { leaseSeconds: deps.leaseSeconds } : {}),
        ...(deps.maxAttempts !== undefined ? { maxAttempts: deps.maxAttempts } : {}),
        ...(deps.handlers ? { handlers: deps.handlers } : {}),
        ...(deps.log ? { log: deps.log } : {}),
      });
      for (const key of Object.keys(total) as (keyof RunDueTimersResult)[]) total[key] += res[key];
      if (res.claimed < batchSize) break;
    }
    return { total, marked };
  };

  return async (data?: unknown) => {
    const { results, summary } = await runTickForTenants(prisma, data, tickOneTenant, log);
    const total = EMPTY_RESULT();
    let markedOverdue = 0;
    for (const r of results) {
      for (const key of Object.keys(total) as (keyof RunDueTimersResult)[]) total[key] += r.total[key];
      markedOverdue += r.marked;
    }
    return {
      ...total,
      markedOverdue,
      tenants: summary.tenants,
      tenantsSkipped: summary.skipped,
      tenantsFailed: summary.failed,
    };
  };
}

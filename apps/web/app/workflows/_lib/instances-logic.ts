// Docu-Flow — logique PURE des écrans d'instances (suivi, détail, lancement, administration).
// Aucun React ici : tout est testable par `tsx --test`. Les textes affichés sont en français et jamais
// issus d'un JSON brut : le journal est traduit en phrases, `decision` n'est lu que pour des clés connues.
import {
  WF_ACTOR_KIND_LABELS,
  WF_EVENT_TYPE_MAX_LENGTH,
  WF_SUBJECT_TYPE_MAX_LENGTH,
  WF_KEY_PATTERN,
  type WfEventLogDto,
  type WfInboxItemDto,
  type WfTaskDto,
} from '@archivage/types';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';
import type { WfActorLabels } from '../../lib/workflows-api';

/** Traducteur par défaut des fonctions de logique : le français (les textes sources). */
const frT: TFunction = createTranslator('fr').t;

// ---------------------------------------------------------------------------
// Acteurs
// ---------------------------------------------------------------------------

/** Texte affiché à la place du numéro quand l'utilisateur est la personne connectée. */
export const SELF_LABEL = 'Vous';

/**
 * « Vous » quand le numéro est celui de la personne connectée (`selfUserGroupId`), sinon le nom fourni par
 * l'API, à défaut « Utilisateur n° 12 ».
 */
export function userLabel(
  userGroupId: number,
  selfUserGroupId?: number | null,
  t: TFunction = frT,
  names?: WfActorLabels,
): string {
  if (typeof selfUserGroupId === 'number' && userGroupId === selfUserGroupId) return t(SELF_LABEL);
  return names?.users[userGroupId] || t('Utilisateur n° {id}', { id: userGroupId });
}

/**
 * Le libellé dans le fil d'une phrase (« Validé par vous ») : « Vous » seul prend sa forme de phrase
 * (minuscule en français), le reste est inchangé.
 */
export function inSentence(label: string, t: TFunction = frT): string {
  return label === t(SELF_LABEL) ? t('vous') : label;
}

/** QUI : « Système », le nom de l'utilisateur, « Vous », « Agent ». Un type d'acteur inconnu reste lisible. */
export function actorLabel(
  kind: number,
  userGroupId: number | null | undefined,
  selfUserGroupId?: number | null,
  t: TFunction = frT,
  names?: WfActorLabels,
): string {
  if (kind === 1) return typeof userGroupId === 'number' ? userLabel(userGroupId, selfUserGroupId, t, names) : t('Utilisateur');
  if (kind === 0 || kind === 2) return t(WF_ACTOR_KIND_LABELS[kind]);
  return t('Acteur inconnu');
}

// ---------------------------------------------------------------------------
// Journal : phrases par type d'événement
// ---------------------------------------------------------------------------

export type EventTone = 'info' | 'success' | 'warning' | 'error' | 'agent';
export type EventFamilyKey = 'instance' | 'tasks' | 'validations' | 'agents' | 'timers' | 'budget';

interface EventSpec {
  what: string;
  tone: EventTone;
  family: EventFamilyKey;
}

const spec = (family: EventFamilyKey, tone: EventTone, what: string): EventSpec => ({ family, tone, what });

/**
 * Catalogue des événements : ceux de `WF_EVENT_TYPES` (packages/types) ET ceux réellement émis par le
 * moteur (docs/workflow-moteur.md §4.2). Un type absent de cette table prend le repli de `describeEvent`.
 */
const EVENT_SPECS: Record<string, EventSpec> = {
  'instance.started': spec('instance', 'info', 'a démarré le workflow'),
  'instance.completed': spec('instance', 'success', 'a terminé le workflow'),
  'instance.failed': spec('instance', 'error', 'a constaté l’échec du workflow'),
  'instance.cancelled': spec('instance', 'warning', 'a annulé le workflow'),
  'instance.suspended': spec('instance', 'warning', 'a suspendu le workflow'),
  'instance.resumed': spec('instance', 'info', 'a repris le workflow'),

  'task.created': spec('tasks', 'info', 'a créé une tâche'),
  'task.assigned': spec('tasks', 'info', 'a assigné la tâche'),
  'task.claimed': spec('tasks', 'info', 'a pris la tâche en charge'),
  'task.completed': spec('tasks', 'success', 'a terminé la tâche'),
  'task.rejected': spec('tasks', 'warning', 'a refusé la tâche'),
  'task.delegated': spec('tasks', 'info', 'a délégué la tâche'),
  'task.failed': spec('tasks', 'error', 'a signalé l’échec de la tâche'),
  'task.cancelled': spec('tasks', 'warning', 'a annulé la tâche'),
  'task.expired': spec('tasks', 'warning', 'a constaté l’expiration de la tâche'),
  'task.escalated': spec('tasks', 'warning', 'a escaladé la tâche vers un autre bénéficiaire'),

  'validation.requested': spec('validations', 'info', 'a demandé une validation'),
  'validation.accepted': spec('validations', 'success', 'a accepté la validation'),
  'validation.modified': spec('validations', 'warning', 'a validé en modifiant la proposition'),
  'validation.rejected': spec('validations', 'warning', 'a rejeté la validation'),
  correction: spec('validations', 'info', 'a enregistré une correction'),

  'agent.proposed': spec('agents', 'agent', 'a proposé une action, en attente de validation'),
  'agent.acted': spec('agents', 'agent', 'a exécuté une action de manière automatique'),
  'agent.escalated': spec('agents', 'agent', 'a confié la décision à un humain'),
  'agent.tool_called': spec('agents', 'agent', 'a appelé un outil (ou s’est vu refuser un outil non autorisé)'),
  'executor.error': spec('agents', 'error', 'a rencontré une erreur lors de l’exécution automatique'),
  'eval.run_completed': spec('agents', 'info', 'a terminé une évaluation de l’agent'),

  'timer.scheduled': spec('timers', 'info', 'a programmé une minuterie'),
  'timer.fired': spec('timers', 'info', 'a déclenché une minuterie'),
  'timer.cancelled': spec('timers', 'info', 'a annulé une minuterie'),
  'timer.failed': spec('timers', 'error', 'a abandonné une minuterie après plusieurs échecs'),
  'timer.held': spec('timers', 'warning', 'a retenu une minuterie échue pendant une suspension, à valider'),
  'timer.released': spec('timers', 'info', 'a validé une minuterie retenue'),
  'timer.overdue_executed': spec('timers', 'info', 'a exécuté une minuterie échue pendant une suspension'),

  'budget.threshold_reached': spec('budget', 'warning', 'a signalé que le seuil d’alerte du budget est atteint'),
  'budget.exceeded': spec('budget', 'error', 'a signalé le dépassement du budget'),
  'emergency_stop.activated': spec('budget', 'error', 'a activé l’arrêt d’urgence'),
  'emergency_stop.released': spec('budget', 'success', 'a levé l’arrêt d’urgence'),
};

/** Types connus (utile aux tests : couvrir toute la liste). */
export const KNOWN_EVENT_TYPES: readonly string[] = Object.keys(EVENT_SPECS);

export interface EventDescription {
  who: string;
  what: string;
  tone: EventTone;
  /** Famille de filtre ; `autre` pour un type inconnu (visible seulement sous « Tout »). */
  family: EventFamilyKey | 'autre';
}

/** Repli lisible pour un type inconnu : « Événement « instance started » », sans rien interpréter. */
function fallbackWhat(eventType: string, t: TFunction): string {
  const safe = eventType.slice(0, WF_EVENT_TYPE_MAX_LENGTH).replace(/[._]+/g, ' ').trim();
  return safe ? t('a enregistré l’événement « {type} »', { type: safe }) : t('a enregistré un événement');
}

/** QUI + QUOI + teinte + famille d'un événement du journal. */
export function describeEvent(
  event: Pick<WfEventLogDto, 'eventType' | 'actorKind' | 'actorUserGroupId'>,
  selfUserGroupId?: number | null,
  t: TFunction = frT,
  names?: WfActorLabels,
): EventDescription {
  const known = EVENT_SPECS[event.eventType];
  // Un événement d'agent reste visuellement « agent » même pour un type inconnu.
  const fallbackTone: EventTone = event.actorKind === 2 ? 'agent' : 'info';
  return {
    who: actorLabel(event.actorKind, event.actorUserGroupId, selfUserGroupId, t, names),
    what: known ? t(known.what) : fallbackWhat(event.eventType, t),
    tone: known ? known.tone : fallbackTone,
    family: known ? known.family : 'autre',
  };
}

export function eventFamilies(t: TFunction = frT): ReadonlyArray<{ key: 'all' | EventFamilyKey; label: string }> {
  return [
    { key: 'all', label: t('Tout') },
    { key: 'instance', label: t('Instance') },
    { key: 'tasks', label: t('Tâches') },
    { key: 'validations', label: t('Validations') },
    { key: 'agents', label: t('Agents') },
    { key: 'timers', label: t('Minuteries') },
    { key: 'budget', label: t('Budget') },
  ];
}

/** Version française (clés et libellés sources) : conservée pour les imports existants. */
export const EVENT_FAMILIES = eventFamilies();

export type EventFamilyFilter = (typeof EVENT_FAMILIES)[number]['key'];

/** Filtre par famille ; un événement de type inconnu n'apparaît que sous « Tout ». */
export function filterEvents<T extends Pick<WfEventLogDto, 'eventType' | 'actorKind' | 'actorUserGroupId'>>(
  events: readonly T[],
  family: EventFamilyFilter,
): T[] {
  if (family === 'all') return [...events];
  return events.filter((e) => describeEvent(e).family === family);
}

/** Journal du plus ancien au plus récent (ou l'inverse) — tri stable, sans muter l'entrée. */
export function orderEvents<T extends Pick<WfEventLogDto, 'occurredAt' | 'wfEventLogId'>>(
  events: readonly T[],
  newestFirst: boolean,
): T[] {
  const sorted = [...events].sort((a, b) => {
    const d = Date.parse(a.occurredAt) - Date.parse(b.occurredAt);
    if (Number.isFinite(d) && d !== 0) return d;
    return compareIds(a.wfEventLogId, b.wfEventLogId);
  });
  return newestFirst ? sorted.reverse() : sorted;
}

/** Identifiants BigInt reçus en chaîne : on compare par longueur puis lexicalement (pas de perte de précision). */
function compareIds(a: string, b: string): number {
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

// ---------------------------------------------------------------------------
// Champ `decision` : lecture restreinte à des clés connues
// ---------------------------------------------------------------------------

const DECISION_TEXT_MAX = 300;

const OP_LABELS: Record<string, string> = {
  eq: 'est égal à',
  neq: 'est différent de',
  gt: 'est supérieur à',
  gte: 'est supérieur ou égal à',
  lt: 'est inférieur à',
  lte: 'est inférieur ou égal à',
  in: 'fait partie de',
  exists: 'existe',
};

function primitiveText(value: unknown, t: TFunction = frT): string | null {
  if (typeof value === 'string') {
    const t = value.trim();
    return t === '' ? null : t.slice(0, DECISION_TEXT_MAX);
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  if (typeof value === 'boolean') return value ? t('oui') : t('non');
  return null;
}

function conditionText(value: unknown, t: TFunction): string | null {
  const direct = primitiveText(value, t);
  if (direct) return direct;
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  const rec = value as Record<string, unknown>;
  const field = primitiveText(rec.field, t);
  if (!field) return null;
  const op = typeof rec.op === 'string' ? (OP_LABELS[rec.op] ? t(OP_LABELS[rec.op]!) : rec.op.slice(0, 20)) : null;
  const val = primitiveText(rec.value, t);
  return [field, op, val].filter(Boolean).join(' ');
}

/** Codes émis par le moteur (`decision.source`, `decision.denied`) ; un code inconnu reste affiché tel quel. */
const SOURCE_LABELS: Record<string, string> = {
  step_user: 'utilisateur désigné par l’étape',
  step_group: 'groupe désigné par l’étape',
  step_role: 'rôle désigné par l’étape',
  initiator: 'lanceur du workflow',
  subject_owner: 'propriétaire de l’objet lié',
  subject_owner_fallback: 'lanceur, propriétaire de l’objet lié introuvable',
  context: 'bénéficiaire désigné par une étape d’affectation',
  default_initiator: 'lanceur, aucune affectation prévue',
  agent_fallback: 'reprise après l’agent',
};
const DENIED_LABELS: Record<string, string> = {
  tool_not_allowed: 'outil non autorisé',
  bad_arguments: 'arguments invalides',
  tool_quota: 'nombre maximal d’appels atteint',
};

const codeText = (labels: Record<string, string>, code: string, t: TFunction): string =>
  Object.hasOwn(labels, code) ? t(labels[code]!) : code;

/**
 * Lignes lisibles d'un champ `decision`. Seules les clés connues sont lues ; aucune autre n'est affichée
 * (jamais de JSON brut). Robuste à tout type de valeur : renvoie [] si rien d'exploitable.
 */
export function readDecisionSummary(decision: unknown, t: TFunction = frT): string[] {
  if (typeof decision !== 'object' || decision === null || Array.isArray(decision)) return [];
  const d = decision as Record<string, unknown>;
  const lines: string[] = [];
  const chosen = primitiveText(d.chosen, t);
  if (chosen) lines.push(t('Étape choisie : {value}', { value: chosen }));
  const edge = primitiveText(d.edgeLabel, t);
  if (edge) lines.push(t('Branche suivie : {value}', { value: edge }));
  // `false` : voie par défaut ou enchaînement simple, il n'y avait pas de condition à satisfaire.
  const cond = d.matchedCondition === false ? null : conditionText(d.matchedCondition, t);
  if (cond) lines.push(t('Condition satisfaite : {value}', { value: cond }));
  const source = primitiveText(d.source, t);
  if (source) lines.push(t('Source : {value}', { value: codeText(SOURCE_LABELS, source, t) }));
  // Refus d'un outil par l'agent (`agent.tool_called`) : toujours visible, jamais le contenu des arguments.
  const deniedTool = primitiveText(d.deniedTool, t);
  if (deniedTool) lines.push(t('Outil refusé : {value}', { value: deniedTool }));
  const denied = primitiveText(d.denied, t);
  if (denied) lines.push(t('Motif du refus : {value}', { value: codeText(DENIED_LABELS, denied, t) }));
  if (d.suspicion_injection === true) lines.push(t('Suspicion d’injection de consigne signalée'));
  if (d.escalation !== undefined && d.escalation !== null && d.escalation !== false) {
    const esc = primitiveText(d.escalation, t);
    lines.push(esc && esc !== t('oui') ? t('Escalade : {value}', { value: esc }) : t('Escalade déclenchée'));
  }
  return lines;
}

/**
 * Phrases de retour à l'humain écrites au journal par l'API (`agent-executor.ts`), par code `decision.reason`.
 * Le journal les garde en français : elles sont traduites à l'affichage.
 */
const ESCALATION_LABELS: Record<string, string> = {
  ai_disabled: 'L’IA est désactivée : le workflow fonctionne en mode humain, la tâche est confiée à son bénéficiaire.',
  emergency_stop_global: 'Arrêt d’urgence global actif : l’agent n’a pas travaillé, la tâche est confiée à son bénéficiaire.',
  emergency_stop_workflow: 'Arrêt d’urgence de ce workflow actif : l’agent n’a pas travaillé, la tâche est confiée à son bénéficiaire.',
  budget_exceeded_global: 'Plafond de coût global atteint : tâche confiée à son bénéficiaire.',
  budget_exceeded_workflow: 'Plafond de coût du workflow atteint : tâche confiée à son bénéficiaire.',
  budget_unavailable: 'Budget illisible (échec fermé) : tâche confiée à son bénéficiaire.',
  max_steps: 'Nombre maximal de tours atteint sans conclusion : tâche confiée à son bénéficiaire.',
  timeout: 'Délai maximal de l’agent dépassé : tâche confiée à son bénéficiaire.',
  cost_per_run: 'Coût maximal par exécution atteint : tâche confiée à son bénéficiaire.',
  invalid_output: 'Réponse du modèle refusée (format non conforme) : tâche confiée à son bénéficiaire.',
  tool_denied: 'Appel d’outil refusé ou en échec : tâche confiée à son bénéficiaire.',
  provider_error: 'Le service d’IA n’a pas pu répondre : tâche confiée à son bénéficiaire.',
  masking_required: 'Envoi refusé, le masquage des données est obligatoire pour ce mode d’IA : tâche confiée à son bénéficiaire.',
  aborted: 'Exécution de l’agent interrompue : tâche confiée à son bénéficiaire.',
  low_confidence: 'Confiance de l’agent sous le seuil de l’étape : aucune action seule, tâche confiée à son bénéficiaire.',
  stopped: 'L’agent n’a pas pu conclure : tâche confiée à son bénéficiaire.',
  config_missing: 'Configuration d’agent introuvable pour cette étape : tâche confiée à son bénéficiaire.',
  identity_not_found: 'Le lanceur est introuvable : l’agent s’arrête, tâche confiée à son bénéficiaire.',
  identity_disabled: 'Le compte du lanceur est désactivé : l’agent s’arrête, tâche confiée à son bénéficiaire.',
  identity_no_launch_right: 'Le lanceur n’a plus le droit de lancer ce workflow : l’agent s’arrête, tâche confiée à son bénéficiaire.',
  identity_invalid: 'Identité du lanceur invalide : l’agent s’arrête, tâche confiée à son bénéficiaire.',
  error: 'Erreur inattendue de l’agent : tâche confiée à son bénéficiaire.',
};

/** Explication d'un événement, dans la langue de l'interface quand c'est une phrase de retour à l'humain connue. */
export function localizedExplanation(explanation: string, decision: unknown, t: TFunction = frT): string {
  const reason = (decision as { reason?: unknown } | null | undefined)?.reason;
  if (typeof reason !== 'string' || !Object.hasOwn(ESCALATION_LABELS, reason)) return explanation;
  const label = ESCALATION_LABELS[reason]!;
  const plain = (s: string) => s.replace(/’/g, '\'');
  // Même longueur avant et après normalisation : la suite éventuelle (complément du serveur) est conservée.
  if (!plain(explanation).startsWith(plain(label))) return explanation;
  const translated = t(label);
  // En français la phrase du journal reste telle qu’écrite.
  return translated === label ? explanation : translated + explanation.slice(label.length);
}

// ---------------------------------------------------------------------------
// Étapes franchies
// ---------------------------------------------------------------------------

/** Nom d'étape par clé, tiré des tâches de l'instance (le journal ne porte que la clé). */
export function stepNamesOfTasks(tasks: ReadonlyArray<{ stepKey: string; title?: string | null }>): Map<string, string> {
  const names = new Map<string, string>();
  for (const task of tasks) if (task.title) names.set(task.stepKey, task.title);
  return names;
}

export interface TaskAssignee {
  assigneeUserGroupId: number | null;
  assigneeGroupId: number | null;
  assigneeRoleId: number | null;
}

/** Bénéficiaire d'une tâche : utilisateur, groupe ou rôle par son nom, à défaut par son numéro. */
export function assigneeLabel(
  task: TaskAssignee,
  selfUserGroupId?: number | null,
  t: TFunction = frT,
  names?: WfActorLabels,
): string {
  if (typeof task.assigneeUserGroupId === 'number') return userLabel(task.assigneeUserGroupId, selfUserGroupId, t, names);
  if (typeof task.assigneeGroupId === 'number') {
    const name = names?.groups[task.assigneeGroupId];
    return name ? t('Groupe « {name} »', { name }) : t('Groupe n° {id}', { id: task.assigneeGroupId });
  }
  if (typeof task.assigneeRoleId === 'number') {
    const name = names?.roles[task.assigneeRoleId];
    return name ? t('Rôle « {name} »', { name }) : t('Rôle n° {id}', { id: task.assigneeRoleId });
  }
  return t('Non assignée');
}

export interface DerivedStep {
  task: WfTaskDto;
  /** Étape en cours : tâche à faire (0) ou en cours (1). */
  current: boolean;
  /** Un élément de boîte ouvert attend la validation d'une proposition d'agent. */
  awaitingAgentValidation: boolean;
}

/** Tâche ouverte = à faire (0) ou en cours (1). */
export const isOpenTaskStatus = (status: number) => status === 0 || status === 1;

/**
 * Chronologie des étapes, dérivée des tâches triées par création (puis passage, puis identifiant).
 * Une étape revisitée par une boucle de correction apparaît autant de fois que de passages.
 */
export function deriveSteps(
  tasks: readonly WfTaskDto[],
  inboxItems: readonly Pick<WfInboxItemDto, 'taskId' | 'kind' | 'status'>[],
): DerivedStep[] {
  const waiting = new Set(
    inboxItems.filter((i) => i.kind === 1 && (i.status === 0 || i.status === 1)).map((i) => i.taskId),
  );
  return [...tasks]
    .sort((a, b) => {
      const d = Date.parse(a.createdAt) - Date.parse(b.createdAt);
      if (Number.isFinite(d) && d !== 0) return d;
      if (a.attempt !== b.attempt) return a.attempt - b.attempt;
      return compareIds(a.wfTaskId, b.wfTaskId);
    })
    .map((task) => {
      const current = isOpenTaskStatus(task.status);
      return { task, current, awaitingAgentValidation: current && waiting.has(task.wfTaskId) };
    });
}

// ---------------------------------------------------------------------------
// Lancement manuel
// ---------------------------------------------------------------------------

/** Plafond des données de lancement (WF_CONTEXT_INPUT_MAX_BYTES côté moteur). */
export const LAUNCH_CONTEXT_MAX_BYTES = 262_144;
export const IDEMPOTENCY_KEY_MAX = 200;
/** `wf_instance.subject_id` est un BigInt : on n'accepte que des chiffres (18 au plus, sans dépasser 2^63). */
const SUBJECT_ID_PATTERN = /^\d{1,18}$/;

export type ParsedContext = { ok: true; value: Record<string, unknown> | undefined } | { ok: false; error: string };

function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Données de lancement : texte vide = aucune donnée ; sinon un OBJET JSON d'au plus 256 Kio (UTF-8). */
export function parseLaunchContext(text: string, t: TFunction = frT): ParsedContext {
  if (text.trim() === '') return { ok: true, value: undefined };
  if (utf8Length(text) > LAUNCH_CONTEXT_MAX_BYTES) {
    return { ok: false, error: t('Les données de lancement dépassent 256 Kio. Réduisez leur taille.') };
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return {
      ok: false,
      error: t('Syntaxe JSON invalide : vérifiez les guillemets, les virgules et les accolades.'),
    };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    return { ok: false, error: t('Les données de lancement doivent être un objet JSON, par exemple {"clé": "valeur"}.') };
  }
  return { ok: true, value: parsed as Record<string, unknown> };
}

export interface LaunchFormInput {
  contextText: string;
  subjectType: string | undefined;
  subjectId: string | undefined;
  idempotencyKey: string;
}

export interface LaunchFormErrors {
  context?: string;
  subject?: string;
  idempotencyKey?: string;
}

export interface LaunchPayload {
  context?: Record<string, unknown>;
  subjectType?: string;
  subjectId?: string;
  idempotencyKey: string;
}

export interface LaunchValidation {
  valid: boolean;
  errors: LaunchFormErrors;
  /** Corps prêt à envoyer (présent seulement si `valid`). */
  payload?: LaunchPayload;
}

/** Valide le formulaire de lancement (messages en français) et construit le corps de la requête. */
export function validateLaunchForm(input: LaunchFormInput, t: TFunction = frT): LaunchValidation {
  const errors: LaunchFormErrors = {};

  const ctx = parseLaunchContext(input.contextText, t);
  if (!ctx.ok) errors.context = ctx.error;

  const type = (input.subjectType ?? '').trim();
  const id = (input.subjectId ?? '').trim();
  if ((type === '') !== (id === '')) {
    errors.subject = t('Renseignez le type ET l’identifiant de l’objet lié, ou laissez les deux vides.');
  } else if (type !== '') {
    if (type.length > WF_SUBJECT_TYPE_MAX_LENGTH || !WF_KEY_PATTERN.test(type)) {
      errors.subject = t('Le type d’objet lié est invalide (minuscules, chiffres, « _ » et « . », 50 caractères au plus).');
    } else if (!SUBJECT_ID_PATTERN.test(id)) {
      errors.subject = t('L’identifiant de l’objet lié doit être un nombre entier positif.');
    }
  }

  const key = input.idempotencyKey.trim();
  if (key === '') errors.idempotencyKey = t('La clé d’idempotence est obligatoire (1 à 200 caractères).');
  else if (key.length > IDEMPOTENCY_KEY_MAX) {
    errors.idempotencyKey = t('La clé d’idempotence est trop longue ({count} caractères, 200 au plus).', { count: key.length });
  }

  if (Object.keys(errors).length > 0 || !ctx.ok) return { valid: false, errors };
  return {
    valid: true,
    errors,
    payload: {
      ...(ctx.value ? { context: ctx.value } : {}),
      ...(type !== '' ? { subjectType: type, subjectId: id } : {}),
      idempotencyKey: key,
    },
  };
}

/** Exemple affiché sous le champ « données de lancement ». */
export const LAUNCH_CONTEXT_EXAMPLE = '{\n  "priorite": "haute",\n  "montant": 1200\n}';

/** Libellés français des types d'objet lié proposés (clés de `WF_SUBJECT_TYPES`). */
export const SUBJECT_TYPE_LABELS: Record<string, string> = {
  mail: 'Courrier',
  document: 'Document',
  dossier: 'Dossier',
  other: 'Autre',
};

/** Texte d'objet lié pour l'en-tête du détail : « Document n° 12 » (texte brut, jamais interprété). */
export function subjectText(subjectType: string | null, subjectId: string | null, t: TFunction = frT): string | null {
  if (!subjectType && !subjectId) return null;
  const label = subjectType ? (SUBJECT_TYPE_LABELS[subjectType] ? t(SUBJECT_TYPE_LABELS[subjectType]!) : subjectType) : t('Objet');
  return subjectId ? t('{label} n° {id}', { label, id: subjectId }) : label;
}

// ---------------------------------------------------------------------------
// Liste : nom du workflow
// ---------------------------------------------------------------------------

/** Nom d'un workflow à partir de son identifiant, avec repli « Workflow n° X » si l'annuaire est indisponible. */
export function definitionName(names: ReadonlyMap<number, string>, definitionId: number, t: TFunction = frT): string {
  return names.get(definitionId) ?? t('Workflow n° {id}', { id: definitionId });
}

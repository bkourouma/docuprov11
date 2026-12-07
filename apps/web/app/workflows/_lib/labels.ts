// Docu-Flow — libellés et tons des états. Les libellés viennent de @archivage/types (source unique) ;
// ce fichier n'ajoute que les tons des marques d'état (StateMark) et les accès par clé de graphe.
import type { MarkTone } from '../../components/StateMark';
import {
  WF_INBOX_ITEM_STATUS_LABELS,
  WF_INSTANCE_STATUS_LABELS,
  WF_TASK_PRIORITY_LABELS,
  WF_TASK_TYPE_KEYS,
  WF_TASK_TYPE_LABELS,
  type WfInboxItemStatus,
  type WfInstanceStatus,
  type WfTaskPriority,
  type WfTaskType,
  type WfTaskTypeKey,
} from '@archivage/types';

/** Tons des marques d'état (`StateMark`). Toujours accompagnés du libellé : la couleur ne porte jamais seule l'état. */
export const INSTANCE_STATUS_TONE: Record<WfInstanceStatus, MarkTone> = {
  0: 'brand',
  1: 'warning',
  2: 'success',
  3: 'danger',
  4: 'neutral',
  5: 'warning',
};

export const INBOX_STATUS_TONE: Record<WfInboxItemStatus, MarkTone> = {
  0: 'brand',
  1: 'warning',
  2: 'success',
  3: 'danger',
  4: 'warning',
  5: 'neutral',
};

/** La priorité haute reste en « warning » : le rouge est réservé au retard et à l'erreur. */
export const PRIORITY_TONE: Record<WfTaskPriority, MarkTone> = { 0: 'neutral', 1: 'info', 2: 'warning' };

export const instanceStatusLabel = (s: WfInstanceStatus) => WF_INSTANCE_STATUS_LABELS[s] ?? `Statut ${s}`;
export const inboxStatusLabel = (s: WfInboxItemStatus) => WF_INBOX_ITEM_STATUS_LABELS[s] ?? `Statut ${s}`;
export const priorityLabel = (p: WfTaskPriority) => WF_TASK_PRIORITY_LABELS[p] ?? 'Normale';
export const taskTypeLabel = (t: WfTaskType) => WF_TASK_TYPE_LABELS[t] ?? 'Tâche';

/** Libellé d'un type d'étape du graphe (clé texte : « formulaire », « agent »…). */
export function stepTypeLabel(key: string): string {
  const i = (WF_TASK_TYPE_KEYS as readonly string[]).indexOf(key);
  return i >= 0 ? (WF_TASK_TYPE_LABELS[i as WfTaskType] ?? key) : key;
}

/** Vrai si la clé est un type d'étape connu. */
export function isStepTypeKey(key: string): key is WfTaskTypeKey {
  return (WF_TASK_TYPE_KEYS as readonly string[]).includes(key);
}

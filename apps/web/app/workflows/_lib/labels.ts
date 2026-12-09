// Docu-Flow — libellés et tons des états. Les libellés viennent de @archivage/types (source unique) ;
// ce fichier n'ajoute que les tons des marques d'état (StateMark) et les accès par clé de graphe.
import { DEFAULT_LOCALE } from '../../i18n/config';
import { createTranslator } from '../../i18n/translate';
import type { TFunction } from '../../i18n/types';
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

const FR_T: TFunction = createTranslator(DEFAULT_LOCALE).t;

export const instanceStatusLabel = (s: WfInstanceStatus, t: TFunction = FR_T) => {
  const label = WF_INSTANCE_STATUS_LABELS[s];
  return label ? t(label) : t('Statut {s}', { s });
};
export const inboxStatusLabel = (s: WfInboxItemStatus, t: TFunction = FR_T) => {
  const label = WF_INBOX_ITEM_STATUS_LABELS[s];
  return label ? t(label) : t('Statut {s}', { s });
};
export const priorityLabel = (p: WfTaskPriority, t: TFunction = FR_T) => t(WF_TASK_PRIORITY_LABELS[p] ?? 'Normale');
export const taskTypeLabel = (type: WfTaskType, t: TFunction = FR_T) => t(WF_TASK_TYPE_LABELS[type] ?? 'Tâche');

/** Libellé d'un type d'étape du graphe (clé texte : « formulaire », « agent »…). */
export function stepTypeLabel(key: string, t: TFunction = FR_T): string {
  const i = (WF_TASK_TYPE_KEYS as readonly string[]).indexOf(key);
  const label = i >= 0 ? WF_TASK_TYPE_LABELS[i as WfTaskType] : undefined;
  return label ? t(label) : key;
}

/** Vrai si la clé est un type d'étape connu. */
export function isStepTypeKey(key: string): key is WfTaskTypeKey {
  return (WF_TASK_TYPE_KEYS as readonly string[]).includes(key);
}

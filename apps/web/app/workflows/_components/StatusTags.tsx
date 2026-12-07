'use client';

import type { WfInboxItemStatus, WfInstanceStatus, WfTaskPriority } from '@archivage/types';
import { StateMark, type MarkTone } from '../../components/StateMark';
import { dueInfo } from '../_lib/format';
import {
  INBOX_STATUS_TONE,
  INSTANCE_STATUS_TONE,
  PRIORITY_TONE,
  inboxStatusLabel,
  instanceStatusLabel,
  priorityLabel,
} from '../_lib/labels';

/** Marques d'état : libellé TOUJOURS visible (la couleur ne porte jamais seule l'information). */
export function InstanceStatusTag({ status }: { status: WfInstanceStatus }) {
  return <StateMark tone={INSTANCE_STATUS_TONE[status]}>{instanceStatusLabel(status)}</StateMark>;
}

export function InboxStatusTag({ status }: { status: WfInboxItemStatus }) {
  return <StateMark tone={INBOX_STATUS_TONE[status]}>{inboxStatusLabel(status)}</StateMark>;
}

export function PriorityTag({ priority }: { priority: WfTaskPriority }) {
  return <StateMark tone={PRIORITY_TONE[priority]}>{`Priorité ${priorityLabel(priority).toLowerCase()}`}</StateMark>;
}

/** Échéance : un retard est signalé par le texte (« En retard de 2 h »), en plus de la teinte. */
export function DueTag({ dueAt, now }: { dueAt: string | null | undefined; now?: Date }) {
  const info = dueInfo(dueAt, now);
  if (info.state === 'none') return <span className="wf-muted">{info.label}</span>;
  const tone: MarkTone = info.state === 'overdue' ? 'danger' : info.state === 'soon' ? 'warning' : 'neutral';
  return <StateMark tone={tone}>{info.label}</StateMark>;
}

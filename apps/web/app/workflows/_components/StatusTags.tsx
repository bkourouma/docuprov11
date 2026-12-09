'use client';

import type { WfInboxItemStatus, WfInstanceStatus, WfTaskPriority } from '@archivage/types';
import { StateMark, type MarkTone } from '../../components/StateMark';
import { useT } from '../../i18n/LocaleProvider';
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
  const { t } = useT();
  return <StateMark tone={INSTANCE_STATUS_TONE[status]}>{instanceStatusLabel(status, t)}</StateMark>;
}

export function InboxStatusTag({ status }: { status: WfInboxItemStatus }) {
  const { t } = useT();
  return <StateMark tone={INBOX_STATUS_TONE[status]}>{inboxStatusLabel(status, t)}</StateMark>;
}

export function PriorityTag({ priority }: { priority: WfTaskPriority }) {
  const { t } = useT();
  return (
    <StateMark tone={PRIORITY_TONE[priority]}>
      {t('Priorité {priority}', { priority: priorityLabel(priority, t).toLowerCase() })}
    </StateMark>
  );
}

/** Échéance : un retard est signalé par le texte (« En retard de 2 h »), en plus de la teinte. */
export function DueTag({ dueAt, now }: { dueAt: string | null | undefined; now?: Date }) {
  const { t } = useT();
  const info = dueInfo(dueAt, now, undefined, t);
  if (info.state === 'none') return <span className="wf-muted">{info.label}</span>;
  const tone: MarkTone = info.state === 'overdue' ? 'danger' : info.state === 'soon' ? 'warning' : 'neutral';
  return <StateMark tone={tone}>{info.label}</StateMark>;
}

'use client';

import { WF_TASK_STATUS_LABELS, type WfInboxItemDto, type WfTaskDto, type WfTaskStatus } from '@archivage/types';
import { StateMark, type MarkTone } from '../../../components/StateMark';
import { icons, iconDefaults } from '../../../theme/icons';
import { formatDateTime } from '../../_lib/format';
import { assigneeLabel, deriveSteps, inSentence, userLabel } from '../../_lib/instances-logic';
import { taskTypeLabel } from '../../_lib/labels';

const TASK_TONE: Record<WfTaskStatus, MarkTone> = {
  0: 'info',
  1: 'brand',
  2: 'success',
  3: 'neutral',
  4: 'warning',
  5: 'danger',
};

/** Étapes franchies (chronologie dérivée des tâches) ; l'étape en cours est mise en évidence. */
export function StepsTimeline({
  tasks,
  inboxItems,
  selfUserGroupId,
}: {
  tasks: WfTaskDto[];
  inboxItems: WfInboxItemDto[];
  selfUserGroupId?: number | null;
}) {
  const steps = deriveSteps(tasks, inboxItems);
  const Sparkle = icons.sparkle;
  if (steps.length === 0) return <p className="wf-muted">Aucune étape n’a encore été franchie.</p>;

  return (
    <ol className="wfi-steps" aria-label="Étapes franchies">
      {steps.map(({ task, current, awaitingAgentValidation }) => (
        <li key={task.wfTaskId} className={`wfi-step${current ? ' wfi-step-current' : ''}`} aria-current={current ? 'step' : undefined}>
          <div className="wfi-step-head">
            <span className="wfi-step-name">{task.title || task.stepKey}</span>
            <StateMark tone={TASK_TONE[task.status] ?? 'neutral'}>
              {WF_TASK_STATUS_LABELS[task.status] ?? `Statut ${task.status}`}
            </StateMark>
            {current && <StateMark tone="brand">Étape en cours</StateMark>}
          </div>
          <div className="wfi-step-sub">
            {task.attempt > 1 && <span>Passage n° {task.attempt}</span>}
            <span>Type : {taskTypeLabel(task.taskType)}</span>
            <span>Bénéficiaire : {assigneeLabel(task, selfUserGroupId)}</span>
          </div>
          <div className="wfi-step-sub">
            <span>
              Début : <time dateTime={task.startedAt ?? task.createdAt}>{formatDateTime(task.startedAt ?? task.createdAt)}</time>
            </span>
            <span>Fin : {task.completedAt ? <time dateTime={task.completedAt}>{formatDateTime(task.completedAt)}</time> : '—'}</span>
            {task.completedBy != null && <span>Terminée par : {inSentence(userLabel(task.completedBy, selfUserGroupId))}</span>}
          </div>
          <details className="wfi-tech">
            <summary>Détails techniques</summary>
            <div className="wfi-step-sub">
              <span>Étape : {task.stepKey}</span>
              <span>Passage n° {task.attempt}</span>
            </div>
          </details>
          {awaitingAgentValidation && (
            <div className="wfi-step-wait">
              <Sparkle size={16} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
              En attente de validation d’une proposition d’agent
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

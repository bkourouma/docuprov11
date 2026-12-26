'use client';

import { WF_TASK_STATUS_LABELS, type WfInboxItemDto, type WfTaskDto, type WfTaskStatus } from '@archivage/types';
import { StateMark, type MarkTone } from '../../../components/StateMark';
import { icons, iconDefaults } from '../../../theme/icons';
import { useT } from '../../../i18n/LocaleProvider';
import { formatDateTime } from '../../_lib/format';
import { assigneeLabel, deriveSteps, inSentence, userLabel } from '../../_lib/instances-logic';
import { taskTypeLabel } from '../../_lib/labels';
import type { WfActorLabels } from '../../../lib/workflows-api';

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
  names,
}: {
  tasks: WfTaskDto[];
  inboxItems: WfInboxItemDto[];
  selfUserGroupId?: number | null;
  names?: WfActorLabels;
}) {
  const { t, locale } = useT();
  const steps = deriveSteps(tasks, inboxItems);
  const Sparkle = icons.sparkle;
  if (steps.length === 0) return <p className="wf-muted">{t('Aucune étape n’a encore été franchie.')}</p>;

  return (
    <ol className="wfi-steps" aria-label={t('Étapes franchies')}>
      {steps.map(({ task, current, awaitingAgentValidation }) => (
        <li key={task.wfTaskId} className={`wfi-step${current ? ' wfi-step-current' : ''}`} aria-current={current ? 'step' : undefined}>
          <div className="wfi-step-head">
            <span className="wfi-step-name">{task.title || task.stepKey}</span>
            <StateMark tone={TASK_TONE[task.status] ?? 'neutral'}>
              {WF_TASK_STATUS_LABELS[task.status] ? t(WF_TASK_STATUS_LABELS[task.status]) : t('Statut {n}', { n: task.status })}
            </StateMark>
            {current && <StateMark tone="brand">{t('Étape en cours')}</StateMark>}
          </div>
          <div className="wfi-step-sub">
            {task.attempt > 1 && <span>{t('Passage n° {n}', { n: task.attempt })}</span>}
            <span>{t('Type : {value}', { value: taskTypeLabel(task.taskType, t) })}</span>
            <span>{t('Bénéficiaire : {value}', { value: assigneeLabel(task, selfUserGroupId, t, names) })}</span>
          </div>
          <div className="wfi-step-sub">
            <span>
              {t('Début :')} <time dateTime={task.startedAt ?? task.createdAt}>{formatDateTime(task.startedAt ?? task.createdAt, locale)}</time>
            </span>
            <span>
              {t('Fin :')}{' '}
              {task.completedAt ? <time dateTime={task.completedAt}>{formatDateTime(task.completedAt, locale)}</time> : '—'}
            </span>
            {task.completedBy != null && (
              <span>{t('Terminée par : {who}', { who: inSentence(userLabel(task.completedBy, selfUserGroupId, t, names), t) })}</span>
            )}
          </div>
          <details className="wfi-tech">
            <summary>{t('Détails techniques')}</summary>
            <div className="wfi-step-sub">
              <span>{t('Étape : {key}', { key: task.stepKey })}</span>
              <span>{t('Passage n° {n}', { n: task.attempt })}</span>
            </div>
          </details>
          {awaitingAgentValidation && (
            <div className="wfi-step-wait">
              <Sparkle size={16} strokeWidth={iconDefaults.strokeWidth} aria-hidden="true" />
              {t('En attente de validation d’une proposition d’agent')}
            </div>
          )}
        </li>
      ))}
    </ol>
  );
}

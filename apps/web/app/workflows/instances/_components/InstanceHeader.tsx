'use client';

import { Alert, Card } from 'antd';
import { useT } from '../../../i18n/LocaleProvider';
import { formatDateTime } from '../../_lib/format';
import { inSentence, subjectText, userLabel } from '../../_lib/instances-logic';
import type { WfInstanceDetail } from '../../../lib/workflows-api';
import { DueTag, InstanceStatusTag } from '../../_components/StatusTags';

const TERMINAL: readonly number[] = [2, 3, 4];

function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="wfi-fact">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}

/** En-tête du détail : identité, version, statut, dates, objet lié, clé d'idempotence, déclencheur, erreur. */
export function InstanceHeader({ detail, selfUserGroupId }: { detail: WfInstanceDetail; selfUserGroupId?: number | null }) {
  const { t, locale } = useT();
  const { instance: i } = detail;
  const subject = subjectText(i.subjectType, i.subjectId, t);
  return (
    <Card className="wfi-head" aria-label={t('Informations de l’instance')}>
      {i.status === 3 && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Cette instance a échoué.')}
          description={i.errorMessage ?? t('Aucun détail n’a été enregistré.')}
        />
      )}
      {i.status !== 3 && i.errorMessage && (
        <Alert type="error" showIcon style={{ marginBottom: 16 }} message={i.errorMessage} />
      )}
      <dl className="wfi-facts">
        <Fact label={t('Workflow')}>{detail.definitionName}</Fact>
        <Fact label={t('Version')}>{t('Version n° {n}', { n: detail.versionNumber })}</Fact>
        <Fact label={t('Statut')}>
          <InstanceStatusTag status={i.status} />
        </Fact>
        {i.startedBy != null && (
          <Fact label={t('Lancée par')}>{inSentence(userLabel(i.startedBy, selfUserGroupId, t, detail.labels), t)}</Fact>
        )}
        <Fact label={t('Démarrée')}>
          <time dateTime={i.startedAt}>{formatDateTime(i.startedAt, locale)}</time>
        </Fact>
        <Fact label={t('Échéance')}>{TERMINAL.includes(i.status) ? '—' : <DueTag dueAt={i.dueAt} />}</Fact>
        <Fact label={t('Terminée')}>
          {i.finishedAt ? <time dateTime={i.finishedAt}>{formatDateTime(i.finishedAt, locale)}</time> : '—'}
        </Fact>
        {subject && <Fact label={t('Objet lié')}>{subject}</Fact>}
        {i.triggerId !== null && <Fact label={t('Déclencheur')}>{t('Déclencheur n° {id}', { id: i.triggerId })}</Fact>}
      </dl>
      {i.idempotencyKey && (
        <details className="wfi-tech">
          <summary>{t('Détails techniques')}</summary>
          <dl className="wfi-facts">
            <Fact label={t('Clé d’idempotence')}>{i.idempotencyKey}</Fact>
          </dl>
        </details>
      )}
    </Card>
  );
}

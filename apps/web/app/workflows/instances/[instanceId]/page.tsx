'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Button, Card } from 'antd';
import { useParams } from 'next/navigation';
import { WfInstanceStatus } from '@archivage/types';
import { PageHeader } from '../../../components/PageHeader';
import { EmptyState } from '../../../components/EmptyState';
import { LinkButton } from '../../../components/LinkButton';
import { LoadFailure } from '../../../components/LoadFailure';
import { CardsSkeleton } from '../../../components/skeletons';
import { icons, iconDefaults } from '../../../theme/icons';
import { useT } from '../../../i18n/LocaleProvider';
import {
  WorkflowApiError,
  isWorkflowBigintId,
  workflowErrorMessage,
  workflowsApi,
  type WfInstanceDetail,
} from '../../../lib/workflows-api';
import { useWorkflowAccess } from '../../_lib/useWorkflowAccess';
import { AccessDenied } from '../_components/AccessDenied';
import { stepNamesOfTasks } from '../../_lib/instances-logic';
import { EventJournal } from '../_components/EventJournal';
import { HeldTimersNotice } from '../_components/HeldTimersNotice';
import { InstanceActions } from '../_components/InstanceActions';
import { InstanceHeader } from '../_components/InstanceHeader';
import { StepsTimeline } from '../_components/StepsTimeline';
import '../../workflows.css';
import '../instances.css';

/** Docu-Flow : détail d'une instance (en-tête, étapes franchies, journal lisible, actions). */
export default function InstanceDetailPage() {
  const { t } = useT();
  const params = useParams<{ instanceId: string }>();
  const rawId = params?.instanceId ?? '';
  // Identifiant d'URL : seul un entier décimal (comme l'API) part au réseau ; sinon page « introuvable ».
  const validId = isWorkflowBigintId(rawId);
  const instanceId = validId ? rawId : '';
  const { access, error: accessError, retry: retryAccess } = useWorkflowAccess();

  const [detail, setDetail] = useState<WfInstanceDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [forbidden, setForbidden] = useState(false);
  const seq = useRef(0);

  const load = useCallback(
    async (silent = false) => {
      if (!instanceId) return;
      const mySeq = ++seq.current;
      if (!silent) {
        setLoading(true);
        setError(null);
      }
      try {
        const d = await workflowsApi.getInstance(instanceId);
        if (mySeq !== seq.current) return;
        setDetail(d);
        setError(null);
        setNotFound(false);
        setForbidden(false);
      } catch (e) {
        if (mySeq !== seq.current) return;
        if (e instanceof WorkflowApiError && e.notFound) setNotFound(true);
        else if (e instanceof WorkflowApiError && e.forbidden) setForbidden(true);
        else setError(workflowErrorMessage(e, t));
      } finally {
        if (mySeq === seq.current) setLoading(false);
      }
    },
    [instanceId],
  );

  useEffect(() => {
    void load();
  }, [load]);

  const RefreshGlyph = icons.refresh;
  const crumbs = [
    { label: t('Suivi des workflows'), href: '/workflows/instances' },
    { label: t('Instance n° {id}', { id: instanceId }) },
  ];
  const refreshButton = (
    <Button onClick={() => void load()} loading={loading} icon={<RefreshGlyph size={16} strokeWidth={iconDefaults.strokeWidth} />}>
      {t('Actualiser')}
    </Button>
  );

  if (notFound || forbidden || !validId) {
    return (
      <div>
        <PageHeader
          title={validId ? t('Instance n° {id}', { id: instanceId }) : t('Instance introuvable')}
          breadcrumb={crumbs}
        />
        {notFound || !validId ? (
          <Card>
            <div role="alert">
              <EmptyState
                icon="search"
                title={t('Instance introuvable ou hors de votre périmètre.')}
                action={
                  <LinkButton type="primary" href="/workflows/instances">
                    {t('Retour au suivi')}
                  </LinkButton>
                }
              />
            </div>
          </Card>
        ) : (
          <AccessDenied message={t('Accès refusé. Vous n’avez pas le droit de consulter cette instance.')} />
        )}
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={detail ? detail.definitionName : t('Instance n° {id}', { id: instanceId })}
        breadcrumb={crumbs}
        actions={
          <>
            {detail && access && (
              <InstanceActions instance={detail.instance} access={access} onChanged={() => void load(true)} />
            )}
            {refreshButton}
          </>
        }
      />

      {accessError ? (
        <LoadFailure
          variant="inline"
          title={t('Vos droits d’accès n’ont pas pu être vérifiés : les actions sur l’instance sont masquées.')}
          onRetry={retryAccess}
        />
      ) : null}
      {error && detail && <LoadFailure variant="inline" title={error} onRetry={() => load()} />}

      {!detail ? (
        loading ? (
          <CardsSkeleton count={3} />
        ) : error ? (
          <Card>
            <LoadFailure title={error} onRetry={() => load()} />
          </Card>
        ) : null
      ) : (
        <>
          <InstanceHeader detail={detail} selfUserGroupId={access?.userGroupId ?? null} />
          <HeldTimersNotice
            key={instanceId}
            instanceId={instanceId}
            access={access}
            refreshKey={detail}
            suspended={detail.instance.status === WfInstanceStatus.Suspended}
            onChanged={() => void load(true)}
          />
          <section className="wfi-section" aria-labelledby="wfi-steps-title">
            <Card>
              <h2 id="wfi-steps-title" className="wfi-section-title">
                {t('Étapes franchies')}
              </h2>
              <StepsTimeline tasks={detail.tasks} inboxItems={detail.inboxItems} names={detail.labels} selfUserGroupId={access?.userGroupId ?? null} />
            </Card>
          </section>
          <section className="wfi-section" aria-labelledby="wfi-journal-title">
            <Card>
              <h2 id="wfi-journal-title" className="wfi-section-title">
                {t('Journal des événements')}
              </h2>
              <EventJournal events={detail.events} stepNames={stepNamesOfTasks(detail.tasks)} names={detail.labels} selfUserGroupId={access?.userGroupId ?? null} />
            </Card>
          </section>
        </>
      )}
    </div>
  );
}

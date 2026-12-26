'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { Alert, Button } from 'antd';
import { EmptyState } from '../../../components/EmptyState';
import { LinkButton } from '../../../components/LinkButton';
import { LoadFailure } from '../../../components/LoadFailure';
import { PageHeader } from '../../../components/PageHeader';
import { StatTile } from '../../../components/StatTile';
import { StateMark } from '../../../components/StateMark';
import { DetailSkeleton } from '../../../components/skeletons';
import { useNotify } from '../../../components/feedback';
import { useT } from '../../../i18n/LocaleProvider';
import { ApiError } from '../../../lib/api';
import {
  getTenant,
  reactivateTenant,
  suspendTenant,
  type TenantDetail,
} from '../../../lib/platform-api';
import { ReasonModal, type TransitionKind } from '../../_components/ReasonModal';
import { TenantAdminsCard } from '../../_components/TenantAdminsCard';
import { InboundNotesCard, SuspensionsCard } from '../../_components/TenantHistoryCards';
import { TenantIdentityCard } from '../../_components/TenantIdentityCard';
import { attentionKeys, tenantStatusMark } from '../../_components/platform-logic';
import { useReturnFocus } from '../../_components/return-focus';

/**
 * Fiche d'un tenant : identité, agrégats, administrateurs, invitations, suspensions. Aucune donnée
 * métier du tenant (documents, noms de dossiers) : uniquement des agrégats.
 */
export default function TenantPage() {
  const { t, format } = useT();
  const notify = useNotify();
  const params = useParams<{ tenantId: string }>();
  const tenantId = /^\d+$/.test(params?.tenantId ?? '') ? Number(params.tenantId) : NaN;
  const valid = Number.isSafeInteger(tenantId) && tenantId > 0;

  const [detail, setDetail] = useState<TenantDetail | null>(null);
  const [loading, setLoading] = useState(valid);
  const [failure, setFailure] = useState<'none' | 'missing' | 'error'>('none');
  const [transition, setTransition] = useState<TransitionKind | null>(null);
  const seq = useRef(0);
  const rememberTrigger = useReturnFocus(transition !== null);
  const openTransition = (kind: TransitionKind) => {
    rememberTrigger();
    setTransition(kind);
  };

  const load = useCallback(async () => {
    if (!valid) return;
    const mine = ++seq.current;
    try {
      const result = await getTenant(tenantId);
      if (mine !== seq.current) return;
      setDetail(result);
      setFailure('none');
    } catch (e) {
      if (mine !== seq.current) return;
      setFailure(e instanceof ApiError && e.status === 404 ? 'missing' : 'error');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
  }, [tenantId, valid]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitTransition = async (kind: TransitionKind, reason: string) => {
    const result = kind === 'suspend' ? await suspendTenant(tenantId, reason) : await reactivateTenant(tenantId, reason);
    setTransition(null);
    if (!result.changed) notify.info(t('Aucun changement : le tenant était déjà dans cet état.'));
    else notify.success(kind === 'suspend' ? t('Tenant suspendu.') : t('Tenant réactivé.'));
    await load();
  };

  if (!valid || failure === 'missing') {
    return (
      <EmptyState
        icon="archive"
        title={t('Ce tenant est introuvable.')}
        action={<LinkButton href="/platform/tenants">{t('Retour à la liste')}</LinkButton>}
      />
    );
  }
  if (detail === null) {
    return failure === 'error' ? <LoadFailure onRetry={load} /> : loading ? <DetailSkeleton /> : null;
  }

  const suspended = detail.status === 'suspended';
  const mark = tenantStatusMark(detail.status);
  const reasons = attentionKeys(detail.attention);

  return (
    <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'minmax(0, 1fr)' }}>
      <PageHeader
        title={detail.name}
        breadcrumb={[{ label: t('Tenants'), href: '/platform/tenants' }, { label: detail.name }]}
        actions={
          <>
            <LinkButton href={`/platform/tenants/${detail.tenantId}/ai`}>{t('Réglages IA')}</LinkButton>
            {suspended ? (
              <Button type="primary" onClick={() => openTransition('reactivate')}>
                {t('Réactiver')}
              </Button>
            ) : (
              <Button danger onClick={() => openTransition('suspend')}>
                {t('Suspendre')}
              </Button>
            )}
          </>
        }
      />
      {failure === 'error' && <LoadFailure variant="inline" onRetry={load} />}
      <div>
        <StateMark tone={mark.tone}>{t(mark.label)}</StateMark>
      </div>
      {reasons.length > 0 && (
        <Alert
          type="warning"
          showIcon
          message={t('À surveiller')}
          description={
            <ul style={{ margin: 0, paddingInlineStart: 20 }}>
              {reasons.map((key) => (
                <li key={key}>{t(key)}</li>
              ))}
            </ul>
          }
        />
      )}
      <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
        <StatTile label={t('Collaborateurs actifs')} value={format.number(detail.counters.activeMembers)} />
        <StatTile label={t('Documents')} value={format.number(detail.counters.documents)} />
        <StatTile label={t('Fichiers')} value={format.number(detail.counters.files)} />
        <StatTile label={t('Volume')} value={format.fileSize(detail.counters.fileBytes)} />
      </div>
      <TenantIdentityCard detail={detail} onSaved={() => void load()} />
      <TenantAdminsCard detail={detail} onChanged={() => void load()} />
      <SuspensionsCard suspensions={detail.suspensions} />
      <InboundNotesCard notes={detail.notes} />
      {transition !== null && (
        <ReasonModal
          kind={transition}
          tenantName={detail.name}
          onCancel={() => setTransition(null)}
          onSubmit={(reason) => submitTransition(transition, reason)}
        />
      )}
    </div>
  );
}

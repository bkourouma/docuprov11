'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { EmptyState } from '../../../../components/EmptyState';
import { LinkButton } from '../../../../components/LinkButton';
import { LoadFailure } from '../../../../components/LoadFailure';
import { PageHeader } from '../../../../components/PageHeader';
import { DetailSkeleton } from '../../../../components/skeletons';
import { useT } from '../../../../i18n/LocaleProvider';
import { getTenant } from '../../../../lib/platform-api';
import { getOperatorAiSettings, type OperatorAiSettings } from '../../../../lib/platform-ops-api';
import { OperatorAiForm } from '../../../_components/OperatorAiForm';
import { isMissing } from '../../../operators/ops-errors';

/**
 * Réglages d'IA d'un tenant par l'exploitant. Lien de retour vers la fiche du tenant. Le mode et le
 * masquage restent au tenant.
 */
export default function OperatorAiPage() {
  const { t } = useT();
  const params = useParams<{ tenantId: string }>();
  const tenantId = /^\d+$/.test(params?.tenantId ?? '') ? Number(params.tenantId) : NaN;
  const valid = Number.isSafeInteger(tenantId) && tenantId > 0;

  const [settings, setSettings] = useState<OperatorAiSettings | null>(null);
  const [tenantName, setTenantName] = useState<string | null>(null);
  const [loading, setLoading] = useState(valid);
  const [failure, setFailure] = useState<'none' | 'missing' | 'error'>('none');
  const seq = useRef(0);

  const load = useCallback(async () => {
    if (!valid) return;
    const mine = ++seq.current;
    try {
      const result = await getOperatorAiSettings(tenantId);
      if (mine !== seq.current) return;
      setSettings(result);
      setFailure('none');
    } catch (e) {
      if (mine !== seq.current) return;
      setFailure(isMissing(e) ? 'missing' : 'error');
    } finally {
      if (mine === seq.current) setLoading(false);
    }
    // Le nom sert au fil d'Ariane seulement : son échec ne gêne pas l'écran.
    try {
      const detail = await getTenant(tenantId);
      if (mine === seq.current) setTenantName(detail.name);
    } catch {
      if (mine === seq.current) setTenantName(null);
    }
  }, [tenantId, valid]);

  useEffect(() => {
    void load();
  }, [load]);

  const back = `/platform/tenants/${valid ? tenantId : ''}`;

  if (!valid || failure === 'missing') {
    return (
      <EmptyState
        icon="archive"
        title={t('Ce tenant est introuvable.')}
        action={<LinkButton href="/platform/tenants">{t('Retour à la liste')}</LinkButton>}
      />
    );
  }
  if (settings === null) {
    return failure === 'error' ? <LoadFailure onRetry={load} /> : loading ? <DetailSkeleton /> : null;
  }

  const name = tenantName ?? t('Tenant n° {id}', { id: tenantId });
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title={t('Réglages IA')}
        breadcrumb={[
          { label: t('Tenants'), href: '/platform/tenants' },
          { label: name, href: back },
          { label: t('Réglages IA') },
        ]}
        actions={<LinkButton href={back}>{t('Retour à la fiche du tenant')}</LinkButton>}
      />
      <OperatorAiForm tenantId={tenantId} settings={settings} onSaved={setSettings} />
    </div>
  );
}

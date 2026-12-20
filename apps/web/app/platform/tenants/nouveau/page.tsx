'use client';

import { PageHeader } from '../../../components/PageHeader';
import { useT } from '../../../i18n/LocaleProvider';
import { CreateTenantForm } from '../../_components/CreateTenantForm';

/** Ouverture d'un tenant en une opération. */
export default function NewTenantPage() {
  const { t } = useT();
  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <PageHeader
        title={t('Ouvrir un tenant')}
        breadcrumb={[{ label: t('Tenants'), href: '/platform/tenants' }, { label: t('Ouvrir un tenant') }]}
      />
      <CreateTenantForm />
    </div>
  );
}

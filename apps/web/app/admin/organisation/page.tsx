'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, Button, Card, Input, Space, Typography } from 'antd';
import { AccessDenied } from '../../components/AccessDenied';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { CardsSkeleton } from '../../components/skeletons';
import { useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { ApiError } from '../../lib/api';
import { isForbidden, tenantAdminApi, tenantAdminErrorMessage, type TenantProfile } from '../../lib/tenant-admin-api';
import {
  buildProfilePayload,
  firstInvalidProfileField,
  hasProfileChanges,
  profileFormFrom,
  validateProfileForm,
  type ProfileErrors,
  type ProfileField,
  type ProfileFormValues,
} from './profile-logic';

type Load = 'loading' | 'ready' | 'failed' | 'forbidden';

const FIELD_IDS: Record<ProfileField, string> = {
  name: 'org-name',
  legalName: 'org-legal-name',
  contactEmail: 'org-contact-email',
  contactPhone: 'org-contact-phone',
  address: 'org-address',
  country: 'org-country',
};

export default function OrganisationPage() {
  const { t } = useT();
  const notify = useNotify();
  const [profile, setProfile] = useState<TenantProfile | null>(null);
  const [values, setValues] = useState<ProfileFormValues | null>(null);
  const [errors, setErrors] = useState<ProfileErrors>({});
  const [load, setLoad] = useState<Load>('loading');
  const [saving, setSaving] = useState(false);
  // Refus du serveur à l'enregistrement du nom (message générique, sans dire pourquoi).
  const [nameRefused, setNameRefused] = useState<string | null>(null);

  const apply = useCallback((p: TenantProfile) => {
    setProfile(p);
    setValues(profileFormFrom(p));
    setErrors({});
    setNameRefused(null);
  }, []);

  const read = useCallback(async () => {
    setLoad('loading');
    try {
      apply(await tenantAdminApi.getProfile());
      setLoad('ready');
    } catch (e) {
      setLoad(isForbidden(e) ? 'forbidden' : 'failed');
    }
  }, [apply]);

  useEffect(() => {
    void read();
  }, [read]);

  const set = (field: ProfileField, v: string) => {
    setValues((prev) => (prev ? { ...prev, [field]: v } : prev));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
    if (field === 'name') setNameRefused(null);
  };

  const dirty = profile && values ? hasProfileChanges(buildProfilePayload(profile, values)) : false;

  const save = async () => {
    if (!profile || !values) return;
    const found = validateProfileForm(values, t);
    const first = firstInvalidProfileField(found);
    if (first) {
      setErrors(found);
      document.getElementById(FIELD_IDS[first])?.focus();
      return;
    }
    const payload = buildProfilePayload(profile, values);
    if (!hasProfileChanges(payload)) return;
    setSaving(true);
    try {
      apply(await tenantAdminApi.updateProfile(payload));
      notify.success(t('Profil de l’organisation enregistré'));
    } catch (e) {
      const text = tenantAdminErrorMessage(e, t, t('Enregistrement impossible.'));
      if (e instanceof ApiError && e.code === 'NAME_UNAVAILABLE') {
        setNameRefused(text);
        document.getElementById(FIELD_IDS.name)?.focus();
      } else {
        notify.error(e, t('Enregistrement impossible.'));
      }
    } finally {
      setSaving(false);
    }
  };

  const header = (
    <PageHeader
      title={t('Organisation')}
      breadcrumb={[{ label: t('Administration') }, { label: t('Organisation') }]}
      actions={
        load === 'ready' ? (
          <Button type="primary" loading={saving} disabled={!dirty} onClick={() => void save()}>
            {t('Enregistrer')}
          </Button>
        ) : undefined
      }
    />
  );

  if (load === 'loading') {
    return (
      <div>
        {header}
        <CardsSkeleton count={2} />
      </div>
    );
  }
  if (load === 'forbidden') {
    return (
      <div>
        {header}
        <AccessDenied title={t('Réservé aux administrateurs de l’organisation.')} />
      </div>
    );
  }
  if (load === 'failed' || !profile || !values) {
    return (
      <div>
        {header}
        <LoadFailure title={t('Le chargement du profil a échoué')} onRetry={read} />
      </div>
    );
  }

  return (
    <div>
      {header}
      <Space direction="vertical" size={16} style={{ display: 'flex' }}>
        <Card title={t('Identité')}>
          <Space direction="vertical" size={16} style={{ display: 'flex' }}>
            <FormField
              label={t('Nom de l’organisation')}
              required
              error={errors.name ?? nameRefused ?? undefined}
            >
              <Input
                id={FIELD_IDS.name}
                value={values.name}
                maxLength={200}
                onChange={(e) => set('name', e.target.value)}
              />
            </FormField>
            <FormField label={t('Raison sociale')} optional>
              <Input
                id={FIELD_IDS.legalName}
                value={values.legalName}
                maxLength={300}
                onChange={(e) => set('legalName', e.target.value)}
              />
            </FormField>
            <FormField
              label={t('Identifiant court')}
              help={t('Cet identifiant est fixé à l’ouverture de l’organisation et ne peut pas être modifié.')}
            >
              <Input value={profile.slug} readOnly dir="ltr" aria-readonly />
            </FormField>
          </Space>
        </Card>

        <Card title={t('Coordonnées')}>
          <Space direction="vertical" size={16} style={{ display: 'flex' }}>
            <FormField label={t('Adresse e-mail de contact')} optional error={errors.contactEmail}>
              <Input
                id={FIELD_IDS.contactEmail}
                type="email"
                dir="ltr"
                value={values.contactEmail}
                maxLength={200}
                onChange={(e) => set('contactEmail', e.target.value)}
              />
            </FormField>
            <FormField label={t('Téléphone')} optional error={errors.contactPhone}>
              <Input
                id={FIELD_IDS.contactPhone}
                type="tel"
                dir="ltr"
                value={values.contactPhone}
                // antd impose `direction: rtl` sur ses champs en arabe : le style l’emporte sur `dir`.
                style={{ direction: 'ltr' }}
                maxLength={60}
                onChange={(e) => set('contactPhone', e.target.value)}
              />
            </FormField>
            <FormField label={t('Adresse postale')} optional error={errors.address}>
              <Input.TextArea
                id={FIELD_IDS.address}
                value={values.address}
                maxLength={500}
                rows={3}
                onChange={(e) => set('address', e.target.value)}
              />
            </FormField>
            <FormField
              label={t('Pays')}
              optional
              help={t('Code du pays sur deux lettres, par exemple GN.')}
              error={errors.country}
            >
              <Input
                id={FIELD_IDS.country}
                dir="ltr"
                value={values.country}
                maxLength={2}
                style={{ maxWidth: 120 }}
                onChange={(e) => set('country', e.target.value.toUpperCase())}
              />
            </FormField>
          </Space>
        </Card>

        <Typography.Text type="secondary">
          {t('La langue et le fuseau horaire de l’organisation ne sont pas modifiables ici.')}
        </Typography.Text>
        {dirty && <Alert type="info" showIcon message={t('Modifications non enregistrées')} />}
      </Space>
    </div>
  );
}

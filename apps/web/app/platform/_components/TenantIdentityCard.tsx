'use client';

import { useMemo, useState } from 'react';
import { Button, Card, Descriptions, Input, Select, Typography } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { StateMark } from '../../components/StateMark';
import { useNotify } from '../../components/feedback';
import { LOCALES, LOCALE_NAMES } from '../../i18n/config';
import { useT } from '../../i18n/LocaleProvider';
import { updateTenant, type TenantDetail } from '../../lib/platform-api';
import { ErrorPanel } from './ErrorPanel';
import { RequiredLabel } from './RequiredLabel';
import {
  buildUpdateBody,
  identityFormOf,
  tenantStatusMark,
  timeZoneOptions,
  validateIdentityForm,
  type IdentityField,
  type IdentityForm,
} from './platform-logic';

/**
 * Identité d'un tenant. Modifiables : nom et coordonnées (PATCH) ; l'identifiant court et l'état
 * restent en lecture seule (l'état change par suspension / réactivation).
 */
export function TenantIdentityCard({ detail, onSaved }: { detail: TenantDetail; onSaved: () => void }) {
  const { t, format } = useT();
  const notify = useNotify();
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState<IdentityForm>(() => identityFormOf(detail));
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: z })), []);
  const errors = validateIdentityForm(form);
  const mark = tenantStatusMark(detail.status);
  const dash = '—';

  const start = () => {
    setForm(identityFormOf(detail));
    setShowErrors(false);
    setError(null);
    setEditing(true);
  };
  const set = <K extends keyof IdentityForm>(key: K, value: IdentityForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: IdentityField) => (showErrors && errors[key] ? t(errors[key] as string) : undefined);

  const save = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length > 0 || busy) return;
    const body = buildUpdateBody(detail, form);
    if (body === null) {
      setEditing(false);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await updateTenant(detail.tenantId, body);
      notify.success(t('Identité enregistrée.'));
      setEditing(false);
      onSaved();
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card
      title={t('Identité')}
      extra={!editing && <Button onClick={start}>{t('Modifier')}</Button>}
    >
      {!editing ? (
        <Descriptions column={{ xs: 1, md: 2 }} size="small" bordered styles={{ content: { overflowWrap: 'anywhere' } }}>
          <Descriptions.Item label={t('Nom')}>{detail.name}</Descriptions.Item>
          <Descriptions.Item label={t('Identifiant court')}>
            <Typography.Text code>{detail.slug}</Typography.Text>
          </Descriptions.Item>
          <Descriptions.Item label={t('État')}>
            <StateMark tone={mark.tone}>{t(mark.label)}</StateMark>
          </Descriptions.Item>
          <Descriptions.Item label={t('Raison sociale')}>{detail.legalName ?? dash}</Descriptions.Item>
          <Descriptions.Item label={t('Adresse e-mail de contact')}>{detail.contactEmail ?? dash}</Descriptions.Item>
          <Descriptions.Item label={t('Téléphone')}>{detail.contactPhone ? <bdi dir="ltr">{detail.contactPhone}</bdi> : dash}</Descriptions.Item>
          <Descriptions.Item label={t('Adresse')}>{detail.address ?? dash}</Descriptions.Item>
          <Descriptions.Item label={t('Pays')}>{detail.country ?? dash}</Descriptions.Item>
          <Descriptions.Item label={t('Langue du tenant')}>
            {(LOCALES as readonly string[]).includes(detail.locale)
              ? LOCALE_NAMES[detail.locale as keyof typeof LOCALE_NAMES]
              : detail.locale}
          </Descriptions.Item>
          <Descriptions.Item label={t('Fuseau horaire')}>{detail.timeZone}</Descriptions.Item>
          <Descriptions.Item label={t('Créé le')}>{format.dateTime(detail.createdAt)}</Descriptions.Item>
          <Descriptions.Item label={t('Dernière activité')}>
            {detail.lastActivityAt ? format.dateTime(detail.lastActivityAt) : t('Aucune')}
          </Descriptions.Item>
        </Descriptions>
      ) : (
        <div style={{ display: 'grid', gap: 16, maxWidth: 640 }}>
          <FormField label={t('Nom')} required error={fieldError('name')}>
            <Input value={form.name} maxLength={200} onChange={(e) => set('name', e.target.value)} />
          </FormField>
          <FormField label={t('Identifiant court')} help={t('L’identifiant court ne peut pas être modifié.')}>
            <Input value={detail.slug} disabled style={{ direction: 'ltr' }} />
          </FormField>
          <FormField label={t('Raison sociale')} optional error={fieldError('legalName')}>
            <Input value={form.legalName} maxLength={300} onChange={(e) => set('legalName', e.target.value)} />
          </FormField>
          <FormField label={t('Adresse e-mail de contact')} optional error={fieldError('contactEmail')}>
            <Input
              type="email"
              value={form.contactEmail}
              maxLength={200}
              onChange={(e) => set('contactEmail', e.target.value)}
              style={{ direction: 'ltr' }}
            />
          </FormField>
          <FormField label={t('Téléphone')} optional error={fieldError('contactPhone')}>
            <Input value={form.contactPhone} maxLength={60} onChange={(e) => set('contactPhone', e.target.value)} style={{ direction: 'ltr' }} />
          </FormField>
          <FormField label={t('Adresse')} optional error={fieldError('address')}>
            <Input.TextArea rows={2} value={form.address} maxLength={500} onChange={(e) => set('address', e.target.value)} />
          </FormField>
          <FormField label={t('Pays (code à deux lettres)')} optional error={fieldError('country')}>
            <Input
              value={form.country}
              maxLength={2}
              onChange={(e) => set('country', e.target.value.toUpperCase())}
              style={{ maxWidth: 120, direction: 'ltr' }}
            />
          </FormField>
          <FormField label={<RequiredLabel>{t('Langue du tenant')}</RequiredLabel>}>
            <Select
              value={form.locale}
              onChange={(value) => set('locale', value)}
              options={LOCALES.map((code) => ({ value: code, label: <span lang={code}>{LOCALE_NAMES[code]}</span> }))}
              style={{ maxWidth: 240 }}
            />
          </FormField>
          <FormField label={<RequiredLabel>{t('Fuseau horaire')}</RequiredLabel>} error={fieldError('timeZone')}>
            <Select
              showSearch
              value={form.timeZone}
              onChange={(value) => set('timeZone', value)}
              options={zones}
              style={{ maxWidth: 320 }}
            />
          </FormField>
          {error !== null && <ErrorPanel error={error} fallback="Enregistrement impossible. Réessayez." />}
          <div style={{ display: 'flex', gap: 8 }}>
            <Button type="primary" loading={busy} onClick={save}>
              {t('Enregistrer')}
            </Button>
            <Button disabled={busy} onClick={() => setEditing(false)}>
              {t('Annuler')}
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

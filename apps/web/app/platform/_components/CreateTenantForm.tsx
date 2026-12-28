'use client';

import { useMemo, useRef, useState } from 'react';
import { Alert, Button, Input, Radio, Select } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { FormSection } from '../../components/FormSection';
import { LinkButton } from '../../components/LinkButton';
import { LOCALES, LOCALE_NAMES } from '../../i18n/config';
import { useT } from '../../i18n/LocaleProvider';
import { createTenant } from '../../lib/platform-api';
import { ErrorPanel } from './ErrorPanel';
import { RequiredLabel } from './RequiredLabel';
import { PasswordRevealModal } from './PasswordRevealModal';
import {
  CLOSED_REVEAL,
  EMPTY_IDEMPOTENCY,
  afterCreateFailure,
  afterCreateSuccess,
  buildCreateBody,
  emptyCreateForm,
  keyForAttempt,
  newIdempotencyKey,
  openReveal,
  slugify,
  splitCreateResult,
  timeZoneOptions,
  validateCreateForm,
  type AdminMode,
  type CreateField,
  type CreateTenantForm,
  type CreateTenantSummary,
  type IdempotencyState,
  type PasswordReveal,
} from './platform-logic';

/**
 * Ouverture d'un tenant en UNE opération (POST platform/tenants).
 *
 * - `Idempotency-Key` : un UUID généré à la première tentative et conservé pour les nouvelles
 *   tentatives de la MÊME demande ; une nouvelle clé dès que le formulaire change ou après un succès.
 * - Compte direct : le mot de passe généré est montré UNE fois dans une fenêtre dédiée et ne
 *   reste dans aucun autre état (le résumé du succès n'en contient pas).
 */
export function CreateTenantForm() {
  const { t } = useT();
  const [form, setForm] = useState<CreateTenantForm>(emptyCreateForm);
  const [slugEdited, setSlugEdited] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [created, setCreated] = useState<CreateTenantSummary | null>(null);
  const [reveal, setReveal] = useState<PasswordReveal>(CLOSED_REVEAL);
  const idempotency = useRef<IdempotencyState>(EMPTY_IDEMPOTENCY);
  const zones = useMemo(() => timeZoneOptions().map((z) => ({ value: z, label: z })), []);

  const errors = validateCreateForm(form);
  const err = (field: CreateField): string | undefined =>
    showErrors && errors[field] ? t(errors[field] as string) : undefined;
  const set = <K extends keyof CreateTenantForm>(key: K, value: CreateTenantForm[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const onName = (name: string) =>
    setForm((prev) => ({ ...prev, name, slug: slugEdited ? prev.slug : slugify(name) }));

  const submit = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length > 0 || busy) return;
    const body = buildCreateBody(form);
    const attempt = keyForAttempt(idempotency.current, body, newIdempotencyKey);
    idempotency.current = attempt.state;
    setBusy(true);
    setError(null);
    try {
      const result = await createTenant(body, attempt.key);
      idempotency.current = afterCreateSuccess();
      const { summary, password } = splitCreateResult(result);
      setCreated(summary);
      setForm(emptyCreateForm());
      setSlugEdited(false);
      setShowErrors(false);
      if (password !== null) {
        setReveal(openReveal(password, summary.admin?.mode === 'direct' ? summary.admin.login : null));
      }
    } catch (e) {
      idempotency.current = afterCreateFailure(idempotency.current, e);
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  if (created !== null) {
    return (
      <>
        <CreatedPanel summary={created} onAnother={() => setCreated(null)} />
        <PasswordRevealModal reveal={reveal} onChange={setReveal} />
      </>
    );
  }

  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      style={{
        display: 'grid',
        gap: 16,
        maxWidth: 760,
        background: 'var(--ant-color-bg-container)',
        border: '1px solid var(--ant-color-border-secondary)',
        borderRadius: 6,
        padding: 24,
      }}
    >
      <FormSection first title={t('Identité du tenant')}>
        <div style={{ display: 'grid', gap: 16 }}>
          <FormField label={t('Nom')} required error={err('name')}>
            <Input value={form.name} maxLength={200} onChange={(e) => onName(e.target.value)} />
          </FormField>
          <FormField
            label={t('Identifiant court')}
            required
            error={err('slug')}
            help={t('Minuscules, chiffres et tirets. Il ne pourra plus être modifié.')}
          >
            <Input
              value={form.slug}
              maxLength={63}
              onChange={(e) => {
                setSlugEdited(true);
                set('slug', e.target.value);
              }}
              style={{ direction: 'ltr' }}
            />
          </FormField>
          <FormField label={t('Raison sociale')} optional error={err('legalName')}>
            <Input value={form.legalName} maxLength={300} onChange={(e) => set('legalName', e.target.value)} />
          </FormField>
          <FormField label={t('Adresse e-mail de contact')} optional error={err('contactEmail')}>
            <Input
              type="email"
              value={form.contactEmail}
              maxLength={200}
              onChange={(e) => set('contactEmail', e.target.value)}
              style={{ direction: 'ltr' }}
            />
          </FormField>
          <FormField label={t('Téléphone')} optional error={err('contactPhone')}>
            <Input value={form.contactPhone} maxLength={60} onChange={(e) => set('contactPhone', e.target.value)} style={{ direction: 'ltr' }} />
          </FormField>
          <FormField label={t('Adresse')} optional error={err('address')}>
            <Input.TextArea
              rows={2}
              value={form.address}
              maxLength={500}
              onChange={(e) => set('address', e.target.value)}
            />
          </FormField>
          <FormField label={t('Pays (code à deux lettres)')} optional error={err('country')}>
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
          <FormField label={<RequiredLabel>{t('Fuseau horaire')}</RequiredLabel>} error={err('timeZone')}>
            <Select
              showSearch
              value={form.timeZone}
              onChange={(value) => set('timeZone', value)}
              options={zones}
              style={{ maxWidth: 320 }}
            />
          </FormField>
        </div>
      </FormSection>

      <FormSection title={t('Premier compte administrateur')}>
        <div style={{ display: 'grid', gap: 16 }}>
          <Radio.Group
            value={form.adminMode}
            onChange={(e) => set('adminMode', e.target.value as AdminMode)}
            aria-label={t('Mode de création du premier compte administrateur')}
            style={{ display: 'grid', gap: 8 }}
          >
            <Radio value="invitation">{t('Invitation par e-mail')}</Radio>
            <Radio value="direct">{t('Compte direct avec mot de passe généré')}</Radio>
          </Radio.Group>
          {form.adminMode === 'invitation' ? (
            <>
              <FormField label={t('Nom de la personne invitée')} required error={err('adminName')}>
                <Input value={form.adminName} maxLength={101} onChange={(e) => set('adminName', e.target.value)} />
              </FormField>
              <FormField label={t('Adresse e-mail de la personne invitée')} required error={err('adminEmail')}>
                <Input
                  type="email"
                  value={form.adminEmail}
                  maxLength={200}
                  onChange={(e) => set('adminEmail', e.target.value)}
                  style={{ direction: 'ltr' }}
                />
              </FormField>
            </>
          ) : (
            <>
              <Alert type="info" showIcon message={t('Le mot de passe provisoire sera affiché une seule fois, après l’ouverture.')} />
              <FormField
                label={t('Identifiant')}
                required
                error={err('adminLogin')}
                help={t('Sans espace, et pas sous la forme d’une adresse e-mail.')}
              >
                <Input
                  value={form.adminLogin}
                  maxLength={100}
                  autoComplete="off"
                  onChange={(e) => set('adminLogin', e.target.value)}
                  style={{ direction: 'ltr' }}
                />
              </FormField>
              <FormField label={t('Prénom')} required error={err('adminFirstName')}>
                <Input value={form.adminFirstName} maxLength={50} onChange={(e) => set('adminFirstName', e.target.value)} />
              </FormField>
              <FormField label={t('Nom de famille')} required error={err('adminLastName')}>
                <Input value={form.adminLastName} maxLength={50} onChange={(e) => set('adminLastName', e.target.value)} />
              </FormField>
            </>
          )}
        </div>
      </FormSection>

      {error !== null && <ErrorPanel error={error} fallback="Ouverture du tenant impossible. Réessayez." />}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button type="primary" htmlType="submit" loading={busy}>
          {t('Ouvrir le tenant')}
        </Button>
        <LinkButton href="/platform/tenants" disabled={busy}>
          {t('Annuler')}
        </LinkButton>
      </div>
    </form>
  );
}

function CreatedPanel({ summary, onAnother }: { summary: CreateTenantSummary; onAnother: () => void }) {
  const { t } = useT();
  return (
    <div style={{ display: 'grid', gap: 16, maxWidth: 760 }}>
      <Alert
        type="success"
        showIcon
        message={t('Le tenant « {nom} » est ouvert.', { nom: summary.name })}
        description={
          summary.replayed
            ? t('Cette ouverture avait déjà été faite : aucun tenant n’a été créé en plus, et le mot de passe provisoire ne peut plus être affiché.')
            : summary.admin?.mode === 'invitation'
              ? summary.admin.deliveryStatus === 'sent'
                ? t('L’invitation du premier compte administrateur a été envoyée.')
                : t('L’invitation est enregistrée mais le message n’a pas pu être envoyé : renvoyez-la depuis la fiche du tenant.')
              : summary.admin?.mode === 'direct'
                ? t('Le premier compte administrateur est créé.')
                : undefined
        }
      />
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <LinkButton type="primary" href={`/platform/tenants/${summary.tenantId}`}>
          {t('Ouvrir la fiche')}
        </LinkButton>
        <Button onClick={onAnother}>{t('Ouvrir un autre tenant')}</Button>
        <LinkButton href="/platform/tenants">{t('Retour à la liste')}</LinkButton>
      </div>
    </div>
  );
}

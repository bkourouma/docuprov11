'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, App, Button, Card, Input, Modal, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { StateMark } from '../../components/StateMark';
import { useConfirm, useNotify } from '../../components/feedback';
import { ERROR_MESSAGE_DURATION_S } from '../../components/notify-config';
import { useT } from '../../i18n/LocaleProvider';
import {
  createFirstAdmin,
  inviteTenantAdmin,
  listTenantAdmins,
  listTenantInvitations,
  resendTenantInvitation,
  revokeTenantInvitation,
  type PendingInvitation,
  type TenantAdminSummary,
  type TenantDetail,
} from '../../lib/platform-api';
import { ErrorPanel } from './ErrorPanel';
import { LongText } from './LongText';
import { PasswordRevealModal } from './PasswordRevealModal';
import { useReturnFocus } from './return-focus';
import {
  CLOSED_REVEAL,
  CONSENT_MAX,
  adminsCardView,
  buildInviteBody,
  canCreateDirectAdmin,
  inviteAvailability,
  openReveal,
  platformErrorText,
  splitDirectAdminResult,
  validateInviteForm,
  validateLogin,
  validateSupportConsent,
  type InviteForm,
  type InviteMode,
  type PasswordReveal,
} from './platform-logic';

/**
 * Administrateurs d'un tenant et invitations en attente (sans jeton). Invitation de dépannage
 * (`support_admin`) : accord écrit obligatoire et adresse de contact du tenant, accès tracé au journal.
 */
export function TenantAdminsCard({ detail, onChanged }: { detail: TenantDetail; onChanged: () => void }) {
  const { t, format } = useT();
  const notify = useNotify();
  const { message } = App.useApp();
  const { confirm } = useConfirm();
  const tenantId = detail.tenantId;
  const [admins, setAdmins] = useState<TenantAdminSummary[] | null>(null);
  const [invitations, setInvitations] = useState<PendingInvitation[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [directOpen, setDirectOpen] = useState(false);
  const [reveal, setReveal] = useState<PasswordReveal>(CLOSED_REVEAL);
  const [resendingId, setResendingId] = useState<number | null>(null);
  const resending = useRef(false);
  const availability = inviteAvailability(detail);
  // Le mot de passe provisoire prolonge la création directe : le focus revient après sa fermeture.
  const rememberTrigger = useReturnFocus(inviteOpen || directOpen || reveal.password !== null);

  const load = useCallback(async () => {
    try {
      const [a, i] = await Promise.all([listTenantAdmins(tenantId), listTenantInvitations(tenantId)]);
      setAdmins(a);
      setInvitations(i);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [tenantId]);

  useEffect(() => {
    void load();
  }, [load]);

  const changed = () => {
    void load();
    onChanged();
  };

  const view = adminsCardView(failed, admins !== null && invitations !== null);

  const resend = async (row: PendingInvitation) => {
    // Un seul renvoi à la fois : chaque renvoi remplace le lien précédent et envoie un message.
    if (resending.current) return;
    resending.current = true;
    setResendingId(row.invitationId);
    try {
      const result = await resendTenantInvitation(tenantId, row.invitationId);
      if (result.deliveryStatus === 'sent') notify.success(t('Invitation renvoyée.'));
      else notify.warning(t('Invitation renouvelée, mais le message n’a pas pu être envoyé.'));
      changed();
    } catch (e) {
      void message.error({
        content: platformErrorText(e, t, t('Renvoi impossible.')),
        duration: ERROR_MESSAGE_DURATION_S,
      });
      // L'invitation a pu changer entre-temps : la liste est relue.
      changed();
    } finally {
      resending.current = false;
      setResendingId(null);
    }
  };

  const revoke = (row: PendingInvitation) =>
    confirm({
      title: t('Révoquer l’invitation de {email} ?', { email: row.email }),
      content: t('Le lien envoyé cessera aussitôt de fonctionner.'),
      okText: 'Révoquer',
      danger: true,
      onOk: async () => {
        try {
          await revokeTenantInvitation(tenantId, row.invitationId);
        } catch (e) {
          changed();
          throw e;
        }
        notify.success(t('Invitation révoquée.'));
        changed();
      },
    });

  const adminColumns: TableColumnsType<TenantAdminSummary> = [
    {
      title: t('Identifiant'),
      dataIndex: 'login',
      key: 'login',
      render: (v: string) => <LongText maxWidth={240}>{v}</LongText>,
    },
    {
      title: t('Nom'),
      dataIndex: 'fullName',
      key: 'fullName',
      render: (v: string | null) => <LongText maxWidth={240}>{v ?? '—'}</LongText>,
    },
    {
      title: t('Connexion possible'),
      key: 'state',
      render: (_: unknown, row) =>
        row.membershipDisabled ? (
          <StateMark tone="warning">{t('Appartenance désactivée')}</StateMark>
        ) : row.accountDisabled ? (
          <StateMark tone="warning">{t('Compte désactivé')}</StateMark>
        ) : (
          <StateMark tone="success">{t('Oui')}</StateMark>
        ),
    },
    {
      title: t('Dernière connexion'),
      dataIndex: 'lastLoginAt',
      key: 'lastLoginAt',
      render: (v: string | null) => (v ? format.dateTime(v) : t('Jamais')),
    },
  ];

  const invitationColumns: TableColumnsType<PendingInvitation> = [
    {
      title: t('Adresse e-mail'),
      dataIndex: 'email',
      key: 'email',
      render: (v: string) => <LongText maxWidth={280}>{v}</LongText>,
    },
    {
      title: t('Type'),
      dataIndex: 'kind',
      key: 'kind',
      render: (kind: string) => (kind === 'support_admin' ? t('Dépannage') : t('Administrateur')),
    },
    {
      title: t('Expire le'),
      dataIndex: 'expiresAt',
      key: 'expiresAt',
      render: (v: string, row) =>
        row.expired ? <StateMark tone="warning">{t('Expirée')}</StateMark> : format.dateTime(v),
    },
    {
      title: t('Actions'),
      key: 'actions',
      render: (_: unknown, row) => (
        <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
          <Button
            size="small"
            loading={resendingId === row.invitationId}
            disabled={resendingId !== null}
            onClick={() => void resend(row)}
          >
            {t('Renvoyer')}
          </Button>
          <Button size="small" danger onClick={() => revoke(row)}>
            {t('Révoquer')}
          </Button>
        </span>
      ),
    },
  ];

  return (
    <Card
      styles={{ header: { paddingBlock: 12 }, title: { whiteSpace: 'normal', minWidth: 160 } }}
      title={t('Administrateurs et invitations')}
      extra={
        <span style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
          {canCreateDirectAdmin(detail) && (
            <Button
              onClick={() => {
                rememberTrigger();
                setDirectOpen(true);
              }}
            >
              {t('Créer un compte direct')}
            </Button>
          )}
          {availability.mode !== 'blocked' && (
            <Button
              type="primary"
              onClick={() => {
                rememberTrigger();
                setInviteOpen(true);
              }}
            >
              {availability.mode === 'support' ? t('Inviter un administrateur de dépannage') : t('Inviter le premier compte administrateur')}
            </Button>
          )}
        </span>
      }
    >
      {availability.mode === 'blocked' && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Ce tenant a un administrateur qui peut se connecter : les nouvelles invitations se font depuis son espace.')}
        />
      )}
      {availability.mode === 'support' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={t('Aucun administrateur ne peut se connecter : une invitation de dépannage est possible, avec l’accord écrit du contact du tenant. Cet accès est tracé au journal.')}
        />
      )}
      {view === 'failed' ? (
        <LoadFailure compact onRetry={load} />
      ) : (
        <>
          {view === 'stale' && <LoadFailure variant="inline" onRetry={load} />}
          <Typography.Title level={5}>{t('Administrateurs')}</Typography.Title>
          <Table<TenantAdminSummary>
            rowKey="userId"
            size="small"
            columns={adminColumns}
            dataSource={admins ?? []}
            loading={view === 'loading'}
            pagination={false}
            locale={{ emptyText: <Typography.Text type="secondary">{t('Aucun administrateur.')}</Typography.Text> }}
            scroll={{ x: 'max-content' }}
          />
          <Typography.Title level={5} style={{ marginTop: 24 }}>
            {t('Invitations en attente')}
          </Typography.Title>
          <Table<PendingInvitation>
            rowKey="invitationId"
            size="small"
            columns={invitationColumns}
            dataSource={invitations ?? []}
            loading={view === 'loading'}
            pagination={false}
            locale={{ emptyText: <Typography.Text type="secondary">{t('Aucune invitation en attente.')}</Typography.Text> }}
            scroll={{ x: 'max-content' }}
          />
        </>
      )}
      {inviteOpen && availability.mode !== 'blocked' && (
        <InviteModal
          tenantId={tenantId}
          mode={availability.mode}
          contactEmail={detail.contactEmail}
          contactMissing={availability.contactMissing}
          onClose={() => setInviteOpen(false)}
          onDone={(sent) => {
            setInviteOpen(false);
            if (sent) notify.success(t('Invitation envoyée.'));
            else notify.warning(t('Invitation enregistrée, mais le message n’a pas pu être envoyé : renvoyez-la.'));
            changed();
          }}
        />
      )}
      {directOpen && (
        <DirectAdminModal
          tenantId={tenantId}
          onClose={() => setDirectOpen(false)}
          onDone={(login, password) => {
            setDirectOpen(false);
            if (password !== null) setReveal(openReveal(password, login));
            changed();
          }}
        />
      )}
      <PasswordRevealModal reveal={reveal} onChange={setReveal} />
    </Card>
  );
}

function InviteModal({
  tenantId,
  mode,
  contactEmail,
  contactMissing,
  onClose,
  onDone,
}: {
  tenantId: number;
  mode: InviteMode;
  contactEmail: string | null;
  contactMissing: boolean;
  onClose: () => void;
  onDone: (sent: boolean) => void;
}) {
  const { t } = useT();
  const [form, setForm] = useState<InviteForm>({ email: '', name: '', supportConsentRef: '' });
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const errors = validateInviteForm(form, mode);
  const support = mode === 'support';
  const consent = validateSupportConsent(form.supportConsentRef);
  const set = (key: keyof InviteForm, value: string) => setForm((prev) => ({ ...prev, [key]: value }));
  const fieldError = (key: keyof InviteForm) => (showErrors && errors[key] ? t(errors[key] as string) : undefined);

  const submit = async () => {
    setShowErrors(true);
    if (Object.keys(errors).length > 0 || busy || (support && contactMissing)) return;
    setBusy(true);
    setError(null);
    try {
      const result = await inviteTenantAdmin(tenantId, buildInviteBody(form, mode));
      onDone(result.deliveryStatus === 'sent');
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={support ? t('Inviter un administrateur de dépannage') : t('Inviter le premier compte administrateur')}
      onCancel={busy ? undefined : onClose}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={busy}>
          {t('Annuler')}
        </Button>,
        <Button key="ok" type="primary" loading={busy} disabled={support && contactMissing} onClick={submit}>
          {t('Envoyer l’invitation')}
        </Button>,
      ]}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        {support && (
          <Alert
            type="warning"
            showIcon
            message={t('L’accès de dépannage est tracé au journal. Le contact du tenant en est informé par e-mail.')}
          />
        )}
        {support && contactMissing && (
          <Alert
            type="error"
            showIcon
            message={t('Ce tenant n’a pas d’adresse de contact : renseignez-la dans son identité avant une invitation de dépannage.')}
          />
        )}
        {support && contactEmail && (
          <Typography.Text>
            {t('Contact du tenant : {email}', { email: contactEmail })}
          </Typography.Text>
        )}
        <FormField label={t('Adresse e-mail de la personne invitée')} required error={fieldError('email')}>
          <Input
            type="email"
            value={form.email}
            maxLength={200}
            onChange={(e) => set('email', e.target.value)}
            style={{ direction: 'ltr' }}
          />
        </FormField>
        <FormField label={t('Nom de la personne invitée')} optional error={fieldError('name')}>
          <Input value={form.name} maxLength={101} onChange={(e) => set('name', e.target.value)} />
        </FormField>
        {support && (
          <FormField
            label={t('Accord écrit du contact (référence)')}
            required
            error={fieldError('supportConsentRef')}
            help={t('Référence ou identifiant de l’accord (ticket, courriel, document). {n} / {max} caractères.', {
              n: consent.length,
              max: CONSENT_MAX,
            })}
          >
            <Input
              value={form.supportConsentRef}
              maxLength={CONSENT_MAX + 50}
              onChange={(e) => set('supportConsentRef', e.target.value)}
            />
          </FormField>
        )}
        {error !== null && <ErrorPanel error={error} fallback="Invitation impossible. Réessayez." />}
      </div>
    </Modal>
  );
}

function DirectAdminModal({
  tenantId,
  onClose,
  onDone,
}: {
  tenantId: number;
  onClose: () => void;
  onDone: (login: string, password: string | null) => void;
}) {
  const { t } = useT();
  const [login, setLogin] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const loginError = validateLogin(login);
  const firstError = firstName.trim() === '' ? 'Saisissez le prénom.' : firstName.trim().length > 50 ? 'Le prénom ne peut pas dépasser 50 caractères.' : null;
  const lastError = lastName.trim() === '' ? 'Saisissez le nom de famille.' : lastName.trim().length > 50 ? 'Le nom de famille ne peut pas dépasser 50 caractères.' : null;

  const submit = async () => {
    setShowErrors(true);
    if (loginError || firstError || lastError || busy) return;
    setBusy(true);
    setError(null);
    try {
      const result = await createFirstAdmin(tenantId, {
        login: login.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      const { login: created, password } = splitDirectAdminResult(result);
      onDone(created, password);
    } catch (e) {
      setError(e);
      setBusy(false);
    }
  };

  return (
    <Modal
      open
      title={t('Créer un compte direct')}
      onCancel={busy ? undefined : onClose}
      maskClosable={false}
      footer={[
        <Button key="cancel" onClick={onClose} disabled={busy}>
          {t('Annuler')}
        </Button>,
        <Button key="ok" type="primary" loading={busy} onClick={submit}>
          {t('Créer le compte')}
        </Button>,
      ]}
    >
      <div style={{ display: 'grid', gap: 16 }}>
        <Alert type="info" showIcon message={t('Le mot de passe provisoire sera affiché une seule fois, après la création.')} />
        <FormField
          label={t('Identifiant')}
          required
          error={showErrors && loginError ? t(loginError) : undefined}
          help={t('Sans espace, et pas sous la forme d’une adresse e-mail.')}
        >
          <Input
            value={login}
            maxLength={100}
            autoComplete="off"
            onChange={(e) => setLogin(e.target.value)}
            style={{ direction: 'ltr' }}
          />
        </FormField>
        <FormField label={t('Prénom')} required error={showErrors && firstError ? t(firstError) : undefined}>
          <Input value={firstName} maxLength={50} onChange={(e) => setFirstName(e.target.value)} />
        </FormField>
        <FormField label={t('Nom de famille')} required error={showErrors && lastError ? t(lastError) : undefined}>
          <Input value={lastName} maxLength={50} onChange={(e) => setLastName(e.target.value)} />
        </FormField>
        {error !== null && <ErrorPanel error={error} fallback="Création impossible. Réessayez." />}
      </div>
    </Modal>
  );
}

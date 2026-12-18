'use client';

import { useCallback, useEffect, useState } from 'react';
import { Alert, App, Button, Card, Input, Modal, Radio, Select, Space, Switch, Table, Typography } from 'antd';
import type { TableColumnsType } from 'antd';
import { apiJson } from '../../lib/api';
import { getMe } from '../../lib/auth';
import {
  buildInvitePayload,
  invitationActions,
  invitationErrorMessage,
  invitationOutcome,
  invitationStatusLabel,
  invitationStatusTone,
  invitationsAdminApi,
  type Invitation,
  type InvitationScope,
} from '../../lib/invitations-admin';
import { isValidEmail } from './user-form';
import { EmptyState } from '../../components/EmptyState';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { StateMark } from '../../components/StateMark';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm } from '../../components/feedback';
import { ERROR_MESSAGE_DURATION_S } from '../../components/notify-config';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';

interface RoleOption {
  roleId: number;
  name: string;
  isSystem: boolean;
}

export function InvitationsPanel() {
  const { t, tn, dir, format } = useT();
  const { message } = App.useApp();
  const { confirm } = useConfirm();
  const [scope, setScope] = useState<InvitationScope>('open');
  const [rows, setRows] = useState<Invitation[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [actorIsAdmin, setActorIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  /** Avertissement persistant : canal e-mail inactif lors de la dernière émission ou du dernier renvoi. */
  const [mailWarning, setMailWarning] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [roleId, setRoleId] = useState<number | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [busy, setBusy] = useState(false);

  const showError = useCallback(
    (e: unknown, fallback: string) =>
      void message.error({
        content: invitationErrorMessage(e, t, fallback),
        duration: ERROR_MESSAGE_DURATION_S,
      }),
    [message, t],
  );

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await invitationsAdminApi.list(scope));
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, [scope]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    apiJson<RoleOption[]>('/roles').then(
      (r) => setRoles(r.filter((x) => !x.isSystem)),
      () => setRoles([]),
    );
    getMe().then(
      (m) => setActorIsAdmin(!!m.isAdmin),
      () => setActorIsAdmin(false),
    );
  }, []);

  const report = (res: { emailSent: boolean }) => {
    const out = invitationOutcome(res, t);
    if (out.level === 'warning') {
      // Bandeau persistant seulement : un toast en plus ferait doublon.
      setMailWarning(out.text);
    } else {
      setMailWarning(null);
      void message.success(out.text);
    }
  };

  const openCreate = () => {
    setEmail('');
    setRoleId(null);
    setIsAdmin(false);
    setShowErrors(false);
    setFormOpen(true);
  };

  const emailError = !email.trim()
    ? t('Saisissez une adresse e-mail.')
    : !isValidEmail(email)
      ? t('Cette adresse e-mail n’est pas valide.')
      : undefined;

  const submit = async () => {
    if (busy) return;
    if (emailError) {
      setShowErrors(true);
      document.getElementById('invitation-email')?.focus();
      return;
    }
    setBusy(true);
    try {
      const res = await invitationsAdminApi.create(buildInvitePayload({ email, roleId, isAdmin }));
      report(res);
      setFormOpen(false);
      await load();
    } catch (e) {
      showError(e, t('Invitation impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const resend = async (inv: Invitation) => {
    try {
      report(await invitationsAdminApi.resend(inv.id));
      await load();
    } catch (e) {
      showError(e, t('Renvoi impossible.'));
      await load();
    }
  };

  const revoke = (inv: Invitation) =>
    confirm({
      title: t('Révoquer l’invitation de « {email} » ?', { email: inv.email }),
      content: t('Le lien envoyé cessera de fonctionner immédiatement.'),
      okText: t('Révoquer'),
      danger: true,
      onOk: async () => {
        try {
          await invitationsAdminApi.revoke(inv.id);
          void message.success(t('Invitation révoquée'));
        } catch (e) {
          showError(e, t('Révocation impossible.'));
        }
        await load();
      },
    });

  const columns: TableColumnsType<Invitation> = [
    { title: t('Adresse e-mail'), dataIndex: 'email', key: 'email' },
    {
      title: t('Rôle'),
      dataIndex: 'roleName',
      key: 'roleName',
      render: (v: string | null) => v ?? <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: t('Administrateur'),
      dataIndex: 'isAdmin',
      key: 'isAdmin',
      render: (v: boolean) => (v ? t('Oui') : t('Non')),
    },
    {
      title: t('État'),
      dataIndex: 'status',
      key: 'status',
      render: (s: string) => (
        <StateMark tone={invitationStatusTone(s)}>{invitationStatusLabel(s, t)}</StateMark>
      ),
    },
    {
      title: t('Expire le'),
      dataIndex: 'expiresAt',
      key: 'expiresAt',
      render: (v: string) => format.dateTime(v),
    },
    {
      title: t('Créée le'),
      dataIndex: 'createdAt',
      key: 'createdAt',
      render: (v: string) => format.dateTime(v),
    },
    {
      title: '',
      key: 'actions',
      width: 100,
      align: dir === 'rtl' ? 'left' : 'right',
      render: (_, r) => {
        const a = invitationActions(r);
        if (!a.resend && !a.revoke) return null;
        return (
          <Space size={4}>
            {a.resend && (
              <Button
                type="text"
                icon={<icons.send size={16} />}
                style={{ height: 40, minWidth: 40 }}
                onClick={() => void resend(r)}
                aria-label={t('Renvoyer l’invitation à {email}', { email: r.email })}
              />
            )}
            {a.revoke && (
              <Button
                type="text"
                danger
                icon={<icons.disable size={16} />}
                style={{ height: 40, minWidth: 40 }}
                onClick={() => revoke(r)}
                aria-label={t('Révoquer l’invitation de {email}', { email: r.email })}
              />
            )}
          </Space>
        );
      },
    },
  ];

  const failed = loadFailed && rows.length === 0;

  return (
    <div>
      {mailWarning && (
        <Alert
          type="warning"
          showIcon
          closable
          onClose={() => setMailWarning(null)}
          style={{ marginBottom: 16 }}
          message={mailWarning}
        />
      )}
      <Card
        title={t('Invitations')}
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
        extra={
          <Space wrap size={8}>
            <Radio.Group
              value={scope}
              onChange={(e) => setScope(e.target.value as InvitationScope)}
              optionType="button"
              options={[
                { value: 'open', label: t('Ouvertes') },
                { value: 'all', label: t('Toutes') },
              ]}
              aria-label={t('Filtrer les invitations')}
            />
            <Button type="primary" icon={<icons.add size={16} />} onClick={openCreate}>
              {t('Inviter une personne')}
            </Button>
          </Space>
        }
      >
        {loading && rows.length === 0 ? (
          <TableSkeleton columns={6} label={t('Chargement des invitations…')} />
        ) : (
          <>
            {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
            <Table<Invitation>
              rowKey="id"
              dataSource={rows}
              columns={columns}
              loading={loading}
              size="middle"
              scroll={{ x: 'max-content' }}
              locale={{
                emptyText: failed ? (
                  <LoadFailure title={t('La liste des invitations n’a pas pu être chargée')} onRetry={load} compact />
                ) : (
                  <EmptyState icon="mail" compact title={t('Aucune invitation')} />
                ),
              }}
              pagination={{
                pageSize: 10,
                showSizeChanger: false,
                showTotal: (total) => tn(total, '{count} invitation', '{count} invitations'),
              }}
            />
          </>
        )}
      </Card>

      <Modal
        open={formOpen}
        width={520}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText={t('Envoyer l’invitation')}
        confirmLoading={busy}
        title={t('Inviter une personne')}
        destroyOnHidden
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <FormField
            label={t('Adresse e-mail')}
            required
            error={showErrors ? emailError : undefined}
            help={t('La personne reçoit un lien valable 7 jours pour créer son accès ou rejoindre l’organisation.')}
          >
            <Input
              id="invitation-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onPressEnter={() => void submit()}
              placeholder="prenom.nom@exemple.ci"
              status={showErrors && emailError ? 'error' : undefined}
            />
          </FormField>
          <FormField label={t('Rôle')}>
            <Select
              id="invitation-role"
              style={{ width: '100%' }}
              value={roleId ?? undefined}
              onChange={(v) => setRoleId((v as number) ?? null)}
              options={roles.map((r) => ({ value: r.roleId, label: r.name }))}
              allowClear
              showSearch
              optionFilterProp="label"
              placeholder={t('Sélectionnez un rôle')}
            />
          </FormField>
          {actorIsAdmin && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <Switch id="invitation-admin" checked={isAdmin} onChange={setIsAdmin} />
              <label htmlFor="invitation-admin">{t('Inviter comme administrateur')}</label>
            </div>
          )}
          <Alert
            type="info"
            showIcon
            message={t('La personne n’aura aucun groupe à son arrivée : affectez-lui en un depuis la liste des comptes.')}
          />
        </div>
      </Modal>
    </div>
  );
}

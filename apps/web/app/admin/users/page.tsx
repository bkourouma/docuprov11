'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Col, Input, Modal, Row, Select, Space, Switch, Table, Typography } from 'antd';
import type { InputRef, TableColumnsType } from 'antd';
import { apiJson } from '../../lib/api';
import { normalizeText } from '../../lib/filters';
import { EmptyState } from '../../components/EmptyState';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { StateMark } from '../../components/StateMark';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize, radii } from '../../theme/tokens';
import {
  PASSWORD_MIN,
  firstInvalidField,
  validateUserForm,
  type UserFormField,
} from './user-form';

/** Compte super-admin protégé : ni modifiable ni supprimable. */
const PROTECTED_ADMIN = 'admin';

interface User {
  userId: number;
  username: string;
  firstName: string;
  lastName: string;
  fullName: string | null;
  /** Adresse de notification. Nullable : comptes créés avant que le champ soit obligatoire. */
  email: string | null;
  isAdmin: boolean;
  isDisabled: boolean;
  roleId: number | null;
  role: { roleId: number; name: string } | null;
  /** Habilitation de confidentialité : rang minimal que l'utilisateur peut consulter. */
  confidentialiteId: number | null;
  confidentialite: { confidentialiteId: number; label: string; rank: number } | null;
}

interface ConfidentialiteOption {
  confidentialiteId: number;
  label: string;
  rank: number;
}

interface RoleOption {
  roleId: number;
  name: string;
  isSystem: boolean;
}

/** Identifiant du champ dans le DOM, pour y replacer le focus après une validation refusée. */
const FIELD_IDS: Record<UserFormField, string> = {
  username: 'user-username',
  firstName: 'user-firstname',
  lastName: 'user-lastname',
  email: 'user-email',
  password: 'user-password',
};

export default function UsersAdminPage() {
  const { t, tn, dir } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();
  const [rows, setRows] = useState<User[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [confidentialites, setConfidentialites] = useState<ConfidentialiteOption[]>([]);
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState<number | null>(null);

  /**
   * Création et modification partagent UN SEUL contenant : la carte dépliée doublait la modale,
   * avec deux jeux de champs à maintenir en parallèle. `editing = null` ⟹ création.
   */
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number | null>(null);
  const [confidentialiteId, setConfidentialiteId] = useState<number | null>(null);
  const [disabled, setDisabled] = useState(false);
  const [busy, setBusy] = useState(false);
  // Erreurs sous les champs : affichées après une tentative d'enregistrement (champ vide),
  // ou dès la saisie quand la valeur tapée est invalide (mot de passe trop court, e-mail).
  const [showErrors, setShowErrors] = useState(false);
  const usernameRef = useRef<InputRef>(null);

  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  // Niveaux d'habilitation : facultatifs pour la liste, mais l'échec se dit dans le formulaire.
  const [confFailed, setConfFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      let confOk = true;
      const [u, r, c] = await Promise.all([
        apiJson<User[]>('/users'),
        apiJson<RoleOption[]>('/roles'),
        // Référentiel facultatif : son absence ne doit pas priver l'écran des utilisateurs.
        apiJson<ConfidentialiteOption[]>('/referentials/confidentialites').catch(() => {
          confOk = false;
          return [] as ConfidentialiteOption[];
        }),
      ]);
      setConfFailed(!confOk);
      // Compte protégé : jamais modifiable/supprimable (voir PROTECTED_ADMIN), on ne l'affiche pas.
      setRows(u.filter((x) => x.username !== PROTECTED_ADMIN));
      // Le rôle système (Admin système) n'est pas assignable : on l'exclut des sélecteurs.
      setRoles(r.filter((x) => !x.isSystem));
      setConfidentialites(c);
      setLoadFailed(false);
    } catch {
      // Pas de message flottant : l'échec est dit dans la carte (bloc vide ou bandeau).
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setUsername('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setRoleId(null);
    setConfidentialiteId(null);
    setDisabled(false);
    setShowErrors(false);
    setFormOpen(true);
  };

  const openEdit = (u: User) => {
    setEditing(u);
    setUsername(u.username);
    setFirstName(u.firstName);
    setLastName(u.lastName);
    setEmail(u.email ?? '');
    setPassword('');
    setRoleId(u.roleId);
    setConfidentialiteId(u.confidentialiteId);
    setDisabled(u.isDisabled);
    setShowErrors(false);
    setFormOpen(true);
  };

  // En création le mot de passe est obligatoire ; en modification, vide signifie « ne change pas ».
  const errors = validateUserForm(
    {
      username,
      firstName,
      lastName,
      email,
      password,
      editing: !!editing,
    },
    t,
  );
  const values: Record<UserFormField, string> = { username, firstName, lastName, email, password };
  /** Une erreur s'affiche après une tentative d'enregistrement, ou dès qu'une valeur tapée est invalide. */
  const fieldError = (f: UserFormField) =>
    showErrors || values[f] !== '' ? errors[f] : undefined;

  const submit = async () => {
    // Entrée dans le champ du mot de passe ne passe pas par le bouton (déjà en attente).
    if (busy) return;
    const invalid = firstInvalidField(errors);
    if (invalid) {
      setShowErrors(true);
      document.getElementById(FIELD_IDS[invalid])?.focus();
      return;
    }
    setBusy(true);
    try {
      const saved = editing
        ? await apiJson<User>(`/users/${editing.userId}`, {
            method: 'PATCH',
            body: JSON.stringify({
              username: username.trim(),
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: email.trim(),
              roleId,
              confidentialiteId,
              isDisabled: disabled,
              ...(password ? { password } : {}),
            }),
          })
        : await apiJson<User>('/users', {
            method: 'POST',
            body: JSON.stringify({
              username: username.trim(),
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: email.trim(),
              password,
              roleId: roleId ?? undefined,
            }),
          });
      notify.success(editing ? t('Utilisateur modifié') : t('Utilisateur créé'));
      const targetId = editing?.userId ?? saved?.userId;
      setFormOpen(false);
      setEditing(null);
      await load();
      if (targetId) {
        setHighlightId(targetId);
        setTimeout(() => setHighlightId(null), 1400);
      }
    } catch (e) {
      notify.error(e, editing ? t('Modification impossible.') : t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const removeUser = (u: User) =>
    confirm({
      title: t('Supprimer l’utilisateur « {name} » ?', { name: u.username }),
      content: t('Cette action est définitive.'),
      kind: 'delete',
      // Un échec reste dit dans la modale, qui reste ouverte pour réessayer.
      onOk: async () => {
        await apiJson(`/users/${u.userId}`, { method: 'DELETE' });
        notify.success(t('Utilisateur supprimé'));
        await load();
      },
    });

  /** Filtre d'appoint sur le nom et l'identifiant de connexion (annuaire paginé par 10). */
  const visibleRows = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return rows;
    return rows.filter(
      (r) => normalizeText(r.fullName ?? '').includes(q) || normalizeText(r.username).includes(q),
    );
  }, [rows, query]);

  const columns: TableColumnsType<User> = [
    {
      title: t('Nom d’utilisateur'),
      dataIndex: 'username',
      key: 'username',
      // Un compte désactivé se lit sur la ligne : le seul indice était l'interrupteur, au fond
      // de la fiche. Marque neutre : ce n'est pas une alerte.
      render: (v: string, r) => (
        <Space size={8}>
          <span className="da-mono">{v}</span>
          {r.isDisabled && <StateMark tone="neutral">{t('Désactivé')}</StateMark>}
        </Space>
      ),
    },
    { title: t('Nom'), dataIndex: 'fullName', key: 'fullName', render: (v) => v || '—' },
    {
      title: t('Adresse e-mail'),
      dataIndex: 'email',
      key: 'email',
      // Une adresse manquante n'est pas cosmétique : ce compte ne recevra AUCUNE notification par
      // e-mail, et en silence. On le signale plutôt que d'afficher un tiret anodin.
      render: (v: string | null) =>
        v?.trim() ? v : <StateMark tone="neutral">{t('Aucune — pas de notification')}</StateMark>,
    },
    {
      title: t('Rôle'),
      dataIndex: 'role',
      key: 'role',
      render: (r: User['role']) =>
        r?.name ? r.name : <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: '',
      key: 'actions',
      width: 120,
      // `align` est un `text-align` physique : « fin » de ligne = gauche en RTL.
      align: dir === 'rtl' ? 'left' : 'right',
      render: (_, r) => (
        <Space size={4}>
          <Button
            type="text"
            icon={<icons.edit size={16} />}
            style={{ height: 40, minWidth: 40 }}
            onClick={() => openEdit(r)}
            aria-label={t('Modifier {name}', { name: r.username })}
          />
          <Button
            type="text"
            danger
            icon={<icons.delete size={16} />}
            style={{ height: 40, minWidth: 40 }}
            onClick={() => removeUser(r)}
            aria-label={t('Supprimer {name}', { name: r.username })}
          />
        </Space>
      ),
    },
  ];

  const failed = loadFailed && rows.length === 0;

  return (
    <div>
      <PageHeader title={t('Utilisateurs')} />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={8}>
          <StatTile tone="ink" label={t('Comptes')} value={failed ? null : rows.length} icon="users" />
        </Col>
        <Col xs={12} md={8}>
          <StatTile
            tone="sky"
            label={t('Actifs')}
            value={failed ? null : rows.filter((r) => !r.isDisabled).length}
            icon="validated"
          />
        </Col>
        <Col xs={24} md={8}>
          <StatTile
            tone="violet"
            label={t('Désactivés')}
            value={failed ? null : rows.filter((r) => r.isDisabled).length}
            icon="lock"
          />
        </Col>
      </Row>

      <Card
        title={t('Comptes')}
        className="da-flush-card"
        styles={{ body: { padding: 0 } }}
        extra={
          <Space wrap size={8}>
            <Input
              allowClear
              style={{ width: 240 }}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              prefix={<icons.search size={14} />}
              placeholder={t('Nom ou identifiant')}
              aria-label={t('Rechercher un compte')}
            />
            <Button type="primary" icon={<icons.add size={16} />} onClick={openCreate}>
              {t('Ajouter un utilisateur')}
            </Button>
          </Space>
        }
      >
        {loading && rows.length === 0 ? (
          <TableSkeleton columns={5} label={t('Chargement des comptes…')} />
        ) : (
          <>
            {/* Relecture manquée alors que des comptes sont déjà affichés : ils peuvent être périmés. */}
            {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
            <Table<User>
              rowKey="userId"
              dataSource={visibleRows}
              columns={columns}
              size="middle"
              scroll={{ x: 'max-content' }}
              rowClassName={(r) => (r.userId === highlightId ? 'da-row-flash' : '')}
              locale={{
                emptyText: failed ? (
                  <LoadFailure title={t('La liste des comptes n’a pas pu être chargée')} onRetry={load} compact />
                ) : (
                  <EmptyState
                    icon="users"
                    compact
                    title={query ? t('Aucun compte trouvé') : t('Aucun compte')}
                  />
                ),
              }}
              pagination={{
                pageSize: 10,
                showSizeChanger: false,
                showTotal: (total) => tn(total, '{count} utilisateur', '{count} utilisateurs'),
              }}
            />
          </>
        )}
      </Card>

      <Modal
        open={formOpen}
        width={560}
        onCancel={() => setFormOpen(false)}
        onOk={() => void submit()}
        okText={editing ? t('Enregistrer') : t('Créer')}
        confirmLoading={busy}
        title={editing ? t('Modifier « {name} »', { name: editing.username }) : t('Nouvel utilisateur')}
        destroyOnHidden
        afterOpenChange={(open) => {
          if (open) usernameRef.current?.focus();
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          <FormField label={t('Nom d’utilisateur')} required error={fieldError('username')}>
            <Input
              id={FIELD_IDS.username}
              ref={usernameRef}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder={t('ex. agent.archives')}
            />
          </FormField>
          <Row gutter={16}>
            <Col xs={24} md={12}>
              <FormField label={t('Prénom')} required error={fieldError('firstName')}>
                <Input
                  id={FIELD_IDS.firstName}
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder={t('Prénom')}
                />
              </FormField>
            </Col>
            <Col xs={24} md={12}>
              <FormField label={t('Nom')} required error={fieldError('lastName')}>
                <Input
                  id={FIELD_IDS.lastName}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder={t('Nom')}
                />
              </FormField>
            </Col>
          </Row>
          <FormField label={t('Adresse e-mail')} required error={fieldError('email')}>
            <Input
              id={FIELD_IDS.email}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="prenom.nom@exemple.ci"
              status={fieldError('email') ? 'error' : undefined}
            />
          </FormField>
          <FormField
            label={
              editing
                ? t('Mot de passe (laisser vide pour ne pas changer)')
                : t('Mot de passe ({min} caractères min.)', { min: PASSWORD_MIN })
            }
            required={!editing}
            error={fieldError('password')}
          >
            <Input.Password
              id={FIELD_IDS.password}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onPressEnter={() => void submit()}
              placeholder="••••••••"
              status={fieldError('password') ? 'error' : undefined}
            />
          </FormField>
          <FormField label={t('Rôle')}>
            <Select
              id="user-role"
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
          {/* Habilitation et désactivation ne sont acceptées que par `PATCH /users/:id` :
                elles n'apparaissent donc qu'en modification. */}
          {editing && confFailed && (
            <LoadFailure
              compact
              title={t('Les niveaux d’habilitation n’ont pas pu être chargés')}
              onRetry={load}
            />
          )}
          {editing && confidentialites.length > 0 && (
            <FormField
              label={t('Habilitation de confidentialité')}
              help={t(
                'Niveau maximal de document que cet utilisateur peut consulter. Sans habilitation, il n’atteint aucun document porteur d’un niveau.',
              )}
            >
              <Select
                id="user-confidentialite"
                style={{ width: '100%' }}
                value={confidentialiteId ?? undefined}
                onChange={(v) => setConfidentialiteId((v as number) ?? null)}
                options={confidentialites.map((c) => ({
                  value: c.confidentialiteId,
                  label: c.label,
                }))}
                allowClear
                placeholder={t('Aucune habilitation')}
              />
            </FormField>
          )}
          {editing && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '10px 12px',
                // Rayon de carte.
                borderRadius: radii.card,
                background: disabled ? 'var(--ant-color-fill-quaternary)' : undefined,
              }}
            >
              <div>
                <Typography.Text strong={disabled}>{t('Compte désactivé')}</Typography.Text>
                <div>
                  <Typography.Text type="secondary" style={{ fontSize: fontSize.xs }}>
                    {t(
                      'Empêche la connexion et retire l’utilisateur des destinataires par rôle et des notifications, sans supprimer le compte.',
                    )}
                  </Typography.Text>
                </div>
              </div>
              <Switch checked={disabled} onChange={setDisabled} aria-label={t('Compte désactivé')} />
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}

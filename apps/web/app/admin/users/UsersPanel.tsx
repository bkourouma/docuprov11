'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, App, Button, Card, Col, Dropdown, Grid, Input, Modal, Row, Select, Space, Table, Typography } from 'antd';
import type { InputRef, MenuProps, TableColumnsType } from 'antd';
import { apiJson } from '../../lib/api';
import { getMe, type Me } from '../../lib/auth';
import { normalizeText } from '../../lib/filters';
import {
  buildCreatePayload,
  buildUpdatePayload,
  countWithoutGroup,
  hasNoGroup,
  lastLoginText,
  resetMode,
  resetOutcome,
  rowActions,
  userErrorMessage,
  usersAdminApi,
  type AdminUser,
  type GroupOption,
} from '../../lib/users-admin';
import { EmptyState } from '../../components/EmptyState';
import { FormField } from '../../components/FieldLabel';
import { LoadFailure } from '../../components/LoadFailure';
import { StatTile } from '../../components/StatTile';
import { StateMark } from '../../components/StateMark';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm } from '../../components/feedback';
import { ERROR_MESSAGE_DURATION_S } from '../../components/notify-config';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { actionsColumnPin } from '../../components/table-pin';
import { PASSWORD_MIN, firstInvalidField, validateUserForm, type UserFormField } from './user-form';

/** Compte super-admin protégé : ni modifiable ni supprimable. */
const PROTECTED_ADMIN = 'admin';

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

/** Valeur longue coupée à la largeur de la colonne ; le texte complet s'affiche au survol. */
function Tronque({ texte, className, children }: { texte: string; className?: string; children?: ReactNode }) {
  return (
    <div
      title={texte}
      className={className}
      style={{ maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
    >
      {children ?? texte}
    </div>
  );
}

export function UsersPanel() {
  const { t, tn, dir, format } = useT();
  const { message } = App.useApp();
  const { confirm } = useConfirm();
  const screens = Grid.useBreakpoint();
  const [rows, setRows] = useState<AdminUser[]>([]);
  const [roles, setRoles] = useState<RoleOption[]>([]);
  const [groups, setGroups] = useState<GroupOption[]>([]);
  const [confidentialites, setConfidentialites] = useState<ConfidentialiteOption[]>([]);
  const [me, setMe] = useState<Me | null>(null);
  const [query, setQuery] = useState('');
  const [highlightId, setHighlightId] = useState<number | null>(null);

  const showError = useCallback(
    (e: unknown, fallback: string) =>
      void message.error({ content: userErrorMessage(e, t, fallback), duration: ERROR_MESSAGE_DURATION_S }),
    [message, t],
  );

  /** `editing = null` ⟹ création. */
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [username, setUsername] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState<number | null>(null);
  const [groupId, setGroupId] = useState<number | null>(null);
  const [confidentialiteId, setConfidentialiteId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const usernameRef = useRef<InputRef>(null);

  const [resetTarget, setResetTarget] = useState<AdminUser | null>(null);
  const [tempPassword, setTempPassword] = useState('');
  const [groupTarget, setGroupTarget] = useState<AdminUser | null>(null);
  const [pickedGroup, setPickedGroup] = useState<number | null>(null);

  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [confFailed, setConfFailed] = useState(false);
  const load = useCallback(async () => {
    try {
      let confOk = true;
      const [u, r, c, g] = await Promise.all([
        usersAdminApi.list(),
        apiJson<RoleOption[]>('/roles'),
        // Référentiel facultatif : son absence ne doit pas priver l'écran des utilisateurs.
        apiJson<ConfidentialiteOption[]>('/referentials/confidentialites').catch(() => {
          confOk = false;
          return [] as ConfidentialiteOption[];
        }),
        usersAdminApi.groups().catch(() => [] as GroupOption[]),
      ]);
      setConfFailed(!confOk);
      setRows(u.filter((x) => x.username !== PROTECTED_ADMIN));
      setRoles(r.filter((x) => !x.isSystem));
      setConfidentialites(c);
      setGroups(g);
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
    // Compte connecté : sert seulement à masquer les actions sur soi-même (le serveur les refuse aussi).
    getMe().then(setMe, () => setMe(null));
  }, [load]);

  const resetForm = () => {
    setUsername('');
    setFirstName('');
    setLastName('');
    setEmail('');
    setPassword('');
    setRoleId(null);
    setGroupId(null);
    setConfidentialiteId(null);
    setShowErrors(false);
  };

  const openCreate = () => {
    setEditing(null);
    resetForm();
    setFormOpen(true);
  };

  const openEdit = (u: AdminUser) => {
    setEditing(u);
    setUsername(u.username);
    setFirstName(u.firstName);
    setLastName(u.lastName);
    setEmail(u.email ?? '');
    setPassword('');
    setRoleId(u.roleId);
    setGroupId(null);
    setConfidentialiteId(u.confidentialiteId);
    setShowErrors(false);
    setFormOpen(true);
  };

  const identityLocked = !!editing && editing.identifierKind === 'address';
  const errors = validateUserForm(
    {
      username,
      firstName,
      lastName,
      email,
      password,
      editing: !!editing,
      emailOptional: true,
      identityLocked,
    },
    t,
  );
  const values: Record<UserFormField, string> = { username, firstName, lastName, email, password };
  const fieldError = (f: UserFormField) => (showErrors || values[f] !== '' ? errors[f] : undefined);

  const flash = (id: number | undefined) => {
    if (!id) return;
    setHighlightId(id);
    setTimeout(() => setHighlightId(null), 1400);
  };

  const submit = async () => {
    if (busy) return;
    const invalid = firstInvalidField(errors);
    if (invalid) {
      setShowErrors(true);
      document.getElementById(FIELD_IDS[invalid])?.focus();
      return;
    }
    setBusy(true);
    try {
      const fields = { username, firstName, lastName, email, password, roleId };
      const saved = editing
        ? await usersAdminApi.update(
            editing.userId,
            buildUpdatePayload({ ...fields, confidentialiteId }, editing.identifierKind),
          )
        : await usersAdminApi.create(buildCreatePayload({ ...fields, groupId }));
      void message.success(editing ? t('Utilisateur modifié') : t('Utilisateur créé'));
      const targetId = editing?.userId ?? saved?.userId;
      setFormOpen(false);
      setEditing(null);
      await load();
      flash(targetId);
    } catch (e) {
      showError(e, editing ? t('Modification impossible.') : t('Création impossible.'));
    } finally {
      setBusy(false);
    }
  };

  /** Exécute une action ; l'échec est dit en toast traduit, la confirmation se referme. */
  const act = async (run: () => Promise<unknown>, okText: string, failText: string) => {
    try {
      await run();
      void message.success(okText);
      await load();
    } catch (e) {
      showError(e, failText);
    }
  };

  const removeUser = (u: AdminUser) =>
    confirm({
      title: t('Supprimer l’utilisateur « {name} » ?', { name: u.username }),
      content: t('Cette action est définitive.'),
      kind: 'delete',
      onOk: () =>
        act(() => usersAdminApi.remove(u.userId), t('Utilisateur supprimé'), t('Suppression impossible.')),
    });

  const disableUser = (u: AdminUser) =>
    confirm({
      title: t('Désactiver le compte « {name} » ?', { name: u.username }),
      content: t(
        'La personne ne pourra plus se connecter et ses sessions ouvertes seront fermées. Le compte n’est pas supprimé.',
      ),
      kind: 'deactivate',
      onOk: () => act(() => usersAdminApi.disable(u.userId), t('Compte désactivé'), t('Désactivation impossible.')),
    });

  const enableUser = (u: AdminUser) =>
    act(() => usersAdminApi.enable(u.userId), t('Compte réactivé'), t('Réactivation impossible.'));

  const closeSessions = (u: AdminUser) =>
    confirm({
      title: t('Fermer les sessions de « {name} » ?', { name: u.username }),
      content: t('La personne devra se reconnecter sur tous ses appareils.'),
      okText: t('Fermer les sessions'),
      onOk: () =>
        act(() => usersAdminApi.closeSessions(u.userId), t('Sessions fermées'), t('Fermeture impossible.')),
    });

  const startReset = (u: AdminUser) => {
    if (resetMode(u) === 'link') {
      confirm({
        title: t('Envoyer un lien de réinitialisation à « {name} » ?', { name: u.username }),
        content: t('Un lien est envoyé à l’adresse du compte ; vous ne fixez aucun mot de passe.'),
        okText: t('Envoyer le lien'),
        onOk: async () => {
          try {
            const res = await usersAdminApi.resetPassword(u.userId);
            const out = resetOutcome(res, t);
            void (out.level === 'warning' ? message.warning(out.text) : message.success(out.text));
          } catch (e) {
            showError(e, t('Réinitialisation impossible.'));
          }
        },
      });
      return;
    }
    setTempPassword('');
    setResetTarget(u);
  };

  const submitTemporary = async () => {
    if (!resetTarget || busy || tempPassword.length < PASSWORD_MIN) return;
    setBusy(true);
    try {
      const res = await usersAdminApi.resetPassword(resetTarget.userId, tempPassword);
      void message.success(resetOutcome(res, t).text);
      setResetTarget(null);
      await load();
    } catch (e) {
      showError(e, t('Réinitialisation impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const openGroup = (u: AdminUser) => {
    setPickedGroup(null);
    setGroupTarget(u);
  };

  const submitGroup = async () => {
    if (!groupTarget || pickedGroup == null || busy) return;
    setBusy(true);
    try {
      await usersAdminApi.assignGroup(groupTarget.userId, pickedGroup);
      void message.success(t('Groupe affecté'));
      setGroupTarget(null);
      await load();
    } catch (e) {
      showError(e, t('Affectation impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const visibleRows = useMemo(() => {
    const q = normalizeText(query.trim());
    if (!q) return rows;
    return rows.filter(
      (r) => normalizeText(r.fullName ?? '').includes(q) || normalizeText(r.username).includes(q),
    );
  }, [rows, query]);

  const withoutGroup = countWithoutGroup(rows);

  const menuFor = (r: AdminUser): MenuProps['items'] => {
    const a = rowActions(r, { isSelf: !!me && me.username === r.username, actorIsAdmin: !!me?.isAdmin });
    const items: NonNullable<MenuProps['items']> = [];
    if (a.assignGroup) {
      items.push({ key: 'group', label: t('Affecter un groupe'), icon: <icons.users size={14} />, onClick: () => openGroup(r) });
    }
    if (a.resetPassword) {
      items.push({ key: 'reset', label: t('Réinitialiser le mot de passe'), icon: <icons.lock size={14} />, onClick: () => startReset(r) });
    }
    if (a.closeSessions) {
      items.push({ key: 'sessions', label: t('Fermer les sessions'), icon: <icons.logout size={14} />, onClick: () => closeSessions(r) });
    }
    if (a.disable) {
      items.push({ key: 'disable', label: t('Désactiver'), icon: <icons.disable size={14} />, onClick: () => disableUser(r) });
    }
    if (a.enable) {
      items.push({ key: 'enable', label: t('Réactiver'), icon: <icons.check size={14} />, onClick: () => void enableUser(r) });
    }
    if (a.remove) {
      items.push({ type: 'divider' });
      items.push({ key: 'delete', label: t('Supprimer'), danger: true, icon: <icons.delete size={14} />, onClick: () => removeUser(r) });
    }
    return items;
  };

  const columns: TableColumnsType<AdminUser> = [
    {
      title: t('Nom d’utilisateur'),
      dataIndex: 'username',
      key: 'username',
      render: (v: string, r) => (
        <div>
          <Tronque texte={v} className="da-mono" />
          {r.fullName && (
            <Tronque texte={r.fullName}>
              <Typography.Text type="secondary">{r.fullName}</Typography.Text>
            </Tronque>
          )}
        </div>
      ),
    },
    {
      title: t('Nature de l’identifiant'),
      dataIndex: 'identifierKind',
      key: 'identifierKind',
      render: (k: AdminUser['identifierKind']) => (k === 'address' ? t('Adresse e-mail') : t('Identifiant libre')),
    },
    {
      title: t('Adresse e-mail'),
      dataIndex: 'email',
      key: 'email',
      render: (v: string | null) =>
        v?.trim() ? (
          <Tronque texte={v} />
        ) : (
          <StateMark tone="neutral">{t('Aucune — pas de notification')}</StateMark>
        ),
    },
    {
      title: t('Rôle'),
      dataIndex: 'role',
      key: 'role',
      render: (r: AdminUser['role']) =>
        r?.name ? <Tronque texte={r.name} /> : <Typography.Text type="secondary">—</Typography.Text>,
    },
    {
      title: t('État'),
      key: 'state',
      // Empilé : l'avertissement et son bouton ne s'allongent pas sous la colonne d'actions.
      render: (_, r) => (
        <Space direction="vertical" size={4} align="start">
          <StateMark tone={r.state === 'active' ? 'success' : 'neutral'}>
            {r.state === 'active' ? t('Actif') : t('Désactivé')}
          </StateMark>
          {hasNoGroup(r) && (
            <StateMark tone="warning" icon={<icons.alert size={14} aria-hidden />}>
              {t('Aucun groupe affecté')}
            </StateMark>
          )}
          {hasNoGroup(r) && (
            <Button size="small" onClick={() => openGroup(r)}>
              {t('Affecter un groupe')}
            </Button>
          )}
        </Space>
      ),
    },
    {
      title: t('Dernière connexion'),
      dataIndex: 'lastLoginAt',
      key: 'lastLoginAt',
      render: (v: string | null) => lastLoginText(v, format.dateTime, t),
    },
    {
      title: '',
      key: 'actions',
      width: 120,
      // Épinglée côté fin sur grand écran seulement : en vue étroite elle masquait le tableau.
      fixed: actionsColumnPin(!!screens.md),
      align: dir === 'rtl' ? 'left' : 'right',
      render: (_, r) => {
        const a = rowActions(r, { isSelf: !!me && me.username === r.username, actorIsAdmin: !!me?.isAdmin });
        const items = menuFor(r);
        return (
          <Space size={4}>
            {a.edit && (
              <Button
                type="text"
                icon={<icons.edit size={16} />}
                style={{ height: 40, minWidth: 40 }}
                onClick={() => openEdit(r)}
                aria-label={t('Modifier {name}', { name: r.username })}
              />
            )}
            {items && items.length > 0 && (
              <Dropdown menu={{ items }} trigger={['click']}>
                <Button
                  type="text"
                  icon={<icons.more size={16} />}
                  style={{ height: 40, minWidth: 40 }}
                  aria-label={t('Autres actions pour {name}', { name: r.username })}
                />
              </Dropdown>
            )}
          </Space>
        );
      },
    },
  ];

  const failed = loadFailed && rows.length === 0;
  const isCreate = !editing;

  return (
    <div>
      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={8}>
          <StatTile tone="ink" label={t('Comptes')} value={failed ? null : rows.length} icon="users" />
        </Col>
        <Col xs={12} md={8}>
          <StatTile
            tone="sky"
            label={t('Actifs')}
            value={failed ? null : rows.filter((r) => r.state === 'active').length}
            icon="validated"
          />
        </Col>
        <Col xs={24} md={8}>
          <StatTile
            tone="violet"
            label={t('Désactivés')}
            value={failed ? null : rows.filter((r) => r.state === 'disabled').length}
            icon="lock"
          />
        </Col>
      </Row>

      {withoutGroup > 0 ? (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          message={tn(
            withoutGroup,
            '{count} collaborateur actif n’a aucun groupe affecté',
            '{count} collaborateurs actifs n’ont aucun groupe affecté',
          )}
          description={t('Sans groupe, un collaborateur n’accède à rien. Affectez-lui un groupe depuis sa ligne.')}
        />
      ) : null}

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
          <TableSkeleton columns={6} label={t('Chargement des comptes…')} />
        ) : (
          <>
            {loadFailed && rows.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
            <Table<AdminUser>
              rowKey="userId"
              dataSource={visibleRows}
              columns={columns}
              size="middle"
              // En grand écran le tableau se replie dans la page : rien ne passe sous la colonne
              // d'actions. Plus étroit, il défile.
              scroll={screens.xl ? undefined : { x: 'max-content' }}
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
          if (open && !identityLocked) usernameRef.current?.focus();
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, marginTop: 8 }}>
          {identityLocked ? (
            <Alert
              type="info"
              showIcon
              message={t('Ce compte est identifié par son adresse e-mail : son identité et son mot de passe ne se modifient pas ici.')}
            />
          ) : (
            <>
              {isCreate && (
                <Alert
                  type="info"
                  showIcon
                  message={t('Création directe : identifiant libre et mot de passe provisoire. Pour une personne qui a une adresse e-mail, préférez une invitation.')}
                />
              )}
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
              <FormField
                label={t('Adresse e-mail')}
                error={fieldError('email')}
                help={t('Adresse de contact pour les notifications : elle n’identifie pas la personne.')}
              >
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
                    ? t('Mot de passe provisoire (laisser vide pour ne pas changer)')
                    : t('Mot de passe provisoire ({min} caractères min.)', { min: PASSWORD_MIN })
                }
                required={!editing}
                error={fieldError('password')}
                help={t('La personne devra le changer à sa première connexion.')}
              >
                <Input.Password
                  id={FIELD_IDS.password}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onPressEnter={() => void submit()}
                  placeholder="••••••••"
                  status={fieldError('password') ? 'error' : undefined}
                  autoComplete="new-password"
                />
              </FormField>
            </>
          )}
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
          {isCreate && groups.length > 0 && (
            <FormField label={t('Groupe')}>
              <Select
                id="user-group"
                style={{ width: '100%' }}
                value={groupId ?? undefined}
                onChange={(v) => setGroupId((v as number) ?? null)}
                options={groups.map((g) => ({ value: g.groupId, label: g.name }))}
                allowClear
                showSearch
                optionFilterProp="label"
                placeholder={t('Sélectionnez un groupe')}
              />
            </FormField>
          )}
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
        </div>
      </Modal>

      <Modal
        open={resetTarget != null}
        width={480}
        onCancel={() => setResetTarget(null)}
        onOk={() => void submitTemporary()}
        okText={t('Définir le mot de passe')}
        okButtonProps={{ disabled: tempPassword.length < PASSWORD_MIN || tempPassword !== tempPassword.trim() }}
        confirmLoading={busy}
        title={t('Réinitialiser le mot de passe de « {name} »', { name: resetTarget?.username ?? '' })}
        destroyOnHidden
      >
        <FormField
          label={t('Mot de passe provisoire ({min} caractères min.)', { min: PASSWORD_MIN })}
          required
          help={t('La personne devra le changer à sa prochaine connexion.')}
          error={
            tempPassword !== tempPassword.trim()
              ? t('Le mot de passe ne doit ni commencer ni finir par un espace.')
              : null
          }
        >
          <Input.Password
            id="user-temp-password"
            value={tempPassword}
            onChange={(e) => setTempPassword(e.target.value)}
            onPressEnter={() => void submitTemporary()}
            autoComplete="new-password"
          />
        </FormField>
      </Modal>

      <Modal
        open={groupTarget != null}
        width={480}
        onCancel={() => setGroupTarget(null)}
        onOk={() => void submitGroup()}
        okText={t('Affecter')}
        okButtonProps={{ disabled: pickedGroup == null }}
        confirmLoading={busy}
        title={t('Affecter un groupe à « {name} »', { name: groupTarget?.username ?? '' })}
        destroyOnHidden
      >
        <FormField label={t('Groupe')} required>
          <Select
            id="user-assign-group"
            style={{ width: '100%' }}
            value={pickedGroup ?? undefined}
            onChange={(v) => setPickedGroup((v as number) ?? null)}
            options={groups.map((g) => ({ value: g.groupId, label: g.name }))}
            showSearch
            optionFilterProp="label"
            placeholder={t('Sélectionnez un groupe')}
          />
        </FormField>
      </Modal>
    </div>
  );
}

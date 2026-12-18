'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button, Card, Col, Input, Row, Space, Table, Typography } from 'antd';
import type { InputRef, TableColumnsType } from 'antd';
import { apiJson } from '../../lib/api';
import { PageHeader } from '../../components/PageHeader';
import { StatTile } from '../../components/StatTile';
import { StateMark } from '../../components/StateMark';
import { FormField } from '../../components/FieldLabel';
import { TableSkeleton } from '../../components/skeletons';
import { useConfirm, useNotify } from '../../components/feedback';
import { useT } from '../../i18n/LocaleProvider';
import { icons } from '../../theme/icons';
import { fontSize } from '../../theme/tokens';
import { EmptyState } from '../../components/EmptyState';
import { LoadFailure } from '../../components/LoadFailure';
import { PermissionMatrix } from './PermissionMatrix';
import { countGranted, grantedSummary, groupBySection } from './permissions-matrix';

/** Deux jeux de menus identiques à l'ordre près : la comparaison porte sur l'ensemble. */
const sameKeys = (a: string[], b: string[]) => {
  if (a.length !== b.length) return false;
  const set = new Set(a);
  return b.every((k) => set.has(k));
};

interface RoleDto {
  roleId: number;
  name: string;
  description: string | null;
  isActive: boolean;
  isSystem: boolean;
  menuKeys: string[];
  userCount: number;
}

interface MenuPermission {
  key: string;
  label: string;
  section: string;
}

export default function RolesAdminPage() {
  const { t, tn, dir } = useT();
  const notify = useNotify();
  const { confirm } = useConfirm();

  const [roles, setRoles] = useState<RoleDto[]>([]);
  const [menus, setMenus] = useState<MenuPermission[]>([]);

  // Formulaire (création ou édition selon editingId).
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState('');
  // Lu depuis le rôle ouvert et renvoyé tel quel à l'API : aucun champ ne le saisit (voir `submit`).
  const [description, setDescription] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // Erreur « nom manquant » : affichée après une tentative d'enregistrement.
  const [nameError, setNameError] = useState(false);
  // Arrivée sur le formulaire : « Permissions » doit le montrer, y compris sous 992 px où il est
  // sous le tableau.
  const formRef = useRef<HTMLDivElement>(null);
  const nameRef = useRef<InputRef>(null);
  const [focusTick, setFocusTick] = useState(0);
  const [highlightId, setHighlightId] = useState<number | null>(null);
  // État du formulaire au moment où il a été ouvert : sert de référence pour détecter les
  // coches modifiées et prévenir avant de changer de rôle.
  const [baseline, setBaseline] = useState<{
    name: string;
    description: string;
    selected: string[];
  }>({
    name: '',
    description: '',
    selected: [],
  });

  const [loadFailed, setLoadFailed] = useState(false);
  const [loading, setLoading] = useState(true);
  const load = useCallback(async () => {
    try {
      const [r, m] = await Promise.all([
        apiJson<RoleDto[]>('/roles'),
        apiJson<MenuPermission[]>('/roles/menus'),
      ]);
      setRoles(r);
      setMenus(m);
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

  // Menus regroupés par section, dans l'ordre du catalogue.
  const sections = useMemo(() => groupBySection(menus), [menus]);

  // À l'ouverture d'un rôle : amener le formulaire dans la vue et y placer le focus.
  useEffect(() => {
    if (focusTick === 0) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    formRef.current?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'nearest' });
    // Rôle système : le nom est verrouillé, le focus va au bloc du formulaire.
    const input = nameRef.current;
    if (input?.input && !input.input.disabled) input.focus({ preventScroll: true });
    else formRef.current?.focus({ preventScroll: true });
  }, [focusTick]);

  const resetForm = () => {
    setNameError(false);
    setEditingId(null);
    setName('');
    setDescription('');
    setSelected([]);
    setBaseline({ name: '', description: '', selected: [] });
  };

  const editRole = (role: RoleDto) => {
    setNameError(false);
    setEditingId(role.roleId);
    setName(role.name);
    setDescription(role.description ?? '');
    setSelected(role.menuKeys);
    setBaseline({ name: role.name, description: role.description ?? '', selected: role.menuKeys });
    setFocusTick((n) => n + 1);
  };

  const isDirty =
    name !== baseline.name ||
    description !== baseline.description ||
    !sameKeys(selected, baseline.selected);

  /**
   * Garde de perte de saisie : ouvrir un autre rôle remplace le contenu du formulaire, ce qui
   * effaçait des coches en silence — le seul repère d'édition étant le titre de la carte.
   */
  const askRole = (role: RoleDto) => {
    if (!isDirty) {
      editRole(role);
      return;
    }
    confirm({
      title: t('Abandonner les modifications non enregistrées ?'),
      content: editingId
        ? t('Les menus cochés pour le rôle en cours d’édition ne seront pas enregistrés.')
        : t('Le rôle en cours de création ne sera pas enregistré.'),
      okText: t('Abandonner'),
      danger: true,
      onOk: () => editRole(role),
    });
  };

  /** Même garde pour « Annuler » / « Fermer », qui vide le formulaire. */
  const askReset = () => {
    if (!isDirty) {
      resetForm();
      return;
    }
    confirm({
      title: t('Abandonner les modifications non enregistrées ?'),
      content: t('Les menus cochés ne seront pas enregistrés.'),
      okText: t('Abandonner'),
      danger: true,
      onOk: resetForm,
    });
  };

  const canSubmit = name.trim().length > 0;
  const editingRole =
    editingId != null ? (roles.find((r) => r.roleId === editingId) ?? null) : null;
  const lockMenus = !!editingRole?.isSystem; // rôle système : permissions verrouillées

  const submit = async () => {
    if (!canSubmit) {
      setNameError(true);
      nameRef.current?.focus();
      return;
    }
    setBusy(true);
    try {
      const body = {
        name: name.trim(),
        description: description.trim() || undefined,
        menuKeys: selected,
      };
      const saved = editingId
        ? await apiJson<RoleDto>(`/roles/${editingId}`, {
            method: 'PATCH',
            body: JSON.stringify(body),
          })
        : await apiJson<RoleDto>('/roles', { method: 'POST', body: JSON.stringify(body) });
      notify.success(editingId ? t('Rôle mis à jour') : t('Rôle créé'));
      resetForm();
      await load();
      if (saved?.roleId) {
        setHighlightId(saved.roleId);
        setTimeout(() => setHighlightId(null), 1400);
      }
    } catch (e) {
      notify.error(e, t('Enregistrement impossible.'));
    } finally {
      setBusy(false);
    }
  };

  const removeRole = (role: RoleDto) =>
    confirm({
      title: t('Supprimer le rôle « {name} » ?', { name: role.name }),
      content:
        role.userCount > 0
          ? tn(
              role.userCount,
              '{count} utilisateur perdra ce rôle (il ne verra plus que l’accueil).',
              '{count} utilisateurs perdront ce rôle (ils ne verront plus que l’accueil).',
            )
          : t('Cette action est définitive.'),
      kind: 'delete',
      // Un échec reste dit dans la modale, qui reste ouverte pour réessayer.
      onOk: async () => {
        await apiJson(`/roles/${role.roleId}`, { method: 'DELETE' });
        notify.success(t('Rôle supprimé'));
        if (editingId === role.roleId) resetForm();
        await load();
      },
    });

  const columns: TableColumnsType<RoleDto> = [
    {
      title: t('Rôle'),
      dataIndex: 'name',
      key: 'name',
      render: (v: string, r) => (
        <Space size={8}>
          <strong>{v}</strong>
          {/* « Système » qualifie le rôle : marque neutre, ni alerte ni avancement. */}
          {r.isSystem && <StateMark tone="neutral">{t('Système')}</StateMark>}
        </Space>
      ),
    },
    {
      title: '',
      key: 'actions',
      // `align` est un `text-align` physique : « fin » de ligne = gauche en RTL.
      align: dir === 'rtl' ? 'left' : 'right',
      render: (_, r) =>
        r.isSystem ? (
          // Rôle système : non modifiable → consultation seule.
          <Button
            icon={<icons.view size={16} />}
            style={{ height: 40 }}
            aria-label={t('Voir les permissions du rôle {name}', { name: r.name })}
            onClick={() => askRole(r)}
          >
            {t('Voir')}
          </Button>
        ) : (
          <Space size={8}>
            <Button
              icon={<icons.edit size={16} />}
              style={{ height: 40 }}
              aria-label={t('Permissions du rôle {name}', { name: r.name })}
              onClick={() => askRole(r)}
            >
              {t('Permissions')}
            </Button>
            <Button
              type="text"
              danger
              icon={<icons.delete size={16} />}
              style={{ height: 40, minWidth: 40 }}
              onClick={() => removeRole(r)}
              aria-label={t('Supprimer le rôle {name}', { name: r.name })}
            />
          </Space>
        ),
    },
  ];

  const failed = loadFailed && roles.length === 0;
  const granted = countGranted(menus, selected);

  return (
    <div>
      <PageHeader title={t('Rôles')} />

      <Row gutter={[16, 16]} style={{ marginBottom: 16 }}>
        <Col xs={12} md={8}>
          <StatTile tone="ink" label={t('Rôles')} value={failed ? null : roles.length} icon="roles" />
        </Col>
        <Col xs={12} md={8}>
          <StatTile
            tone="sky"
            label={t('Personnalisés')}
            value={failed ? null : roles.filter((r) => !r.isSystem).length}
            icon="edit"
          />
        </Col>
        <Col xs={24} md={8}>
          <StatTile
            tone="violet"
            label={t('Système')}
            value={failed ? null : roles.filter((r) => r.isSystem).length}
            icon="lock"
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]} align="top">
        <Col xs={24} lg={14}>
          <Card title={t('Rôles')} className="da-flush-card" styles={{ body: { padding: 0 } }}>
            {loading && roles.length === 0 ? (
              <TableSkeleton columns={2} label={t('Chargement des rôles…')} />
            ) : (
              <>
                {/* Relecture manquée alors que des rôles sont déjà affichés : ils peuvent être périmés. */}
                {loadFailed && roles.length > 0 && <LoadFailure variant="inline" onRetry={load} />}
                <Table<RoleDto>
                  rowKey="roleId"
                  dataSource={roles}
                  columns={columns}
                  size="middle"
                  scroll={{ x: 'max-content' }}
                  rowClassName={(r) => (r.roleId === highlightId ? 'da-row-flash' : '')}
                  // Rôle en cours d'édition : teinte du primaire posée sur la ligne, sans texte inversé.
                  onRow={(r) =>
                    r.roleId === editingId
                      ? { style: { background: 'var(--ant-color-primary-bg)' } }
                      : {}
                  }
                  locale={{
                    emptyText: failed ? (
                      <LoadFailure title={t('Les rôles n’ont pas pu être chargés')} onRetry={load} compact />
                    ) : (
                      <EmptyState icon="roles" compact title={t('Aucun rôle')} />
                    ),
                  }}
                  pagination={{
                    pageSize: 10,
                    showSizeChanger: false,
                    showTotal: (total) => tn(total, '{count} rôle', '{count} rôles'),
                  }}
                />
              </>
            )}
          </Card>
        </Col>

        <Col xs={24} lg={10}>
          <div ref={formRef} tabIndex={-1} style={{ outline: 'none' }}>
            <Card
              title={
                <span>
                  {editingId
                    ? lockMenus
                      ? t('Permissions du rôle (lecture seule)')
                      : t('Modifier le rôle')
                    : t('Nouveau rôle')}
                  {menus.length > 0 && (
                    <Typography.Text
                      type="secondary"
                      style={{ marginInlineStart: 8, fontSize: fontSize.base, fontWeight: 400 }}
                    >
                      {grantedSummary(granted.granted, granted.total, tn, t)}
                    </Typography.Text>
                  )}
                </span>
              }
              extra={
                editingId ? (
                  <Button type="text" onClick={askReset}>
                    {lockMenus ? t('Fermer') : t('Annuler')}
                  </Button>
                ) : null
              }
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                <FormField
                  label={t('Nom du rôle')}
                  required
                  error={nameError && !name.trim() ? t('Saisissez un nom pour le rôle.') : undefined}
                >
                  <Input
                    id="role-name"
                    ref={nameRef}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={t('ex. Agent de saisie')}
                    disabled={lockMenus}
                  />
                </FormField>

                <div>
                  <Typography.Text type="secondary">{t('Menus accessibles')}</Typography.Text>
                  <PermissionMatrix
                    sections={sections}
                    selected={selected}
                    onChange={setSelected}
                    locked={lockMenus}
                  />
                  {lockMenus && (
                    <Typography.Text
                      type="warning"
                      style={{ fontSize: fontSize.xs, display: 'block', marginTop: 8 }}
                    >
                      {t('Rôle système : accès complet, non modifiable et non supprimable.')}
                    </Typography.Text>
                  )}
                  <Typography.Text
                    type="secondary"
                    style={{ fontSize: fontSize.xs, display: 'block', marginTop: 10 }}
                  >
                    {t(
                      'Le tableau de bord (accueil) reste toujours visible. Les administrateurs voient tous les menus.',
                    )}
                  </Typography.Text>
                </div>

                {!lockMenus && (
                  <Button
                    type="primary"
                    block
                    icon={<icons.check size={16} />}
                    loading={busy}
                    onClick={() => void submit()}
                  >
                    {editingId ? t('Enregistrer') : t('Créer le rôle')}
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </Col>
      </Row>
    </div>
  );
}
